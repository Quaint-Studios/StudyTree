/**
 * Pure runtime schema validator, SSR KaTeX key collector, and lazy spec loader
 * for Stage 3 Pre-Algebra interactive lessons.
 *
 * Enforces strict plain-object allowlists, prototype-pollution guards, finite-DAG
 * acyclicity and reachability checks, learner-copy cleanliness, and canonical LaTeX
 * emission without arbitrary raw LaTeX pass-through or top-level await.
 */

import type {
  AreaCanvasPuzzleSpec,
  BalancePredictPuzzleSpec,
  BrokenClaimProofRow,
  BrokenClaimPuzzleSpec,
  BrokenClaimRelation,
  EquationStepActionSpec,
  EquationStepNodeSpec,
  EquationStepperPuzzleSpec,
  EquationStepperVisualMode,
  IntroEquationStepSpec,
  MultiSelectAlgebraOption,
  MultiSelectEquivPuzzleSpec,
  PanTermLoad,
  PreAlgebraChoiceOption,
  PreAlgebraCompletionCopySpec,
  PreAlgebraDualCue,
  PreAlgebraExampleFormat,
  PreAlgebraExampleSpec,
  PreAlgebraFeedbackCopy,
  PreAlgebraFeedbackTemplateCopy,
  PreAlgebraIntroSpec,
  PreAlgebraLessonSpec,
  PreAlgebraMisconceptionId,
  PreAlgebraPuzzleKind,
  PreAlgebraPuzzleSpec,
  PreAlgebraReviewStatus,
  PreAlgebraSpecId,
  PreAlgebraTileKind,
  RuleMachineBuildPuzzleSpec,
  RuleMachineConstrainPuzzleSpec,
  RuleMachineEvalPuzzleSpec,
  RuleMachineProbePuzzleSpec,
  RuleMachineProbeRow,
  ScaleGhostSpec,
  ScatteredTileGroup,
  TileCanvasBuildPuzzleSpec,
  TileCanvasChoicePuzzleSpec,
  TileReferenceTraySpec,
} from '#lib/domain/exercises/prealgebra/types.ts';

const FORBIDDEN_OBJECT_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

const VALID_REVIEW_STATUSES: ReadonlySet<PreAlgebraReviewStatus> = new Set([
  'in-review',
  'human-reviewed',
  'released',
]);

const VALID_MISCONCEPTIONS: ReadonlySet<PreAlgebraMisconceptionId> = new Set([
  'concatenation-place-value',
  'conjoining-unlike-terms',
  'negative-distribution-sign-drop',
  'operational-equals-unbalanced-move',
]);

const VALID_PUZZLE_KINDS: ReadonlySet<PreAlgebraPuzzleKind> = new Set([
  'rule-machine-eval',
  'broken-claim',
  'rule-machine-probe',
  'rule-machine-build',
  'rule-machine-constrain',
  'multi-select-equiv',
  'tile-canvas-choice',
  'area-canvas',
  'tile-canvas-build',
  'balance-predict',
  'equation-stepper',
]);

const VALID_STEPPER_VISUAL_MODES: ReadonlySet<EquationStepperVisualMode> = new Set([
  'pan-balance',
  'linked-pan',
  'signed-zero-pair',
  'symbolic-only',
]);

const VALID_EXAMPLE_FORMATS: ReadonlySet<PreAlgebraExampleFormat> = new Set([
  'rule-machine',
  'broken-claim',
  'tile-builder',
  'constraint-builder',
  'multi-select-equiv',
  'tile-simplify-choice',
  'area-distribute',
  'balance-predict',
  'stepper-pan',
  'stepper-signed',
]);

const VALID_TILE_KINDS: ReadonlySet<PreAlgebraTileKind> = new Set([
  'x-pos',
  'one-pos',
  'x-neg',
  'one-neg',
]);

const VALID_RELATIONS: ReadonlySet<BrokenClaimRelation> = new Set(['>', '=', '<']);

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
  'intro',
  'completion',
  'puzzles',
]);

const ALLOWED_DUAL_CUE_KEYS: ReadonlySet<string> = new Set(['xPos', 'onePos', 'neg']);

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
const ALLOWED_CHOICE_KEYS: ReadonlySet<string> = new Set(['value', 'label', 'exprKey']);
const ALLOWED_PAN_LOAD_KEYS: ReadonlySet<string> = new Set([
  'x',
  'ones',
  'alignGroups',
  'cancelledPairs',
]);
const ALLOWED_EXAMPLE_KEYS: ReadonlySet<string> = new Set([
  'format',
  'title',
  'bullets',
  'showZeroPairNote',
  'katexKeys',
]);

const ALLOWED_INTRO_RULE_MACHINE_KEYS: ReadonlySet<string> = new Set([
  'variant',
  'pillLabel',
  'heading',
  'caption',
  'startCtaLabel',
  'dummyRuleKey',
  'dummyCoeff',
  'dummyConstant',
  'toggleInputs',
  'toggleLabels',
  'katexKeys',
]);

const ALLOWED_INTRO_TILES_AREA_KEYS: ReadonlySet<string> = new Set([
  'variant',
  'pillLabel',
  'heading',
  'caption',
  'startCtaLabel',
  'dummyAreaExprKey',
  'dummyFactorKey',
  'dummyLeftHeaderKey',
  'dummyRightHeaderKey',
  'dummyLeftProductKey',
  'dummyRightProductKey',
  'dummyZeroPairLabel',
  'katexKeys',
]);

const ALLOWED_INTRO_BALANCE_KEYS: ReadonlySet<string> = new Set([
  'variant',
  'pillLabel',
  'heading',
  'caption',
  'startCtaLabel',
  'dummyEquationKey',
  'dummyResolvedKey',
  'startLeft',
  'startRight',
  'afterLeft',
  'afterRight',
  'previewLabel',
  'resetLabel',
  'katexKeys',
]);

const ALLOWED_INTRO_TWO_STEP_KEYS: ReadonlySet<string> = new Set([
  'variant',
  'pillLabel',
  'heading',
  'caption',
  'startCtaLabel',
  'transitionBadge',
  'steps',
  'dummyCheckKey',
  'katexKeys',
]);

const ALLOWED_INTRO_STEP_KEYS: ReadonlySet<string> = new Set(['equationKey', 'opTag']);

const ALLOWED_RULE_MACHINE_EVAL_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'expressionKey',
  'inputKey',
  'xValue',
  'copies',
  'proofKey',
  'proofPill',
  'choices',
  'correctValue',
  'concatChoiceValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1Concat',
  'miss1Add',
  'miss2',
]);

const ALLOWED_BROKEN_CLAIM_TABLE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'claimVariant',
  'diagnosticTag',
  'context',
  'prompt',
  'leftKey',
  'rightKey',
  'proofRows',
  'choices',
  'correctValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss',
]);

const ALLOWED_BROKEN_CLAIM_TILE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'claimVariant',
  'diagnosticTag',
  'context',
  'prompt',
  'leftKey',
  'rightKey',
  'proofTestX',
  'leftProofKey',
  'rightProofKey',
  'leftVal',
  'rightVal',
  'leftTiles',
  'rightTiles',
  'choices',
  'correctValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss',
]);

const ALLOWED_BROKEN_CLAIM_SCALE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'claimVariant',
  'diagnosticTag',
  'context',
  'prompt',
  'equationKey',
  'leftStart',
  'leftAfter',
  'rightPan',
  'panTiltDelta',
  'choices',
  'correctValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss',
]);

const ALLOWED_BROKEN_CLAIM_DIV_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'claimVariant',
  'diagnosticTag',
  'context',
  'prompt',
  'equationKey',
  'badStepKey',
  'goodStepKey',
  'badRootKey',
  'badCheckKey',
  'goodCheckKey',
  'choices',
  'correctValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss',
]);

const ALLOWED_PROOF_ROW_KEYS: ReadonlySet<string> = new Set([
  'inputKey',
  'leftVal',
  'rightVal',
  'relation',
  'isCounter',
]);

const ALLOWED_RULE_MACHINE_PROBE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'initialProbe',
  'probes',
  'choices',
  'correctValue',
  'correctExprKey',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1OneProbe',
  'miss1MultiProbe',
  'miss2',
]);

const ALLOWED_INITIAL_PROBE_KEYS: ReadonlySet<string> = new Set(['input', 'inputKey', 'output']);
const ALLOWED_PROBE_ROW_KEYS: ReadonlySet<string> = new Set([
  'input',
  'inputKey',
  'output',
  'proofKey',
]);

const ALLOWED_RULE_MACHINE_BUILD_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'targetExprKey',
  'targetX',
  'targetOnes',
  'maxX',
  'maxOnes',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1Collapsed',
  'miss1Count',
  'missReveal',
]);

const ALLOWED_RULE_MACHINE_CONSTRAIN_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'xValue',
  'targetTotal',
  'coeffOptions',
  'lockedCoeffs',
  'constOptions',
  'canonicalReveal',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1Low',
  'miss1High',
  'missReveal',
]);

const ALLOWED_CANONICAL_REVEAL_KEYS: ReadonlySet<string> = new Set([
  'coeff',
  'constant',
  'exprKey',
]);

const ALLOWED_MULTI_SELECT_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'targetExprKey',
  'proofTestX',
  'options',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1Missing',
  'miss1Wrong',
  'miss2',
]);

const ALLOWED_MULTI_OPTION_KEYS: ReadonlySet<string> = new Set([
  'id',
  'exprKey',
  'isMatch',
  'valAtTestX',
  'xCount',
  'oneCount',
]);

const ALLOWED_TILE_CHOICE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'sourceExprKey',
  'scatteredGroups',
  'groupedX',
  'groupedOnes',
  'choices',
  'correctValue',
  'conjoinChoiceValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1Conjoin',
  'miss1AddOne',
  'miss2',
]);

const ALLOWED_SCATTERED_GROUP_KEYS: ReadonlySet<string> = new Set(['kind', 'count']);

const ALLOWED_AREA_POSITIVE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'exprKey',
  'factorKey',
  'isNegativeFactor',
  'leftHeaderKey',
  'rightHeaderKey',
  'leftOptions',
  'rightOptions',
  'correctLeft',
  'correctRight',
  'resultExprKey',
  'rows',
  'onesPerRow',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1DropSecond',
  'miss1General',
  'missReveal',
]);

const ALLOWED_AREA_NEGATIVE_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'exprKey',
  'factorKey',
  'isNegativeFactor',
  'leftHeaderKey',
  'rightHeaderKey',
  'leftOptions',
  'rightOptions',
  'correctLeft',
  'correctRight',
  'resultExprKey',
  'leftProofNote',
  'rightProofNote',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1SignDrop',
  'miss1General',
  'missReveal',
]);

const ALLOWED_TILE_BUILD_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'diagnosticTag',
  'prompt',
  'sourceExprKey',
  'targetExprKey',
  'targetX',
  'targetOnes',
  'maxX',
  'maxOnes',
  'referenceTray',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1AddedNegX',
  'miss1Count',
  'missReveal',
]);

const ALLOWED_REF_TRAY_KEYS: ReadonlySet<string> = new Set(['xPos', 'xNeg', 'onePos', 'oneGroups']);

const ALLOWED_BALANCE_VEILED_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'veiled',
  'diagnosticTag',
  'prompt',
  'equationKey',
  'resolvedEquationKey',
  'leftBlocks',
  'leftTotal',
  'rightKnown',
  'operationalChoiceValue',
  'choices',
  'correctValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1Operational',
  'miss1High',
  'miss2',
]);

const ALLOWED_BALANCE_OPEN_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'veiled',
  'diagnosticTag',
  'prompt',
  'equationKey',
  'intermediateKey',
  'resolvedEquationKey',
  'substitutionKey',
  'left',
  'right',
  'resolvedLeft',
  'resolvedRight',
  'choices',
  'correctValue',
  'katexKeys',
  'exampleSpec',
  'hit',
  'miss1',
  'miss2',
]);

const ALLOWED_STEPPER_KEYS: ReadonlySet<string> = new Set([
  'id',
  'kind',
  'visualMode',
  'transitionBadge',
  'splitGroups',
  'subLeftPendingKey',
  'subRightPendingKey',
  'diagnosticTag',
  'prompt',
  'startNodeId',
  'targetNodeId',
  'substitutionKey',
  'canonicalPath',
  'nodes',
  'katexKeys',
  'exampleSpec',
  'hit',
  'missReveal',
]);

const ALLOWED_STEP_NODE_KEYS: ReadonlySet<string> = new Set([
  'equationKey',
  'left',
  'right',
  'groups',
  'groupContents',
  'splitHighlight',
  'actions',
]);

const ALLOWED_VALID_ACTION_KEYS: ReadonlySet<string> = new Set([
  'id',
  'label',
  'opTag',
  'previewTag',
  'ghost',
  'nextNodeId',
]);

const ALLOWED_MISS_ACTION_KEYS: ReadonlySet<string> = new Set([
  'id',
  'label',
  'previewTag',
  'miss',
  'diagnosticTag',
]);

const ALLOWED_GHOST_REMOVE_KEYS: ReadonlySet<string> = new Set(['type', 'count', 'side']);
const ALLOWED_GHOST_SPLIT_KEYS: ReadonlySet<string> = new Set(['type', 'groups']);

