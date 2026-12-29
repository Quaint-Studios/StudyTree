/**
 * Pure runtime schema validator and loader for Stage 1 Subitizing `lesson.json`.
 */

import rawSubitizingLesson from '@curriculum/mathematics/stage-1/01-subitizing/lesson.json';
import type {
  ManipulativeShape,
  RoundBand,
  StimulusLayoutKind,
  SubitizingCompletionCopySpec,
  SubitizingLessonSpec,
  SubitizingReviewStatus,
  SubitizingRoundSpec,
  SubitizingTaskMode,
  SubitizingTeachSpec,
  SubitizingTimingConfig,
} from '#lib/domain/exercises/subitizing/types.ts';

const VALID_LAYOUTS = new Set<StimulusLayoutKind>([
  'irregular-scatter',
  'canonical-dice',
  'grouped-clusters',
  'five-frame',
  'ten-frame',
  'twin-frame',
]);

const VALID_SHAPES = new Set<ManipulativeShape>(['cushion', 'hex']);
const VALID_STATIC_BANDS = new Set<Exclude<RoundBand, 'remediation'>>([
  'perceptual',
  'conceptual',
  'transfer',
]);
const VALID_REVIEW_STATUSES = new Set<SubitizingReviewStatus>([
  'in-review',
  'human-reviewed',
  'released',
]);
const VALID_TASK_MODES = new Set<SubitizingTaskMode>([
  'keypad',
  'fill-to-target',
  'visual-match',
  'build-other-way',
]);
const VALID_CONSTRUCTIVE_LAYOUTS = new Set<StimulusLayoutKind>(['five-frame', 'ten-frame']);

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const ALLOWED_ROOT_KEYS = new Set([
  'schemaVersion',
  'id',
  'slug',
  'subject',
  'stage',
  'lessonNumber',
  'title',
  'meta',
  'license',
  'reviewStatus',
  'reviewUrl',
  'prerequisites',
  'manipulativePreset',
  'transferPreset',
  'maxRemediationRounds',
  'timing',
  'teach',
  'teachVariants',
  'completion',
  'rounds',
  'provenance',
]);

const ALLOWED_COMPLETION_KEYS = new Set([
  'strongBody',
  'graduateBody',
  'growingBody',
  'trickyFlashBody',
  'trickySteadyBody',
]);

const ALLOWED_TEACH_KEYS = new Set([
  'id',
  'badge',
  'layout',
  'targetCount',
  'referenceParts',
  'parts',
  'shape',
  'step1Caption',
  'caption',
  'step1ButtonLabel',
  'ctaLabel',
]);

const ALLOWED_TIMING_KEYS = new Set([
  'warmupMs',
  'standardMs',
  'briskMs',
  'minFlashMs',
  'maxFlashMs',
]);

const ALLOWED_ROUND_KEYS = new Set([
  'id',
  'layout',
  'targetCount',
  'parts',
  'referenceParts',
  'distractorParts',
  'maxKeys',
  'shape',
  'flashMs',
  'band',
  'taskMode',
  'wholeCount',
  'givenPart',
  'uniformStimulusColor',
  'emptyWellOutline',
  'prompt',
  'correctFeedback',
  'missTitle',
  'missFeedback',
]);

const ALLOWED_PROVENANCE_KEYS = new Set(['authoring', 'rationalePath', 'citationCount']);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function assertAllowedKeys(
  obj: Record<string, unknown>,
  allowed: ReadonlySet<string>,
  context: string,
): void {
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      throw new Error(
        `Invalid subitizing lesson spec: ${context} contains forbidden key "${key}".`,
      );
    }
    if (!allowed.has(key)) {
      throw new Error(`Invalid subitizing lesson spec: ${context} contains unknown key "${key}".`);
    }
  }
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

function assertNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid subitizing lesson spec: "${field}" must be a non-empty string.`);
  }
  if (hasControlChars(value)) {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must not contain control characters.`,
    );
  }
  return value;
}

