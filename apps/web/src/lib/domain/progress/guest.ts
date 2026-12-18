import {
  DEFAULT_PROGRESS_PROFILE_ID,
  deriveProgressStatus,
  isLessonPracticeMode,
  normalizeCompletionTier,
  normalizeLessonId,
  pickHigherTier,
  type LessonCompletionTier,
  type LessonPracticeMode,
  type LessonProgressSummary,
  type RecordLessonCompletionInput,
} from '#lib/domain/progress/index.ts';

export const GUEST_PROGRESS_STORAGE_KEY = 'st_guest_progress';
export const GUEST_PROGRESS_SCHEMA_VERSION = 1 as const;
export const MAX_GUEST_PROGRESS_ENTRIES = 20;
export const MAX_GUEST_SESSIONS_PER_ENTRY = 100;

export interface GuestLessonProgressEntry {
  readonly lessonId: string;
  readonly bestTier: LessonCompletionTier;
  readonly lastTier: LessonCompletionTier;
  readonly lastMode: LessonPracticeMode;
  readonly sessionsCompleted: number;
}

export interface GuestProgressStore {
  readonly version: typeof GUEST_PROGRESS_SCHEMA_VERSION;
  readonly autoSave: boolean;
  readonly entries: readonly GuestLessonProgressEntry[];
}

export interface ClaimGuestProgressInput {
  readonly targetProfileId: string;
  readonly entries: readonly GuestLessonProgressEntry[];
}

export type ParseClaimGuestProgressResult =
  | { readonly ok: true; readonly data: ClaimGuestProgressInput }
  | { readonly ok: false; readonly error: string };

export interface GuestProgressExportPayload {
  readonly format: 'studytree-guest-progress';
  readonly version: typeof GUEST_PROGRESS_SCHEMA_VERSION;
  readonly entries: readonly GuestLessonProgressEntry[];
}

export interface MergeGuestLessonCompletionOptions {
  readonly autoSave?: boolean;
}

const SAFE_TARGET_PROFILE_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const ALLOWED_STORE_KEYS: ReadonlySet<string> = new Set(['version', 'autoSave', 'entries']);

const ALLOWED_ENTRY_KEYS: ReadonlySet<string> = new Set([
  'lessonId',
  'bestTier',
  'lastTier',
  'lastMode',
  'sessionsCompleted',
]);

const ALLOWED_CLAIM_KEYS: ReadonlySet<string> = new Set(['targetProfileId', 'entries']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function validatePlainObjectKeys(
  raw: unknown,
  allowedKeys: ReadonlySet<string>,
):
  | { readonly ok: true; readonly record: Record<string, unknown> }
  | { readonly ok: false; readonly error: string } {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Payload must be a JSON object.' };
  }

  for (const key of Object.getOwnPropertyNames(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      return { ok: false, error: 'Payload contains a forbidden property.' };
    }
    if (!allowedKeys.has(key)) {
      return { ok: false, error: 'Payload contains an unsupported property.' };
    }
  }

  if (Object.getOwnPropertySymbols(raw).length > 0) {
    return { ok: false, error: 'Payload contains an unsupported property.' };
  }

  return { ok: true, record: raw };
}

function getOwn(record: Record<string, unknown>, key: string): unknown {
  return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : undefined;
}

function mergeEntriesMonotonically(
  existing: GuestLessonProgressEntry,
  incoming: GuestLessonProgressEntry,
): GuestLessonProgressEntry {
  return {
    lessonId: existing.lessonId,
    bestTier: pickHigherTier(existing.bestTier, incoming.bestTier),
    lastTier: incoming.lastTier,
    lastMode: incoming.lastMode,
    sessionsCompleted: Math.min(
      MAX_GUEST_SESSIONS_PER_ENTRY,
      existing.sessionsCompleted + incoming.sessionsCompleted,
    ),
  };
}