const SAFE_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const RAW_HTML_ENTITY_PATTERN = /&(?:[a-zA-Z][a-zA-Z0-9]+|#\d+|#x[0-9a-fA-F]+);/;
const FORBIDDEN_COPY_CHAR_CODES: ReadonlySet<number> = new Set([
  0x201c, 0x201d, 0x2018, 0x2019, 0x2013, 0x2014, 0x2022, 0x2026, 0x00a0, 0x200b, 0x200c, 0x200d,
  0xfeff,
]);

const NAMED_LATEX_KEY_MAP: Readonly<Record<string, string>> = Object.freeze({
  chk_l1_p1: '4 + 4 + 4 = 12',
  chk_l1_p3_2: '2(2) + 1 = 5',
  chk_l1_p3_5: '2(5) + 1 = 11',
  chk_l1_p3_10: '2(10) + 1 = 21',
  chk_l2_p2_a: '3(2) + 5 = 11',
  chk_l2_p2_b: '8(2) = 16',
  chk_l3_p3: '7 + 4 = 11',
  chk_l3_p4: '3(4) = 12',
  chk_l3_p5: '2(5) + 3 = 13 = 5 + 8',
  chk_l3_p6: '3(4) + 2 = 14 = 4 + 10',
  chk_l4_p1: '2(4) + 3 = 11',
  chk_l4_p2_bad: '2(1) + 6 = 8 \\ne 14',
  chk_l4_p2_ok: '2(4) + 6 = 14',
  chk_l4_p3: '3(3 + 2) = 15',
  chk_l4_p4: '2(7) - 5 = 9',
  chk_l4_p5: '-3(-3) + 4 = 13',
  chk_l4_p6: '5(5) - 7 = 18 = 2(5) + 8',
  chk_intro_l4: '2(4) + 1 = 9',
});

export const EXAMPLE_FORMAT_LATEX_KEYS: Readonly<
  Record<PreAlgebraExampleFormat, readonly string[]>
> = Object.freeze({
  'rule-machine': ['x=5', '2x+3', '2(5)+3', '2(5)+3=13'],
  'broken-claim': ['x+2', 'x=1', '1+2=3', 'x=2', '2+2=4'],
  'tile-builder': ['0', '2x+1', '3x-x+1', 'x', '-x'],
  'constraint-builder': ['x=3', '2x+5', '2(3)+5=11'],
  'multi-select-equiv': ['2x', 'x+x', '2+x', 'x=3'],
  'tile-simplify-choice': ['x+2+x', '2x+2', '2x', '2', '4x', 'x+3', 'x+2+x=2x+2'],
  'area-distribute': ['2(x+1)', '2', 'x', '+1', '2x', '+2', '2(x+1)=2x+2'],
  'balance-predict': ['4+3=?+1', '4+3=6+1', '4+3=7', '6+1=7'],
  'stepper-pan': ['x+2=6', 'x+2', '6', 'x=4', 'x', '4', '4+2=6'],
  'stepper-signed': ['x-2=4', 'x-2', '4', 'x=6', 'x', '6', '6-2=4'],
});

export const REGISTERED_PREALGEBRA_SPEC_IDS: readonly PreAlgebraSpecId[] = Object.freeze([
  'variables-and-structure',
  'like-terms-and-distributing',
  'equations-as-balanced-scales',
  'two-step-equations-undoing',
]);

const REGISTERED_SPEC_ID_SET: ReadonlySet<string> = new Set(REGISTERED_PREALGEBRA_SPEC_IDS);

const PREALGEBRA_SPEC_ALIASES: Readonly<Record<string, PreAlgebraSpecId>> = Object.freeze({
  'math-s3-16-u1-variables-and-structure': 'variables-and-structure',
  'math-s3-16-u4-like-terms-and-distributing': 'like-terms-and-distributing',
  'math-s3-16-u5-equations-as-balanced-scales': 'equations-as-balanced-scales',
  'math-s3-16-u5-two-step-equations-undoing': 'two-step-equations-undoing',
});

export type PreAlgebraSpecLoaderMap = Partial<Record<PreAlgebraSpecId, () => Promise<unknown>>>;

const DEFAULT_PREALGEBRA_SPEC_LOADERS: PreAlgebraSpecLoaderMap = Object.freeze({
  'variables-and-structure': () =>
    import('@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u1-l1-variables-and-structure.json'),
  'like-terms-and-distributing': () =>
    import('@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u4-l1-like-terms-and-distributing.json'),
  'equations-as-balanced-scales': () =>
    import('@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u5-l1-equations-as-balanced-scales.json'),
  'two-step-equations-undoing': () =>
    import('@curriculum/mathematics/stage-3/16-pre-algebra-expressions/u5-l2-two-step-equations-undoing.json'),
});
const defaultSpecCache = new Map<PreAlgebraSpecId, PreAlgebraLessonSpec>();

function assertNever(value: never, context = 'value'): never {
  throw new Error(`Unhandled pre-algebra ${context}: ${JSON.stringify(value)}`);
}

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
    throw new Error(`Invalid pre-algebra lesson spec: ${context} contains symbol keys.`);
  }
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      throw new Error(
        `Invalid pre-algebra lesson spec: ${context} contains forbidden key "${key}".`,
      );
    }
    if (!allowed.has(key)) {
      throw new Error(`Invalid pre-algebra lesson spec: ${context} contains unknown key "${key}".`);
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

function hasForbiddenCopyUnicode(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    if (FORBIDDEN_COPY_CHAR_CODES.has(value.charCodeAt(i))) {
      return true;
    }
  }
  return false;
}

function assertNonEmptyString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`Invalid pre-algebra lesson spec: "${field}" must be a non-empty string.`);
  }
  if (hasControlChars(value)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: "${field}" must not contain control characters.`,
    );
  }
  return value;
}

function assertLearnerCopyString(value: unknown, field: string): string {
  const text = assertNonEmptyString(value, field);
  if (text.includes(' -- ') || text.includes(' -> ')) {
    throw new Error(
      `Invalid pre-algebra lesson spec: "${field}" must not contain ASCII dash or arrow stand-ins.`,
    );
  }
  if (RAW_HTML_ENTITY_PATTERN.test(text)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: "${field}" must not contain raw HTML entities.`,
    );
  }
  if (hasForbiddenCopyUnicode(text)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: "${field}" must use plain ASCII punctuation.`,
    );
  }
  return text;
}

function assertCleanIdentifier(value: unknown, field: string): string {
  const str = assertNonEmptyString(value, field);
  if (str !== str.trim()) {
    throw new Error(
      `Invalid pre-algebra lesson spec: "${field}" must not have leading or trailing whitespace.`,
    );
  }
  if (FORBIDDEN_OBJECT_KEYS.has(str)) {
    throw new Error(`Invalid pre-algebra lesson spec: "${field}" uses a forbidden identifier.`);
  }
  return str;
}

function assertIntInRange(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new Error(
      `Invalid pre-algebra lesson spec: "${field}" must be an integer between ${min} and ${max}.`,
    );
  }
  return value;
}

function assertFiniteInRange(value: unknown, min: number, max: number, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new Error(
      `Invalid pre-algebra lesson spec: "${field}" must be a finite number between ${min} and ${max}.`,
    );
  }
  return value;
}

/**
 * Formats an integer linear expression `coeff * x + constant` into a canonical key
 * (for example: `(3, 2)` yields `"3x+2"`, `(1, 10)` yields `"x+10"`, `(4, -2)` yields `"4x-2"`).
 */
export function formatLinearExprKey(coeff: number, constant: number): string {
  const a = Math.trunc(coeff);
  const b = Math.trunc(constant);
  let head = '';
  if (a === 1) head = 'x';
  else if (a === -1) head = '-x';
  else if (a !== 0) head = `${a}x`;

  if (b === 0) {
    return head || '0';
  }
  if (head.length === 0) {
    return String(b);
  }
  return b > 0 ? `${head}+${b}` : `${head}-${Math.abs(b)}`;
}

/**
 * Formats an integer linear expression `coeff * x + constant` for learner prose interpolation.
 */
export function formatLinearExprDisplay(coeff: number, constant: number): string {
  const a = Math.trunc(coeff);
  const b = Math.trunc(constant);
  const parts: string[] = [];
  if (a === 1) parts.push('x');
  else if (a === -1) parts.push('-x');
  else if (a !== 0) parts.push(`${a}x`);

  if (b > 0) parts.push(parts.length > 0 ? `+ ${b}` : String(b));
  else if (b < 0) parts.push(parts.length > 0 ? `- ${Math.abs(b)}` : String(b));

  return parts.length > 0 ? parts.join(' ') : '0';
}

/**
 * Formats a linear substitution check key `coeff(xValue) + constant = total`.
 */
export function formatSubstitutionCheckKey(
  coeff: number,
  xValue: number,
  constant: number,
  total: number,
): string {
  const a = Math.trunc(coeff);
  const x = Math.trunc(xValue);
  const b = Math.trunc(constant);
  const t = Math.trunc(total);
  const term = `${a}(${x})`;
  if (b === 0) {
    return `${term}=${t}`;
  }
  return b > 0 ? `${term}+${b}=${t}` : `${term}-${Math.abs(b)}=${t}`;
}

type GrammarToken =
  | { readonly kind: 'number'; readonly value: string }
  | { readonly kind: 'var' }
  | { readonly kind: 'unknown' }
  | { readonly kind: 'op'; readonly value: '+' | '-' }
  | { readonly kind: 'rel'; readonly value: '=' | '!=' }
  | { readonly kind: 'lparen' }
  | { readonly kind: 'rparen' };

function tokenizeCanonicalAlgebraKey(key: string): readonly GrammarToken[] {
  const tokens: GrammarToken[] = [];
  let i = 0;

  while (i < key.length) {
    const ch = key[i];
    if (ch === ' ') {
      i += 1;
      continue;
    }
    if (ch === 'x') {
      tokens.push({ kind: 'var' });
      i += 1;
      continue;
    }
    if (ch === '?') {
      tokens.push({ kind: 'unknown' });
      i += 1;
      continue;
    }
    if (ch === '+' || ch === '-') {
      tokens.push({ kind: 'op', value: ch });
      i += 1;
      continue;
    }
    if (ch === '=') {
      tokens.push({ kind: 'rel', value: '=' });
      i += 1;
      continue;
    }
    if (ch === '!' && key[i + 1] === '=') {
      tokens.push({ kind: 'rel', value: '!=' });
      i += 2;
      continue;
    }
    if (ch === '(') {
      tokens.push({ kind: 'lparen' });
      i += 1;
      continue;
    }
    if (ch === ')') {
      tokens.push({ kind: 'rparen' });
      i += 1;
      continue;
    }
    const code = key.charCodeAt(i);
    if (code >= 0x30 && code <= 0x39) {
      let end = i + 1;
      while (end < key.length) {
        const c = key.charCodeAt(end);
        if (c < 0x30 || c > 0x39) {
          break;
        }
        end += 1;
      }
      const rawNum = key.slice(i, end);
      if ((rawNum.length > 1 && rawNum[0] === '0') || rawNum.length > 3) {
        throw new Error(`Invalid pre-algebra LaTeX key "${key}": unsupported integer "${rawNum}".`);
      }
      tokens.push({ kind: 'number', value: rawNum });
      i = end;
      continue;
    }

    throw new Error(`Invalid pre-algebra LaTeX key "${key}": disallowed character "${ch}".`);
  }

  return tokens;
}

function parseGrammarExpr(
  tokens: readonly GrammarToken[],
  start: number,
  end: number,
  depth: number,
  key: string,
): string {
  if (depth > 2) {
    throw new Error(`Invalid pre-algebra LaTeX key "${key}": parenthesis nesting exceeds limit.`);
  }
  if (start >= end) {
    throw new Error(`Invalid pre-algebra LaTeX key "${key}": empty expression segment.`);
  }

  const out: string[] = [];
  let cursor = start;
  let expectingTerm = true;

  while (cursor < end) {
    if (expectingTerm) {
      const tok = tokens[cursor];
      if (tok.kind === 'op') {
        out.push(tok.value);
        cursor += 1;
        if (cursor >= end) {
          throw new Error(`Invalid pre-algebra LaTeX key "${key}": dangling sign.`);
        }
      }

      let factorCount = 0;
      let prevFactorKind: 'number' | 'var' | 'unknown' | 'paren' | null = null;
      while (cursor < end) {
        const cur = tokens[cursor];
        if (cur.kind === 'op' || cur.kind === 'rel' || cur.kind === 'rparen') {
          break;
        }
        if (cur.kind === 'number') {
          if (
            prevFactorKind === 'number' ||
            prevFactorKind === 'var' ||
            prevFactorKind === 'unknown'
          ) {
            throw new Error(`Invalid pre-algebra LaTeX key "${key}": malformed numeric factor.`);
          }
          out.push(cur.value);
          prevFactorKind = 'number';
          factorCount += 1;
          cursor += 1;
        } else if (cur.kind === 'var') {
          if (prevFactorKind === 'var' || prevFactorKind === 'unknown') {
            throw new Error(`Invalid pre-algebra LaTeX key "${key}": malformed variable factor.`);
          }
          out.push('x');
          prevFactorKind = 'var';
          factorCount += 1;
          cursor += 1;
        } else if (cur.kind === 'unknown') {
          if (prevFactorKind !== null) {
            throw new Error(
              `Invalid pre-algebra LaTeX key "${key}": malformed unknown placeholder.`,
            );
          }
          out.push('\\square');
          prevFactorKind = 'unknown';
          factorCount += 1;
          cursor += 1;
        } else if (cur.kind === 'lparen') {
          let parenDepth = 1;
          let closeIdx = cursor + 1;
          while (closeIdx < end && parenDepth > 0) {
            if (tokens[closeIdx].kind === 'lparen') parenDepth += 1;
            else if (tokens[closeIdx].kind === 'rparen') parenDepth -= 1;
            if (parenDepth === 0) break;
            closeIdx += 1;
          }
          if (parenDepth !== 0 || closeIdx >= end) {
            throw new Error(`Invalid pre-algebra LaTeX key "${key}": unbalanced parentheses.`);
          }
          const inner = parseGrammarExpr(tokens, cursor + 1, closeIdx, depth + 1, key);
          out.push(`(${inner})`);
          prevFactorKind = 'paren';
          factorCount += 1;
          cursor = closeIdx + 1;
        }
      }

      if (factorCount === 0) {
        throw new Error(`Invalid pre-algebra LaTeX key "${key}": expected term.`);
      }
      expectingTerm = false;
    } else {
      const tok = tokens[cursor];
      if (tok.kind !== 'op') {
        throw new Error(`Invalid pre-algebra LaTeX key "${key}": unexpected token.`);
      }
      out.push(` ${tok.value} `);
      cursor += 1;
      expectingTerm = true;
      if (cursor >= end) {
        throw new Error(`Invalid pre-algebra LaTeX key "${key}": trailing operator.`);
      }
    }
  }

  if (expectingTerm) {
    throw new Error(`Invalid pre-algebra LaTeX key "${key}": incomplete expression.`);
  }
  return out.join('');
}

/**
 * Maps an allowlisted pre-algebra expression or equation key into canonical LaTeX.
 * Strictly rejects arbitrary raw LaTeX commands, backslashes, braces, control characters,
 * prototype-pollution keys, unbalanced parentheses, and malformed expressions.
 */
export function formatCanonicalPreAlgebraLatex(key: string): string {
  if (
    typeof key !== 'string' ||
    key.length === 0 ||
    key.length > 48 ||
    key !== key.trim() ||
    hasControlChars(key) ||
    FORBIDDEN_OBJECT_KEYS.has(key)
  ) {
    throw new Error('Invalid pre-algebra LaTeX key: key must be a non-empty safe string.');
  }

  if (Object.hasOwn(NAMED_LATEX_KEY_MAP, key)) {
    return NAMED_LATEX_KEY_MAP[key];
  }

  const tokens = tokenizeCanonicalAlgebraKey(key);
  if (tokens.length === 0) {
    throw new Error(`Invalid pre-algebra LaTeX key "${key}": empty token sequence.`);
  }

  const relIndices: number[] = [];
  for (let i = 0; i < tokens.length; i += 1) {
    if (tokens[i].kind === 'rel') {
      relIndices.push(i);
    }
  }
  if (relIndices.length > 2) {
    throw new Error(`Invalid pre-algebra LaTeX key "${key}": too many relation operators.`);
  }

  if (relIndices.length === 0) {
    return parseGrammarExpr(tokens, 0, tokens.length, 0, key);
  }

  const segments: string[] = [];
  let segStart = 0;
  for (const relIdx of relIndices) {
    segments.push(parseGrammarExpr(tokens, segStart, relIdx, 0, key));
    const relTok = tokens[relIdx];
    segments.push(relTok.kind === 'rel' && relTok.value === '!=' ? ' \\ne ' : ' = ');
    segStart = relIdx + 1;
  }
  segments.push(parseGrammarExpr(tokens, segStart, tokens.length, 0, key));
  return segments.join('');
}

function assertLatexKey(value: unknown, field: string): string {
  const key = assertCleanIdentifier(value, field);
  formatCanonicalPreAlgebraLatex(key);
  return key;
}

function parseKatexKeys(raw: unknown, field: string): readonly string[] {
  if (!Array.isArray(raw)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field} must be an array.`);
  }
  const keys: string[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length; i += 1) {
    const key = assertLatexKey(raw[i], `${field}[${i}]`);
    if (!seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
  }
  return keys;
}

