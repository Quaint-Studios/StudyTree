import { and, asc, eq, inArray } from 'drizzle-orm';
import {
  MAX_GUEST_PROGRESS_ENTRIES,
  MAX_GUEST_SESSIONS_PER_ENTRY,
  type GuestLessonProgressEntry,
} from '#lib/domain/progress/guest.ts';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  deriveProgressStatus,
  getLessonIdAliases,
  isLessonPracticeMode,
  normalizeCompletionTier,
  normalizeLessonId,
  pickHigherTier,
  rankCompletionTier,
  resolveStoredLessonId,
  type LessonCompletionTier,
  type LessonPracticeMode,
  type LessonProgressSummary,
  type RecordLessonCompletionInput,
} from '#lib/domain/progress/index.ts';
import type { TenantDb } from '#lib/server/db/tenant/router.ts';
import { lessonProgress, type LessonProgressRow } from '#lib/server/db/tenant/schema.ts';

const MAX_PROFILE_ID_LENGTH = 64;
export const MAX_STORED_SESSIONS = 1_000_000;

function clampStoredSessions(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(MAX_STORED_SESSIONS, Math.trunc(value)));
}

function addStoredSessions(current: number, delta: number): number {
  return Math.min(MAX_STORED_SESSIONS, clampStoredSessions(current) + clampStoredSessions(delta));
}

export interface RecordLessonCompletionOptions {
  readonly profileId?: string;
  readonly now?: Date;
}

export interface LessonProgressUpsertDelta {
  readonly lessonId: string;
  readonly bestTier: LessonCompletionTier;
  readonly lastTier: LessonCompletionTier;
  readonly lastMode: LessonPracticeMode;
  readonly sessionsDelta: number;
}

type TenantTx = Parameters<Parameters<TenantDb['transaction']>[0]>[0];