function assertCleanIdentifier(value: unknown, field: string): string {
  const str = assertNonEmptyString(value, field);
  if (str !== str.trim()) {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must not have leading or trailing whitespace.`,
    );
  }
  return str;
}

function assertHttpsUrl(value: unknown, field: string): string {
  const rawUrl = assertNonEmptyString(value, field);
  if (rawUrl !== rawUrl.trim()) {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must not have leading or trailing whitespace.`,
    );
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid subitizing lesson spec: "${field}" must be a valid https URL.`);
  }
  if (parsed.protocol !== 'https:' || parsed.hostname.length === 0) {
    throw new Error(`Invalid subitizing lesson spec: "${field}" must use the https protocol.`);
  }
  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must not contain embedded credentials.`,
    );
  }
  return rawUrl;
}

function assertSafeRelativePath(value: unknown, field: string): string {
  const path = assertNonEmptyString(value, field);
  if (path !== path.trim()) {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must not have leading or trailing whitespace.`,
    );
  }
  if (
    path.startsWith('/') ||
    path.includes('\\') ||
    path.includes('..') ||
    /^[a-zA-Z]:/.test(path)
  ) {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must be a safe relative path without traversal.`,
    );
  }
  const segments = path.split('/');
  if (segments.some((seg) => seg.length === 0 || seg === '.' || seg === '..')) {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must not contain empty or dot path segments.`,
    );
  }
  return path;
}

function assertIntInRange(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `Invalid subitizing lesson spec: "${field}" must be an integer between ${min} and ${max}.`,
    );
  }
  return value;
}

function parsePartsTuple(raw: unknown, maxPart: number, field: string): readonly [number, number] {
  if (!Array.isArray(raw) || raw.length !== 2) {
    throw new Error(`Invalid subitizing lesson spec: ${field} must be a [partA, partB] tuple.`);
  }
  const partA = assertIntInRange(raw[0], 1, maxPart, `${field}[0]`);
  const partB = assertIntInRange(raw[1], 1, maxPart, `${field}[1]`);
  return [partA, partB] as const;
}

function parseTeachSpec(raw: unknown): SubitizingTeachSpec {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid subitizing lesson spec: teach must be an object.');
  }
  assertAllowedKeys(raw, ALLOWED_TEACH_KEYS, 'teach');

  const id = assertCleanIdentifier(raw.id, 'teach.id');
  const badge = assertNonEmptyString(raw.badge, 'teach.badge');
  const layout = raw.layout as StimulusLayoutKind;
  if (!VALID_LAYOUTS.has(layout)) {
    throw new Error('Invalid subitizing lesson spec: teach.layout is unsupported.');
  }

  const maxAllowedCount = layout === 'five-frame' ? 5 : 10;
  const targetCount = assertIntInRange(raw.targetCount, 2, maxAllowedCount, 'teach.targetCount');

  const maxPart = layout === 'grouped-clusters' ? 6 : 9;
  const parts = parsePartsTuple(raw.parts, maxPart, 'teach.parts');
  if (parts[0] + parts[1] !== targetCount) {
    throw new Error(
      `Invalid subitizing lesson spec: teach.parts sum (${parts[0] + parts[1]}) must equal targetCount (${targetCount}).`,
    );
  }

  let referenceParts: readonly [number, number] | undefined;
  if (layout === 'twin-frame') {
    if (raw.referenceParts === undefined) {
      throw new Error(
        'Invalid subitizing lesson spec: teach.referenceParts is required for twin-frame.',
      );
    }
    referenceParts = parsePartsTuple(raw.referenceParts, 9, 'teach.referenceParts');
    if (referenceParts[0] + referenceParts[1] !== targetCount) {
      throw new Error(
        `Invalid subitizing lesson spec: teach.referenceParts sum (${referenceParts[0] + referenceParts[1]}) must equal targetCount (${targetCount}).`,
      );
    }
  } else if (raw.referenceParts !== undefined) {
    throw new Error(
      'Invalid subitizing lesson spec: teach.referenceParts is only supported for twin-frame.',
    );
  }

  const shape = raw.shape as ManipulativeShape;
  if (!VALID_SHAPES.has(shape)) {
    throw new Error('Invalid subitizing lesson spec: teach.shape is unsupported.');
  }

  return {
    id,
    badge,
    layout,
    targetCount,
    ...(referenceParts !== undefined ? { referenceParts } : {}),
    parts,
    shape,
    step1Caption: assertNonEmptyString(raw.step1Caption, 'teach.step1Caption'),
    caption: assertNonEmptyString(raw.caption, 'teach.caption'),
    step1ButtonLabel: assertNonEmptyString(raw.step1ButtonLabel, 'teach.step1ButtonLabel'),
    ctaLabel: assertNonEmptyString(raw.ctaLabel, 'teach.ctaLabel'),
  };
}

function parseCompletionCopySpec(raw: unknown): SubitizingCompletionCopySpec {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid subitizing lesson spec: completion must be an object.');
  }
  assertAllowedKeys(raw, ALLOWED_COMPLETION_KEYS, 'completion');

  const strongBody = assertNonEmptyString(raw.strongBody, 'completion.strongBody');
  const result: {
    strongBody: string;
    graduateBody?: string;
    growingBody?: string;
    trickyFlashBody?: string;
    trickySteadyBody?: string;
  } = { strongBody };

  if (raw.graduateBody !== undefined) {
    result.graduateBody = assertNonEmptyString(raw.graduateBody, 'completion.graduateBody');
  }
  if (raw.growingBody !== undefined) {
    result.growingBody = assertNonEmptyString(raw.growingBody, 'completion.growingBody');
  }
  if (raw.trickyFlashBody !== undefined) {
    result.trickyFlashBody = assertNonEmptyString(
      raw.trickyFlashBody,
      'completion.trickyFlashBody',
    );
  }
  if (raw.trickySteadyBody !== undefined) {
    result.trickySteadyBody = assertNonEmptyString(
      raw.trickySteadyBody,
      'completion.trickySteadyBody',
    );
  }

  return result;
}

function parseRoundSpec(
  raw: unknown,
  index: number,
  timing: SubitizingTimingConfig,
): SubitizingRoundSpec {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid subitizing lesson spec: rounds[${index}] must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_ROUND_KEYS, `rounds[${index}]`);

  const id = assertCleanIdentifier(raw.id, `rounds[${index}].id`);
  const layout = raw.layout as StimulusLayoutKind;
  if (!VALID_LAYOUTS.has(layout)) {
    throw new Error(`Invalid subitizing lesson spec: rounds[${index}].layout is unsupported.`);
  }

  let taskMode: SubitizingTaskMode | undefined;
  if (raw.taskMode !== undefined) {
    if (
      typeof raw.taskMode !== 'string' ||
      !VALID_TASK_MODES.has(raw.taskMode as SubitizingTaskMode)
    ) {
      throw new Error(`Invalid subitizing lesson spec: rounds[${index}].taskMode is unsupported.`);
    }
    taskMode = raw.taskMode as SubitizingTaskMode;
  }
  const effectiveTaskMode: SubitizingTaskMode = taskMode ?? 'keypad';

  let uniformStimulusColor: boolean | undefined;
  if (raw.uniformStimulusColor !== undefined) {
    if (typeof raw.uniformStimulusColor !== 'boolean') {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].uniformStimulusColor must be a boolean.`,
      );
    }
    uniformStimulusColor = raw.uniformStimulusColor;
  }

  let emptyWellOutline: boolean | undefined;
  if (raw.emptyWellOutline !== undefined) {
    if (typeof raw.emptyWellOutline !== 'boolean') {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].emptyWellOutline must be a boolean.`,
      );
    }
    if (raw.emptyWellOutline && !VALID_CONSTRUCTIVE_LAYOUTS.has(layout)) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].emptyWellOutline is only supported on five-frame or ten-frame.`,
      );
    }
    emptyWellOutline = raw.emptyWellOutline;
  }

  const prompt =
    raw.prompt !== undefined
      ? assertNonEmptyString(raw.prompt, `rounds[${index}].prompt`)
      : undefined;
  const correctFeedback =
    raw.correctFeedback !== undefined
      ? assertNonEmptyString(raw.correctFeedback, `rounds[${index}].correctFeedback`)
      : undefined;
  const missTitle =
    raw.missTitle !== undefined
      ? assertNonEmptyString(raw.missTitle, `rounds[${index}].missTitle`)
      : undefined;
  const missFeedback =
    raw.missFeedback !== undefined
      ? assertNonEmptyString(raw.missFeedback, `rounds[${index}].missFeedback`)
      : undefined;

  const isTwinMode =
    effectiveTaskMode === 'visual-match' || effectiveTaskMode === 'build-other-way';
  const isSteadyInteractive = effectiveTaskMode === 'fill-to-target' || isTwinMode;
  const isConstructive =
    effectiveTaskMode === 'fill-to-target' || effectiveTaskMode === 'build-other-way';

  if (layout === 'twin-frame' && !isTwinMode) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].layout twin-frame requires visual-match or build-other-way taskMode.`,
    );
  }
  if (isTwinMode && layout !== 'twin-frame') {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].layout must be twin-frame for ${effectiveTaskMode}.`,
    );
  }

  const maxAllowedCount = layout === 'five-frame' ? 5 : 10;
  let wholeCount: number | undefined;
  let givenPart: number | undefined;

  if (effectiveTaskMode === 'fill-to-target') {
    if (!VALID_CONSTRUCTIVE_LAYOUTS.has(layout)) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].layout must be five-frame or ten-frame for fill-to-target.`,
      );
    }
    wholeCount = assertIntInRange(
      raw.wholeCount,
      2,
      maxAllowedCount,
      `rounds[${index}].wholeCount`,
    );
    givenPart = assertIntInRange(raw.givenPart, 1, wholeCount - 1, `rounds[${index}].givenPart`);
  } else if (effectiveTaskMode === 'build-other-way') {
    wholeCount = assertIntInRange(
      raw.wholeCount,
      2,
      maxAllowedCount,
      `rounds[${index}].wholeCount`,
    );
    givenPart = assertIntInRange(raw.givenPart, 1, wholeCount - 1, `rounds[${index}].givenPart`);
  } else if (effectiveTaskMode === 'visual-match') {
    wholeCount = assertIntInRange(
      raw.wholeCount,
      2,
      maxAllowedCount,
      `rounds[${index}].wholeCount`,
    );
    if (raw.givenPart !== undefined) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].givenPart is only supported on fill-to-target or build-other-way rounds.`,
      );
    }
  } else {
    if (raw.wholeCount !== undefined) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].wholeCount is only supported on fill-to-target, visual-match, or build-other-way rounds.`,
      );
    }
    if (raw.givenPart !== undefined) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].givenPart is only supported on fill-to-target or build-other-way rounds.`,
      );
    }
  }

  const minAllowedCount =
    layout === 'grouped-clusters' || effectiveTaskMode === 'visual-match' ? 2 : 1;
  const targetCount = assertIntInRange(
    raw.targetCount,
    minAllowedCount,
    maxAllowedCount,
    `rounds[${index}].targetCount`,
  );

  if (
    isConstructive &&
    wholeCount !== undefined &&
    givenPart !== undefined &&
    givenPart + targetCount !== wholeCount
  ) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].givenPart (${givenPart}) + targetCount (${targetCount}) must equal wholeCount (${wholeCount}).`,
    );
  }
  if (
    effectiveTaskMode === 'visual-match' &&
    wholeCount !== undefined &&
    targetCount !== wholeCount
  ) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].targetCount (${targetCount}) must equal wholeCount (${wholeCount}) for visual-match.`,
    );
  }

  const maxKeys = raw.maxKeys;
  if (maxKeys !== 5 && maxKeys !== 10) {
    throw new Error(`Invalid subitizing lesson spec: rounds[${index}].maxKeys must be 5 or 10.`);
  }
  if (targetCount > maxKeys) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].targetCount (${targetCount}) exceeds maxKeys (${maxKeys}).`,
    );
  }
  if (wholeCount !== undefined && wholeCount > maxKeys) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].wholeCount (${wholeCount}) exceeds maxKeys (${maxKeys}).`,
    );
  }

  const shape = raw.shape as ManipulativeShape;
  if (!VALID_SHAPES.has(shape)) {
    throw new Error(`Invalid subitizing lesson spec: rounds[${index}].shape is unsupported.`);
  }

  let flashMs: number;
  if (isSteadyInteractive) {
    if (raw.flashMs !== 0) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].flashMs must be 0 for steady ${effectiveTaskMode} rounds.`,
      );
    }
    flashMs = 0;
  } else {
    flashMs = assertIntInRange(
      raw.flashMs,
      timing.minFlashMs,
      timing.maxFlashMs,
      `rounds[${index}].flashMs`,
    );
  }

  const band = raw.band as Exclude<RoundBand, 'remediation'>;
  if (!VALID_STATIC_BANDS.has(band)) {
    throw new Error(`Invalid subitizing lesson spec: rounds[${index}].band is unsupported.`);
  }

  let parts: readonly [number, number] | undefined;
  if (isTwinMode && raw.parts === undefined) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].parts is required for twin-frame rounds.`,
    );
  }
  if (raw.parts !== undefined) {
    const maxPart = layout === 'grouped-clusters' ? 6 : 9;
    const parsedParts = parsePartsTuple(raw.parts, maxPart, `rounds[${index}].parts`);
    const expectedPartsSum =
      isSteadyInteractive && wholeCount !== undefined ? wholeCount : targetCount;
    if (parsedParts[0] + parsedParts[1] !== expectedPartsSum) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].parts sum (${parsedParts[0] + parsedParts[1]}) must equal ${expectedPartsSum}.`,
      );
    }
    if (
      isConstructive &&
      givenPart !== undefined &&
      (parsedParts[0] !== givenPart || parsedParts[1] !== targetCount)
    ) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].parts must equal [givenPart, targetCount] ([${givenPart}, ${targetCount}]).`,
      );
    }
    parts = parsedParts;
  }

  let referenceParts: readonly [number, number] | undefined;
  if (isTwinMode && wholeCount !== undefined) {
    if (raw.referenceParts === undefined) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].referenceParts is required for twin-frame rounds.`,
      );
    }
    referenceParts = parsePartsTuple(raw.referenceParts, 9, `rounds[${index}].referenceParts`);
    if (referenceParts[0] + referenceParts[1] !== wholeCount) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].referenceParts sum (${referenceParts[0] + referenceParts[1]}) must equal wholeCount (${wholeCount}).`,
      );
    }
  } else if (raw.referenceParts !== undefined) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].referenceParts is only supported on twin-frame rounds.`,
    );
  }

  let distractorParts: readonly [number, number] | undefined;
  if (effectiveTaskMode === 'visual-match' && wholeCount !== undefined) {
    if (raw.distractorParts === undefined) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].distractorParts is required for visual-match rounds.`,
      );
    }
    distractorParts = parsePartsTuple(raw.distractorParts, 9, `rounds[${index}].distractorParts`);
    const distractorTotal = distractorParts[0] + distractorParts[1];
    const frameCapacity = wholeCount <= 5 ? 5 : 10;
    if (distractorTotal > frameCapacity) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].distractorParts sum (${distractorTotal}) exceeds frame capacity (${frameCapacity}).`,
      );
    }
    if (distractorTotal === wholeCount) {
      throw new Error(
        `Invalid subitizing lesson spec: rounds[${index}].distractorParts sum (${distractorTotal}) must not equal wholeCount (${wholeCount}).`,
      );
    }
  } else if (raw.distractorParts !== undefined) {
    throw new Error(
      `Invalid subitizing lesson spec: rounds[${index}].distractorParts is only supported on visual-match rounds.`,
    );
  }

  return {
    id,
    layout,
    targetCount,
    ...(parts !== undefined ? { parts } : {}),
    ...(referenceParts !== undefined ? { referenceParts } : {}),
    ...(distractorParts !== undefined ? { distractorParts } : {}),
    maxKeys,
    shape,
    flashMs,
    band,
    ...(taskMode !== undefined ? { taskMode } : {}),
    ...(wholeCount !== undefined ? { wholeCount } : {}),
    ...(givenPart !== undefined ? { givenPart } : {}),
    ...(uniformStimulusColor !== undefined ? { uniformStimulusColor } : {}),
    ...(emptyWellOutline !== undefined ? { emptyWellOutline } : {}),
    ...(prompt !== undefined ? { prompt } : {}),
    ...(correctFeedback !== undefined ? { correctFeedback } : {}),
    ...(missTitle !== undefined ? { missTitle } : {}),
    ...(missFeedback !== undefined ? { missFeedback } : {}),
  };
}

export function parseSubitizingLessonSpec(raw: unknown): SubitizingLessonSpec {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid subitizing lesson spec: root must be an object.');
  }
  assertAllowedKeys(raw, ALLOWED_ROOT_KEYS, 'root');

  if (raw.schemaVersion !== 1) {
    throw new Error('Invalid subitizing lesson spec: schemaVersion must be 1.');
  }
  if (raw.license !== 'CC-BY-SA-4.0') {
    throw new Error('Invalid subitizing lesson spec: license must be "CC-BY-SA-4.0".');
  }
  if (raw.manipulativePreset !== 'F3' || raw.transferPreset !== 'F5') {
    throw new Error(
      'Invalid subitizing lesson spec: manipulativePreset must be "F3" and transferPreset must be "F5".',
    );
  }

  const id = assertCleanIdentifier(raw.id, 'id');
  const slug = assertCleanIdentifier(raw.slug, 'slug');
  const subject = assertCleanIdentifier(raw.subject, 'subject');

  const reviewStatus = raw.reviewStatus as SubitizingReviewStatus;
  if (!VALID_REVIEW_STATUSES.has(reviewStatus)) {
    throw new Error('Invalid subitizing lesson spec: unsupported reviewStatus.');
  }

  const reviewUrl = assertHttpsUrl(raw.reviewUrl, 'reviewUrl');

  if (!isPlainObject(raw.timing)) {
    throw new Error('Invalid subitizing lesson spec: timing must be an object.');
  }
  assertAllowedKeys(raw.timing, ALLOWED_TIMING_KEYS, 'timing');

  const minFlashMs = assertIntInRange(raw.timing.minFlashMs, 150, 2000, 'timing.minFlashMs');
  const maxFlashMs = assertIntInRange(raw.timing.maxFlashMs, 200, 3000, 'timing.maxFlashMs');
  if (minFlashMs > maxFlashMs) {
    throw new Error('Invalid subitizing lesson spec: timing.minFlashMs exceeds timing.maxFlashMs.');
  }
  const timing: SubitizingTimingConfig = {
    warmupMs: assertIntInRange(raw.timing.warmupMs, minFlashMs, maxFlashMs, 'timing.warmupMs'),
    standardMs: assertIntInRange(
      raw.timing.standardMs,
      minFlashMs,
      maxFlashMs,
      'timing.standardMs',
    ),
    briskMs: assertIntInRange(raw.timing.briskMs, minFlashMs, maxFlashMs, 'timing.briskMs'),
    minFlashMs,
    maxFlashMs,
  };

  if (!Array.isArray(raw.rounds) || raw.rounds.length === 0) {
    throw new Error('Invalid subitizing lesson spec: rounds must be a non-empty array.');
  }
  const rounds = raw.rounds.map((r, i) => parseRoundSpec(r, i, timing));
  const seenRoundIds = new Set<string>();
  for (const round of rounds) {
    if (seenRoundIds.has(round.id)) {
      throw new Error(`Invalid subitizing lesson spec: duplicate round id "${round.id}".`);
    }
    seenRoundIds.add(round.id);
  }

  if (!Array.isArray(raw.prerequisites)) {
    throw new Error('Invalid subitizing lesson spec: prerequisites must be a string array.');
  }
  const seenPrereqs = new Set<string>();
  const prerequisites: string[] = [];
  for (let i = 0; i < raw.prerequisites.length; i += 1) {
    const prereqId = assertCleanIdentifier(raw.prerequisites[i], `prerequisites[${i}]`);
    if (prereqId === id) {
      throw new Error(
        `Invalid subitizing lesson spec: prerequisites must not self-reference "${id}".`,
      );
    }
    if (seenPrereqs.has(prereqId)) {
      throw new Error(`Invalid subitizing lesson spec: duplicate prerequisite id "${prereqId}".`);
    }
    seenPrereqs.add(prereqId);
    prerequisites.push(prereqId);
  }

  if (!isPlainObject(raw.provenance)) {
    throw new Error('Invalid subitizing lesson spec: provenance must be an object.');
  }
  assertAllowedKeys(raw.provenance, ALLOWED_PROVENANCE_KEYS, 'provenance');
  if (raw.provenance.authoring !== 'original-authoring') {
    throw new Error(
      'Invalid subitizing lesson spec: provenance.authoring must be original-authoring.',
    );
  }

  const teach = raw.teach !== undefined ? parseTeachSpec(raw.teach) : undefined;
  let teachVariants: readonly SubitizingTeachSpec[] | undefined;
  if (raw.teachVariants !== undefined) {
    if (!Array.isArray(raw.teachVariants) || raw.teachVariants.length === 0) {
      throw new Error('Invalid subitizing lesson spec: teachVariants must be a non-empty array.');
    }
    const parsedVariants: SubitizingTeachSpec[] = [];
    const seenVariantIds = new Set<string>(teach ? [teach.id] : []);
    const seenVariantLayouts = new Set<StimulusLayoutKind>();
    for (const rawVariant of raw.teachVariants) {
      const variant = parseTeachSpec(rawVariant);
      if (seenVariantIds.has(variant.id)) {
        throw new Error(
          `Invalid subitizing lesson spec: duplicate teach variant id "${variant.id}".`,
        );
      }
      if (seenVariantLayouts.has(variant.layout)) {
        throw new Error(
          `Invalid subitizing lesson spec: duplicate teach variant layout "${variant.layout}".`,
        );
      }
      seenVariantIds.add(variant.id);
      seenVariantLayouts.add(variant.layout);
      parsedVariants.push(variant);
    }
    teachVariants = parsedVariants;
  }
  const completion =
    raw.completion !== undefined ? parseCompletionCopySpec(raw.completion) : undefined;

  const baseSpec: SubitizingLessonSpec = {
    schemaVersion: 1,
    id,
    slug,
    subject,
    stage: assertIntInRange(raw.stage, 1, 6, 'stage'),
    lessonNumber: assertIntInRange(raw.lessonNumber, 1, 99, 'lessonNumber'),
    title: assertNonEmptyString(raw.title, 'title'),
    meta: assertNonEmptyString(raw.meta, 'meta'),
    license: 'CC-BY-SA-4.0',
    reviewStatus,
    reviewUrl,
    prerequisites,
    manipulativePreset: 'F3',
    transferPreset: 'F5',
    maxRemediationRounds: assertIntInRange(raw.maxRemediationRounds, 0, 4, 'maxRemediationRounds'),
    timing,
    rounds,
    provenance: {
      authoring: 'original-authoring',
      rationalePath: assertSafeRelativePath(
        raw.provenance.rationalePath,
        'provenance.rationalePath',
      ),
      citationCount: assertIntInRange(
        raw.provenance.citationCount,
        1,
        200,
        'provenance.citationCount',
      ),
    },
  };

  return {
    ...baseSpec,
    ...(teach !== undefined ? { teach } : {}),
    ...(teachVariants !== undefined ? { teachVariants } : {}),
    ...(completion !== undefined ? { completion } : {}),
  };
}

export const SUBITIZING_DEFAULT_SPEC: SubitizingLessonSpec =
  parseSubitizingLessonSpec(rawSubitizingLesson);

export type SubitizingSpecId =
  | 'flash-and-five-frames'
  | 'seeing-five-as-parts'
  | 'building-six-to-ten-ten-frame'
  | 'parts-that-make-the-same-whole';

const SUBITIZING_SPEC_LOADERS: Readonly<Record<SubitizingSpecId, () => Promise<unknown>>> = {
  'flash-and-five-frames': () =>
    import('@curriculum/mathematics/stage-1/01-subitizing/lesson.json'),
  'seeing-five-as-parts': () =>
    import('@curriculum/mathematics/stage-1/01-subitizing/u2-l1-seeing-five-as-parts.json'),
  'building-six-to-ten-ten-frame': () =>
    import('@curriculum/mathematics/stage-1/01-subitizing/u2-l2-building-six-to-ten-ten-frame.json'),
  'parts-that-make-the-same-whole': () =>
    import('@curriculum/mathematics/stage-1/01-subitizing/u4-l1-parts-that-make-the-same-whole.json'),
};

const SUBITIZING_SPEC_ALIASES: Readonly<Record<string, SubitizingSpecId>> = Object.freeze({
  'math-s1-01-subitizing': 'flash-and-five-frames',
  'math-s1-01-u2-seeing-five-as-parts': 'seeing-five-as-parts',
  'math-s1-01-u2-building-six-to-ten-ten-frame': 'building-six-to-ten-ten-frame',
  'math-s1-01-u4-parts-that-make-the-same-whole': 'parts-that-make-the-same-whole',
});

const validatedSpecCache = new Map<SubitizingSpecId, SubitizingLessonSpec>();

function resolveSubitizingSpecId(value: string | undefined): SubitizingSpecId | null {
  if (typeof value !== 'string') {
    return null;
  }
  if (Object.hasOwn(SUBITIZING_SPEC_LOADERS, value)) {
    return value as SubitizingSpecId;
  }
  if (Object.hasOwn(SUBITIZING_SPEC_ALIASES, value)) {
    return SUBITIZING_SPEC_ALIASES[value];
  }
  return null;
}

/**
 * Returns true when `value` is a registered own-property subitizing spec identifier.
 */
export function isSubitizingSpecId(value: string | undefined): value is SubitizingSpecId {
  return typeof value === 'string' && Object.hasOwn(SUBITIZING_SPEC_LOADERS, value);
}

/**
 * Lazily imports, validates, and caches a subitizing lesson spec by allowlisted slug or canonical lesson ID.
 * Fails closed to null for missing, unknown, traversal, or prototype-chain keys.
 */
export async function loadSubitizingLessonSpec(
  specId?: string,
): Promise<SubitizingLessonSpec | null> {
  const resolvedId = resolveSubitizingSpecId(specId);
  if (!resolvedId) {
    return null;
  }

  const cached = validatedSpecCache.get(resolvedId);
  if (cached) {
    return cached;
  }

  const mod = await SUBITIZING_SPEC_LOADERS[resolvedId]();
  const raw =
    typeof mod === 'object' && mod !== null && 'default' in mod && mod.default !== undefined
      ? mod.default
      : mod;
  const validated = parseSubitizingLessonSpec(raw);
  validatedSpecCache.set(resolvedId, validated);
  return validated;
}