function parseFeedbackCopy(raw: unknown, field: string): PreAlgebraFeedbackCopy {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field} must be an object.`);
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
): PreAlgebraFeedbackTemplateCopy {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field} must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_TEMPLATE_FEEDBACK_KEYS, field);
  const title = assertLearnerCopyString(raw.title, `${field}.title`);
  const bodyTemplate = assertLearnerCopyString(raw.bodyTemplate, `${field}.bodyTemplate`);
  for (const token of requiredTokens) {
    if (!bodyTemplate.includes(token)) {
      throw new Error(
        `Invalid pre-algebra lesson spec: ${field}.bodyTemplate must include "${token}".`,
      );
    }
  }
  return { title, bodyTemplate };
}

function parsePanTermLoad(raw: unknown, field: string, allowNegativeOnes = false): PanTermLoad {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field} must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_PAN_LOAD_KEYS, field);
  const x = assertIntInRange(raw.x, 0, 8, `${field}.x`);
  const ones = assertIntInRange(raw.ones, allowNegativeOnes ? -20 : 0, 20, `${field}.ones`);
  const alignGroups =
    raw.alignGroups !== undefined
      ? assertIntInRange(raw.alignGroups, 1, 5, `${field}.alignGroups`)
      : undefined;
  const cancelledPairs =
    raw.cancelledPairs !== undefined
      ? assertIntInRange(raw.cancelledPairs, 0, 10, `${field}.cancelledPairs`)
      : undefined;
  return {
    x,
    ones,
    ...(alignGroups !== undefined ? { alignGroups } : {}),
    ...(cancelledPairs !== undefined ? { cancelledPairs } : {}),
  };
}

function parseChoices(
  raw: unknown,
  minLength: number,
  maxLength: number,
  correctValueRaw: unknown,
  field: string,
): { readonly choices: readonly PreAlgebraChoiceOption[]; readonly correctValue: string } {
  if (!Array.isArray(raw) || raw.length < minLength || raw.length > maxLength) {
    throw new Error(
      `Invalid pre-algebra lesson spec: ${field} must have between ${minLength} and ${maxLength} choices.`,
    );
  }
  const seenValues = new Set<string>();
  const choices: PreAlgebraChoiceOption[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const item = raw[i];
    const itemField = `${field}[${i}]`;
    if (!isPlainObject(item)) {
      throw new Error(`Invalid pre-algebra lesson spec: ${itemField} must be an object.`);
    }
    assertAllowedKeys(item, ALLOWED_CHOICE_KEYS, itemField);
    const value = assertCleanIdentifier(item.value, `${itemField}.value`);
    const label =
      item.label !== undefined
        ? assertLearnerCopyString(item.label, `${itemField}.label`)
        : undefined;
    const exprKey =
      item.exprKey !== undefined ? assertLatexKey(item.exprKey, `${itemField}.exprKey`) : undefined;
    if (label === undefined && exprKey === undefined) {
      throw new Error(
        `Invalid pre-algebra lesson spec: ${itemField} must provide label or exprKey.`,
      );
    }
    if (seenValues.has(value)) {
      throw new Error(`Invalid pre-algebra lesson spec: duplicate choice value "${value}".`);
    }
    seenValues.add(value);
    choices.push({
      value,
      ...(label !== undefined ? { label } : {}),
      ...(exprKey !== undefined ? { exprKey } : {}),
    });
  }
  const correctValue = assertCleanIdentifier(correctValueRaw, `${field}.correctValue`);
  if (!seenValues.has(correctValue)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: correctValue "${correctValue}" is not listed in ${field}.`,
    );
  }
  return { choices, correctValue };
}

