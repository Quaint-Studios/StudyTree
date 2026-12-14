import { asc, eq, sql } from 'drizzle-orm';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  deriveProgressStatus,
  isLessonCompletionTier,
  isLessonPracticeMode,
  isTrackableLessonId,
  rankCompletionTier,
  type LessonCompletionTier,
  type LessonProgressStatus,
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

function toIsoTimestamp(value: Date | number): string {
  const date = value instanceof Date ? value : new Date(Number(value));
  return date.toISOString();
}

function toLessonProgressSummary(row: LessonProgressRow): LessonProgressSummary {
  return {
    profileId: row.profileId,
    lessonId: row.lessonId,
    status: row.status,
    sessionsCompleted: row.sessionsCompleted,
    bestTier: row.bestTier,
    lastTier: row.lastTier,
    lastMode: row.lastMode,
    lastCompletedAt: toIsoTimestamp(row.lastCompletedAt),
    updatedAt: toIsoTimestamp(row.updatedAt),
  };
}

/**
 * Lists persisted lesson progress for a single profile in deterministic lesson order.
 */
export async function listLessonProgress(
  tenantDb: TenantDb,
  profileId: string = DEFAULT_PROGRESS_PROFILE_ID,
): Promise<LessonProgressSummary[]> {
  const rows = await tenantDb
    .select()
    .from(lessonProgress)
    .where(eq(lessonProgress.profileId, profileId))
    .orderBy(asc(lessonProgress.lessonId));

  return rows.map(toLessonProgressSummary);
}

/**
 * Lists persisted lesson progress across all profiles in a tenant database,
 * deterministically ordered by profileId and lessonId.
 */
export async function listAllLessonProgress(tenantDb: TenantDb): Promise<LessonProgressSummary[]> {
  const rows = await tenantDb
    .select()
    .from(lessonProgress)
    .orderBy(asc(lessonProgress.profileId), asc(lessonProgress.lessonId));

  return rows.map(toLessonProgressSummary);
}

/**
 * Atomically records a completed lesson session in the per-user tenant database.
 * Increments sessionsCompleted and preserves monotonic bestTier and mastered status.
 */
export async function recordLessonCompletion(
  tenantDb: TenantDb,
  input: RecordLessonCompletionInput,
  options: RecordLessonCompletionOptions = {},
): Promise<LessonProgressSummary> {
  const profileId = assertValidProfileId(options.profileId ?? DEFAULT_PROGRESS_PROFILE_ID);

  if (!isTrackableLessonId(input.lessonId)) {
    throw new Error('Invalid lesson identifier.');
  }
  if (!isLessonCompletionTier(input.completionTier)) {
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
  const incomingStatus = deriveProgressStatus(input.completionTier);
  const incomingRank = rankCompletionTier(input.completionTier);

  const [row] = await tenantDb
    .insert(lessonProgress)
    .values({
      profileId,
      lessonId: input.lessonId,
      status: incomingStatus,
      sessionsCompleted: 1,
      bestTier: input.completionTier,
      lastTier: input.completionTier,
      lastMode: input.practiceMode,
      lastCompletedAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
    })
    .onConflictDoUpdate({
      target: [lessonProgress.profileId, lessonProgress.lessonId],
      set: {
        sessionsCompleted: sql`${lessonProgress.sessionsCompleted} + 1`,
        bestTier: sql<LessonCompletionTier>`CASE WHEN ${incomingRank} > (CASE ${lessonProgress.bestTier} WHEN 'graduate' THEN 4 WHEN 'strong' THEN 3 WHEN 'developing' THEN 2 WHEN 'struggle' THEN 1 ELSE 0 END) THEN ${input.completionTier} ELSE ${lessonProgress.bestTier} END`,
        status: sql<LessonProgressStatus>`CASE WHEN ${lessonProgress.status} = 'mastered' OR ${lessonProgress.bestTier} IN ('strong', 'graduate') OR ${incomingStatus} = 'mastered' THEN 'mastered' ELSE 'completed' END`,
        lastTier: input.completionTier,
        lastMode: input.practiceMode,
        lastCompletedAt: timestamp,
        updatedAt: timestamp,
      },
    })
    .returning();

  if (!row) {
    throw new Error('Failed to record lesson completion.');
  }

  return toLessonProgressSummary(row);
}