function parseEntry(
  raw: unknown,
  mode: 'store' | 'claim',
):
  | { readonly ok: true; readonly entry: GuestLessonProgressEntry }
  | { readonly ok: false; readonly error: string } {
  const checked = validatePlainObjectKeys(raw, ALLOWED_ENTRY_KEYS);
  if (!checked.ok) {
    return checked;
  }

  const record = checked.record;
  const lessonId = normalizeLessonId(getOwn(record, 'lessonId'));
  if (lessonId === null) {
    return { ok: false, error: 'Invalid or unavailable lesson identifier.' };
  }

  const parsedBestTier = normalizeCompletionTier(getOwn(record, 'bestTier'));
  if (parsedBestTier === null) {
    return { ok: false, error: 'Invalid best completion tier.' };
  }

  const lastTier = normalizeCompletionTier(getOwn(record, 'lastTier'));
  if (lastTier === null) {
    return { ok: false, error: 'Invalid last completion tier.' };
  }

  const lastMode = getOwn(record, 'lastMode');
  if (!isLessonPracticeMode(lastMode)) {
    return { ok: false, error: 'Invalid practice mode.' };
  }

  const rawSessions = getOwn(record, 'sessionsCompleted');
  if (typeof rawSessions !== 'number' || !Number.isFinite(rawSessions)) {
    return { ok: false, error: 'Invalid completed session count.' };
  }

  let sessionsCompleted: number;
  if (mode === 'claim') {
    if (
      !Number.isInteger(rawSessions) ||
      rawSessions < 1 ||
      rawSessions > MAX_GUEST_SESSIONS_PER_ENTRY
    ) {
      return { ok: false, error: 'Invalid completed session count.' };
    }
    sessionsCompleted = rawSessions;
  } else {
    if (rawSessions < 1) {
      return { ok: false, error: 'Invalid completed session count.' };
    }
    sessionsCompleted = Math.min(MAX_GUEST_SESSIONS_PER_ENTRY, Math.trunc(rawSessions));
  }

  return {
    ok: true,
    entry: {
      lessonId,
      bestTier: pickHigherTier(parsedBestTier, lastTier),
      lastTier,
      lastMode,
      sessionsCompleted,
    },
  };
}

function isValidTargetProfileId(raw: unknown): raw is string {
  if (typeof raw !== 'string') {
    return false;
  }
  if (raw === DEFAULT_PROGRESS_PROFILE_ID) {
    return true;
  }
  if (FORBIDDEN_OBJECT_KEYS.has(raw)) {
    return false;
  }
  return SAFE_TARGET_PROFILE_ID_PATTERN.test(raw);
}

/**
 * Parses and normalizes an untrusted local guest progress store object.
 * Enforces an allowlisted prototype-safe schema, normalizes canonical or legacy
 * lesson identifiers and tiers, clamps bestTier and session counts, merges
 * duplicate lesson entries monotonically, and caps total entries.
 */
export function parseGuestProgressStore(raw: unknown): GuestProgressStore | null {
  const checked = validatePlainObjectKeys(raw, ALLOWED_STORE_KEYS);
  if (!checked.ok) {
    return null;
  }

  const record = checked.record;
  if (getOwn(record, 'version') !== GUEST_PROGRESS_SCHEMA_VERSION) {
    return null;
  }

  const autoSave = getOwn(record, 'autoSave');
  if (typeof autoSave !== 'boolean') {
    return null;
  }

  const rawEntries = getOwn(record, 'entries');
  if (!Array.isArray(rawEntries)) {
    return null;
  }

  const mergedByLessonId = new Map<string, GuestLessonProgressEntry>();
  for (const rawEntry of rawEntries) {
    const parsedEntry = parseEntry(rawEntry, 'store');
    if (!parsedEntry.ok) {
      return null;
    }

    const existing = mergedByLessonId.get(parsedEntry.entry.lessonId);
    if (existing) {
      mergedByLessonId.set(
        parsedEntry.entry.lessonId,
        mergeEntriesMonotonically(existing, parsedEntry.entry),
      );
    } else if (mergedByLessonId.size < MAX_GUEST_PROGRESS_ENTRIES) {
      mergedByLessonId.set(parsedEntry.entry.lessonId, parsedEntry.entry);
    }
  }

  return {
    version: GUEST_PROGRESS_SCHEMA_VERSION,
    autoSave,
    entries: Array.from(mergedByLessonId.values()),
  };
}

/**
 * Strictly validates an untrusted guest-progress claim payload at the API boundary.
 * Rejects extra keys, prototype-pollution keys, empty or oversized entry lists, and
 * invalid identifiers or counts, while merging duplicate lessons monotonically.
 */
export function parseClaimGuestProgressPayload(raw: unknown): ParseClaimGuestProgressResult {
  const checked = validatePlainObjectKeys(raw, ALLOWED_CLAIM_KEYS);
  if (!checked.ok) {
    return checked;
  }

  const record = checked.record;
  const targetProfileId = getOwn(record, 'targetProfileId');
  if (!isValidTargetProfileId(targetProfileId)) {
    return { ok: false, error: 'Invalid target profile identifier.' };
  }

  const rawEntries = getOwn(record, 'entries');
  if (
    !Array.isArray(rawEntries) ||
    rawEntries.length === 0 ||
    rawEntries.length > MAX_GUEST_PROGRESS_ENTRIES
  ) {
    return {
      ok: false,
      error: `Entries must be a non-empty array of at most ${MAX_GUEST_PROGRESS_ENTRIES} lessons.`,
    };
  }

  const mergedByLessonId = new Map<string, GuestLessonProgressEntry>();
  for (const rawEntry of rawEntries) {
    const parsedEntry = parseEntry(rawEntry, 'claim');
    if (!parsedEntry.ok) {
      return parsedEntry;
    }

    const existing = mergedByLessonId.get(parsedEntry.entry.lessonId);
    mergedByLessonId.set(
      parsedEntry.entry.lessonId,
      existing ? mergeEntriesMonotonically(existing, parsedEntry.entry) : parsedEntry.entry,
    );
  }

  return {
    ok: true,
    data: {
      targetProfileId,
      entries: Array.from(mergedByLessonId.values()),
    },
  };
}

