import { STAGE_1_MATH_LESSONS } from '#lib/domain/curriculum/catalog.ts';

export const DEFAULT_PROGRESS_PROFILE_ID = 'self';

export const LESSON_PROGRESS_STATUSES = ['completed', 'mastered'] as const;
export type LessonProgressStatus = (typeof LESSON_PROGRESS_STATUSES)[number];

export const LESSON_PRACTICE_MODES = ['flash', 'steady'] as const;
export type LessonPracticeMode = (typeof LESSON_PRACTICE_MODES)[number];

export const LESSON_COMPLETION_TIERS = ['struggle', 'developing', 'strong', 'graduate'] as const;
export type LessonCompletionTier = (typeof LESSON_COMPLETION_TIERS)[number];

export interface LessonProgressSummary {
  readonly profileId: string;
  readonly lessonId: string;
  readonly status: LessonProgressStatus;
  readonly sessionsCompleted: number;
  readonly bestTier: LessonCompletionTier;
  readonly lastTier: LessonCompletionTier;
  readonly lastMode: LessonPracticeMode;
  readonly lastCompletedAt: string;
  readonly updatedAt: string;
}

export interface RecordLessonCompletionInput {
  readonly lessonId: string;
  readonly completionTier: LessonCompletionTier;
  readonly practiceMode: LessonPracticeMode;
}

export type ParseRecordLessonCompletionResult =
  | { readonly ok: true; readonly data: RecordLessonCompletionInput }
  | { readonly ok: false; readonly error: string };

const STATUS_SET: ReadonlySet<string> = new Set(LESSON_PROGRESS_STATUSES);
const PRACTICE_MODE_SET: ReadonlySet<string> = new Set(LESSON_PRACTICE_MODES);
const COMPLETION_TIER_SET: ReadonlySet<string> = new Set(LESSON_COMPLETION_TIERS);

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const ALLOWED_COMPLETION_KEYS: ReadonlySet<string> = new Set([
  'lessonId',
  'completionTier',
  'practiceMode',
]);

const TRACKABLE_LESSON_IDS: readonly string[] = Object.freeze(
  STAGE_1_MATH_LESSONS.filter((lesson) => lesson.status === 'ready').map((lesson) => lesson.id),
);

const TRACKABLE_LESSON_ID_SET: ReadonlySet<string> = new Set(TRACKABLE_LESSON_IDS);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function isLessonProgressStatus(value: unknown): value is LessonProgressStatus {
  return typeof value === 'string' && STATUS_SET.has(value);
}

export function isLessonPracticeMode(value: unknown): value is LessonPracticeMode {
  return typeof value === 'string' && PRACTICE_MODE_SET.has(value);
}

export function isLessonCompletionTier(value: unknown): value is LessonCompletionTier {
  return typeof value === 'string' && COMPLETION_TIER_SET.has(value);
}

/**
 * Returns the monotonic numeric rank for a completion tier.
 */
export function rankCompletionTier(tier: LessonCompletionTier): number {
  switch (tier) {
    case 'struggle':
      return 1;
    case 'developing':
      return 2;
    case 'strong':
      return 3;
    case 'graduate':
      return 4;
    default: {
      const exhaustive: never = tier;
      return exhaustive;
    }
  }
}

/**
 * Returns whichever completion tier has the higher mastery rank.
 */
export function pickHigherTier(
  a: LessonCompletionTier,
  b: LessonCompletionTier,
): LessonCompletionTier {
  return rankCompletionTier(b) > rankCompletionTier(a) ? b : a;
}

/**
 * Derives monotonic lesson status from the highest recorded completion tier.
 */
export function deriveProgressStatus(bestTier: LessonCompletionTier): LessonProgressStatus {
  return bestTier === 'strong' || bestTier === 'graduate' ? 'mastered' : 'completed';
}

/**
 * Lists all ready curriculum lesson identifiers that accept persisted progress.
 */
export function getTrackableLessonIds(): readonly string[] {
  return TRACKABLE_LESSON_IDS;
}

/**
 * Returns true when the given value matches a ready, trackable lesson identifier.
 */
export function isTrackableLessonId(id: unknown): id is string {
  return typeof id === 'string' && TRACKABLE_LESSON_ID_SET.has(id);
}

/**
 * Strictly validates an untrusted lesson completion payload against an allowlisted schema.
 */
export function parseRecordLessonCompletionPayload(
  raw: unknown,
): ParseRecordLessonCompletionResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Payload must be a JSON object.' };
  }

  for (const key of Object.getOwnPropertyNames(raw)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      return { ok: false, error: 'Payload contains a forbidden property.' };
    }
    if (!ALLOWED_COMPLETION_KEYS.has(key)) {
      return { ok: false, error: 'Payload contains an unsupported property.' };
    }
  }

  if (Object.getOwnPropertySymbols(raw).length > 0) {
    return { ok: false, error: 'Payload contains an unsupported property.' };
  }

  const lessonId = Object.prototype.hasOwnProperty.call(raw, 'lessonId') ? raw.lessonId : undefined;
  if (!isTrackableLessonId(lessonId)) {
    return { ok: false, error: 'Invalid or unavailable lesson identifier.' };
  }

  const completionTier = Object.prototype.hasOwnProperty.call(raw, 'completionTier')
    ? raw.completionTier
    : undefined;
  if (!isLessonCompletionTier(completionTier)) {
    return { ok: false, error: 'Invalid completion tier.' };
  }

  const practiceMode = Object.prototype.hasOwnProperty.call(raw, 'practiceMode')
    ? raw.practiceMode
    : undefined;
  if (!isLessonPracticeMode(practiceMode)) {
    return { ok: false, error: 'Invalid practice mode.' };
  }

  return {
    ok: true,
    data: {
      lessonId,
      completionTier,
      practiceMode,
    },
  };
}
