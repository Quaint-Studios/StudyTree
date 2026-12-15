import { and, asc, eq, inArray } from 'drizzle-orm';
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

export interface RecordLessonCompletionOptions {
  readonly profileId?: string;
  readonly now?: Date;
}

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
  const sessionsCompleted = Number.isFinite(row.sessionsCompleted)
    ? Math.max(0, Math.trunc(row.sessionsCompleted))
    : 0;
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
    sessionsCompleted: current.sessionsCompleted + incoming.sessionsCompleted,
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
  const aliasIds = [...getLessonIdAliases(canonicalLessonId)];
  const legacyAliasIds = aliasIds.filter((id) => id !== canonicalLessonId);

  return tenantDb.transaction(async (tx) => {
    const existingRows = await tx
      .select()
      .from(lessonProgress)
      .where(
        and(eq(lessonProgress.profileId, profileId), inArray(lessonProgress.lessonId, aliasIds)),
      );

    let totalSessions = 0;
    let mergedBestTier: LessonCompletionTier = canonicalTier;
    let earliestCreatedAtMs = nowMs;

    for (const existing of existingRows) {
      const normalizedExisting = normalizeStoredRow(existing);
      totalSessions += normalizedExisting.sessionsCompleted;
      mergedBestTier = pickHigherTier(mergedBestTier, normalizedExisting.bestTier);
      const existingCreatedAtMs = toTimestampMs(existing.createdAt);
      if (Number.isFinite(existingCreatedAtMs) && existingCreatedAtMs < earliestCreatedAtMs) {
        earliestCreatedAtMs = existingCreatedAtMs;
      }
    }

    const nextSessionsCompleted = totalSessions + 1;
    const nextStatus = deriveProgressStatus(mergedBestTier);
    const createdAt = new Date(earliestCreatedAtMs);

    const [upserted] = await tx
      .insert(lessonProgress)
      .values({
        profileId,
        lessonId: canonicalLessonId,
        status: nextStatus,
        sessionsCompleted: nextSessionsCompleted,
        bestTier: mergedBestTier,
        lastTier: canonicalTier,
        lastMode: input.practiceMode,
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
          lastTier: canonicalTier,
          lastMode: input.practiceMode,
          lastCompletedAt: timestamp,
          createdAt,
          updatedAt: timestamp,
        },
      })
      .returning();

    if (!upserted) {
      throw new Error('Failed to record lesson completion.');
    }

    if (legacyAliasIds.length > 0) {
      await tx
        .delete(lessonProgress)
        .where(
          and(
            eq(lessonProgress.profileId, profileId),
            inArray(lessonProgress.lessonId, legacyAliasIds),
          ),
        );
    }

    return toLessonProgressSummary(normalizeStoredRow(upserted));
  });
}