function parseExampleSpec(raw: unknown, field: string): PreAlgebraExampleSpec {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field} must be an object.`);
  }
  assertAllowedKeys(raw, ALLOWED_EXAMPLE_KEYS, field);
  const format = raw.format as PreAlgebraExampleFormat;
  if (typeof format !== 'string' || !VALID_EXAMPLE_FORMATS.has(format)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field}.format is unsupported.`);
  }
  const title = assertLearnerCopyString(raw.title, `${field}.title`);
  if (!Array.isArray(raw.bullets) || raw.bullets.length === 0 || raw.bullets.length > 4) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field}.bullets must have 1 to 4 entries.`);
  }
  const bullets = raw.bullets.map((entry, idx) =>
    assertLearnerCopyString(entry, `${field}.bullets[${idx}]`),
  );
  let showZeroPairNote: boolean | undefined;
  if (raw.showZeroPairNote !== undefined) {
    if (typeof raw.showZeroPairNote !== 'boolean') {
      throw new Error(
        `Invalid pre-algebra lesson spec: ${field}.showZeroPairNote must be boolean.`,
      );
    }
    showZeroPairNote = raw.showZeroPairNote;
  }
  const katexKeys =
    raw.katexKeys !== undefined ? parseKatexKeys(raw.katexKeys, `${field}.katexKeys`) : undefined;

  return {
    format,
    title,
    bullets,
    ...(showZeroPairNote !== undefined ? { showZeroPairNote } : {}),
    ...(katexKeys !== undefined ? { katexKeys } : {}),
  };
}

function parseIntroSpec(raw: unknown): PreAlgebraIntroSpec {
  const field = 'intro';
  if (!isPlainObject(raw)) {
    throw new Error('Invalid pre-algebra lesson spec: intro must be an object.');
  }
  const variant = raw.variant;
  if (
    variant !== 'rule-machine' &&
    variant !== 'tiles-and-area' &&
    variant !== 'balance-scale' &&
    variant !== 'two-step-undoing'
  ) {
    throw new Error('Invalid pre-algebra lesson spec: intro.variant is unsupported.');
  }

  const pillLabel = assertLearnerCopyString(raw.pillLabel, `${field}.pillLabel`);
  const heading = assertLearnerCopyString(raw.heading, `${field}.heading`);
  const caption = assertLearnerCopyString(raw.caption, `${field}.caption`);
  const startCtaLabel = assertLearnerCopyString(raw.startCtaLabel, `${field}.startCtaLabel`);
  const katexKeys = parseKatexKeys(raw.katexKeys, `${field}.katexKeys`);

  switch (variant) {
    case 'rule-machine': {
      assertAllowedKeys(raw, ALLOWED_INTRO_RULE_MACHINE_KEYS, field);
      const dummyRuleKey = assertLatexKey(raw.dummyRuleKey, `${field}.dummyRuleKey`);
      const dummyCoeff = assertIntInRange(raw.dummyCoeff, 1, 10, `${field}.dummyCoeff`);
      const dummyConstant = assertIntInRange(raw.dummyConstant, -20, 20, `${field}.dummyConstant`);
      if (!Array.isArray(raw.toggleInputs) || raw.toggleInputs.length !== 2) {
        throw new Error('Invalid pre-algebra lesson spec: intro.toggleInputs must have length 2.');
      }
      const in0 = assertIntInRange(raw.toggleInputs[0], 1, 20, `${field}.toggleInputs[0]`);
      const in1 = assertIntInRange(raw.toggleInputs[1], 1, 20, `${field}.toggleInputs[1]`);
      if (in0 === in1) {
        throw new Error('Invalid pre-algebra lesson spec: intro.toggleInputs must be distinct.');
      }
      if (!Array.isArray(raw.toggleLabels) || raw.toggleLabels.length !== 2) {
        throw new Error('Invalid pre-algebra lesson spec: intro.toggleLabels must have length 2.');
      }
      const lbl0 = assertLearnerCopyString(raw.toggleLabels[0], `${field}.toggleLabels[0]`);
      const lbl1 = assertLearnerCopyString(raw.toggleLabels[1], `${field}.toggleLabels[1]`);
      return {
        variant: 'rule-machine',
        pillLabel,
        heading,
        caption,
        startCtaLabel,
        dummyRuleKey,
        dummyCoeff,
        dummyConstant,
        toggleInputs: [in0, in1] as const,
        toggleLabels: [lbl0, lbl1] as const,
        katexKeys,
      };
    }

    case 'tiles-and-area': {
      assertAllowedKeys(raw, ALLOWED_INTRO_TILES_AREA_KEYS, field);
      return {
        variant: 'tiles-and-area',
        pillLabel,
        heading,
        caption,
        startCtaLabel,
        dummyAreaExprKey: assertLatexKey(raw.dummyAreaExprKey, `${field}.dummyAreaExprKey`),
        dummyFactorKey: assertLatexKey(raw.dummyFactorKey, `${field}.dummyFactorKey`),
        dummyLeftHeaderKey: assertLatexKey(raw.dummyLeftHeaderKey, `${field}.dummyLeftHeaderKey`),
        dummyRightHeaderKey: assertLatexKey(
          raw.dummyRightHeaderKey,
          `${field}.dummyRightHeaderKey`,
        ),
        dummyLeftProductKey: assertLatexKey(
          raw.dummyLeftProductKey,
          `${field}.dummyLeftProductKey`,
        ),
        dummyRightProductKey: assertLatexKey(
          raw.dummyRightProductKey,
          `${field}.dummyRightProductKey`,
        ),
        dummyZeroPairLabel: assertLearnerCopyString(
          raw.dummyZeroPairLabel,
          `${field}.dummyZeroPairLabel`,
        ),
        katexKeys,
      };
    }

    case 'balance-scale': {
      assertAllowedKeys(raw, ALLOWED_INTRO_BALANCE_KEYS, field);
      return {
        variant: 'balance-scale',
        pillLabel,
        heading,
        caption,
        startCtaLabel,
        dummyEquationKey: assertLatexKey(raw.dummyEquationKey, `${field}.dummyEquationKey`),
        dummyResolvedKey: assertLatexKey(raw.dummyResolvedKey, `${field}.dummyResolvedKey`),
        startLeft: parsePanTermLoad(raw.startLeft, `${field}.startLeft`),
        startRight: parsePanTermLoad(raw.startRight, `${field}.startRight`),
        afterLeft: parsePanTermLoad(raw.afterLeft, `${field}.afterLeft`),
        afterRight: parsePanTermLoad(raw.afterRight, `${field}.afterRight`),
        previewLabel: assertLearnerCopyString(raw.previewLabel, `${field}.previewLabel`),
        resetLabel: assertLearnerCopyString(raw.resetLabel, `${field}.resetLabel`),
        katexKeys,
      };
    }

    case 'two-step-undoing': {
      assertAllowedKeys(raw, ALLOWED_INTRO_TWO_STEP_KEYS, field);
      if (!Array.isArray(raw.steps) || raw.steps.length < 2 || raw.steps.length > 5) {
        throw new Error('Invalid pre-algebra lesson spec: intro.steps must have 2 to 5 steps.');
      }
      const steps: IntroEquationStepSpec[] = raw.steps.map((stepRaw, idx) => {
        const sField = `${field}.steps[${idx}]`;
        if (!isPlainObject(stepRaw)) {
          throw new Error(`Invalid pre-algebra lesson spec: ${sField} must be an object.`);
        }
        assertAllowedKeys(stepRaw, ALLOWED_INTRO_STEP_KEYS, sField);
        const equationKey = assertLatexKey(stepRaw.equationKey, `${sField}.equationKey`);
        const opTag =
          stepRaw.opTag === null ? null : assertLearnerCopyString(stepRaw.opTag, `${sField}.opTag`);
        return { equationKey, opTag };
      });
      return {
        variant: 'two-step-undoing',
        pillLabel,
        heading,
        caption,
        startCtaLabel,
        transitionBadge: assertLearnerCopyString(raw.transitionBadge, `${field}.transitionBadge`),
        steps,
        dummyCheckKey: assertLatexKey(raw.dummyCheckKey, `${field}.dummyCheckKey`),
        katexKeys,
      };
    }

    default:
      return assertNever(variant, 'intro variant');
  }
}

function parseScaleGhost(raw: unknown, field: string): ScaleGhostSpec {
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field} must be an object.`);
  }
  if (raw.type === 'remove-ones' || raw.type === 'remove-x') {
    assertAllowedKeys(raw, ALLOWED_GHOST_REMOVE_KEYS, field);
    const count = assertIntInRange(raw.count, 1, 10, `${field}.count`);
    let side: 'both' | 'left-only' | undefined;
    if (raw.side !== undefined) {
      if (raw.side !== 'both' && raw.side !== 'left-only') {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.side must be both or left-only.`,
        );
      }
      side = raw.side;
    }
    return {
      type: raw.type,
      count,
      ...(side !== undefined ? { side } : {}),
    };
  }
  if (raw.type === 'split-groups') {
    assertAllowedKeys(raw, ALLOWED_GHOST_SPLIT_KEYS, field);
    const groups = assertIntInRange(raw.groups, 2, 5, `${field}.groups`);
    return { type: 'split-groups', groups };
  }
  throw new Error(`Invalid pre-algebra lesson spec: ${field}.type is unsupported.`);
}

function validateEquationStepperDag(
  nodes: Readonly<Record<string, EquationStepNodeSpec>>,
  startNodeId: string,
  targetNodeId: string,
  canonicalPath: readonly string[],
  field: string,
): void {
  if (!Object.hasOwn(nodes, startNodeId)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: ${field}.startNodeId "${startNodeId}" does not exist.`,
    );
  }
  if (!Object.hasOwn(nodes, targetNodeId)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: ${field}.targetNodeId "${targetNodeId}" does not exist.`,
    );
  }
  if (startNodeId === targetNodeId) {
    throw new Error(
      `Invalid pre-algebra lesson spec: ${field}.startNodeId must differ from targetNodeId.`,
    );
  }
  if (nodes[targetNodeId].actions.length !== 0) {
    throw new Error(
      `Invalid pre-algebra lesson spec: ${field} terminal targetNodeId "${targetNodeId}" must have zero actions.`,
    );
  }

  const nodeIds = Object.keys(nodes);
  const adjacency = new Map<string, readonly string[]>();

  for (const nodeId of nodeIds) {
    const node = nodes[nodeId];
    const nextIds: string[] = [];
    for (const action of node.actions) {
      if ('nextNodeId' in action) {
        if (!Object.hasOwn(nodes, action.nextNodeId)) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.nodes.${nodeId} action "${action.id}" references missing node "${action.nextNodeId}".`,
          );
        }
        nextIds.push(action.nextNodeId);
      }
    }
    if (nodeId !== targetNodeId && nextIds.length === 0) {
      throw new Error(
        `Invalid pre-algebra lesson spec: ${field}.nodes.${nodeId} has no valid outgoing transition.`,
      );
    }
    adjacency.set(nodeId, nextIds);
  }

  // Strict 3-color DFS acyclicity verification across the entire node graph.
  const color = new Map<string, 0 | 1 | 2>();
  const dfsCycleCheck = (nodeId: string): void => {
    color.set(nodeId, 1);
    for (const nextId of adjacency.get(nodeId) ?? []) {
      const nextColor = color.get(nextId) ?? 0;
      if (nextColor === 1) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field} step graph contains a cycle involving "${nextId}".`,
        );
      }
      if (nextColor === 0) {
        dfsCycleCheck(nextId);
      }
    }
    color.set(nodeId, 2);
  };
  for (const nodeId of nodeIds) {
    if ((color.get(nodeId) ?? 0) === 0) {
      dfsCycleCheck(nodeId);
    }
  }

  // Verify every node reachable from startNodeId can reach targetNodeId (zero dead ends).
  const reachableFromStart = new Set<string>();
  const forwardStack: string[] = [startNodeId];
  while (forwardStack.length > 0) {
    const cur = forwardStack.pop()!;
    if (reachableFromStart.has(cur)) continue;
    reachableFromStart.add(cur);
    for (const nextId of adjacency.get(cur) ?? []) {
      forwardStack.push(nextId);
    }
  }

  if (!reachableFromStart.has(targetNodeId)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: ${field}.targetNodeId "${targetNodeId}" is unreachable from "${startNodeId}".`,
    );
  }

  const reverseAdj = new Map<string, string[]>();
  for (const nodeId of nodeIds) {
    reverseAdj.set(nodeId, []);
  }
  for (const [fromId, targets] of adjacency.entries()) {
    for (const toId of targets) {
      reverseAdj.get(toId)!.push(fromId);
    }
  }

  const canReachTarget = new Set<string>();
  const revStack: string[] = [targetNodeId];
  while (revStack.length > 0) {
    const cur = revStack.pop()!;
    if (canReachTarget.has(cur)) continue;
    canReachTarget.add(cur);
    for (const prevId of reverseAdj.get(cur) ?? []) {
      revStack.push(prevId);
    }
  }

  for (const nodeId of reachableFromStart) {
    if (!canReachTarget.has(nodeId)) {
      throw new Error(
        `Invalid pre-algebra lesson spec: ${field}.nodes.${nodeId} is a dead end that cannot reach "${targetNodeId}".`,
      );
    }
  }

  // Verify canonicalPath follows valid directed edges from startNodeId to targetNodeId.
  if (
    canonicalPath.length < 2 ||
    canonicalPath[0] !== startNodeId ||
    canonicalPath[canonicalPath.length - 1] !== targetNodeId
  ) {
    throw new Error(
      `Invalid pre-algebra lesson spec: ${field}.canonicalPath must start at "${startNodeId}" and end at "${targetNodeId}".`,
    );
  }
  for (let i = 0; i < canonicalPath.length - 1; i += 1) {
    const fromId = canonicalPath[i];
    const toId = canonicalPath[i + 1];
    const validEdge = nodes[fromId]?.actions.some(
      (action) => 'nextNodeId' in action && action.nextNodeId === toId,
    );
    if (!validEdge) {
      throw new Error(
        `Invalid pre-algebra lesson spec: ${field}.canonicalPath edge "${fromId}" to "${toId}" does not exist.`,
      );
    }
  }
}