interface NormalizedProgressRecord {
  readonly profileId: string;
  readonly lessonId: string;
  readonly rawLessonId: string;
  readonly isCanonicalRow: boolean;
  readonly sessionsCompleted: number;
  readonly bestTier: LessonCompletionTier;
  readonly lastTier: LessonCompletionTier;
  readonly lastMode: LessonPracticeMode;
  readonly lastCompletedAtMs: number;
  readonly updatedAtMs: number;
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function assertValidProfileId(profileId: string): string {
  if (
    typeof profileId !== 'string' ||
    profileId.length === 0 ||
    profileId.length > MAX_PROFILE_ID_LENGTH ||
    profileId !== profileId.trim() ||
    hasControlChars(profileId)
  ) {
    throw new Error('Invalid progress profile identifier.');
  }
  return profileId;
}

function toTimestampMs(value: Date | number): number {
  return value instanceof Date ? value.getTime() : Number(value);
}

function normalizeStoredTier(raw: unknown): LessonCompletionTier {
  return normalizeCompletionTier(raw) ?? 'tricky';
}

function normalizeStoredMode(raw: unknown): LessonPracticeMode {
  return isLessonPracticeMode(raw) ? raw : 'flash';
}

function normalizeStoredRow(row: LessonProgressRow): NormalizedProgressRecord {
  const canonicalLessonId = resolveStoredLessonId(row.lessonId);
  const lastTier = normalizeStoredTier(row.lastTier);
  const bestTier = pickHigherTier(normalizeStoredTier(row.bestTier), lastTier);
  const sessionsCompleted = clampStoredSessions(row.sessionsCompleted);
  return {
    profileId: row.profileId,
    lessonId: canonicalLessonId,
    rawLessonId: row.lessonId,
    isCanonicalRow: row.lessonId === canonicalLessonId,
    sessionsCompleted,
    bestTier,
    lastTier,
    lastMode: normalizeStoredMode(row.lastMode),
    lastCompletedAtMs: toTimestampMs(row.lastCompletedAt),
    updatedAtMs: toTimestampMs(row.updatedAt),
  };
}

function shouldReplaceLastAttempt(
  current: NormalizedProgressRecord,
  incoming: NormalizedProgressRecord,
): boolean {
  if (incoming.lastCompletedAtMs !== current.lastCompletedAtMs) {
    return incoming.lastCompletedAtMs > current.lastCompletedAtMs;
  }
  if (incoming.updatedAtMs !== current.updatedAtMs) {
    return incoming.updatedAtMs > current.updatedAtMs;
  }
  if (incoming.isCanonicalRow !== current.isCanonicalRow) {
    return incoming.isCanonicalRow;
  }
  const incomingRank = rankCompletionTier(incoming.lastTier);
  const currentRank = rankCompletionTier(current.lastTier);
  if (incomingRank !== currentRank) {
    return incomingRank > currentRank;
  }
  return incoming.rawLessonId < current.rawLessonId;
}

function mergeNormalizedRecords(
  current: NormalizedProgressRecord,
  incoming: NormalizedProgressRecord,
): NormalizedProgressRecord {
  const bestTier = pickHigherTier(current.bestTier, incoming.bestTier);
  const latest = shouldReplaceLastAttempt(current, incoming) ? incoming : current;
  return {
    profileId: current.profileId,
    lessonId: current.lessonId,
    rawLessonId: latest.rawLessonId,
    isCanonicalRow: latest.isCanonicalRow,
    sessionsCompleted: addStoredSessions(current.sessionsCompleted, incoming.sessionsCompleted),
    bestTier,
    lastTier: latest.lastTier,
    lastMode: latest.lastMode,
    lastCompletedAtMs: latest.lastCompletedAtMs,
    updatedAtMs: Math.max(current.updatedAtMs, incoming.updatedAtMs),
  };
}

function toLessonProgressSummary(record: NormalizedProgressRecord): LessonProgressSummary {
  return {
    profileId: record.profileId,
    lessonId: record.lessonId,
    status: deriveProgressStatus(record.bestTier),
    sessionsCompleted: record.sessionsCompleted,
    bestTier: record.bestTier,
    lastTier: record.lastTier,
    lastMode: record.lastMode,
    lastCompletedAt: new Date(record.lastCompletedAtMs).toISOString(),
    updatedAt: new Date(record.updatedAtMs).toISOString(),
  };
}

function mergeAndNormalizeRows(rows: readonly LessonProgressRow[]): LessonProgressSummary[] {
  const byProfile = new Map<string, Map<string, NormalizedProgressRecord>>();

  for (const row of rows) {
    const normalized = normalizeStoredRow(row);
    let profileLessons = byProfile.get(normalized.profileId);
    if (!profileLessons) {
      profileLessons = new Map<string, NormalizedProgressRecord>();
      byProfile.set(normalized.profileId, profileLessons);
    }
    const existing = profileLessons.get(normalized.lessonId);
    profileLessons.set(
      normalized.lessonId,
      existing ? mergeNormalizedRecords(existing, normalized) : normalized,
    );
  }

  const summaries: LessonProgressSummary[] = [];
  for (const profileLessons of byProfile.values()) {
    for (const record of profileLessons.values()) {
      summaries.push(toLessonProgressSummary(record));
    }
  }

  summaries.sort((a, b) => {
    if (a.profileId !== b.profileId) {
      return a.profileId < b.profileId ? -1 : 1;
    }
    if (a.lessonId !== b.lessonId) {
      return a.lessonId < b.lessonId ? -1 : 1;
    }
    return 0;
  });

  return summaries;
}

/**
 * Lists persisted lesson progress for a single profile in deterministic canonical lesson order,
 * normalizing legacy lesson IDs and completion tiers and merging any duplicate alias rows.
 */
export async function listLessonProgress(
  tenantDb: TenantDb,
  profileId: string = DEFAULT_PROGRESS_PROFILE_ID,
): Promise<LessonProgressSummary[]> {
  const validProfileId = assertValidProfileId(profileId);
  const rows = await tenantDb
    .select()
    .from(lessonProgress)
    .where(eq(lessonProgress.profileId, validProfileId))
    .orderBy(asc(lessonProgress.lessonId));

  return mergeAndNormalizeRows(rows);
}

/**
 * Lists persisted lesson progress across all profiles in a tenant database,
 * deterministically ordered by profileId and canonical lessonId.
 */
export async function listAllLessonProgress(tenantDb: TenantDb): Promise<LessonProgressSummary[]> {
  const rows = await tenantDb
    .select()
    .from(lessonProgress)
    .orderBy(asc(lessonProgress.profileId), asc(lessonProgress.lessonId));

  return mergeAndNormalizeRows(rows);
}

/**
 * Atomically merges and upserts one or more lesson progress deltas inside an open
 * tenant transaction using a single batched alias read and a single batched legacy-alias
 * cleanup delete. Preserves monotonic bestTier, mastered status, and earliest createdAt.
 */
export async function mergeAndUpsertLessonProgressInTx(
  tx: TenantTx,
  profileId: string,
  inputs: readonly LessonProgressUpsertDelta[],
  now: Date,
): Promise<LessonProgressSummary[]> {
  if (inputs.length === 0) {
    return [];
  }

  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new Error('Invalid completion timestamp.');
  }
  const timestamp = new Date(nowMs);

