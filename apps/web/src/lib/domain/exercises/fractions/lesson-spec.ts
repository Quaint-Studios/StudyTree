/**
 * Pure runtime schema validator, SSR KaTeX key collector, and lazy spec loader
 * for Stage 2 Fractions interactive lessons.
 *
 * Enforces strict plain-object allowlists, prototype-pollution guards, numeric
 * solvability bounds, learner-copy cleanliness, and canonical LaTeX generation
 * without any arbitrary raw LaTeX pass-through or top-level await.
 */

import type {
  BrokenClaimPuzzleSpec,
  DuelCompareProofStyle,
  DuelComparePuzzleSpec,
  EquivBarMode,
  EquivBarPuzzleSpec,
  FeedbackCopy,
  FeedbackTemplateCopy,
  FractionChoiceOption,
  FractionPair,
  FractionsCompletionCopySpec,
  FractionsDiagnosticCode,
  FractionsDualCue,
  FractionsLessonSpec,
  FractionsPuzzleKind,
  FractionsPuzzleSpec,
  FractionsReviewStatus,
  FractionsSpecId,
  FractionsTone,
  MultiSelectEquivPuzzleSpec,
  MultiSelectFractionOption,
  MysteryBarPuzzleSpec,
  NumberLineMode,
  OpenConstraintPuzzleSpec,
  OrderFractionTile,
  OrderThreePuzzleSpec,
  TickMistakePuzzleSpec,
  TonedFractionPair,
  VeiledCompareProofMode,
  VeiledComparePuzzleSpec,
} from '#lib/domain/exercises/fractions/types.ts';

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const VALID_REVIEW_STATUSES: ReadonlySet<FractionsReviewStatus> = new Set([
  'in-review',
  'human-reviewed',
  'released',
]);

const VALID_DIAGNOSTICS: ReadonlySet<FractionsDiagnosticCode> = new Set([
  'whole-number-bias',
  'unequal-partition',
  'endpoint-counting-on-number-line',
  'numerator-only-comparison',
]);

const VALID_TONES: ReadonlySet<FractionsTone> = new Set(['leaf', 'sky', 'amber']);

const VALID_VEILED_PROOF_MODES: ReadonlySet<VeiledCompareProofMode> = new Set([
  'slide-double-eighth',
  'compare-edges',
]);

const VALID_DUEL_PROOF_STYLES: ReadonlySet<DuelCompareProofStyle> = new Set([
  'half-landmark',
  'residual-to-one',
  'equal-half-lock',
]);

const VALID_NUMBER_LINE_MODES: ReadonlySet<NumberLineMode> = new Set([
  'half-warmup',
  'three-fourths',
  'two-fifths',
  'five-fourths',
  'three-halves',
]);

const VALID_EQUIV_MODES: ReadonlySet<EquivBarMode> = new Set([
  'exact-fourths',
  'forbidden-thirds',
  'forbidden-thirds-one',
  'simplify-eighths',
  'simplify-sixths',
]);

const VALID_PUZZLE_KINDS: ReadonlySet<FractionsPuzzleKind> = new Set([
  'veiled-compare',
  'broken-claim',
  'mystery-bar',
  'open-constraint',
  'tick-mistake',
  'number-line',
  'equiv-bar',
  'multi-select-equiv',
  'duel-compare',
  'order-three',
]);

const ALLOWED_ROOT_KEYS: ReadonlySet<string> = new Set([
  'schemaVersion',
  'id',
  'slug',
  'subject',
  'stage',
  'unitNumber',
  'lessonNumber',
  'title',
  'mobileTitle',
  'meta',
  'license',
  'reviewStatus',
  'prerequisites',
  'isCourseFinale',
  'dualCue',
  'completion',
  'puzzles',
]);

const ALLOWED_DUAL_CUE_KEYS: ReadonlySet<string> = new Set(['a', 'b']);

const ALLOWED_COMPLETION_KEYS: ReadonlySet<string> = new Set([
  'strongTitle',
  'strongKicker',
  'strongBody',
  'growingTitle',
  'growingKicker',
  'growingBody',
  'trickyTitle',
  'trickyBody',
  'courseCompleteTitle',
  'courseCompleteKicker',
]);

const ALLOWED_FEEDBACK_KEYS: ReadonlySet<string> = new Set(['title', 'body']);
const ALLOWED_TEMPLATE_FEEDBACK_KEYS: ReadonlySet<string> = new Set(['title', 'bodyTemplate']);
const ALLOWED_FRACTION_PAIR_KEYS: ReadonlySet<string> = new Set(['num', 'den']);
const ALLOWED_TONED_PAIR_KEYS: ReadonlySet<string> = new Set(['num', 'den', 'tone']);
const ALLOWED_CHOICE_KEYS: ReadonlySet<string> = new Set(['value', 'label']);
const ALLOWED_MULTI_OPTION_KEYS: ReadonlySet<string> = new Set(['id', 'num', 'den', 'isHalf']);
const ALLOWED_ORDER_TILE_KEYS: ReadonlySet<string> = new Set(['id', 'num', 'den', 'tone']);

const ALLOWED_VEILED_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'top',
  'bot',
  'proofMode',
  'winnerPct',
  'proofPill',
  'choices',
  'correctValue',
  'katexKeys',
  'hit',
  'miss1',
  'miss2',
]);

const ALLOWED_BROKEN_CLAIM_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'context',
  'prompt',
  'pieces',
  'referenceLabel',
  'stackLabel',
  'choices',
  'correctValue',
  'katexKeys',
  'hit',
  'miss',
]);

const ALLOWED_MYSTERY_BAR_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'cutOptions',
  'lockedCuts',
  'targetNum',
  'targetDen',
  'katexKeys',
  'hitExact',
  'hitEquivalent',
  'missShort',
  'missLong',
  'missReveal',
]);

const ALLOWED_OPEN_CONSTRAINT_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'cutOptions',
  'lockedCuts',
  'upperNum',
  'upperDen',
  'lowerNum',
  'lowerDen',
  'katexKeys',
  'hit',
  'missNotUnit',
  'missTooBig',
  'missTooSmall',
  'missReveal',
]);

const ALLOWED_TICK_MISTAKE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'context',
  'prompt',
  'interiorTicks',
  'pinFraction',
  'trueFraction',
  'choices',
  'correctValue',
  'katexKeys',
  'hit',
  'miss',
]);

const ALLOWED_NUMBER_LINE_BASE_KEYS = [
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'maxVal',
  'endpoints',
  'targetVal',
  'tolerance',
  'targetNum',
  'targetDen',
  'nlMode',
  'katexKeys',
  'hit',
  'missReveal',
] as const;

const ALLOWED_NL_KEYS_BY_MODE: Readonly<Record<NumberLineMode, ReadonlySet<string>>> = {
  'half-warmup': new Set([...ALLOWED_NUMBER_LINE_BASE_KEYS, 'missLeft', 'missRight']),
  'three-fourths': new Set([
    ...ALLOWED_NUMBER_LINE_BASE_KEYS,
    'missBelowHalf',
    'missBetweenHalfTarget',
    'missAboveTarget',
  ]),
  'two-fifths': new Set([
    ...ALLOWED_NUMBER_LINE_BASE_KEYS,
    'missAboveHalf',
    'missCloseToHalf',
    'missTooFarLeft',
  ]),
  'five-fourths': new Set([
    ...ALLOWED_NUMBER_LINE_BASE_KEYS,
    'missAtOrBelowOne',
    'missJustPastOne',
    'missTooFarPastOne',
  ]),
  'three-halves': new Set([
    ...ALLOWED_NUMBER_LINE_BASE_KEYS,
    'missAtOrBelowOne',
    'missTooCloseOne',
    'missTooCloseTwo',
  ]),
};

const ALLOWED_EQUIV_BASE_KEYS = [
  'id',
  'kind',
  'mode',
  'diagnosticTag',
  'prompt',
  'cutOptions',
  'lockedCuts',
  'refNum',
  'refDen',
  'katexKeys',
  'hit',
  'missReveal',
] as const;