function parsePuzzleSpec(raw: unknown, index: number): PreAlgebraPuzzleSpec {
  const field = `puzzles[${index}]`;
  if (!isPlainObject(raw)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field} must be an object.`);
  }

  const kind = raw.kind as PreAlgebraPuzzleKind;
  if (typeof kind !== 'string' || !VALID_PUZZLE_KINDS.has(kind)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field}.kind is unsupported.`);
  }

  const id = assertCleanIdentifier(raw.id, `${field}.id`);
  const diagnosticTag = raw.diagnosticTag as PreAlgebraMisconceptionId;
  if (typeof diagnosticTag !== 'string' || !VALID_MISCONCEPTIONS.has(diagnosticTag)) {
    throw new Error(`Invalid pre-algebra lesson spec: ${field}.diagnosticTag is unsupported.`);
  }
  const prompt = assertLearnerCopyString(raw.prompt, `${field}.prompt`);
  const katexKeys = parseKatexKeys(raw.katexKeys, `${field}.katexKeys`);
  const exampleSpec =
    raw.exampleSpec !== undefined
      ? parseExampleSpec(raw.exampleSpec, `${field}.exampleSpec`)
      : undefined;

  switch (kind) {
    case 'rule-machine-eval': {
      assertAllowedKeys(raw, ALLOWED_RULE_MACHINE_EVAL_KEYS, field);
      const expressionKey = assertLatexKey(raw.expressionKey, `${field}.expressionKey`);
      const inputKey = assertLatexKey(raw.inputKey, `${field}.inputKey`);
      const xValue = assertIntInRange(raw.xValue, 1, 20, `${field}.xValue`);
      const copies = assertIntInRange(raw.copies, 2, 10, `${field}.copies`);
      const proofKey = assertLatexKey(raw.proofKey, `${field}.proofKey`);
      const proofPill = assertLearnerCopyString(raw.proofPill, `${field}.proofPill`);
      const { choices, correctValue } = parseChoices(
        raw.choices,
        3,
        3,
        raw.correctValue,
        `${field}.choices`,
      );
      if (correctValue !== String(copies * xValue)) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.correctValue must equal copies * xValue (${copies * xValue}).`,
        );
      }
      const concatChoiceValue =
        raw.concatChoiceValue !== undefined
          ? assertCleanIdentifier(raw.concatChoiceValue, `${field}.concatChoiceValue`)
          : undefined;
      const result: RuleMachineEvalPuzzleSpec = {
        id,
        kind: 'rule-machine-eval',
        diagnosticTag,
        prompt,
        expressionKey,
        inputKey,
        xValue,
        copies,
        proofKey,
        proofPill,
        choices: [choices[0], choices[1], choices[2]] as const,
        correctValue,
        ...(concatChoiceValue !== undefined ? { concatChoiceValue } : {}),
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1Concat: parseFeedbackCopy(raw.miss1Concat, `${field}.miss1Concat`),
        miss1Add: parseFeedbackCopy(raw.miss1Add, `${field}.miss1Add`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'broken-claim': {
      const claimVariant = raw.claimVariant;
      const context = assertLearnerCopyString(raw.context, `${field}.context`);
      const { choices, correctValue } = parseChoices(
        raw.choices,
        2,
        2,
        raw.correctValue,
        `${field}.choices`,
      );
      const hit = parseFeedbackCopy(raw.hit, `${field}.hit`);
      const miss = parseFeedbackCopy(raw.miss, `${field}.miss`);

      if (claimVariant === 'table-compare') {
        assertAllowedKeys(raw, ALLOWED_BROKEN_CLAIM_TABLE_KEYS, field);
        const leftKey = assertLatexKey(raw.leftKey, `${field}.leftKey`);
        const rightKey = assertLatexKey(raw.rightKey, `${field}.rightKey`);
        if (!Array.isArray(raw.proofRows) || raw.proofRows.length < 2 || raw.proofRows.length > 6) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.proofRows must contain 2 to 6 rows.`,
          );
        }
        const proofRows: BrokenClaimProofRow[] = raw.proofRows.map((rowRaw, rIdx) => {
          const rField = `${field}.proofRows[${rIdx}]`;
          if (!isPlainObject(rowRaw)) {
            throw new Error(`Invalid pre-algebra lesson spec: ${rField} must be an object.`);
          }
          assertAllowedKeys(rowRaw, ALLOWED_PROOF_ROW_KEYS, rField);
          const relation = rowRaw.relation as BrokenClaimRelation;
          if (typeof relation !== 'string' || !VALID_RELATIONS.has(relation)) {
            throw new Error(`Invalid pre-algebra lesson spec: ${rField}.relation is unsupported.`);
          }
          let isCounter: boolean | undefined;
          if (rowRaw.isCounter !== undefined) {
            if (typeof rowRaw.isCounter !== 'boolean') {
              throw new Error(
                `Invalid pre-algebra lesson spec: ${rField}.isCounter must be boolean.`,
              );
            }
            isCounter = rowRaw.isCounter;
          }
          return {
            inputKey: assertLatexKey(rowRaw.inputKey, `${rField}.inputKey`),
            leftVal: assertIntInRange(rowRaw.leftVal, -100, 100, `${rField}.leftVal`),
            rightVal: assertIntInRange(rowRaw.rightVal, -100, 100, `${rField}.rightVal`),
            relation,
            ...(isCounter !== undefined ? { isCounter } : {}),
          };
        });
        const result: BrokenClaimPuzzleSpec = {
          id,
          kind: 'broken-claim',
          claimVariant: 'table-compare',
          diagnosticTag,
          context,
          prompt,
          leftKey,
          rightKey,
          proofRows,
          choices: [choices[0], choices[1]] as const,
          correctValue,
          katexKeys,
          ...(exampleSpec !== undefined ? { exampleSpec } : {}),
          hit,
          miss,
        };
        return result;
      }

      if (claimVariant === 'tile-counterexample') {
        assertAllowedKeys(raw, ALLOWED_BROKEN_CLAIM_TILE_KEYS, field);
        const leftVal = assertIntInRange(raw.leftVal, -100, 100, `${field}.leftVal`);
        const rightVal = assertIntInRange(raw.rightVal, -100, 100, `${field}.rightVal`);
        if (leftVal === rightVal) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field} counterexample leftVal and rightVal must differ.`,
          );
        }
        const result: BrokenClaimPuzzleSpec = {
          id,
          kind: 'broken-claim',
          claimVariant: 'tile-counterexample',
          diagnosticTag,
          context,
          prompt,
          leftKey: assertLatexKey(raw.leftKey, `${field}.leftKey`),
          rightKey: assertLatexKey(raw.rightKey, `${field}.rightKey`),
          proofTestX: assertIntInRange(raw.proofTestX, 1, 20, `${field}.proofTestX`),
          leftProofKey: assertLatexKey(raw.leftProofKey, `${field}.leftProofKey`),
          rightProofKey: assertLatexKey(raw.rightProofKey, `${field}.rightProofKey`),
          leftVal,
          rightVal,
          leftTiles: parsePanTermLoad(raw.leftTiles, `${field}.leftTiles`),
          rightTiles: parsePanTermLoad(raw.rightTiles, `${field}.rightTiles`),
          choices: [choices[0], choices[1]] as const,
          correctValue,
          katexKeys,
          ...(exampleSpec !== undefined ? { exampleSpec } : {}),
          hit,
          miss,
        };
        return result;
      }

      if (claimVariant === 'scale-tip') {
        assertAllowedKeys(raw, ALLOWED_BROKEN_CLAIM_SCALE_KEYS, field);
        const panTiltDelta = assertFiniteInRange(
          raw.panTiltDelta,
          -20,
          20,
          `${field}.panTiltDelta`,
        );
        if (panTiltDelta === 0) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.panTiltDelta must be non-zero.`,
          );
        }
        const result: BrokenClaimPuzzleSpec = {
          id,
          kind: 'broken-claim',
          claimVariant: 'scale-tip',
          diagnosticTag,
          context,
          prompt,
          equationKey: assertLatexKey(raw.equationKey, `${field}.equationKey`),
          leftStart: parsePanTermLoad(raw.leftStart, `${field}.leftStart`),
          leftAfter: parsePanTermLoad(raw.leftAfter, `${field}.leftAfter`),
          rightPan: parsePanTermLoad(raw.rightPan, `${field}.rightPan`),
          panTiltDelta,
          choices: [choices[0], choices[1]] as const,
          correctValue,
          katexKeys,
          ...(exampleSpec !== undefined ? { exampleSpec } : {}),
          hit,
          miss,
        };
        return result;
      }

      if (claimVariant === 'partial-division') {
        assertAllowedKeys(raw, ALLOWED_BROKEN_CLAIM_DIV_KEYS, field);
        const result: BrokenClaimPuzzleSpec = {
          id,
          kind: 'broken-claim',
          claimVariant: 'partial-division',
          diagnosticTag,
          context,
          prompt,
          equationKey: assertLatexKey(raw.equationKey, `${field}.equationKey`),
          badStepKey: assertLatexKey(raw.badStepKey, `${field}.badStepKey`),
          goodStepKey: assertLatexKey(raw.goodStepKey, `${field}.goodStepKey`),
          badRootKey: assertLatexKey(raw.badRootKey, `${field}.badRootKey`),
          badCheckKey: assertLatexKey(raw.badCheckKey, `${field}.badCheckKey`),
          goodCheckKey: assertLatexKey(raw.goodCheckKey, `${field}.goodCheckKey`),
          choices: [choices[0], choices[1]] as const,
          correctValue,
          katexKeys,
          ...(exampleSpec !== undefined ? { exampleSpec } : {}),
          hit,
          miss,
        };
        return result;
      }

      throw new Error(`Invalid pre-algebra lesson spec: ${field}.claimVariant is unsupported.`);
    }

    case 'rule-machine-probe': {
      assertAllowedKeys(raw, ALLOWED_RULE_MACHINE_PROBE_KEYS, field);
      if (!isPlainObject(raw.initialProbe)) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.initialProbe must be an object.`,
        );
      }
      assertAllowedKeys(raw.initialProbe, ALLOWED_INITIAL_PROBE_KEYS, `${field}.initialProbe`);
      const initialProbe = {
        input: assertIntInRange(raw.initialProbe.input, -20, 50, `${field}.initialProbe.input`),
        inputKey: assertLatexKey(raw.initialProbe.inputKey, `${field}.initialProbe.inputKey`),
        output: assertIntInRange(
          raw.initialProbe.output,
          -100,
          200,
          `${field}.initialProbe.output`,
        ),
      };

      if (!Array.isArray(raw.probes) || raw.probes.length < 2 || raw.probes.length > 5) {
        throw new Error(`Invalid pre-algebra lesson spec: ${field}.probes must have 2 to 5 rows.`);
      }
      const seenProbeInputs = new Set<number>();
      const probes: RuleMachineProbeRow[] = raw.probes.map((pRaw, pIdx) => {
        const pField = `${field}.probes[${pIdx}]`;
        if (!isPlainObject(pRaw)) {
          throw new Error(`Invalid pre-algebra lesson spec: ${pField} must be an object.`);
        }
        assertAllowedKeys(pRaw, ALLOWED_PROBE_ROW_KEYS, pField);
        const input = assertIntInRange(pRaw.input, -20, 50, `${pField}.input`);
        if (seenProbeInputs.has(input)) {
          throw new Error(`Invalid pre-algebra lesson spec: duplicate probe input ${input}.`);
        }
        seenProbeInputs.add(input);
        return {
          input,
          inputKey: assertLatexKey(pRaw.inputKey, `${pField}.inputKey`),
          output: assertIntInRange(pRaw.output, -100, 200, `${pField}.output`),
          proofKey: assertLatexKey(pRaw.proofKey, `${pField}.proofKey`),
        };
      });
      if (!seenProbeInputs.has(initialProbe.input)) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.initialProbe.input must match one of probes.`,
        );
      }

      const { choices, correctValue } = parseChoices(
        raw.choices,
        3,
        3,
        raw.correctValue,
        `${field}.choices`,
      );
      const correctExprKey = assertLatexKey(raw.correctExprKey, `${field}.correctExprKey`);

      const result: RuleMachineProbePuzzleSpec = {
        id,
        kind: 'rule-machine-probe',
        diagnosticTag,
        prompt,
        initialProbe,
        probes,
        choices: [choices[0], choices[1], choices[2]] as const,
        correctValue,
        correctExprKey,
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1OneProbe: parseFeedbackCopy(raw.miss1OneProbe, `${field}.miss1OneProbe`),
        miss1MultiProbe: parseFeedbackCopy(raw.miss1MultiProbe, `${field}.miss1MultiProbe`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'rule-machine-build': {
      assertAllowedKeys(raw, ALLOWED_RULE_MACHINE_BUILD_KEYS, field);
      const maxX = assertIntInRange(raw.maxX, 1, 8, `${field}.maxX`);
      const maxOnes = assertIntInRange(raw.maxOnes, 1, 12, `${field}.maxOnes`);
      const targetX = assertIntInRange(raw.targetX, 1, maxX, `${field}.targetX`);
      const targetOnes = assertIntInRange(raw.targetOnes, 0, maxOnes, `${field}.targetOnes`);
      const result: RuleMachineBuildPuzzleSpec = {
        id,
        kind: 'rule-machine-build',
        diagnosticTag,
        prompt,
        targetExprKey: assertLatexKey(raw.targetExprKey, `${field}.targetExprKey`),
        targetX,
        targetOnes,
        maxX,
        maxOnes,
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1Collapsed: parseFeedbackCopy(raw.miss1Collapsed, `${field}.miss1Collapsed`),
        miss1Count: parseFeedbackCopy(raw.miss1Count, `${field}.miss1Count`),
        missReveal: parseFeedbackCopy(raw.missReveal, `${field}.missReveal`),
      };
      return result;
    }

    case 'rule-machine-constrain': {
      assertAllowedKeys(raw, ALLOWED_RULE_MACHINE_CONSTRAIN_KEYS, field);
      const xValue = assertIntInRange(raw.xValue, 1, 12, `${field}.xValue`);
      const targetTotal = assertIntInRange(raw.targetTotal, -50, 50, `${field}.targetTotal`);

      if (!Array.isArray(raw.coeffOptions) || raw.coeffOptions.length < 2) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.coeffOptions must have at least 2 options.`,
        );
      }
      const coeffSet = new Set<number>();
      const coeffOptions = raw.coeffOptions.map((c, idx) => {
        const val = assertIntInRange(c, 0, 10, `${field}.coeffOptions[${idx}]`);
        if (coeffSet.has(val)) {
          throw new Error(`Invalid pre-algebra lesson spec: duplicate coeff option ${val}.`);
        }
        coeffSet.add(val);
        return val;
      });

      if (!Array.isArray(raw.lockedCoeffs)) {
        throw new Error(`Invalid pre-algebra lesson spec: ${field}.lockedCoeffs must be an array.`);
      }
      const lockedSet = new Set<number>();
      const lockedCoeffs = raw.lockedCoeffs.map((c, idx) => {
        const val = assertIntInRange(c, 0, 10, `${field}.lockedCoeffs[${idx}]`);
        if (!coeffSet.has(val) || lockedSet.has(val)) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.lockedCoeffs value ${val} is invalid.`,
          );
        }
        lockedSet.add(val);
        return val;
      });

      if (!Array.isArray(raw.constOptions) || raw.constOptions.length < 2) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.constOptions must have at least 2 options.`,
        );
      }
      const constSet = new Set<number>();
      const constOptions = raw.constOptions.map((c, idx) => {
        const val = assertIntInRange(c, -20, 20, `${field}.constOptions[${idx}]`);
        if (constSet.has(val)) {
          throw new Error(`Invalid pre-algebra lesson spec: duplicate constant option ${val}.`);
        }
        constSet.add(val);
        return val;
      });

      if (!isPlainObject(raw.canonicalReveal)) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.canonicalReveal must be an object.`,
        );
      }
      assertAllowedKeys(
        raw.canonicalReveal,
        ALLOWED_CANONICAL_REVEAL_KEYS,
        `${field}.canonicalReveal`,
      );
      const revCoeff = assertIntInRange(
        raw.canonicalReveal.coeff,
        1,
        10,
        `${field}.canonicalReveal.coeff`,
      );
      const revConst = assertIntInRange(
        raw.canonicalReveal.constant,
        -20,
        20,
        `${field}.canonicalReveal.constant`,
      );
      const revExprKey = assertLatexKey(
        raw.canonicalReveal.exprKey,
        `${field}.canonicalReveal.exprKey`,
      );
      if (
        !coeffSet.has(revCoeff) ||
        lockedSet.has(revCoeff) ||
        !constSet.has(revConst) ||
        revCoeff * xValue + revConst !== targetTotal
      ) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.canonicalReveal must be a valid unlocked solution hitting targetTotal.`,
        );
      }

      const result: RuleMachineConstrainPuzzleSpec = {
        id,
        kind: 'rule-machine-constrain',
        diagnosticTag,
        prompt,
        xValue,
        targetTotal,
        coeffOptions,
        lockedCoeffs,
        constOptions,
        canonicalReveal: { coeff: revCoeff, constant: revConst, exprKey: revExprKey },
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackTemplateCopy(raw.hit, `${field}.hit`, ['{expr}']),
        miss1Low: parseFeedbackCopy(raw.miss1Low, `${field}.miss1Low`),
        miss1High: parseFeedbackCopy(raw.miss1High, `${field}.miss1High`),
        missReveal: parseFeedbackCopy(raw.missReveal, `${field}.missReveal`),
      };
      return result;
    }

    case 'multi-select-equiv': {
      assertAllowedKeys(raw, ALLOWED_MULTI_SELECT_KEYS, field);
      const targetExprKey = assertLatexKey(raw.targetExprKey, `${field}.targetExprKey`);
      const proofTestX = assertIntInRange(raw.proofTestX, 1, 20, `${field}.proofTestX`);
      if (!Array.isArray(raw.options) || raw.options.length < 3 || raw.options.length > 6) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.options must contain 3 to 6 cards.`,
        );
      }
      const seenIds = new Set<string>();
      const options: MultiSelectAlgebraOption[] = raw.options.map((optRaw, oIdx) => {
        const oField = `${field}.options[${oIdx}]`;
        if (!isPlainObject(optRaw)) {
          throw new Error(`Invalid pre-algebra lesson spec: ${oField} must be an object.`);
        }
        assertAllowedKeys(optRaw, ALLOWED_MULTI_OPTION_KEYS, oField);
        const optId = assertCleanIdentifier(optRaw.id, `${oField}.id`);
        if (seenIds.has(optId)) {
          throw new Error(`Invalid pre-algebra lesson spec: duplicate multi-select id "${optId}".`);
        }
        seenIds.add(optId);
        if (typeof optRaw.isMatch !== 'boolean') {
          throw new Error(`Invalid pre-algebra lesson spec: ${oField}.isMatch must be boolean.`);
        }
        return {
          id: optId,
          exprKey: assertLatexKey(optRaw.exprKey, `${oField}.exprKey`),
          isMatch: optRaw.isMatch,
          valAtTestX: assertIntInRange(optRaw.valAtTestX, -200, 200, `${oField}.valAtTestX`),
          xCount: assertIntInRange(optRaw.xCount, 0, 12, `${oField}.xCount`),
          oneCount: assertIntInRange(optRaw.oneCount, 0, 50, `${oField}.oneCount`),
        };
      });
      const matchCount = options.filter((o) => o.isMatch).length;
      if (matchCount === 0 || matchCount === options.length) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.options must contain at least one match and one non-match.`,
        );
      }

      const result: MultiSelectEquivPuzzleSpec = {
        id,
        kind: 'multi-select-equiv',
        diagnosticTag,
        prompt,
        targetExprKey,
        proofTestX,
        options,
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1Missing: parseFeedbackCopy(raw.miss1Missing, `${field}.miss1Missing`),
        miss1Wrong: parseFeedbackCopy(raw.miss1Wrong, `${field}.miss1Wrong`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'tile-canvas-choice': {
      assertAllowedKeys(raw, ALLOWED_TILE_CHOICE_KEYS, field);
      const sourceExprKey = assertLatexKey(raw.sourceExprKey, `${field}.sourceExprKey`);
      if (
        !Array.isArray(raw.scatteredGroups) ||
        raw.scatteredGroups.length < 2 ||
        raw.scatteredGroups.length > 6
      ) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.scatteredGroups must contain 2 to 6 groups.`,
        );
      }
      const scatteredGroups: ScatteredTileGroup[] = raw.scatteredGroups.map((gRaw, gIdx) => {
        const gField = `${field}.scatteredGroups[${gIdx}]`;
        if (!isPlainObject(gRaw)) {
          throw new Error(`Invalid pre-algebra lesson spec: ${gField} must be an object.`);
        }
        assertAllowedKeys(gRaw, ALLOWED_SCATTERED_GROUP_KEYS, gField);
        const tileKind = gRaw.kind as PreAlgebraTileKind;
        if (typeof tileKind !== 'string' || !VALID_TILE_KINDS.has(tileKind)) {
          throw new Error(`Invalid pre-algebra lesson spec: ${gField}.kind is unsupported.`);
        }
        return {
          kind: tileKind,
          count: assertIntInRange(gRaw.count, 1, 10, `${gField}.count`),
        };
      });
      const groupedX = assertIntInRange(raw.groupedX, 0, 10, `${field}.groupedX`);
      const groupedOnes = assertIntInRange(raw.groupedOnes, 0, 15, `${field}.groupedOnes`);
      if (groupedX + groupedOnes === 0) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field} grouped tiles must be non-empty.`,
        );
      }
      const { choices, correctValue } = parseChoices(
        raw.choices,
        3,
        3,
        raw.correctValue,
        `${field}.choices`,
      );
      const conjoinChoiceValue =
        raw.conjoinChoiceValue !== undefined
          ? assertCleanIdentifier(raw.conjoinChoiceValue, `${field}.conjoinChoiceValue`)
          : undefined;

      const result: TileCanvasChoicePuzzleSpec = {
        id,
        kind: 'tile-canvas-choice',
        diagnosticTag,
        prompt,
        sourceExprKey,
        scatteredGroups,
        groupedX,
        groupedOnes,
        choices: [choices[0], choices[1], choices[2]] as const,
        correctValue,
        ...(conjoinChoiceValue !== undefined ? { conjoinChoiceValue } : {}),
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1Conjoin: parseFeedbackCopy(raw.miss1Conjoin, `${field}.miss1Conjoin`),
        miss1AddOne: parseFeedbackCopy(raw.miss1AddOne, `${field}.miss1AddOne`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'area-canvas': {
      if (typeof raw.isNegativeFactor !== 'boolean') {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.isNegativeFactor must be boolean.`,
        );
      }
      assertAllowedKeys(
        raw,
        raw.isNegativeFactor ? ALLOWED_AREA_NEGATIVE_KEYS : ALLOWED_AREA_POSITIVE_KEYS,
        field,
      );
      const exprKey = assertLatexKey(raw.exprKey, `${field}.exprKey`);
      const factorKey = assertLatexKey(raw.factorKey, `${field}.factorKey`);
      const leftHeaderKey = assertLatexKey(raw.leftHeaderKey, `${field}.leftHeaderKey`);
      const rightHeaderKey = assertLatexKey(raw.rightHeaderKey, `${field}.rightHeaderKey`);
      const resultExprKey = assertLatexKey(raw.resultExprKey, `${field}.resultExprKey`);

      const parseOptList = (rawList: unknown, optField: string, correctRaw: unknown) => {
        if (!Array.isArray(rawList) || rawList.length < 2 || rawList.length > 4) {
          throw new Error(`Invalid pre-algebra lesson spec: ${optField} must have 2 to 4 options.`);
        }
        const seen = new Set<string>();
        const list = rawList.map((entry, idx) => {
          const k = assertLatexKey(entry, `${optField}[${idx}]`);
          if (seen.has(k)) {
            throw new Error(`Invalid pre-algebra lesson spec: duplicate area option "${k}".`);
          }
          seen.add(k);
          return k;
        });
        const correct = assertLatexKey(correctRaw, `${optField}.correct`);
        if (!seen.has(correct)) {
          throw new Error(
            `Invalid pre-algebra lesson spec: correct option "${correct}" not in ${optField}.`,
          );
        }
        return { list, correct };
      };

      const left = parseOptList(raw.leftOptions, `${field}.leftOptions`, raw.correctLeft);
      const right = parseOptList(raw.rightOptions, `${field}.rightOptions`, raw.correctRight);
      const hit = parseFeedbackCopy(raw.hit, `${field}.hit`);
      const miss1General = parseFeedbackCopy(raw.miss1General, `${field}.miss1General`);
      const missReveal = parseFeedbackCopy(raw.missReveal, `${field}.missReveal`);

      if (raw.isNegativeFactor) {
        const result: AreaCanvasPuzzleSpec = {
          id,
          kind: 'area-canvas',
          diagnosticTag,
          prompt,
          exprKey,
          factorKey,
          isNegativeFactor: true,
          leftHeaderKey,
          rightHeaderKey,
          leftOptions: left.list,
          rightOptions: right.list,
          correctLeft: left.correct,
          correctRight: right.correct,
          resultExprKey,
          leftProofNote: assertLearnerCopyString(raw.leftProofNote, `${field}.leftProofNote`),
          rightProofNote: assertLearnerCopyString(raw.rightProofNote, `${field}.rightProofNote`),
          katexKeys,
          ...(exampleSpec !== undefined ? { exampleSpec } : {}),
          hit,
          miss1SignDrop: parseFeedbackCopy(raw.miss1SignDrop, `${field}.miss1SignDrop`),
          miss1General,
          missReveal,
        };
        return result;
      }

      const result: AreaCanvasPuzzleSpec = {
        id,
        kind: 'area-canvas',
        diagnosticTag,
        prompt,
        exprKey,
        factorKey,
        isNegativeFactor: false,
        leftHeaderKey,
        rightHeaderKey,
        leftOptions: left.list,
        rightOptions: right.list,
        correctLeft: left.correct,
        correctRight: right.correct,
        resultExprKey,
        rows: assertIntInRange(raw.rows, 2, 6, `${field}.rows`),
        onesPerRow: assertIntInRange(raw.onesPerRow, 1, 6, `${field}.onesPerRow`),
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit,
        miss1DropSecond: parseFeedbackCopy(raw.miss1DropSecond, `${field}.miss1DropSecond`),
        miss1General,
        missReveal,
      };
      return result;
    }

    case 'tile-canvas-build': {
      assertAllowedKeys(raw, ALLOWED_TILE_BUILD_KEYS, field);
      const maxX = assertIntInRange(raw.maxX, 1, 8, `${field}.maxX`);
      const maxOnes = assertIntInRange(raw.maxOnes, 1, 12, `${field}.maxOnes`);
      const targetX = assertIntInRange(raw.targetX, 1, maxX, `${field}.targetX`);
      const targetOnes = assertIntInRange(raw.targetOnes, 0, maxOnes, `${field}.targetOnes`);
      if (!isPlainObject(raw.referenceTray)) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.referenceTray must be an object.`,
        );
      }
      assertAllowedKeys(raw.referenceTray, ALLOWED_REF_TRAY_KEYS, `${field}.referenceTray`);
      const xPos = assertIntInRange(raw.referenceTray.xPos, 1, 8, `${field}.referenceTray.xPos`);
      const xNeg = assertIntInRange(raw.referenceTray.xNeg, 1, xPos, `${field}.referenceTray.xNeg`);
      const onePos = assertIntInRange(
        raw.referenceTray.onePos,
        0,
        12,
        `${field}.referenceTray.onePos`,
      );
      if (!Array.isArray(raw.referenceTray.oneGroups) || raw.referenceTray.oneGroups.length === 0) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.referenceTray.oneGroups must be non-empty.`,
        );
      }
      const oneGroups = raw.referenceTray.oneGroups.map((g, idx) =>
        assertIntInRange(g, 0, 12, `${field}.referenceTray.oneGroups[${idx}]`),
      );
      const groupSum = oneGroups.reduce((acc, v) => acc + v, 0);
      if (groupSum !== onePos) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.referenceTray.oneGroups must sum to onePos (${onePos}).`,
        );
      }
      const referenceTray: TileReferenceTraySpec = { xPos, xNeg, onePos, oneGroups };

      const result: TileCanvasBuildPuzzleSpec = {
        id,
        kind: 'tile-canvas-build',
        diagnosticTag,
        prompt,
        sourceExprKey: assertLatexKey(raw.sourceExprKey, `${field}.sourceExprKey`),
        targetExprKey: assertLatexKey(raw.targetExprKey, `${field}.targetExprKey`),
        targetX,
        targetOnes,
        maxX,
        maxOnes,
        referenceTray,
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1AddedNegX: parseFeedbackCopy(raw.miss1AddedNegX, `${field}.miss1AddedNegX`),
        miss1Count: parseFeedbackCopy(raw.miss1Count, `${field}.miss1Count`),
        missReveal: parseFeedbackCopy(raw.missReveal, `${field}.missReveal`),
      };
      return result;
    }

    case 'balance-predict': {
      if (typeof raw.veiled !== 'boolean') {
        throw new Error(`Invalid pre-algebra lesson spec: ${field}.veiled must be boolean.`);
      }
      if (raw.veiled) {
        assertAllowedKeys(raw, ALLOWED_BALANCE_VEILED_KEYS, field);
        if (!Array.isArray(raw.leftBlocks) || raw.leftBlocks.length !== 2) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.leftBlocks must be a pair of integers.`,
          );
        }
        const b0 = assertIntInRange(raw.leftBlocks[0], 1, 30, `${field}.leftBlocks[0]`);
        const b1 = assertIntInRange(raw.leftBlocks[1], 1, 30, `${field}.leftBlocks[1]`);
        const leftTotal = assertIntInRange(raw.leftTotal, 2, 60, `${field}.leftTotal`);
        if (b0 + b1 !== leftTotal) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.leftBlocks must sum to leftTotal.`,
          );
        }
        const rightKnown = assertIntInRange(raw.rightKnown, 1, 30, `${field}.rightKnown`);
        const { choices, correctValue } = parseChoices(
          raw.choices,
          3,
          3,
          raw.correctValue,
          `${field}.choices`,
        );
        if (Number(correctValue) + rightKnown !== leftTotal) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.correctValue + rightKnown must equal leftTotal.`,
          );
        }
        const operationalChoiceValue =
          raw.operationalChoiceValue !== undefined
            ? assertCleanIdentifier(raw.operationalChoiceValue, `${field}.operationalChoiceValue`)
            : undefined;
        const result: BalancePredictPuzzleSpec = {
          id,
          kind: 'balance-predict',
          veiled: true,
          diagnosticTag,
          prompt,
          equationKey: assertLatexKey(raw.equationKey, `${field}.equationKey`),
          resolvedEquationKey: assertLatexKey(
            raw.resolvedEquationKey,
            `${field}.resolvedEquationKey`,
          ),
          leftBlocks: [b0, b1] as const,
          leftTotal,
          rightKnown,
          ...(operationalChoiceValue !== undefined ? { operationalChoiceValue } : {}),
          choices: [choices[0], choices[1], choices[2]] as const,
          correctValue,
          katexKeys,
          ...(exampleSpec !== undefined ? { exampleSpec } : {}),
          hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
          miss1Operational: parseFeedbackCopy(raw.miss1Operational, `${field}.miss1Operational`),
          miss1High: parseFeedbackCopy(raw.miss1High, `${field}.miss1High`),
          miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
        };
        return result;
      }

      assertAllowedKeys(raw, ALLOWED_BALANCE_OPEN_KEYS, field);
      const { choices, correctValue } = parseChoices(
        raw.choices,
        3,
        4,
        raw.correctValue,
        `${field}.choices`,
      );
      const resolvedLeft =
        raw.resolvedLeft !== undefined
          ? parsePanTermLoad(raw.resolvedLeft, `${field}.resolvedLeft`)
          : undefined;
      const resolvedRight =
        raw.resolvedRight !== undefined
          ? parsePanTermLoad(raw.resolvedRight, `${field}.resolvedRight`)
          : undefined;
      const result: BalancePredictPuzzleSpec = {
        id,
        kind: 'balance-predict',
        veiled: false,
        diagnosticTag,
        prompt,
        equationKey: assertLatexKey(raw.equationKey, `${field}.equationKey`),
        intermediateKey: assertLatexKey(raw.intermediateKey, `${field}.intermediateKey`),
        resolvedEquationKey: assertLatexKey(
          raw.resolvedEquationKey,
          `${field}.resolvedEquationKey`,
        ),
        substitutionKey: assertLatexKey(raw.substitutionKey, `${field}.substitutionKey`),
        left: parsePanTermLoad(raw.left, `${field}.left`),
        right: parsePanTermLoad(raw.right, `${field}.right`),
        ...(resolvedLeft !== undefined ? { resolvedLeft } : {}),
        ...(resolvedRight !== undefined ? { resolvedRight } : {}),
        choices,
        correctValue,
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        miss1: parseFeedbackCopy(raw.miss1, `${field}.miss1`),
        miss2: parseFeedbackCopy(raw.miss2, `${field}.miss2`),
      };
      return result;
    }

    case 'equation-stepper': {
      assertAllowedKeys(raw, ALLOWED_STEPPER_KEYS, field);
      const visualMode = raw.visualMode as EquationStepperVisualMode;
      if (typeof visualMode !== 'string' || !VALID_STEPPER_VISUAL_MODES.has(visualMode)) {
        throw new Error(`Invalid pre-algebra lesson spec: ${field}.visualMode is unsupported.`);
      }
      const transitionBadge =
        raw.transitionBadge !== undefined
          ? assertLearnerCopyString(raw.transitionBadge, `${field}.transitionBadge`)
          : undefined;
      const splitGroups =
        raw.splitGroups !== undefined
          ? assertIntInRange(raw.splitGroups, 2, 5, `${field}.splitGroups`)
          : undefined;
      const subLeftPendingKey =
        raw.subLeftPendingKey !== undefined
          ? assertLatexKey(raw.subLeftPendingKey, `${field}.subLeftPendingKey`)
          : undefined;
      const subRightPendingKey =
        raw.subRightPendingKey !== undefined
          ? assertLatexKey(raw.subRightPendingKey, `${field}.subRightPendingKey`)
          : undefined;

      const startNodeId = assertCleanIdentifier(raw.startNodeId, `${field}.startNodeId`);
      const targetNodeId = assertCleanIdentifier(raw.targetNodeId, `${field}.targetNodeId`);
      const substitutionKey = assertLatexKey(raw.substitutionKey, `${field}.substitutionKey`);

      if (!Array.isArray(raw.canonicalPath) || raw.canonicalPath.length < 2) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.canonicalPath must have at least 2 nodes.`,
        );
      }
      const canonicalPath = raw.canonicalPath.map((nodeIdRaw, idx) =>
        assertCleanIdentifier(nodeIdRaw, `${field}.canonicalPath[${idx}]`),
      );

      if (!isPlainObject(raw.nodes)) {
        throw new Error(`Invalid pre-algebra lesson spec: ${field}.nodes must be a plain object.`);
      }
      if (Object.getOwnPropertySymbols(raw.nodes).length > 0) {
        throw new Error(`Invalid pre-algebra lesson spec: ${field}.nodes contains symbol keys.`);
      }
      const rawNodeIds = Object.getOwnPropertyNames(raw.nodes);
      if (rawNodeIds.length < 2 || rawNodeIds.length > 20) {
        throw new Error(
          `Invalid pre-algebra lesson spec: ${field}.nodes must contain 2 to 20 nodes.`,
        );
      }

      const allowSignedOnes = visualMode === 'signed-zero-pair';
      const parsedNodes: Record<string, EquationStepNodeSpec> = {};

      for (const rawNodeId of rawNodeIds) {
        if (FORBIDDEN_OBJECT_KEYS.has(rawNodeId)) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${field}.nodes contains forbidden key "${rawNodeId}".`,
          );
        }
        const nodeId = assertCleanIdentifier(rawNodeId, `${field}.nodes key`);
        const nodeRaw = raw.nodes[rawNodeId];
        const nField = `${field}.nodes.${nodeId}`;
        if (!isPlainObject(nodeRaw)) {
          throw new Error(`Invalid pre-algebra lesson spec: ${nField} must be an object.`);
        }
        assertAllowedKeys(nodeRaw, ALLOWED_STEP_NODE_KEYS, nField);
        const equationKey = assertLatexKey(nodeRaw.equationKey, `${nField}.equationKey`);
        const left =
          nodeRaw.left !== undefined
            ? parsePanTermLoad(nodeRaw.left, `${nField}.left`, allowSignedOnes)
            : undefined;
        const right =
          nodeRaw.right !== undefined
            ? parsePanTermLoad(nodeRaw.right, `${nField}.right`, allowSignedOnes)
            : undefined;
        const groups =
          nodeRaw.groups !== undefined
            ? assertIntInRange(nodeRaw.groups, 2, 5, `${nField}.groups`)
            : undefined;
        const groupContents =
          nodeRaw.groupContents !== undefined
            ? parsePanTermLoad(nodeRaw.groupContents, `${nField}.groupContents`)
            : undefined;
        let splitHighlight: boolean | undefined;
        if (nodeRaw.splitHighlight !== undefined) {
          if (typeof nodeRaw.splitHighlight !== 'boolean') {
            throw new Error(
              `Invalid pre-algebra lesson spec: ${nField}.splitHighlight must be boolean.`,
            );
          }
          splitHighlight = nodeRaw.splitHighlight;
        }

        if (!Array.isArray(nodeRaw.actions) || nodeRaw.actions.length > 6) {
          throw new Error(
            `Invalid pre-algebra lesson spec: ${nField}.actions must be an array of up to 6 actions.`,
          );
        }
        const seenActionIds = new Set<string>();
        const actions: EquationStepActionSpec[] = nodeRaw.actions.map((actRaw, aIdx) => {
          const aField = `${nField}.actions[${aIdx}]`;
          if (!isPlainObject(actRaw)) {
            throw new Error(`Invalid pre-algebra lesson spec: ${aField} must be an object.`);
          }
          const hasNext = actRaw.nextNodeId !== undefined;
          const hasMiss = actRaw.miss !== undefined;
          if (hasNext === hasMiss) {
            throw new Error(
              `Invalid pre-algebra lesson spec: ${aField} must specify exactly one of nextNodeId or miss.`,
            );
          }
          if (hasNext) {
            assertAllowedKeys(actRaw, ALLOWED_VALID_ACTION_KEYS, aField);
            const actId = assertCleanIdentifier(actRaw.id, `${aField}.id`);
            if (seenActionIds.has(actId)) {
              throw new Error(`Invalid pre-algebra lesson spec: duplicate action id "${actId}".`);
            }
            seenActionIds.add(actId);
            const ghost =
              actRaw.ghost !== undefined
                ? parseScaleGhost(actRaw.ghost, `${aField}.ghost`)
                : undefined;
            return {
              id: actId,
              label: assertLearnerCopyString(actRaw.label, `${aField}.label`),
              opTag: assertLearnerCopyString(actRaw.opTag, `${aField}.opTag`),
              previewTag: assertLearnerCopyString(actRaw.previewTag, `${aField}.previewTag`),
              ...(ghost !== undefined ? { ghost } : {}),
              nextNodeId: assertCleanIdentifier(actRaw.nextNodeId, `${aField}.nextNodeId`),
            };
          }

          assertAllowedKeys(actRaw, ALLOWED_MISS_ACTION_KEYS, aField);
          const actId = assertCleanIdentifier(actRaw.id, `${aField}.id`);
          if (seenActionIds.has(actId)) {
            throw new Error(`Invalid pre-algebra lesson spec: duplicate action id "${actId}".`);
          }
          seenActionIds.add(actId);
          let actDiag: PreAlgebraMisconceptionId | undefined;
          if (actRaw.diagnosticTag !== undefined) {
            if (
              typeof actRaw.diagnosticTag !== 'string' ||
              !VALID_MISCONCEPTIONS.has(actRaw.diagnosticTag as PreAlgebraMisconceptionId)
            ) {
              throw new Error(
                `Invalid pre-algebra lesson spec: ${aField}.diagnosticTag is unsupported.`,
              );
            }
            actDiag = actRaw.diagnosticTag as PreAlgebraMisconceptionId;
          }
          return {
            id: actId,
            label: assertLearnerCopyString(actRaw.label, `${aField}.label`),
            previewTag: assertLearnerCopyString(actRaw.previewTag, `${aField}.previewTag`),
            miss: parseFeedbackCopy(actRaw.miss, `${aField}.miss`),
            ...(actDiag !== undefined ? { diagnosticTag: actDiag } : {}),
          };
        });

        Object.defineProperty(parsedNodes, nodeId, {
          value: {
            equationKey,
            ...(left !== undefined ? { left } : {}),
            ...(right !== undefined ? { right } : {}),
            ...(groups !== undefined ? { groups } : {}),
            ...(groupContents !== undefined ? { groupContents } : {}),
            ...(splitHighlight !== undefined ? { splitHighlight } : {}),
            actions,
          },
          enumerable: true,
          writable: false,
          configurable: false,
        });
      }

      validateEquationStepperDag(parsedNodes, startNodeId, targetNodeId, canonicalPath, field);

      const result: EquationStepperPuzzleSpec = {
        id,
        kind: 'equation-stepper',
        visualMode,
        ...(transitionBadge !== undefined ? { transitionBadge } : {}),
        ...(splitGroups !== undefined ? { splitGroups } : {}),
        ...(subLeftPendingKey !== undefined ? { subLeftPendingKey } : {}),
        ...(subRightPendingKey !== undefined ? { subRightPendingKey } : {}),
        diagnosticTag,
        prompt,
        startNodeId,
        targetNodeId,
        substitutionKey,
        canonicalPath,
        nodes: parsedNodes,
        katexKeys,
        ...(exampleSpec !== undefined ? { exampleSpec } : {}),
        hit: parseFeedbackCopy(raw.hit, `${field}.hit`),
        missReveal: parseFeedbackCopy(raw.missReveal, `${field}.missReveal`),
      };
      return result;
    }

    default:
      return assertNever(kind, 'puzzle kind');
  }
}