  const allLookupIdSet = new Set<string>();
  const legacyAliasIdsToDelete = new Set<string>();
  for (const item of inputs) {
    for (const aliasId of getLessonIdAliases(item.lessonId)) {
      allLookupIdSet.add(aliasId);
      if (aliasId !== item.lessonId) {
        legacyAliasIdsToDelete.add(aliasId);
      }
    }
  }

  const existingRows = await tx
    .select()
    .from(lessonProgress)
    .where(
      and(
        eq(lessonProgress.profileId, profileId),
        inArray(lessonProgress.lessonId, [...allLookupIdSet]),
      ),
    );

  const existingByCanonicalId = new Map<string, LessonProgressRow[]>();
  for (const row of existingRows) {
    const canonicalId = resolveStoredLessonId(row.lessonId);
    const bucket = existingByCanonicalId.get(canonicalId);
    if (bucket) {
      bucket.push(row);
    } else {
      existingByCanonicalId.set(canonicalId, [row]);
    }
  }

  const summaries: LessonProgressSummary[] = [];

  for (const item of inputs) {
    const rowsForLesson = existingByCanonicalId.get(item.lessonId) ?? [];
    let totalSessions = 0;
    let mergedBestTier: LessonCompletionTier = pickHigherTier(item.bestTier, item.lastTier);
    let earliestCreatedAtMs = nowMs;

    for (const existing of rowsForLesson) {
      const normalizedExisting = normalizeStoredRow(existing);
      totalSessions = addStoredSessions(totalSessions, normalizedExisting.sessionsCompleted);
      mergedBestTier = pickHigherTier(mergedBestTier, normalizedExisting.bestTier);
      const existingCreatedAtMs = toTimestampMs(existing.createdAt);
      if (Number.isFinite(existingCreatedAtMs) && existingCreatedAtMs < earliestCreatedAtMs) {
        earliestCreatedAtMs = existingCreatedAtMs;
      }
    }

    const nextSessionsCompleted = addStoredSessions(totalSessions, item.sessionsDelta);
    const nextStatus = deriveProgressStatus(mergedBestTier);
    const createdAt = new Date(earliestCreatedAtMs);

    const [upserted] = await tx
      .insert(lessonProgress)
      .values({
        profileId,
        lessonId: item.lessonId,
        status: nextStatus,
        sessionsCompleted: nextSessionsCompleted,
        bestTier: mergedBestTier,
        lastTier: item.lastTier,
        lastMode: item.lastMode,
        lastCompletedAt: timestamp,
        createdAt,
        updatedAt: timestamp,
      })
      .onConflictDoUpdate({
        target: [lessonProgress.profileId, lessonProgress.lessonId],
        set: {
          status: nextStatus,
          sessionsCompleted: nextSessionsCompleted,
          bestTier: mergedBestTier,
          lastTier: item.lastTier,
          lastMode: item.lastMode,
          lastCompletedAt: timestamp,
          createdAt,
          updatedAt: timestamp,
        },
      })
      .returning();

    if (!upserted) {
      throw new Error('Failed to persist lesson progress.');
    }

    existingByCanonicalId.set(item.lessonId, [upserted]);
    summaries.push(toLessonProgressSummary(normalizeStoredRow(upserted)));
  }

  if (legacyAliasIdsToDelete.size > 0) {
    await tx
      .delete(lessonProgress)
      .where(
        and(
          eq(lessonProgress.profileId, profileId),
          inArray(lessonProgress.lessonId, [...legacyAliasIdsToDelete]),
        ),
      );
  }

  return summaries;
}

/**
 * Atomically records a completed lesson session in the per-user tenant database.
 * Merges any legacy alias rows for the same profile and lesson inside a single transaction,
 * preserves monotonic bestTier and mastered status, upserts the canonical row, and removes
 * legacy alias rows without affecting other profiles.
 */
export async function recordLessonCompletion(
  tenantDb: TenantDb,
  input: RecordLessonCompletionInput,
  options: RecordLessonCompletionOptions = {},
): Promise<LessonProgressSummary> {
  const profileId = assertValidProfileId(
    options.profileId !== undefined ? options.profileId : DEFAULT_PROGRESS_PROFILE_ID,
  );

  const canonicalLessonId = normalizeLessonId(input.lessonId);
  if (canonicalLessonId === null) {
    throw new Error('Invalid lesson identifier.');
  }
  const canonicalTier = normalizeCompletionTier(input.completionTier);
  if (canonicalTier === null) {
    throw new Error('Invalid completion tier.');
  }
  if (!isLessonPracticeMode(input.practiceMode)) {
    throw new Error('Invalid practice mode.');
  }

  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new Error('Invalid completion timestamp.');
  }

  const timestamp = new Date(nowMs);

  return tenantDb.transaction(async (tx) => {
    const [summary] = await mergeAndUpsertLessonProgressInTx(
      tx,
      profileId,
      [
        {
          lessonId: canonicalLessonId,
          bestTier: canonicalTier,
          lastTier: canonicalTier,
          lastMode: input.practiceMode,
          sessionsDelta: 1,
        },
      ],
      timestamp,
    );

    if (!summary) {
      throw new Error('Failed to record lesson completion.');
    }

    return summary;
  });
}