/**
 * Pure monotonic merge of a completed lesson run into an existing local guest store.
 */
export function mergeGuestLessonCompletion(
  store: GuestProgressStore | null,
  completion: RecordLessonCompletionInput,
  options: MergeGuestLessonCompletionOptions = {},
): GuestProgressStore {
  const canonicalLessonId = normalizeLessonId(completion.lessonId);
  if (canonicalLessonId === null) {
    throw new Error('Invalid or unavailable lesson identifier.');
  }
  const canonicalTier = normalizeCompletionTier(completion.completionTier);
  if (canonicalTier === null) {
    throw new Error('Invalid completion tier.');
  }
  if (!isLessonPracticeMode(completion.practiceMode)) {
    throw new Error('Invalid practice mode.');
  }

  const existingEntries = store ? store.entries : [];
  const nextEntries: GuestLessonProgressEntry[] = [];
  let updatedExisting = false;

  for (const entry of existingEntries) {
    const normalizedId = normalizeLessonId(entry.lessonId) ?? entry.lessonId;
    if (normalizedId === canonicalLessonId) {
      nextEntries.push({
        lessonId: canonicalLessonId,
        bestTier: pickHigherTier(entry.bestTier, canonicalTier),
        lastTier: canonicalTier,
        lastMode: completion.practiceMode,
        sessionsCompleted: Math.min(MAX_GUEST_SESSIONS_PER_ENTRY, entry.sessionsCompleted + 1),
      });
      updatedExisting = true;
    } else if (nextEntries.length < MAX_GUEST_PROGRESS_ENTRIES) {
      nextEntries.push(entry);
    }
  }

  if (!updatedExisting && nextEntries.length < MAX_GUEST_PROGRESS_ENTRIES) {
    nextEntries.push({
      lessonId: canonicalLessonId,
      bestTier: canonicalTier,
      lastTier: canonicalTier,
      lastMode: completion.practiceMode,
      sessionsCompleted: 1,
    });
  }

  const autoSave = options.autoSave !== undefined ? options.autoSave : (store?.autoSave ?? false);

  return {
    version: GUEST_PROGRESS_SCHEMA_VERSION,
    autoSave,
    entries: nextEntries,
  };
}

/**
 * Builds the portable, non-identifying JSON export object for local guest progress.
 */
export function buildGuestProgressExportPayload(
  store: GuestProgressStore,
): GuestProgressExportPayload {
  return {
    format: 'studytree-guest-progress',
    version: GUEST_PROGRESS_SCHEMA_VERSION,
    entries: store.entries.map((entry) => ({
      lessonId: entry.lessonId,
      bestTier: entry.bestTier,
      lastTier: entry.lastTier,
      lastMode: entry.lastMode,
      sessionsCompleted: entry.sessionsCompleted,
    })),
  };
}

/**
 * Converts a local guest progress store into a prototype-safe lesson summary lookup
 * keyed by canonical lesson ID for read-only progress display on Learn routes.
 */
export function toGuestProgressSummaryMap(
  store: GuestProgressStore | null,
): Record<string, LessonProgressSummary> {
  const map = Object.create(null) as Record<string, LessonProgressSummary>;
  if (!store) {
    return map;
  }

  for (const entry of store.entries) {
    const canonicalLessonId = normalizeLessonId(entry.lessonId);
    if (canonicalLessonId === null || FORBIDDEN_OBJECT_KEYS.has(canonicalLessonId)) {
      continue;
    }
    const bestTier = pickHigherTier(entry.bestTier, entry.lastTier);
    map[canonicalLessonId] = {
      profileId: DEFAULT_PROGRESS_PROFILE_ID,
      lessonId: canonicalLessonId,
      status: deriveProgressStatus(bestTier),
      sessionsCompleted: entry.sessionsCompleted,
      bestTier,
      lastTier: entry.lastTier,
      lastMode: entry.lastMode,
      lastCompletedAt: '',
      updatedAt: '',
    };
  }

  return map;
}