function parseCompletionSpec(raw: unknown): PreAlgebraCompletionCopySpec {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid pre-algebra lesson spec: completion must be an object.');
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

function parseDualCue(raw: unknown): PreAlgebraDualCue {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid pre-algebra lesson spec: dualCue must be an object.');
  }
  assertAllowedKeys(raw, ALLOWED_DUAL_CUE_KEYS, 'dualCue');
  if (raw.xPos !== 'leaf-solid' || raw.onePos !== 'sky-hatch' || raw.neg !== 'coral-crosshatch') {
    throw new Error(
      'Invalid pre-algebra lesson spec: dualCue must specify leaf-solid, sky-hatch, and coral-crosshatch.',
    );
  }
  return { xPos: 'leaf-solid', onePos: 'sky-hatch', neg: 'coral-crosshatch' };
}

/**
 * Validates and normalizes an untrusted Pre-Algebra lesson specification object.
 */
export function parsePreAlgebraLessonSpec(raw: unknown): PreAlgebraLessonSpec {
  if (!isPlainObject(raw)) {
    throw new Error('Invalid pre-algebra lesson spec: root must be a plain object.');
  }
  assertAllowedKeys(raw, ALLOWED_ROOT_KEYS, 'root');

  if (raw.schemaVersion !== 2) {
    throw new Error('Invalid pre-algebra lesson spec: schemaVersion must be 2.');
  }
  if (raw.subject !== 'mathematics') {
    throw new Error('Invalid pre-algebra lesson spec: subject must be "mathematics".');
  }
  if (raw.stage !== 3) {
    throw new Error('Invalid pre-algebra lesson spec: stage must be 3.');
  }
  if (raw.license !== 'CC-BY-SA-4.0') {
    throw new Error('Invalid pre-algebra lesson spec: license must be "CC-BY-SA-4.0".');
  }

  const id = assertCleanIdentifier(raw.id, 'id');
  const slug = assertCleanIdentifier(raw.slug, 'slug');
  if (!SAFE_SLUG_PATTERN.test(slug)) {
    throw new Error(
      `Invalid pre-algebra lesson spec: slug "${slug}" must be lowercase kebab-case.`,
    );
  }

  const unitNumber = assertIntInRange(raw.unitNumber, 1, 12, 'unitNumber');
  const lessonNumber = assertIntInRange(raw.lessonNumber, 1, 20, 'lessonNumber');
  const title = assertLearnerCopyString(raw.title, 'title');
  const mobileTitle = assertLearnerCopyString(raw.mobileTitle, 'mobileTitle');
  const meta = assertLearnerCopyString(raw.meta, 'meta');

  const reviewStatus = raw.reviewStatus as PreAlgebraReviewStatus;
  if (typeof reviewStatus !== 'string' || !VALID_REVIEW_STATUSES.has(reviewStatus)) {
    throw new Error('Invalid pre-algebra lesson spec: unsupported reviewStatus.');
  }

  if (!Array.isArray(raw.prerequisites)) {
    throw new Error('Invalid pre-algebra lesson spec: prerequisites must be an array.');
  }
  const seenPrereqs = new Set<string>();
  const prerequisites: string[] = [];
  for (let i = 0; i < raw.prerequisites.length; i += 1) {
    const prereqId = assertCleanIdentifier(raw.prerequisites[i], `prerequisites[${i}]`);
    if (prereqId === id) {
      throw new Error(
        `Invalid pre-algebra lesson spec: prerequisites must not self-reference "${id}".`,
      );
    }
    if (seenPrereqs.has(prereqId)) {
      throw new Error(`Invalid pre-algebra lesson spec: duplicate prerequisite id "${prereqId}".`);
    }
    seenPrereqs.add(prereqId);
    prerequisites.push(prereqId);
  }

  let isCourseFinale: boolean | undefined;
  if (raw.isCourseFinale !== undefined) {
    if (typeof raw.isCourseFinale !== 'boolean') {
      throw new Error('Invalid pre-algebra lesson spec: isCourseFinale must be boolean.');
    }
    isCourseFinale = raw.isCourseFinale;
  }

  const dualCue = parseDualCue(raw.dualCue);
  const intro = raw.intro !== undefined ? parseIntroSpec(raw.intro) : undefined;
  const completion = parseCompletionSpec(raw.completion);

  if (!Array.isArray(raw.puzzles) || raw.puzzles.length === 0 || raw.puzzles.length > 24) {
    throw new Error(
      'Invalid pre-algebra lesson spec: puzzles must be a non-empty array (max 24 puzzles).',
    );
  }
  const seenPuzzleIds = new Set<string>();
  const puzzles: PreAlgebraPuzzleSpec[] = [];
  for (let i = 0; i < raw.puzzles.length; i += 1) {
    const parsed = parsePuzzleSpec(raw.puzzles[i], i);
    if (seenPuzzleIds.has(parsed.id)) {
      throw new Error(`Invalid pre-algebra lesson spec: duplicate puzzle id "${parsed.id}".`);
    }
    seenPuzzleIds.add(parsed.id);
    puzzles.push(parsed);
  }

  return {
    schemaVersion: 2,
    id,
    slug,
    subject: 'mathematics',
    stage: 3,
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
    ...(intro !== undefined ? { intro } : {}),
    completion,
    puzzles,
  };
}