function normalizeClaimEntries(
  entries: readonly GuestLessonProgressEntry[],
): GuestLessonProgressEntry[] {
  if (
    !Array.isArray(entries) ||
    entries.length === 0 ||
    entries.length > MAX_GUEST_PROGRESS_ENTRIES
  ) {
    throw new Error('Invalid guest progress entries.');
  }

  const mergedByLessonId = new Map<string, GuestLessonProgressEntry>();
  for (const entry of entries) {
    const canonicalLessonId = normalizeLessonId(entry?.lessonId);
    if (canonicalLessonId === null) {
      throw new Error('Invalid lesson identifier.');
    }
    const parsedBestTier = normalizeCompletionTier(entry?.bestTier);
    if (parsedBestTier === null) {
      throw new Error('Invalid best completion tier.');
    }
    const parsedLastTier = normalizeCompletionTier(entry?.lastTier);
    if (parsedLastTier === null) {
      throw new Error('Invalid last completion tier.');
    }
    if (!isLessonPracticeMode(entry?.lastMode)) {
      throw new Error('Invalid practice mode.');
    }
    if (
      typeof entry?.sessionsCompleted !== 'number' ||
      !Number.isInteger(entry.sessionsCompleted) ||
      entry.sessionsCompleted < 1 ||
      entry.sessionsCompleted > MAX_GUEST_SESSIONS_PER_ENTRY
    ) {
      throw new Error('Invalid completed session count.');
    }

    const normalized: GuestLessonProgressEntry = {
      lessonId: canonicalLessonId,
      bestTier: pickHigherTier(parsedBestTier, parsedLastTier),
      lastTier: parsedLastTier,
      lastMode: entry.lastMode,
      sessionsCompleted: entry.sessionsCompleted,
    };

    const existing = mergedByLessonId.get(canonicalLessonId);
    if (existing) {
      mergedByLessonId.set(canonicalLessonId, {
        lessonId: canonicalLessonId,
        bestTier: pickHigherTier(existing.bestTier, normalized.bestTier),
        lastTier: normalized.lastTier,
        lastMode: normalized.lastMode,
        sessionsCompleted: Math.min(
          MAX_GUEST_SESSIONS_PER_ENTRY,
          existing.sessionsCompleted + normalized.sessionsCompleted,
        ),
      });
    } else {
      mergedByLessonId.set(canonicalLessonId, normalized);
    }
  }

  return Array.from(mergedByLessonId.values()).sort((a, b) =>
    a.lessonId < b.lessonId ? -1 : a.lessonId > b.lessonId ? 1 : 0,
  );
}

/**
 * Atomically merges one or more local guest progress entries into a single profile
 * inside one tenant database transaction. Preserves monotonic bestTier and mastered
 * status, preserves earliest createdAt, removes legacy alias rows for the claimed
 * lessons on that profile, and returns normalized summaries in canonical lesson order.
 */
export async function claimGuestLessonProgress(
  tenantDb: TenantDb,
  entries: readonly GuestLessonProgressEntry[],
  options: RecordLessonCompletionOptions = {},
): Promise<LessonProgressSummary[]> {
  const profileId = assertValidProfileId(
    options.profileId !== undefined ? options.profileId : DEFAULT_PROGRESS_PROFILE_ID,
  );
  const normalizedEntries = normalizeClaimEntries(entries);

  const now = options.now ?? new Date();
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new Error('Invalid completion timestamp.');
  }
  const timestamp = new Date(nowMs);

  return tenantDb.transaction((tx) =>
    mergeAndUpsertLessonProgressInTx(
      tx,
      profileId,
      normalizedEntries.map((entry) => ({
        lessonId: entry.lessonId,
        bestTier: entry.bestTier,
        lastTier: entry.lastTier,
        lastMode: entry.lastMode,
        sessionsDelta: entry.sessionsCompleted,
      })),
      timestamp,
    ),
  );
}