const ALLOWED_EQUIV_KEYS_BY_MODE: Readonly<Record<EquivBarMode, ReadonlySet<string>>> = {
  'exact-fourths': new Set([...ALLOWED_EQUIV_BASE_KEYS, 'exactDen', 'missWrongCuts', 'missShade']),
  'forbidden-thirds': new Set([...ALLOWED_EQUIV_BASE_KEYS, 'missShort', 'missLong']),
  'forbidden-thirds-one': new Set([...ALLOWED_EQUIV_BASE_KEYS, 'missShort', 'missLong']),
  'simplify-eighths': new Set([...ALLOWED_EQUIV_BASE_KEYS, 'missShort', 'missLong']),
  'simplify-sixths': new Set([...ALLOWED_EQUIV_BASE_KEYS, 'missShort', 'missLong']),
};

const ALLOWED_MULTI_SELECT_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'options',
  'katexKeys',
  'hit',
  'miss1Missing',
  'miss1Wrong',
  'miss2',
]);

const ALLOWED_DUEL_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'proofStyle',
  'diagnosticTag',
  'prompt',
  'left',
  'right',
  'choices',
  'correctValue',
  'katexKeys',
  'hit',
  'miss1',
  'miss2',
]);

const ALLOWED_ORDER_THREE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'tiles',
  'correctOrder',
  'katexKeys',
  'hit',
  'miss1',
  'miss2',
]);

const SAFE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CANONICAL_INTEGER_KEY_PATTERN = /^[0-2]$/;
const CANONICAL_FRACTION_KEY_PATTERN = /^(0|[1-9]\d*)\/([1-9]\d*)$/;
const RAW_HTML_ENTITY_PATTERN = /&(?:[a-zA-Z][a-zA-Z0-9]+|#\d+|#x[0-9a-fA-F]+);/;
const FORBIDDEN_COPY_CHAR_CODES: ReadonlySet<number> = new Set([
  0x201c, 0x201d, 0x2018, 0x2019, 0x2013, 0x2014, 0x2022, 0x2026, 0x00a0, 0x200b, 0x200c, 0x200d,
  0xfeff,
]);

function hasForbiddenCopyUnicode(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    if (FORBIDDEN_COPY_CHAR_CODES.has(value.charCodeAt(i))) {
      return true;
    }
  }
  return false;
}

export const REGISTERED_FRACTIONS_SPEC_IDS: readonly FractionsSpecId[] = Object.freeze([
  'more-cuts-make-smaller-pieces',
  'fractions-on-the-number-line',
  'same-size-different-cuts',
  'benchmark-comparing',
]);

const REGISTERED_SPEC_ID_SET: ReadonlySet<string> = new Set(REGISTERED_FRACTIONS_SPEC_IDS);

const FRACTIONS_SPEC_ALIASES: Readonly<Record<string, FractionsSpecId>> = Object.freeze({
  'math-s2-09-u1-more-cuts-make-smaller-pieces': 'more-cuts-make-smaller-pieces',
  'math-s2-09-u1-fractions-on-the-number-line': 'fractions-on-the-number-line',
  'math-s2-09-u2-same-size-different-cuts': 'same-size-different-cuts',
  'math-s2-09-u2-benchmark-comparing': 'benchmark-comparing',
});

export type FractionsSpecLoaderMap = Partial<Record<FractionsSpecId, () => Promise<unknown>>>;

const DEFAULT_FRACTIONS_SPEC_LOADERS: FractionsSpecLoaderMap = Object.freeze({
  'more-cuts-make-smaller-pieces': () =>
    import('@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u1-l1-more-cuts-make-smaller-pieces.json'),
  'fractions-on-the-number-line': () =>
    import('@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u1-l2-fractions-on-the-number-line.json'),
  'same-size-different-cuts': () =>
    import('@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u2-l1-same-size-different-cuts.json'),
  'benchmark-comparing': () =>
    import('@curriculum/mathematics/stage-2/09-fractions-decimals-percentages/u2-l2-benchmark-comparing.json'),
});
const defaultSpecCache = new Map<FractionsSpecId, FractionsLessonSpec>();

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
  if (Object.getOwnPropertySymbols(obj).length > 0) {
    throw new Error(`Invalid fractions lesson spec: ${context} contains symbol keys.`);
  }
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      throw new Error(`Invalid fractions lesson spec: ${context} contains forbidden key "${key}".`);
    }
    if (!allowed.has(key)) {
      throw new Error(`Invalid fractions lesson spec: ${context} contains unknown key "${key}".`);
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
    throw new Error(`Invalid fractions lesson spec: "${field}" must be a non-empty string.`);
  }
  if (hasControlChars(value)) {
    throw new Error(
      `Invalid fractions lesson spec: "${field}" must not contain control characters.`,
    );
  }
  return value;
}

function assertLearnerCopyString(value: unknown, field: string): string {
  const text = assertNonEmptyString(value, field);
  if (text.includes(' -- ') || text.includes(' -> ')) {
    throw new Error(
      `Invalid fractions lesson spec: "${field}" must not contain ASCII dash or arrow stand-ins.`,
    );
  }
  if (RAW_HTML_ENTITY_PATTERN.test(text)) {
    throw new Error(
      `Invalid fractions lesson spec: "${field}" must not contain raw HTML entities.`,
    );
  }
  if (hasForbiddenCopyUnicode(text)) {
    throw new Error(`Invalid fractions lesson spec: "${field}" must use plain ASCII punctuation.`);
  }
  return text;
}

function assertCleanIdentifier(value: unknown, field: string): string {
  const str = assertNonEmptyString(value, field);
  if (str !== str.trim()) {
    throw new Error(
      `Invalid fractions lesson spec: "${field}" must not have leading or trailing whitespace.`,
    );
  }
  if (FORBIDDEN_OBJECT_KEYS.has(str)) {
    throw new Error(`Invalid fractions lesson spec: "${field}" uses a forbidden identifier.`);
  }
  return str;
}

function assertIntInRange(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `Invalid fractions lesson spec: "${field}" must be an integer between ${min} and ${max}.`,
    );
  }
  return value;
}

function assertFiniteNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Invalid fractions lesson spec: "${field}" must be a finite number.`);
  }
  return value;
}

function parseFeedbackCopy(raw: unknown, field: string): FeedbackCopy {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid fractions lesson spec: ${field} must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_FEEDBACK_KEYS, field);
  return {
    title: assertLearnerCopyString(raw.title, `${field}.title`),
    body: assertLearnerCopyString(raw.body, `${field}.body`),
  };
}

function parseFeedbackTemplateCopy(
  raw: unknown,
  field: string,
  requiredTokens: readonly string[],
): FeedbackTemplateCopy {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid fractions lesson spec: ${field} must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_TEMPLATE_FEEDBACK_KEYS, field);
  const title = assertLearnerCopyString(raw.title, `${field}.title`);
  const bodyTemplate = assertLearnerCopyString(raw.bodyTemplate, `${field}.bodyTemplate`);
  for (const token of requiredTokens) {
    if (!bodyTemplate.includes(token)) {
      throw new Error(
        `Invalid fractions lesson spec: ${field}.bodyTemplate must include "${token}".`,
      );
    }
  }
  return { title, bodyTemplate };
}

function parseFractionPair(raw: unknown, field: string, allowEqualOne = false): FractionPair {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid fractions lesson spec: ${field} must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_FRACTION_PAIR_KEYS, field);
  const den = assertIntInRange(raw.den, 2, 12, `${field}.den`);
  const maxNum = allowEqualOne ? den : den - 1;
  const num = assertIntInRange(raw.num, 1, maxNum, `${field}.num`);
  return { num, den };
}

function parseTonedFractionPair(raw: unknown, field: string): TonedFractionPair {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid fractions lesson spec: ${field} must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_TONED_PAIR_KEYS, field);
  const den = assertIntInRange(raw.den, 2, 12, `${field}.den`);
  const num = assertIntInRange(raw.num, 1, den - 1, `${field}.num`);
  if (typeof raw.tone !== 'string' || !VALID_TONES.has(raw.tone as FractionsTone)) {
    throw new Error(`Invalid fractions lesson spec: ${field}.tone is unsupported.`);
  }
  return { num, den, tone: raw.tone as FractionsTone };
}

function parseChoices(
  raw: unknown,
  expectedLength: 2 | 3,
  correctValueRaw: unknown,
  field: string,
): { readonly choices: readonly FractionChoiceOption[]; readonly correctValue: string } {
  if (!Array.isArray(raw) || raw.length !== expectedLength) {
    throw new Error(
      `Invalid fractions lesson spec: ${field} must be an array of ${expectedLength} choices.`,
    );
  }
  const seenValues = new Set<string>();
  const choices: FractionChoiceOption[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    const itemField = `${field}[${i}]`;
    if (!isPlainObject(item)) {
      throw new Error(`Invalid fractions lesson spec: ${itemField} must be an object.`);
    }
    assertAllowedKeys(item, ALLOWED_CHOICE_KEYS, itemField);
    const value = assertCleanIdentifier(item.value, `${itemField}.value`);
    const label = assertLearnerCopyString(item.label, `${itemField}.label`);
    if (seenValues.has(value)) {
      throw new Error(`Invalid fractions lesson spec: duplicate choice value "${value}".`);
    }
    seenValues.add(value);
    choices.push({ value, label });
  }
  const correctValue = assertCleanIdentifier(correctValueRaw, `${field}.correctValue`);
  if (!seenValues.has(correctValue)) {
    throw new Error(
      `Invalid fractions lesson spec: correctValue "${correctValue}" is not listed in ${field}.`,
    );
  }
  return { choices, correctValue };
}

function parseCutPickerConfig(
  rawCutOptions: unknown,
  rawLockedCuts: unknown,
  field: string,
): { readonly cutOptions: readonly number[]; readonly lockedCuts: readonly number[] } {
  if (!Array.isArray(rawCutOptions) || rawCutOptions.length === 0) {
    throw new Error(
      `Invalid fractions lesson spec: ${field}.cutOptions must be a non-empty array.`,
    );
  }
  const cutSet = new Set<number>();
  const cutOptions: number[] = [];
  for (let i = 0; i < rawCutOptions.length; i += 1) {
    const cut = assertIntInRange(rawCutOptions[i], 2, 12, `${field}.cutOptions[${i}]`);
    if (cutSet.has(cut)) {
      throw new Error(
        `Invalid fractions lesson spec: ${field}.cutOptions contains duplicate ${cut}.`,
      );
    }
    cutSet.add(cut);
    cutOptions.push(cut);
  }

  if (!Array.isArray(rawLockedCuts)) {
    throw new Error(`Invalid fractions lesson spec: ${field}.lockedCuts must be an array.`);
  }
  const lockedSet = new Set<number>();
  const lockedCuts: number[] = [];
  for (let i = 0; i < rawLockedCuts.length; i += 1) {
    const locked = assertIntInRange(rawLockedCuts[i], 2, 12, `${field}.lockedCuts[${i}]`);
    if (!cutSet.has(locked)) {
      throw new Error(
        `Invalid fractions lesson spec: ${field}.lockedCuts value ${locked} must exist in cutOptions.`,
      );
    }
    if (lockedSet.has(locked)) {
      throw new Error(
        `Invalid fractions lesson spec: ${field}.lockedCuts contains duplicate ${locked}.`,
      );
    }
    lockedSet.add(locked);
    lockedCuts.push(locked);
  }
  if (lockedCuts.length >= cutOptions.length) {
    throw new Error(
      `Invalid fractions lesson spec: ${field}.lockedCuts must leave at least one unlocked cut.`,
    );
  }
  return { cutOptions, lockedCuts };
}

/**
 * Maps an allowlisted fraction or small whole-number key into canonical LaTeX.
 * Rejects arbitrary raw LaTeX strings, control characters, and out-of-bounds values.
 */
export function formatCanonicalFractionLatex(key: string): string {
  if (typeof key !== 'string' || key.length === 0 || hasControlChars(key)) {
    throw new Error('Invalid fraction LaTeX key: key must be a non-empty safe string.');
  }
  if (CANONICAL_INTEGER_KEY_PATTERN.test(key)) {
    return key;
  }
  const match = CANONICAL_FRACTION_KEY_PATTERN.exec(key);
  if (!match) {
    throw new Error(`Invalid fraction LaTeX key: "${key}" is not an allowlisted fraction key.`);
  }
  const num = Number(match[1]);
  const den = Number(match[2]);
  if (
    !Number.isInteger(num) ||
    !Number.isInteger(den) ||
    num < 0 ||
    num > 24 ||
    den < 1 ||
    den > 12
  ) {
    throw new Error(`Invalid fraction LaTeX key: "${key}" exceeds allowed numeric bounds.`);
  }
  return `\\frac{${num}}{${den}}`;
}

const NUMBER_WORDS: Readonly<Record<number, string>> = Object.freeze({
  0: 'zero',
  1: 'one',
  2: 'two',
  3: 'three',
  4: 'four',
  5: 'five',
  6: 'six',
  7: 'seven',
  8: 'eight',
  9: 'nine',
  10: 'ten',
  11: 'eleven',
  12: 'twelve',
  13: 'thirteen',
  14: 'fourteen',
  15: 'fifteen',
  16: 'sixteen',
  17: 'seventeen',
  18: 'eighteen',
  19: 'nineteen',
  20: 'twenty',
  21: 'twenty-one',
  22: 'twenty-two',
  23: 'twenty-three',
  24: 'twenty-four',
});

const DENOMINATOR_SINGULAR: Readonly<Record<number, string>> = Object.freeze({
  1: 'whole',
  2: 'half',
  3: 'third',
  4: 'fourth',
  5: 'fifth',
  6: 'sixth',
  7: 'seventh',
  8: 'eighth',
  9: 'ninth',
  10: 'tenth',
  11: 'eleventh',
  12: 'twelfth',
});

const DENOMINATOR_PLURAL: Readonly<Record<number, string>> = Object.freeze({
  1: 'wholes',
  2: 'halves',
  3: 'thirds',
  4: 'fourths',
  5: 'fifths',
  6: 'sixths',
  7: 'sevenths',
  8: 'eighths',
  9: 'ninths',
  10: 'tenths',
  11: 'elevenths',
  12: 'twelfths',
});

/**
 * Generates plain-English spoken labels for allowlisted fraction keys (e.g. "1/4" -> "one fourth").
 */
export function formatFractionSpokenLabel(key: string): string {
  formatCanonicalFractionLatex(key);
  if (CANONICAL_INTEGER_KEY_PATTERN.test(key)) {
    const val = Number(key);
    return NUMBER_WORDS[val] ?? key;
  }
  const [rawNum, rawDen] = key.split('/');
  const num = Number(rawNum);
  const den = Number(rawDen);
  const numWord = NUMBER_WORDS[num] ?? String(num);
  const denWord = num === 1 ? DENOMINATOR_SINGULAR[den] : DENOMINATOR_PLURAL[den];
  return `${numWord} ${denWord ?? `over ${den}`}`;
}

function parseKatexKeys(raw: unknown, field: string): readonly string[] {
  if (!Array.isArray(raw)) {
    throw new Error(`Invalid fractions lesson spec: ${field} must be an array.`);
  }
  const keys: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const key = assertCleanIdentifier(raw[i], `${field}[${i}]`);
    formatCanonicalFractionLatex(key);
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  return keys;
}

function parsePuzzleSpec(raw: unknown, index: number): FractionsPuzzleSpec {
  const field = `puzzles[${index}]`;
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid fractions lesson spec: ${field} must be an object.`);
  }

  const kind = raw.kind as FractionsPuzzleKind;
  if (typeof kind !== 'string' || !VALID_PUZZLE_KINDS.has(kind)) {
    throw new Error(`Invalid fractions lesson spec: ${field}.kind is unsupported.`);
  }

  const id = assertCleanIdentifier(raw.id, `${field}.id`);
  const diagnosticTag = raw.diagnosticTag as FractionsDiagnosticCode;
  if (typeof diagnosticTag !== 'string' || !VALID_DIAGNOSTICS.has(diagnosticTag)) {
    throw new Error(`Invalid fractions lesson spec: ${field}.diagnosticTag is unsupported.`);
  }
  const prompt = assertLearnerCopyString(raw.prompt, `${field}.prompt`);
  const katexKeys = parseKatexKeys(raw.katexKeys, `${field}.katexKeys`);

  switch (kind) {
    case 'veiled-compare': {
      assertAllowedKeys(raw, ALLOWED_VEILED_KEYS, field);
      const top = parseFractionPair(raw.top, `${field}.top`);
      const bot = parseFractionPair(raw.bot, `${field}.bot`);
      const proofMode = raw.proofMode as VeiledCompareProofMode;
      if (typeof proofMode !== 'string' || !VALID_VEILED_PROOF_MODES.has(proofMode)) {
        throw new Error(`Invalid fractions lesson spec: ${field}.proofMode is unsupported.`);
      }
      let winnerPct: number | undefined;
      if (raw.winnerPct !== undefined) {
        winnerPct = assertFiniteNumber(raw.winnerPct, `${field}.winnerPct`);
        if (winnerPct <= 0 || winnerPct > 100) {
          throw new Error(`Invalid fractions lesson spec: ${field}.winnerPct must be in (0, 100].`);
        }
      }
      const proofPill = assertLearnerCopyString(raw.proofPill, `${field}.proofPill`);
      const { choices, correctValue } = parseChoices(
        raw.choices,
        3,
        raw.correctValue,
        `${field}.choices`,
      );
      const result: VeiledComparePuzzleSpec = {
        id,
        kind: 'veiled-compare',
        diagnosticTag,
        prompt,
        top,
        bot,
        proofMode,
        ...(winnerPct !== undefined ? { winnerPct } : {}),
        proofPill,
        choices: choices as readonly [
          FractionChoiceOption,
          FractionChoiceOption,
          FractionChoiceOption,
        ],
        correctValue,
        katexKeys,
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1: parseFeedbackCopy(raw.miss1, `${field}.miss1`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'broken-claim': {
      assertAllowedKeys(raw, ALLOWED_BROKEN_CLAIM_KEYS, field);
      const context = assertLearnerCopyString(raw.context, `${field}.context`);
      if (!Array.isArray(raw.pieces) || raw.pieces.length !== 4) {
        throw new Error(`Invalid fractions lesson spec: ${field}.pieces must have length 4.`);
      }
      const pieces = raw.pieces.map((p, i) =>
        assertIntInRange(p, 1, 97, `${field}.pieces[${i}]`),
      ) as [number, number, number, number];
      const total = pieces[0] + pieces[1] + pieces[2] + pieces[3];
      if (total !== 100) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.pieces must sum to 100 (got ${total}).`,
        );
      }
      if (pieces.every((w) => w === 25)) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.pieces must depict unequal pieces.`,
        );
      }
      const referenceLabel = assertLearnerCopyString(raw.referenceLabel, `${field}.referenceLabel`);
      const stackLabel = assertLearnerCopyString(raw.stackLabel, `${field}.stackLabel`);
      const { choices, correctValue } = parseChoices(
        raw.choices,
        2,
        raw.correctValue,
        `${field}.choices`,
      );
      const result: BrokenClaimPuzzleSpec = {
        id,
        kind: 'broken-claim',
        diagnosticTag,
        context,
        prompt,
        pieces,
        referenceLabel,
        stackLabel,
        choices: choices as readonly [FractionChoiceOption, FractionChoiceOption],
        correctValue,
        katexKeys,
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss: parseFeedbackCopy(raw.miss, `${field}.miss`),
      };
      return result;
    }

    case 'mystery-bar': {
      assertAllowedKeys(raw, ALLOWED_MYSTERY_BAR_KEYS, field);
      const { cutOptions, lockedCuts } = parseCutPickerConfig(
        raw.cutOptions,
        raw.lockedCuts,
        field,
      );
      const targetDen = assertIntInRange(raw.targetDen, 2, 12, `${field}.targetDen`);
      const targetNum = assertIntInRange(raw.targetNum, 1, targetDen - 1, `${field}.targetNum`);
      const unlocked = cutOptions.filter((c) => !lockedCuts.includes(c));
      const solvable = unlocked.some((c) => (targetNum * c) % targetDen === 0);
      if (!solvable) {
        throw new Error(
          `Invalid fractions lesson spec: ${field} has no unlocked cut option equivalent to ${targetNum}/${targetDen}.`,
        );
      }
      const missReveal =
        raw.missReveal !== undefined
          ? parseFeedbackCopy(raw.missReveal, `${field}.missReveal`)
          : undefined;
      const result: MysteryBarPuzzleSpec = {
        id,
        kind: 'mystery-bar',
        diagnosticTag,
        prompt,
        cutOptions,
        lockedCuts,
        targetNum,
        targetDen,
        katexKeys,
        hitExact: parseFeedbackCopy(raw.hitExact, `${field}.hitExact`),
        hitEquivalent: parseFeedbackTemplateCopy(raw.hitEquivalent, `${field}.hitEquivalent`, [
          '{shaded}',
          '{cuts}',
        ]),
        missShort: parseFeedbackCopy(raw.missShort, `${field}.missShort`),
        missLong: parseFeedbackCopy(raw.missLong, `${field}.missLong`),
        ...(missReveal !== undefined ? { missReveal } : {}),
      };
      return result;
    }

    case 'open-constraint': {
      assertAllowedKeys(raw, ALLOWED_OPEN_CONSTRAINT_KEYS, field);
      const { cutOptions, lockedCuts } = parseCutPickerConfig(
        raw.cutOptions,
        raw.lockedCuts,
        field,
      );
      const upperDen = assertIntInRange(raw.upperDen, 2, 12, `${field}.upperDen`);
      const upperNum = assertIntInRange(raw.upperNum, 1, upperDen, `${field}.upperNum`);
      const lowerDen = assertIntInRange(raw.lowerDen, 2, 12, `${field}.lowerDen`);
      const lowerNum = assertIntInRange(raw.lowerNum, 1, lowerDen - 1, `${field}.lowerNum`);
      if (lowerNum * upperDen >= upperNum * lowerDen) {
        throw new Error(
          `Invalid fractions lesson spec: ${field} lower bound must be strictly less than upper bound.`,
        );
      }
      const unlocked = cutOptions.filter((c) => !lockedCuts.includes(c));
      const solvable = unlocked.some((c) => c * lowerNum < lowerDen && upperDen < c * upperNum);
      if (!solvable) {
        throw new Error(
          `Invalid fractions lesson spec: ${field} has no unlocked unit-fraction solution strictly between bounds.`,
        );
      }
      const missReveal =
        raw.missReveal !== undefined
          ? parseFeedbackCopy(raw.missReveal, `${field}.missReveal`)
          : undefined;
      const result: OpenConstraintPuzzleSpec = {
        id,
        kind: 'open-constraint',
        diagnosticTag,
        prompt,
        cutOptions,
        lockedCuts,
        upperNum,
        upperDen,
        lowerNum,
        lowerDen,
        katexKeys,
        hit: parseFeedbackTemplateCopy(raw.hit, `${field}.hit`, ['{cuts}']),
        missNotUnit: parseFeedbackCopy(raw.missNotUnit, `${field}.missNotUnit`),
        missTooBig: parseFeedbackCopy(raw.missTooBig, `${field}.missTooBig`),
        missTooSmall: parseFeedbackCopy(raw.missTooSmall, `${field}.missTooSmall`),
        ...(missReveal !== undefined ? { missReveal } : {}),
      };
      return result;
    }

    case 'tick-mistake': {
      assertAllowedKeys(raw, ALLOWED_TICK_MISTAKE_KEYS, field);
      const context = assertLearnerCopyString(raw.context, `${field}.context`);
      const interiorTicks = assertIntInRange(raw.interiorTicks, 1, 11, `${field}.interiorTicks`);
      if (!Array.isArray(raw.pinFraction) || raw.pinFraction.length !== 2) {
        throw new Error(`Invalid fractions lesson spec: ${field}.pinFraction must be [num, den].`);
      }
      const pinDen = assertIntInRange(raw.pinFraction[1], 2, 12, `${field}.pinFraction[1]`);
      const pinNum = assertIntInRange(raw.pinFraction[0], 1, pinDen - 1, `${field}.pinFraction[0]`);
      if (pinDen !== interiorTicks + 1) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.pinFraction denominator (${pinDen}) must equal interiorTicks + 1 (${interiorTicks + 1}).`,
        );
      }
      if (!Array.isArray(raw.trueFraction) || raw.trueFraction.length !== 2) {
        throw new Error(`Invalid fractions lesson spec: ${field}.trueFraction must be [num, den].`);
      }
      const trueDen = assertIntInRange(raw.trueFraction[1], 2, 12, `${field}.trueFraction[1]`);
      const trueNum = assertIntInRange(
        raw.trueFraction[0],
        1,
        trueDen - 1,
        `${field}.trueFraction[0]`,
      );
      const { choices, correctValue } = parseChoices(
        raw.choices,
        2,
        raw.correctValue,
        `${field}.choices`,
      );
      const result: TickMistakePuzzleSpec = {
        id,
        kind: 'tick-mistake',
        diagnosticTag,
        context,
        prompt,
        interiorTicks,
        pinFraction: [pinNum, pinDen] as const,
        trueFraction: [trueNum, trueDen] as const,
        choices: choices as readonly [FractionChoiceOption, FractionChoiceOption],
        correctValue,
        katexKeys,
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss: parseFeedbackCopy(raw.miss, `${field}.miss`),
      };
      return result;
    }

    case 'number-line': {
      const nlMode = raw.nlMode as NumberLineMode;
      if (typeof nlMode !== 'string' || !VALID_NUMBER_LINE_MODES.has(nlMode)) {
        throw new Error(`Invalid fractions lesson spec: ${field}.nlMode is unsupported.`);
      }
      assertAllowedKeys(raw, ALLOWED_NL_KEYS_BY_MODE[nlMode], field);

      const maxVal = raw.maxVal;
      if (maxVal !== 1 && maxVal !== 2) {
        throw new Error(`Invalid fractions lesson spec: ${field}.maxVal must be 1 or 2.`);
      }
      const expectedEndpoints = maxVal === 1 ? [0, 1] : [0, 1, 2];
      const rawEndpoints = raw.endpoints;
      if (
        !Array.isArray(rawEndpoints) ||
        rawEndpoints.length !== expectedEndpoints.length ||
        expectedEndpoints.some(
          (ep, idx) => !Object.hasOwn(rawEndpoints, idx) || rawEndpoints[idx] !== ep,
        )
      ) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.endpoints must equal [${expectedEndpoints.join(', ')}].`,
        );
      }
      const targetDen = assertIntInRange(raw.targetDen, 2, 12, `${field}.targetDen`);
      const targetNum = assertIntInRange(
        raw.targetNum,
        1,
        targetDen * maxVal,
        `${field}.targetNum`,
      );
      const targetVal = assertFiniteNumber(raw.targetVal, `${field}.targetVal`);
      if (Math.abs(targetVal - targetNum / targetDen) > 1e-6) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.targetVal (${targetVal}) must match ${targetNum}/${targetDen}.`,
        );
      }
      const tolerance = assertFiniteNumber(raw.tolerance, `${field}.tolerance`);
      if (tolerance <= 0 || tolerance >= maxVal) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.tolerance must be strictly between 0 and ${maxVal}.`,
        );
      }
      const hit = parseFeedbackCopy(raw.hit, `${field}.hit`);
      const missReveal =
        raw.missReveal !== undefined
          ? parseFeedbackCopy(raw.missReveal, `${field}.missReveal`)
          : undefined;

      switch (nlMode) {
        case 'half-warmup': {
          if (maxVal !== 1) {
            throw new Error(
              `Invalid fractions lesson spec: ${field}.maxVal must be 1 for half-warmup.`,
            );
          }
          return {
            id,
            kind: 'number-line',
            diagnosticTag,
            prompt,
            maxVal: 1,
            endpoints: [0, 1],
            targetVal,
            tolerance,
            targetNum,
            targetDen,
            nlMode: 'half-warmup',
            katexKeys,
            hit,
            ...(missReveal !== undefined ? { missReveal } : {}),
            missLeft: parseFeedbackCopy(raw.missLeft, `${field}.missLeft`),
            missRight: parseFeedbackCopy(raw.missRight, `${field}.missRight`),
          };
        }
        case 'three-fourths': {
          if (maxVal !== 1) {
            throw new Error(
              `Invalid fractions lesson spec: ${field}.maxVal must be 1 for three-fourths.`,
            );
          }
          return {
            id,
            kind: 'number-line',
            diagnosticTag,
            prompt,
            maxVal: 1,
            endpoints: [0, 1],
            targetVal,
            tolerance,
            targetNum,
            targetDen,
            nlMode: 'three-fourths',
            katexKeys,
            hit,
            ...(missReveal !== undefined ? { missReveal } : {}),
            missBelowHalf: parseFeedbackCopy(raw.missBelowHalf, `${field}.missBelowHalf`),
            missBetweenHalfTarget: parseFeedbackCopy(
              raw.missBetweenHalfTarget,
              `${field}.missBetweenHalfTarget`,
            ),
            missAboveTarget: parseFeedbackCopy(raw.missAboveTarget, `${field}.missAboveTarget`),
          };
        }
        case 'two-fifths': {
          if (maxVal !== 1) {
            throw new Error(
              `Invalid fractions lesson spec: ${field}.maxVal must be 1 for two-fifths.`,
            );
          }
          return {
            id,
            kind: 'number-line',
            diagnosticTag,
            prompt,
            maxVal: 1,
            endpoints: [0, 1],
            targetVal,
            tolerance,
            targetNum,
            targetDen,
            nlMode: 'two-fifths',
            katexKeys,
            hit,
            ...(missReveal !== undefined ? { missReveal } : {}),
            missAboveHalf: parseFeedbackCopy(raw.missAboveHalf, `${field}.missAboveHalf`),
            missCloseToHalf: parseFeedbackCopy(raw.missCloseToHalf, `${field}.missCloseToHalf`),
            missTooFarLeft: parseFeedbackCopy(raw.missTooFarLeft, `${field}.missTooFarLeft`),
          };
        }
        case 'five-fourths': {
          if (maxVal !== 2) {
            throw new Error(
              `Invalid fractions lesson spec: ${field}.maxVal must be 2 for five-fourths.`,
            );
          }
          return {
            id,
            kind: 'number-line',
            diagnosticTag,
            prompt,
            maxVal: 2,
            endpoints: [0, 1, 2],
            targetVal,
            tolerance,
            targetNum,
            targetDen,
            nlMode: 'five-fourths',
            katexKeys,
            hit,
            ...(missReveal !== undefined ? { missReveal } : {}),
            missAtOrBelowOne: parseFeedbackCopy(raw.missAtOrBelowOne, `${field}.missAtOrBelowOne`),
            missJustPastOne: parseFeedbackCopy(raw.missJustPastOne, `${field}.missJustPastOne`),
            missTooFarPastOne: parseFeedbackCopy(
              raw.missTooFarPastOne,
              `${field}.missTooFarPastOne`,
            ),
          };
        }
        case 'three-halves': {
          if (maxVal !== 2) {
            throw new Error(
              `Invalid fractions lesson spec: ${field}.maxVal must be 2 for three-halves.`,
            );
          }
          return {
            id,
            kind: 'number-line',
            diagnosticTag,
            prompt,
            maxVal: 2,
            endpoints: [0, 1, 2],
            targetVal,
            tolerance,
            targetNum,
            targetDen,
            nlMode: 'three-halves',
            katexKeys,
            hit,
            ...(missReveal !== undefined ? { missReveal } : {}),
            missAtOrBelowOne: parseFeedbackCopy(raw.missAtOrBelowOne, `${field}.missAtOrBelowOne`),
            missTooCloseOne: parseFeedbackCopy(raw.missTooCloseOne, `${field}.missTooCloseOne`),
            missTooCloseTwo: parseFeedbackCopy(raw.missTooCloseTwo, `${field}.missTooCloseTwo`),
          };
        }
        default:
          throw new Error(`Invalid fractions lesson spec: ${field}.nlMode is unsupported.`);
      }
    }

    case 'equiv-bar': {
      const mode = raw.mode as EquivBarMode;
      if (typeof mode !== 'string' || !VALID_EQUIV_MODES.has(mode)) {
        throw new Error(`Invalid fractions lesson spec: ${field}.mode is unsupported.`);
      }
      assertAllowedKeys(raw, ALLOWED_EQUIV_KEYS_BY_MODE[mode], field);
      const { cutOptions, lockedCuts } = parseCutPickerConfig(
        raw.cutOptions,
        raw.lockedCuts,
        field,
      );
      const refDen = assertIntInRange(raw.refDen, 2, 12, `${field}.refDen`);
      const refNum = assertIntInRange(raw.refNum, 1, refDen - 1, `${field}.refNum`);
      const unlocked = cutOptions.filter((c) => !lockedCuts.includes(c));
      const missReveal =
        raw.missReveal !== undefined
          ? parseFeedbackCopy(raw.missReveal, `${field}.missReveal`)
          : undefined;

      if (mode === 'exact-fourths') {
        const exactDen = assertIntInRange(raw.exactDen, 2, 12, `${field}.exactDen`);
        if (!unlocked.includes(exactDen)) {
          throw new Error(
            `Invalid fractions lesson spec: ${field}.exactDen (${exactDen}) must be an unlocked cut option.`,
          );
        }
        if ((refNum * exactDen) % refDen !== 0) {
          throw new Error(
            `Invalid fractions lesson spec: ${field}.exactDen (${exactDen}) cannot represent ${refNum}/${refDen}.`,
          );
        }
        const result: EquivBarPuzzleSpec = {
          id,
          kind: 'equiv-bar',
          mode: 'exact-fourths',
          diagnosticTag,
          prompt,
          cutOptions,
          lockedCuts,
          refNum,
          refDen,
          exactDen,
          katexKeys,
          hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
          missWrongCuts: parseFeedbackCopy(raw.missWrongCuts, `${field}.missWrongCuts`),
          missShade: parseFeedbackCopy(raw.missShade, `${field}.missShade`),
          ...(missReveal !== undefined ? { missReveal } : {}),
        };
        return result;
      }

      if (mode === 'forbidden-thirds' || mode === 'forbidden-thirds-one') {
        const solvable = unlocked.some((c) => c > refDen && c % refDen === 0);
        if (!solvable) {
          throw new Error(
            `Invalid fractions lesson spec: ${field} has no unlocked integer-multiple cut greater than ${refDen}.`,
          );
        }
        return {
          id,
          kind: 'equiv-bar',
          mode,
          diagnosticTag,
          prompt,
          cutOptions,
          lockedCuts,
          refNum,
          refDen,
          katexKeys,
          hit: parseFeedbackTemplateCopy(raw.hit, `${field}.hit`, ['{mult}', '{shaded}', '{cuts}']),
          missShort: parseFeedbackCopy(raw.missShort, `${field}.missShort`),
          missLong: parseFeedbackCopy(raw.missLong, `${field}.missLong`),
          ...(missReveal !== undefined ? { missReveal } : {}),
        };
      }

      const solvableSimplify = unlocked.some((c) => c < refDen && (refNum * c) % refDen === 0);
      if (!solvableSimplify) {
        throw new Error(
          `Invalid fractions lesson spec: ${field} has no unlocked simplified cut fewer than ${refDen}.`,
        );
      }
      return {
        id,
        kind: 'equiv-bar',
        mode,
        diagnosticTag,
        prompt,
        cutOptions,
        lockedCuts,
        refNum,
        refDen,
        katexKeys,
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        missShort: parseFeedbackCopy(raw.missShort, `${field}.missShort`),
        missLong: parseFeedbackCopy(raw.missLong, `${field}.missLong`),
        ...(missReveal !== undefined ? { missReveal } : {}),
      };
    }

    case 'multi-select-equiv': {
      assertAllowedKeys(raw, ALLOWED_MULTI_SELECT_KEYS, field);
      if (!Array.isArray(raw.options) || raw.options.length < 2 || raw.options.length > 8) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.options must contain between 2 and 8 items.`,
        );
      }
      const seenOptionIds = new Set<string>();
      const options: MultiSelectFractionOption[] = [];
      let halfCount = 0;
      for (let i = 0; i < raw.options.length; i += 1) {
        const item = raw.options[i];
        const optField = `${field}.options[${i}]`;
        if (!isPlainObject(item)) {
          throw new Error(`Invalid fractions lesson spec: ${optField} must be an object.`);
        }
        assertAllowedKeys(item, ALLOWED_MULTI_OPTION_KEYS, optField);
        const optId = assertCleanIdentifier(item.id, `${optField}.id`);
        if (seenOptionIds.has(optId)) {
          throw new Error(`Invalid fractions lesson spec: duplicate option id "${optId}".`);
        }
        seenOptionIds.add(optId);
        const den = assertIntInRange(item.den, 2, 12, `${optField}.den`);
        const num = assertIntInRange(item.num, 1, den - 1, `${optField}.num`);
        if (typeof item.isHalf !== 'boolean') {
          throw new Error(`Invalid fractions lesson spec: ${optField}.isHalf must be a boolean.`);
        }
        if (item.isHalf !== (num * 2 === den)) {
          throw new Error(
            `Invalid fractions lesson spec: ${optField}.isHalf does not match ${num}/${den}.`,
          );
        }
        if (item.isHalf) {
          halfCount += 1;
        }
        options.push({ id: optId, num, den, isHalf: item.isHalf });
      }
      if (halfCount === 0) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.options must contain at least one 1/2 match.`,
        );
      }
      const result: MultiSelectEquivPuzzleSpec = {
        id,
        kind: 'multi-select-equiv',
        diagnosticTag,
        prompt,
        options,
        katexKeys,
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1Missing: parseFeedbackCopy(raw.miss1Missing, `${field}.miss1Missing`),
        miss1Wrong: parseFeedbackCopy(raw.miss1Wrong, `${field}.miss1Wrong`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'duel-compare': {
      assertAllowedKeys(raw, ALLOWED_DUEL_KEYS, field);
      const proofStyle = raw.proofStyle as DuelCompareProofStyle;
      if (typeof proofStyle !== 'string' || !VALID_DUEL_PROOF_STYLES.has(proofStyle)) {
        throw new Error(`Invalid fractions lesson spec: ${field}.proofStyle is unsupported.`);
      }
      const left = parseTonedFractionPair(raw.left, `${field}.left`);
      const right = parseTonedFractionPair(raw.right, `${field}.right`);
      const { choices, correctValue } = parseChoices(
        raw.choices,
        3,
        raw.correctValue,
        `${field}.choices`,
      );
      const result: DuelComparePuzzleSpec = {
        id,
        kind: 'duel-compare',
        proofStyle,
        diagnosticTag,
        prompt,
        left,
        right,
        choices: choices as readonly [
          FractionChoiceOption,
          FractionChoiceOption,
          FractionChoiceOption,
        ],
        correctValue,
        katexKeys,
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1: parseFeedbackCopy(raw.miss1, `${field}.miss1`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'order-three': {
      assertAllowedKeys(raw, ALLOWED_ORDER_THREE_KEYS, field);
      if (!Array.isArray(raw.tiles) || raw.tiles.length !== 3) {
        throw new Error(`Invalid fractions lesson spec: ${field}.tiles must have length 3.`);
      }
      const tileMap = new Map<string, OrderFractionTile>();
      const tiles: OrderFractionTile[] = [];
      for (let i = 0; i < 3; i += 1) {
        const item = raw.tiles[i];
        const tileField = `${field}.tiles[${i}]`;
        if (!isPlainObject(item)) {
          throw new Error(`Invalid fractions lesson spec: ${tileField} must be an object.`);
        }
        assertAllowedKeys(item, ALLOWED_ORDER_TILE_KEYS, tileField);
        const tileId = assertCleanIdentifier(item.id, `${tileField}.id`);
        if (tileMap.has(tileId)) {
          throw new Error(`Invalid fractions lesson spec: duplicate tile id "${tileId}".`);
        }
        const den = assertIntInRange(item.den, 2, 12, `${tileField}.den`);
        const num = assertIntInRange(item.num, 1, den, `${tileField}.num`);
        if (typeof item.tone !== 'string' || !VALID_TONES.has(item.tone as FractionsTone)) {
          throw new Error(`Invalid fractions lesson spec: ${tileField}.tone is unsupported.`);
        }
        const parsedTile: OrderFractionTile = {
          id: tileId,
          num,
          den,
          tone: item.tone as FractionsTone,
        };
        tileMap.set(tileId, parsedTile);
        tiles.push(parsedTile);
      }

      if (!Array.isArray(raw.correctOrder) || raw.correctOrder.length !== 3) {
        throw new Error(`Invalid fractions lesson spec: ${field}.correctOrder must have length 3.`);
      }
      const seenOrderIds = new Set<string>();
      const correctOrder: string[] = [];
      for (let i = 0; i < 3; i += 1) {
        const ordId = assertCleanIdentifier(raw.correctOrder[i], `${field}.correctOrder[${i}]`);
        if (!tileMap.has(ordId) || seenOrderIds.has(ordId)) {
          throw new Error(
            `Invalid fractions lesson spec: ${field}.correctOrder must be an exact permutation of tiles.`,
          );
        }
        seenOrderIds.add(ordId);
        correctOrder.push(ordId);
      }
      const t0 = tileMap.get(correctOrder[0])!;
      const t1 = tileMap.get(correctOrder[1])!;
      const t2 = tileMap.get(correctOrder[2])!;
      if (t0.num * t1.den >= t1.num * t0.den || t1.num * t2.den >= t2.num * t1.den) {
        throw new Error(
          `Invalid fractions lesson spec: ${field}.correctOrder must be strictly increasing from smallest to largest.`,
        );
      }

      const result: OrderThreePuzzleSpec = {
        id,
        kind: 'order-three',
        diagnosticTag,
        prompt,
        tiles: [tiles[0], tiles[1], tiles[2]] as const,
        correctOrder: [correctOrder[0], correctOrder[1], correctOrder[2]] as const,
        katexKeys,
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1: parseFeedbackCopy(raw.miss1, `${field}.miss1`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }
  }
}

function parseCompletionSpec(raw: unknown): FractionsCompletionCopySpec {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid fractions lesson spec: completion must be an object.');
  }
  assertAllowedKeys(raw, ALLOWED_COMPLETION_KEYS, 'completion');
  const strongTitle = assertLearnerCopyString(raw.strongTitle, 'completion.strongTitle');
  const strongBody = assertLearnerCopyString(raw.strongBody, 'completion.strongBody');
  const growingTitle = assertLearnerCopyString(raw.growingTitle, 'completion.growingTitle');
  const growingBody = assertLearnerCopyString(raw.growingBody, 'completion.growingBody');
  const trickyTitle = assertLearnerCopyString(raw.trickyTitle, 'completion.trickyTitle');
  const trickyBody = assertLearnerCopyString(raw.trickyBody, 'completion.trickyBody');

  const strongKicker =
    raw.strongKicker !== undefined
      ? assertLearnerCopyString(raw.strongKicker, 'completion.strongKicker')
      : undefined;
  const growingKicker =
    raw.growingKicker !== undefined
      ? assertLearnerCopyString(raw.growingKicker, 'completion.growingKicker')
      : undefined;
  const courseCompleteTitle =
    raw.courseCompleteTitle !== undefined
      ? assertLearnerCopyString(raw.courseCompleteTitle, 'completion.courseCompleteTitle')
      : undefined;
  const courseCompleteKicker =
    raw.courseCompleteKicker !== undefined
      ? assertLearnerCopyString(raw.courseCompleteKicker, 'completion.courseCompleteKicker')
      : undefined;

  return {
    strongTitle,
    ...(strongKicker !== undefined ? { strongKicker } : {}),
    strongBody,
    growingTitle,
    ...(growingKicker !== undefined ? { growingKicker } : {}),
    growingBody,
    trickyTitle,
    trickyBody,
    ...(courseCompleteTitle !== undefined ? { courseCompleteTitle } : {}),
    ...(courseCompleteKicker !== undefined ? { courseCompleteKicker } : {}),
  };
}

function parseDualCue(raw: unknown): FractionsDualCue {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid fractions lesson spec: dualCue must be an object.');
  }
  assertAllowedKeys(raw, ALLOWED_DUAL_CUE_KEYS, 'dualCue');
  if (raw.a !== 'leaf-solid' || raw.b !== 'sky-hatch') {
    throw new Error(
      'Invalid fractions lesson spec: dualCue must be { a: "leaf-solid", b: "sky-hatch" }.',
    );
  }
  return { a: 'leaf-solid', b: 'sky-hatch' };
}

/**
 * Validates and normalizes an untrusted Fractions lesson specification object.
 */
export function validateFractionsLessonSpec(raw: unknown): FractionsLessonSpec {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid fractions lesson spec: root must be an object.');
  }
  assertAllowedKeys(raw, ALLOWED_ROOT_KEYS, 'root');

  if (raw.schemaVersion !== 2) {
    throw new Error('Invalid fractions lesson spec: schemaVersion must be 2.');
  }
  if (raw.subject !== 'mathematics') {
    throw new Error('Invalid fractions lesson spec: subject must be "mathematics".');
  }
  if (raw.stage !== 2) {
    throw new Error('Invalid fractions lesson spec: stage must be 2.');
  }
  if (raw.license !== 'CC-BY-SA-4.0') {
    throw new Error('Invalid fractions lesson spec: license must be "CC-BY-SA-4.0".');
  }

  const id = assertCleanIdentifier(raw.id, 'id');
  const slug = assertCleanIdentifier(raw.slug, 'slug');
  if (!SAFE_SLUG_PATTERN.test(slug)) {
    throw new Error(`Invalid fractions lesson spec: slug "${slug}" must be lowercase kebab-case.`);
  }

  const unitNumber = assertIntInRange(raw.unitNumber, 1, 12, 'unitNumber');
  const lessonNumber = assertIntInRange(raw.lessonNumber, 1, 20, 'lessonNumber');
  const title = assertLearnerCopyString(raw.title, 'title');
  const mobileTitle = assertLearnerCopyString(raw.mobileTitle, 'mobileTitle');
  const meta = assertLearnerCopyString(raw.meta, 'meta');

  const reviewStatus = raw.reviewStatus as FractionsReviewStatus;
  if (typeof reviewStatus !== 'string' || !VALID_REVIEW_STATUSES.has(reviewStatus)) {
    throw new Error('Invalid fractions lesson spec: unsupported reviewStatus.');
  }

  if (!Array.isArray(raw.prerequisites)) {
    throw new Error('Invalid fractions lesson spec: prerequisites must be an array.');
  }
  const seenPrereqs = new Set<string>();
  const prerequisites: string[] = [];
  for (let i = 0; i < raw.prerequisites.length; i += 1) {
    const prereqId = assertCleanIdentifier(raw.prerequisites[i], `prerequisites[${i}]`);
    if (prereqId === id) {
      throw new Error(
        `Invalid fractions lesson spec: prerequisites must not self-reference "${id}".`,
      );
    }
    if (seenPrereqs.has(prereqId)) {
      throw new Error(`Invalid fractions lesson spec: duplicate prerequisite id "${prereqId}".`);
    }
    seenPrereqs.add(prereqId);
    prerequisites.push(prereqId);
  }

  let isCourseFinale: boolean | undefined;
  if (raw.isCourseFinale !== undefined) {
    if (typeof raw.isCourseFinale !== 'boolean') {
      throw new Error('Invalid fractions lesson spec: isCourseFinale must be a boolean.');
    }
    isCourseFinale = raw.isCourseFinale;
  }

  const dualCue = parseDualCue(raw.dualCue);
  const completion = parseCompletionSpec(raw.completion);

  if (!Array.isArray(raw.puzzles) || raw.puzzles.length === 0 || raw.puzzles.length > 24) {
    throw new Error(
      'Invalid fractions lesson spec: puzzles must be a non-empty array (max 24 puzzles).',
    );
  }
  const seenPuzzleIds = new Set<string>();
  const puzzles: FractionsPuzzleSpec[] = [];
  for (let i = 0; i < raw.puzzles.length; i += 1) {
    const parsed = parsePuzzleSpec(raw.puzzles[i], i);
    if (seenPuzzleIds.has(parsed.id)) {
      throw new Error(`Invalid fractions lesson spec: duplicate puzzle id "${parsed.id}".`);
    }
    seenPuzzleIds.add(parsed.id);
    puzzles.push(parsed);
  }

  return {
    schemaVersion: 2,
    id,
    slug,
    subject: 'mathematics',
    stage: 2,
    unitNumber,
    lessonNumber,
    title,
    mobileTitle,
    meta,
    license: 'CC-BY-SA-4.0',
    reviewStatus,
    prerequisites,
    ...(isCourseFinale !== undefined ? { isCourseFinale } : {}),
    dualCue,
    completion,
    puzzles,
  };
}

function compareFractionKeys(a: string, b: string): number {
  const aIsInt = CANONICAL_INTEGER_KEY_PATTERN.test(a);
  const bIsInt = CANONICAL_INTEGER_KEY_PATTERN.test(b);
  if (aIsInt && bIsInt) {
    return Number(a) - Number(b);
  }
  if (aIsInt) return -1;
  if (bIsInt) return 1;
  const [aNum, aDen] = a.split('/').map(Number);
  const [bNum, bDen] = b.split('/').map(Number);
  if (aDen !== bDen) return aDen - bDen;
  return aNum - bNum;
}

const EXAMPLE_KATEX_KEYS_BY_KIND: Readonly<Record<FractionsPuzzleKind, readonly string[]>> =
  Object.freeze({
    'veiled-compare': Object.freeze(['1/2', '1/6']),
    'broken-claim': Object.freeze(['1/3']),
    'mystery-bar': Object.freeze(['1/2', '0/4', '2/4']),
    'open-constraint': Object.freeze(['0/3', '0/4', '1/2', '1/3', '1/5']),
    'tick-mistake': Object.freeze(['0', '1', '1/3']),
    'number-line': Object.freeze(['0', '1', '1/3']),
    'equiv-bar': Object.freeze(['1/2', '0/4', '2/4']),
    'multi-select-equiv': Object.freeze(['0', '1', '1/3', '2/5', '2/6', '3/9']),
    'duel-compare': Object.freeze(['0', '1', '1/2', '1/3', '3/4']),
    'order-three': Object.freeze(['0', '1', '1/2', '1/4', '1/6']),
  });

/**
 * Deterministically collects every unique fraction and whole-number expression key
 * required for server-side KaTeX pre-rendering, including all dynamic Cut-Picker
 * numerator/denominator badge keys (0/d .. d/d) for unlocked denominators and all
 * in-stage worked-example expression keys for each puzzle format present in the spec.
 */
export function collectFractionsSpecLatexKeys(
  spec: FractionsLessonSpec,
): Readonly<Record<string, string>> {
  const keys = new Set<string>();

  const addCutPickerBadges = (cutOptions: readonly number[], lockedCuts: readonly number[]) => {
    for (const den of cutOptions) {
      if (lockedCuts.includes(den)) {
        continue;
      }
      for (let num = 0; num <= den; num += 1) {
        keys.add(`${num}/${den}`);
      }
    }
  };

  for (const puzzle of spec.puzzles) {
    for (const key of puzzle.katexKeys) {
      keys.add(key);
    }
    for (const exampleKey of EXAMPLE_KATEX_KEYS_BY_KIND[puzzle.kind]) {
      keys.add(exampleKey);
    }

    switch (puzzle.kind) {
      case 'veiled-compare':
        keys.add(`${puzzle.top.num}/${puzzle.top.den}`);
        keys.add(`${puzzle.bot.num}/${puzzle.bot.den}`);
        break;

      case 'broken-claim':
        keys.add('1/4');
        break;

      case 'mystery-bar':
        keys.add(`${puzzle.targetNum}/${puzzle.targetDen}`);
        addCutPickerBadges(puzzle.cutOptions, puzzle.lockedCuts);
        break;

      case 'open-constraint':
        keys.add(`${puzzle.lowerNum}/${puzzle.lowerDen}`);
        keys.add(`${puzzle.upperNum}/${puzzle.upperDen}`);
        addCutPickerBadges(puzzle.cutOptions, puzzle.lockedCuts);
        break;

      case 'tick-mistake':
        keys.add('0');
        keys.add('1');
        keys.add(`${puzzle.pinFraction[0]}/${puzzle.pinFraction[1]}`);
        keys.add(`${puzzle.trueFraction[0]}/${puzzle.trueFraction[1]}`);
        break;

      case 'number-line':
        for (const ep of puzzle.endpoints) {
          keys.add(String(ep));
        }
        keys.add('1/2');
        keys.add(`${puzzle.targetNum}/${puzzle.targetDen}`);
        keys.add(`${puzzle.targetDen}/${puzzle.targetDen}`);
        break;

      case 'equiv-bar':
        keys.add(`${puzzle.refNum}/${puzzle.refDen}`);
        addCutPickerBadges(puzzle.cutOptions, puzzle.lockedCuts);
        break;

      case 'multi-select-equiv':
        keys.add('1/2');
        for (const opt of puzzle.options) {
          keys.add(`${opt.num}/${opt.den}`);
        }
        break;

      case 'duel-compare':
        keys.add('1/2');
        keys.add(`${puzzle.left.num}/${puzzle.left.den}`);
        keys.add(`${puzzle.right.num}/${puzzle.right.den}`);
        if (puzzle.proofStyle === 'residual-to-one') {
          keys.add(`${puzzle.left.den - puzzle.left.num}/${puzzle.left.den}`);
          keys.add(`${puzzle.right.den - puzzle.right.num}/${puzzle.right.den}`);
        }
        break;

      case 'order-three':
        keys.add('0');
        keys.add('1/2');
        keys.add('1');
        for (const tile of puzzle.tiles) {
          keys.add(`${tile.num}/${tile.den}`);
        }
        break;
    }
  }

  const sortedKeys = Array.from(keys).sort(compareFractionKeys);
  const latexMap: Record<string, string> = {};
  for (const key of sortedKeys) {
    Object.defineProperty(latexMap, key, {
      value: formatCanonicalFractionLatex(key),
      enumerable: true,
      writable: false,
      configurable: false,
    });
  }
  return latexMap;
}

function resolveFractionsSpecId(value: string | undefined): FractionsSpecId | null {
  if (typeof value !== 'string') {
    return null;
  }
  if (REGISTERED_SPEC_ID_SET.has(value)) {
    return value as FractionsSpecId;
  }
  if (Object.hasOwn(FRACTIONS_SPEC_ALIASES, value)) {
    return FRACTIONS_SPEC_ALIASES[value];
  }
  return null;
}

/**
 * Returns true when `value` is a registered allowlisted Fractions spec identifier.
 */
export function isFractionsSpecId(value: string | undefined): value is FractionsSpecId {
  return typeof value === 'string' && REGISTERED_SPEC_ID_SET.has(value);
}

/**
 * Lazily loads and validates a Fractions lesson spec by allowlisted slug or canonical lesson ID.
 * Fails closed to null for missing, unknown, traversal, prototype-chain, or unshipped IDs.
 */
export async function loadFractionsLessonSpec(
  specId?: string,
  loaders?: FractionsSpecLoaderMap,
): Promise<FractionsLessonSpec | null> {
  const resolvedId = resolveFractionsSpecId(specId);
  if (!resolvedId) {
    return null;
  }

  const useDefaultLoaders = loaders === undefined;
  if (useDefaultLoaders) {
    const cached = defaultSpecCache.get(resolvedId);
    if (cached) {
      return cached;
    }
  }

  const activeLoaders = loaders ?? DEFAULT_FRACTIONS_SPEC_LOADERS;
  if (!Object.hasOwn(activeLoaders, resolvedId)) {
    return null;
  }
  const loader = activeLoaders[resolvedId];
  if (typeof loader !== 'function') {
    return null;
  }

  const mod = await loader();
  const raw =
    typeof mod === 'object' && mod !== null && 'default' in mod && mod.default !== undefined
      ? mod.default
      : mod;
  const validated = validateFractionsLessonSpec(raw);
  if (validated.slug !== resolvedId) {
    throw new Error(
      `Loaded fractions lesson spec slug "${validated.slug}" does not match requested "${resolvedId}".`,
    );
  }
  if (useDefaultLoaders) {
    defaultSpecCache.set(resolvedId, validated);
  }
  return validated;
}