export const validatePreAlgebraLessonSpec = parsePreAlgebraLessonSpec;

export function resolveDefaultExampleFormat(puzzle: PreAlgebraPuzzleSpec): PreAlgebraExampleFormat {
  switch (puzzle.kind) {
    case 'rule-machine-eval':
    case 'rule-machine-probe':
      return 'rule-machine';
    case 'broken-claim':
      return 'broken-claim';
    case 'rule-machine-build':
    case 'tile-canvas-build':
      return 'tile-builder';
    case 'rule-machine-constrain':
      return 'constraint-builder';
    case 'multi-select-equiv':
      return 'multi-select-equiv';
    case 'tile-canvas-choice':
      return 'tile-simplify-choice';
    case 'area-canvas':
      return 'area-distribute';
    case 'balance-predict':
      return 'balance-predict';
    case 'equation-stepper':
      return puzzle.visualMode === 'pan-balance' || puzzle.visualMode === 'linked-pan'
        ? 'stepper-pan'
        : 'stepper-signed';
    default:
      return assertNever(puzzle, 'puzzle');
  }
}

/**
 * Deterministically collects every static and dynamic allowlisted expression key
 * required for server-side KaTeX pre-rendering across in-stage worked examples,
 * optional legacy intro specs, puzzle prompts, choices, area regions, tile-builder
 * combinations, constraint-builder rule combinations (`a*x + b`), DAG equation nodes,
 * and substitution checks.
 */
export function collectPreAlgebraSpecLatexKeys(
  spec: PreAlgebraLessonSpec,
): Readonly<Record<string, string>> {
  const keys = new Set<string>();

  if (spec.intro) {
    const intro = spec.intro;
    for (const key of intro.katexKeys) {
      keys.add(key);
    }
    switch (intro.variant) {
      case 'rule-machine': {
        keys.add(intro.dummyRuleKey);
        for (const inputVal of intro.toggleInputs) {
          keys.add(`x=${inputVal}`);
          const outVal = intro.dummyCoeff * inputVal + intro.dummyConstant;
          const tail =
            intro.dummyConstant > 0
              ? `+${intro.dummyConstant}`
              : intro.dummyConstant < 0
                ? `-${Math.abs(intro.dummyConstant)}`
                : '';
          keys.add(`${intro.dummyCoeff}(${inputVal})${tail}`);
          keys.add(
            formatSubstitutionCheckKey(intro.dummyCoeff, inputVal, intro.dummyConstant, outVal),
          );
        }
        break;
      }
      case 'tiles-and-area':
        keys.add(intro.dummyAreaExprKey);
        keys.add(intro.dummyFactorKey);
        keys.add(intro.dummyLeftHeaderKey);
        keys.add(intro.dummyRightHeaderKey);
        keys.add(intro.dummyLeftProductKey);
        keys.add(intro.dummyRightProductKey);
        keys.add('x');
        keys.add('-x');
        break;
      case 'balance-scale':
        keys.add(intro.dummyEquationKey);
        keys.add(intro.dummyResolvedKey);
        keys.add(formatLinearExprKey(intro.startLeft.x, intro.startLeft.ones));
        keys.add(formatLinearExprKey(intro.startRight.x, intro.startRight.ones));
        keys.add(formatLinearExprKey(intro.afterLeft.x, intro.afterLeft.ones));
        keys.add(formatLinearExprKey(intro.afterRight.x, intro.afterRight.ones));
        break;
      case 'two-step-undoing':
        keys.add(intro.dummyCheckKey);
        for (const step of intro.steps) {
          keys.add(step.equationKey);
        }
        break;
      default:
        assertNever(intro, 'intro variant');
    }
  }

  for (const puzzle of spec.puzzles) {
    for (const key of puzzle.katexKeys) {
      keys.add(key);
    }

    const exampleFormat = puzzle.exampleSpec?.format ?? resolveDefaultExampleFormat(puzzle);
    for (const exKey of EXAMPLE_FORMAT_LATEX_KEYS[exampleFormat]) {
      keys.add(exKey);
    }
    if (puzzle.exampleSpec?.katexKeys) {
      for (const exKey of puzzle.exampleSpec.katexKeys) {
        keys.add(exKey);
      }
    }

    switch (puzzle.kind) {
      case 'rule-machine-eval':
        keys.add(puzzle.expressionKey);
        keys.add(puzzle.inputKey);
        keys.add(puzzle.proofKey);
        for (const choice of puzzle.choices) {
          if (choice.exprKey) keys.add(choice.exprKey);
        }
        break;

      case 'broken-claim':
        for (const choice of puzzle.choices) {
          if (choice.exprKey) keys.add(choice.exprKey);
        }
        switch (puzzle.claimVariant) {
          case 'table-compare':
            keys.add(puzzle.leftKey);
            keys.add(puzzle.rightKey);
            for (const row of puzzle.proofRows) {
              keys.add(row.inputKey);
            }
            break;
          case 'tile-counterexample':
            keys.add(puzzle.leftKey);
            keys.add(puzzle.rightKey);
            keys.add(`x=${puzzle.proofTestX}`);
            keys.add(puzzle.leftProofKey);
            keys.add(puzzle.rightProofKey);
            keys.add(`${puzzle.leftVal}!=${puzzle.rightVal}`);
            break;
          case 'scale-tip':
            keys.add(puzzle.equationKey);
            keys.add(formatLinearExprKey(puzzle.leftStart.x, puzzle.leftStart.ones));
            keys.add(formatLinearExprKey(puzzle.leftAfter.x, puzzle.leftAfter.ones));
            keys.add(formatLinearExprKey(puzzle.rightPan.x, puzzle.rightPan.ones));
            break;
          case 'partial-division':
            keys.add(puzzle.equationKey);
            keys.add(puzzle.badStepKey);
            keys.add(puzzle.goodStepKey);
            keys.add(puzzle.badRootKey);
            keys.add(puzzle.badCheckKey);
            keys.add(puzzle.goodCheckKey);
            break;
          default:
            assertNever(puzzle, 'broken-claim variant');
        }
        break;

      case 'rule-machine-probe':
        keys.add(puzzle.initialProbe.inputKey);
        keys.add(puzzle.correctExprKey);
        for (const pr of puzzle.probes) {
          keys.add(pr.inputKey);
          keys.add(pr.proofKey);
        }
        for (const choice of puzzle.choices) {
          if (choice.exprKey) keys.add(choice.exprKey);
        }
        break;

      case 'rule-machine-build':
        keys.add(puzzle.targetExprKey);
        for (let a = 0; a <= puzzle.maxX; a += 1) {
          for (let b = 0; b <= puzzle.maxOnes; b += 1) {
            keys.add(formatLinearExprKey(a, b));
          }
        }
        break;

      case 'rule-machine-constrain':
        keys.add(`x=${puzzle.xValue}`);
        keys.add(puzzle.canonicalReveal.exprKey);
        for (const coeff of puzzle.coeffOptions) {
          if (puzzle.lockedCoeffs.includes(coeff)) {
            continue;
          }
          for (const constant of puzzle.constOptions) {
            keys.add(formatLinearExprKey(coeff, constant));
            if (coeff > 0 && coeff * puzzle.xValue + constant === puzzle.targetTotal) {
              keys.add(
                formatSubstitutionCheckKey(coeff, puzzle.xValue, constant, puzzle.targetTotal),
              );
            }
          }
        }
        break;

      case 'multi-select-equiv':
        keys.add(puzzle.targetExprKey);
        keys.add(`x=${puzzle.proofTestX}`);
        for (const opt of puzzle.options) {
          keys.add(opt.exprKey);
        }
        break;

      case 'tile-canvas-choice':
        keys.add(puzzle.sourceExprKey);
        keys.add(formatLinearExprKey(puzzle.groupedX, puzzle.groupedOnes));
        for (const choice of puzzle.choices) {
          if (choice.exprKey) keys.add(choice.exprKey);
        }
        break;

      case 'area-canvas':
        keys.add(puzzle.exprKey);
        keys.add(puzzle.factorKey);
        keys.add(puzzle.leftHeaderKey);
        keys.add(puzzle.rightHeaderKey);
        keys.add(puzzle.resultExprKey);
        for (const opt of puzzle.leftOptions) {
          keys.add(opt);
        }
        for (const opt of puzzle.rightOptions) {
          keys.add(opt);
        }
        break;

      case 'tile-canvas-build':
        keys.add(puzzle.sourceExprKey);
        keys.add(puzzle.targetExprKey);
        keys.add('x');
        keys.add('-x');
        for (let a = 0; a <= puzzle.maxX; a += 1) {
          for (let b = 0; b <= puzzle.maxOnes; b += 1) {
            keys.add(formatLinearExprKey(a, b));
          }
        }
        break;

      case 'balance-predict':
        keys.add(puzzle.equationKey);
        keys.add(puzzle.resolvedEquationKey);
        if (!puzzle.veiled) {
          keys.add(puzzle.intermediateKey);
          keys.add(puzzle.substitutionKey);
        }
        for (const choice of puzzle.choices) {
          if (choice.exprKey) keys.add(choice.exprKey);
        }
        break;

      case 'equation-stepper':
        keys.add(puzzle.substitutionKey);
        if (puzzle.subLeftPendingKey) keys.add(puzzle.subLeftPendingKey);
        if (puzzle.subRightPendingKey) keys.add(puzzle.subRightPendingKey);
        for (const node of Object.values(puzzle.nodes)) {
          keys.add(node.equationKey);
        }
        break;

      default:
        assertNever(puzzle, 'puzzle');
    }
  }

  const sortedKeys = Array.from(keys).sort((a, b) => a.localeCompare(b));
  const latexMap: Record<string, string> = {};
  for (const key of sortedKeys) {
    Object.defineProperty(latexMap, key, {
      value: formatCanonicalPreAlgebraLatex(key),
      enumerable: true,
      writable: false,
      configurable: false,
    });
  }
  return latexMap;
}

function resolvePreAlgebraSpecId(value: string | undefined): PreAlgebraSpecId | null {
  if (typeof value !== 'string') {
    return null;
  }
  if (REGISTERED_SPEC_ID_SET.has(value)) {
    return value as PreAlgebraSpecId;
  }
  if (Object.hasOwn(PREALGEBRA_SPEC_ALIASES, value)) {
    return PREALGEBRA_SPEC_ALIASES[value];
  }
  return null;
}

export function isPreAlgebraSpecId(value: string | undefined): value is PreAlgebraSpecId {
  return typeof value === 'string' && REGISTERED_SPEC_ID_SET.has(value);
}

/**
 * Lazily loads and validates a Pre-Algebra lesson spec by allowlisted slug or canonical lesson ID.
 * Fails closed to null for unknown, traversal, prototype-chain, or unregistered slugs.
 */
export async function loadPreAlgebraLessonSpec(
  specId?: string,
  loaders?: PreAlgebraSpecLoaderMap,
): Promise<PreAlgebraLessonSpec | null> {
  const resolvedId = resolvePreAlgebraSpecId(specId);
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

  const activeLoaders = loaders ?? DEFAULT_PREALGEBRA_SPEC_LOADERS;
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
  const validated = parsePreAlgebraLessonSpec(raw);
  if (validated.slug !== resolvedId) {
    throw new Error(
      `Loaded pre-algebra lesson spec slug "${validated.slug}" does not match requested "${resolvedId}".`,
    );
  }
  if (useDefaultLoaders) {
    defaultSpecCache.set(resolvedId, validated);
  }
  return validated;
}
