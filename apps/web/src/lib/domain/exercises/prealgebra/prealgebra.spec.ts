/**
 * Comprehensive unit and adversarial boundary tests for Stage 3 Pre-Algebra
 * schema validation, SSR KaTeX key collection, diagnostics, Roberval balance
 * geometry, and the pure Elm-inspired MVU state machine.
 */

import { describe, expect, it } from 'vitest';
import {
  ARM_RADIUS,
  bundleSubitizableUnits,
  canApplyEquationStep,
  canSubmitPreAlgebraAnswer,
  clampBalanceTilt,
  classifyPreAlgebraAttempt,
  collectPreAlgebraSpecLatexKeys,
  computeAreaCanvasGeometry,
  computePanTokenLayout,
  computePreAlgebraCompletionTier,
  computeRobervalKinematics,
  computeSignedZeroPairGeometry,
  computeTileRackGeometry,
  formatCanonicalPreAlgebraLatex,
  formatLinearExprDisplay,
  formatLinearExprKey,
  getCurrentPreAlgebraPuzzle,
  getPreAlgebraExampleCopy,
  getPreAlgebraVisualState,
  initPreAlgebra,
  isPreAlgebraSpecId,
  loadPreAlgebraLessonSpec,
  PAN_WIDTH,
  parsePreAlgebraLessonSpec,
  PIVOT_LOWER,
  PIVOT_UPPER,
  PREALGEBRA_PRACTICE_MODE,
  REGISTERED_PREALGEBRA_SPEC_IDS,
  resolvePreAlgebraExampleKey,
  ROBERVAL_VIEWBOX,
  summarizePreAlgebraCompletion,
  updatePreAlgebra,
  verifyPreAlgebraGeometry,
  type PreAlgebraAttemptRecord,
  type PreAlgebraLessonSpec,
  type PreAlgebraState,
} from '#lib/domain/exercises/prealgebra/index.ts';

const ALLOWED_ATTEMPT_KEYS = new Set<keyof PreAlgebraAttemptRecord>([
  'puzzleId',
  'kind',
  'firstTryCorrect',
  'attemptsOnPuzzle',
  'solved',
  'diagnosticCode',
]);

function createLesson1Raw(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    id: 'math-s3-16-u1-variables-and-structure',
    slug: 'variables-and-structure',
    subject: 'mathematics',
    stage: 3,
    unitNumber: 1,
    lessonNumber: 1,
    title: 'What a Variable Really Means',
    mobileTitle: 'What a Variable Means',
    meta: 'Stage 3 | Unit 1 | Lesson 1',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: [],
    dualCue: { xPos: 'leaf-solid', onePos: 'sky-hatch', neg: 'coral-crosshatch' },
    intro: {
      variant: 'rule-machine',
      pillLabel: 'See it first',
      heading: 'How the Rule Machine works',
      caption: 'Test inputs to spot a rule, or build matching x-bars and 1-tiles.',
      startCtaLabel: 'Start Practice',
      dummyRuleKey: '2x+3',
      dummyCoeff: 2,
      dummyConstant: 3,
      toggleInputs: [5, 3],
      toggleLabels: ['Try x = 3', 'Try x = 5'],
      katexKeys: ['2x+3', 'x=5', 'x=3'],
    },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You interpreted variables as varying numbers, read 3x as multiplication, and built structured algebraic terms.',
      growingTitle: 'Good practice!',
      growingBody:
        'You tested inputs, checked counterexamples, and separated variable terms from constant terms.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Reading algebraic structure takes practice. Run this set again now that you have seen the visual proofs.',
    },
    puzzles: [
      {
        id: 'L1-P1',
        kind: 'rule-machine-eval',
        diagnosticTag: 'concatenation-place-value',
        prompt: 'If x = 4, what is the value of 3x?',
        expressionKey: '3x',
        inputKey: 'x=4',
        xValue: 4,
        copies: 3,
        proofKey: 'chk_l1_p1',
        proofPill: '3 copies of 4 = 12',
        choices: [
          { value: '34', label: '34' },
          { value: '12', label: '12' },
          { value: '7', label: '7' },
        ],
        correctValue: '12',
        katexKeys: ['3x', 'x=4', 'chk_l1_p1'],
        exampleSpec: {
          format: 'rule-machine',
          title: 'Evaluating a Rule Machine',
          bullets: [
            'Substitute the input number in place of x inside the rule.',
            'Multiply the coefficient by x before adding any extra constant.',
          ],
        },
        hit: {
          title: 'Exact reading.',
          body: 'Writing 3 next to x means 3 times x, not placing digits side by side. Three groups of 4 equal 12.',
        },
        miss1Concat: {
          title: 'Watch out for place value.',
          body: 'In algebra, placing a number beside a variable does not glue digits into 34. What operation joins 3 and x?',
        },
        miss1Add: {
          title: 'Check the operation.',
          body: 'Adding 3 and 4 would be written 3 + x. What does writing 3 directly next to x mean?',
        },
        miss2: {
          title: 'Here is how 3x expands.',
          body: 'Writing 3 beside x means 3 times x. With x = 4, three bars of 4 total 12.',
        },
      },
      {
        id: 'L1-P2',
        kind: 'broken-claim',
        claimVariant: 'table-compare',
        diagnosticTag: 'concatenation-place-value',
        context: 'Maya tested x = 2 and claimed x + 5 is always bigger than 2x.',
        prompt: 'Is x + 5 always bigger than 2x?',
        leftKey: 'x+5',
        rightKey: '2x',
        proofRows: [
          { inputKey: 'x=2', leftVal: 7, rightVal: 4, relation: '>', isCounter: false },
          { inputKey: 'x=5', leftVal: 10, rightVal: 10, relation: '=', isCounter: false },
          { inputKey: 'x=8', leftVal: 13, rightVal: 16, relation: '<', isCounter: true },
        ],
        choices: [
          { value: 'yes', label: 'Yes, x + 5 is always bigger' },
          { value: 'no', label: 'No, 2x can be equal or bigger' },
        ],
        correctValue: 'no',
        katexKeys: ['x+5', '2x', 'x=2', 'x=5', 'x=8'],
        hit: {
          title: 'Solid counterexample.',
          body: 'A variable can take many values. At x = 5 both expressions equal 10, and at x = 8, 2x reaches 16 while x + 5 is 13.',
        },
        miss: {
          title: 'One counterexample settles it.',
          body: 'At x = 2, x + 5 is larger, yet at x = 8, x + 5 equals 13 while 2x equals 16. Because x can vary, x + 5 is not always bigger.',
        },
      },
      {
        id: 'L1-P3',
        kind: 'rule-machine-probe',
        diagnosticTag: 'concatenation-place-value',
        prompt: 'Test inputs in the machine, then pick its hidden rule.',
        initialProbe: { input: 2, inputKey: 'x=2', output: 5 },
        probes: [
          { input: 2, inputKey: 'x=2', output: 5, proofKey: 'chk_l1_p3_2' },
          { input: 5, inputKey: 'x=5', output: 11, proofKey: 'chk_l1_p3_5' },
          { input: 10, inputKey: 'x=10', output: 21, proofKey: 'chk_l1_p3_10' },
        ],
        choices: [
          { value: 'x+3', exprKey: 'x+3' },
          { value: '2x+1', exprKey: '2x+1' },
          { value: '3x-1', exprKey: '3x-1' },
        ],
        correctValue: '2x+1',
        correctExprKey: '2x+1',
        katexKeys: [
          'x=2',
          'x=5',
          'x=10',
          'x+3',
          '2x+1',
          '3x-1',
          'chk_l1_p3_2',
          'chk_l1_p3_5',
          'chk_l1_p3_10',
        ],
        hit: {
          title: 'Rule deduced.',
          body: 'All three rules match x = 2, but only 2x + 1 produces 11 for x = 5 and 21 for x = 10.',
        },
        miss1OneProbe: {
          title: 'Test another input.',
          body: 'All three rules output 5 when x = 2. Run x = 5 or x = 10 through the machine to separate them.',
        },
        miss1MultiProbe: {
          title: 'Check every tested row.',
          body: 'The hidden rule must match every input-output pair in your table, not just x = 2.',
        },
        miss2: {
          title: 'Here is the hidden rule.',
          body: 'All three input-output pairs match 2x + 1: 2(2) + 1 = 5, 2(5) + 1 = 11, and 2(10) + 1 = 21.',
        },
      },
      {
        id: 'L1-P4',
        kind: 'rule-machine-build',
        diagnosticTag: 'concatenation-place-value',
        prompt: 'Build 3x + 2 inside the Rule Machine using x-bars and 1-tiles.',
        targetExprKey: '3x+2',
        targetX: 3,
        targetOnes: 2,
        maxX: 5,
        maxOnes: 5,
        katexKeys: ['x', '3x', '3x+2'],
        hit: {
          title: 'Clean structure.',
          body: '3x + 2 pairs three x-bars with two 1-tiles without mixing variable lengths and unit tiles.',
        },
        miss1Collapsed: {
          title: 'Keep x-bars and 1-tiles separate.',
          body: '3x + 2 is not 5 of the same piece. The 3 counts x-bars, and the 2 counts plain 1-tiles.',
        },
        miss1Count: {
          title: 'Check each tile count.',
          body: 'Match the number of x-bars to 3x, and match the number of 1-tiles to + 2.',
        },
        missReveal: {
          title: 'Here is 3x + 2.',
          body: 'The term 3x uses three x-bars, and the constant 2 uses two 1-tiles. Variable bars and unit tiles stay in separate groups.',
        },
      },
      {
        id: 'L1-P5',
        kind: 'rule-machine-constrain',
        diagnosticTag: 'concatenation-place-value',
        prompt: 'Build a rule using x that outputs 14 when x = 4. Plain 14 is locked.',
        xValue: 4,
        targetTotal: 14,
        coeffOptions: [0, 1, 2, 3, 4],
        lockedCoeffs: [0],
        constOptions: [-2, 0, 2, 6, 10],
        canonicalReveal: { coeff: 3, constant: 2, exprKey: '3x+2' },
        katexKeys: ['x=4', 'x+10', '2x+6', '3x+2', '4x-2'],
        hit: {
          title: 'Valid rule.',
          bodyTemplate:
            'When x = 4, {expr} outputs 14. Many different algebraic rules can match one target value.',
        },
        miss1Low: {
          title: 'Below 14 when x = 4.',
          body: 'Multiply your x groups by 4, then add your extra ones. Your current rule lands below 14.',
        },
        miss1High: {
          title: 'Above 14 when x = 4.',
          body: 'Multiply your x groups by 4, then add your extra ones. Your current rule lands above 14.',
        },
        missReveal: {
          title: 'One valid match is 3x + 2.',
          body: 'Substituting x = 4 into 3x + 2 gives 3(4) + 2 = 14. Other valid matches include x + 10, 2x + 6, and 4x - 2.',
        },
      },
      {
        id: 'L1-P6',
        kind: 'multi-select-equiv',
        diagnosticTag: 'concatenation-place-value',
        prompt: 'Pick every expression equal to 3x.',
        targetExprKey: '3x',
        proofTestX: 4,
        options: [
          { id: 'x+x+x', exprKey: 'x+x+x', isMatch: true, valAtTestX: 12, xCount: 3, oneCount: 0 },
          { id: '3+x', exprKey: '3+x', isMatch: false, valAtTestX: 7, xCount: 1, oneCount: 3 },
          { id: 'x+2x', exprKey: 'x+2x', isMatch: true, valAtTestX: 12, xCount: 3, oneCount: 0 },
          { id: '30+x', exprKey: '30+x', isMatch: false, valAtTestX: 34, xCount: 1, oneCount: 30 },
        ],
        katexKeys: ['3x', 'x=4', 'x+x+x', '3+x', 'x+2x', '30+x'],
        hit: {
          title: 'All matches found.',
          body: 'Both x + x + x and x + 2x total three copies of x, while 3 + x and 30 + x only contain one x.',
        },
        miss1Missing: {
          title: 'One match is still missing.',
          body: 'Every expression equal to 3x must always contain exactly three copies of x for any value of x.',
        },
        miss1Wrong: {
          title: 'Check each selected card.',
          body: 'At least one selected card does not equal 3x. Test x = 4 mentally across your picks to spot mismatches.',
        },
        miss2: {
          title: 'These two expressions equal 3x.',
          body: 'Both x + x + x and x + 2x combine into three copies of x. By contrast, 3 + x adds 3 once, and 30 + x adds 30.',
        },
      },
    ],
  };
}

function createLesson2Raw(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    id: 'math-s3-16-u4-like-terms-and-distributing',
    slug: 'like-terms-and-distributing',
    subject: 'mathematics',
    stage: 3,
    unitNumber: 4,
    lessonNumber: 1,
    title: 'Combining Like Terms & Distributing',
    mobileTitle: 'Like Terms & Distributing',
    meta: 'Stage 3 | Unit 4 | Lesson 1',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: ['math-s3-16-u1-variables-and-structure'],
    dualCue: { xPos: 'leaf-solid', onePos: 'sky-hatch', neg: 'coral-crosshatch' },
    intro: {
      variant: 'tiles-and-area',
      pillLabel: 'See it first',
      heading: 'How Tiles and Area Models work',
      caption:
        'Combine same-shape tiles, cancel + and - pairs to 0, and multiply across each area box.',
      startCtaLabel: 'Start Practice',
      dummyAreaExprKey: '2(x+1)=2x+2',
      dummyFactorKey: '2',
      dummyLeftHeaderKey: 'x',
      dummyRightHeaderKey: '+1',
      dummyLeftProductKey: '2x',
      dummyRightProductKey: '+2',
      dummyZeroPairLabel: 'Opposite tiles cancel to 0',
      katexKeys: ['2', 'x', '+1', '2x', '+2', '2(x+1)=2x+2'],
    },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You grouped like terms without conjoining constants, distributed across parentheses, and handled negative signs cleanly.',
      growingTitle: 'Good practice!',
      growingBody:
        'You checked tile groupings, area models, and sign flips across multi-term expressions.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Distributing and combining like terms takes practice. Run this set again now that you have seen each visual proof.',
    },
    puzzles: [
      {
        id: 'L2-P1',
        kind: 'tile-canvas-choice',
        diagnosticTag: 'conjoining-unlike-terms',
        prompt: 'Simplify 2x + 3 + x.',
        sourceExprKey: '2x+3+x',
        scatteredGroups: [
          { kind: 'x-pos', count: 2 },
          { kind: 'one-pos', count: 3 },
          { kind: 'x-pos', count: 1 },
        ],
        groupedX: 3,
        groupedOnes: 3,
        choices: [
          { value: '3x+3', exprKey: '3x+3' },
          { value: '6x', exprKey: '6x' },
          { value: '2x+4', exprKey: '2x+4' },
        ],
        correctValue: '3x+3',
        katexKeys: ['2x+3+x', '3x+3', '6x', '2x+4'],
        hit: {
          title: 'Grouped cleanly.',
          body: 'Two x-bars plus one more x-bar make 3x, while the three 1-tiles stay separate as + 3.',
        },
        miss1Conjoin: {
          title: 'Do not merge x-bars with 1-tiles.',
          body: '6x treats the three plain 1-tiles as if they were x-bars. Count x-bars and 1-tiles in separate totals.',
        },
        miss1AddOne: {
          title: 'Count what the single x represents.',
          body: 'A lone x is 1x (one x-bar), not a plain 1-tile. Combine it with 2x.',
        },
        miss2: {
          title: 'Like terms combine to 3x + 3.',
          body: 'The 2x bars and the single x bar merge into 3x, while the three 1-tiles remain separate as + 3.',
        },
      },
      {
        id: 'L2-P2',
        kind: 'broken-claim',
        claimVariant: 'tile-counterexample',
        diagnosticTag: 'conjoining-unlike-terms',
        context: 'Leo simplified 3x + 5 to 8x.',
        prompt: 'Are 3x + 5 and 8x equivalent?',
        leftKey: '3x+5',
        rightKey: '8x',
        proofTestX: 2,
        leftProofKey: 'chk_l2_p2_a',
        rightProofKey: 'chk_l2_p2_b',
        leftVal: 11,
        rightVal: 16,
        leftTiles: { x: 3, ones: 5 },
        rightTiles: { x: 8, ones: 0 },
        choices: [
          { value: 'yes', label: 'Yes, they are equivalent' },
          { value: 'no', label: 'No, they are not equivalent' },
        ],
        correctValue: 'no',
        katexKeys: ['3x+5', '8x', 'x=2', 'chk_l2_p2_a', 'chk_l2_p2_b'],
        hit: {
          title: 'Good catch.',
          body: 'At x = 2, 3x + 5 equals 11 while 8x equals 16. You cannot combine an x-term with a plain constant.',
        },
        miss: {
          title: 'Testing x = 2 separates them.',
          body: 'When x = 2, 3x + 5 equals 11 while 8x equals 16. Constant tiles and x-bars cannot merge into one term.',
        },
      },
      {
        id: 'L2-P3',
        kind: 'area-canvas',
        diagnosticTag: 'negative-distribution-sign-drop',
        prompt: 'Expand 3(x + 2) by filling both regions of the area rectangle.',
        exprKey: '3(x+2)',
        factorKey: '3',
        isNegativeFactor: false,
        leftHeaderKey: 'x',
        rightHeaderKey: '+2',
        leftOptions: ['3x', 'x', 'x+3'],
        rightOptions: ['+6', '+2', '+5'],
        correctLeft: '3x',
        correctRight: '+6',
        resultExprKey: '3x+6',
        rows: 3,
        onesPerRow: 2,
        katexKeys: ['3(x+2)', '3', 'x', '+2', '3x', 'x+3', '+6', '+5', '3x+6'],
        hit: {
          title: 'Full distribution.',
          body: 'Three rows of (x + 2) build 3x in the left region and + 6 in the right region.',
        },
        miss1DropSecond: {
          title: 'Multiply both terms inside.',
          body: 'The factor 3 multiplies x and also multiplies + 2. What is 3 times 2?',
        },
        miss1General: {
          title: 'Multiply height by each width.',
          body: 'Multiply the left edge (3) by x for the first region, and multiply 3 by + 2 for the second region.',
        },
        missReveal: {
          title: 'The full area is 3x + 6.',
          body: 'Three rows of x + 2 form three x-bars (3x) alongside three pairs of ones (+ 6).',
        },
      },
      {
        id: 'L2-P4',
        kind: 'area-canvas',
        diagnosticTag: 'negative-distribution-sign-drop',
        prompt: 'Expand -2(x - 5) by filling both regions of the area model.',
        exprKey: '-2(x-5)',
        factorKey: '-2',
        isNegativeFactor: true,
        leftHeaderKey: 'x',
        rightHeaderKey: '-5',
        leftOptions: ['-2x', '2x', '-x'],
        rightOptions: ['+10', '-10', '-7'],
        correctLeft: '-2x',
        correctRight: '+10',
        resultExprKey: '-2x+10',
        leftProofNote: '(-2)(x) = -2x',
        rightProofNote: '(-2)(-5) = +10',
        katexKeys: ['-2(x-5)', '-2', 'x', '-5', '-2x', '2x', '-x', '+10', '-10', '-7', '-2x+10'],
        hit: {
          title: 'Sign flip caught.',
          body: 'Multiplying -2 by x gives -2x, and multiplying -2 by -5 reverses the sign to + 10.',
        },
        miss1SignDrop: {
          title: 'Check the second sign closely.',
          body: 'Read x - 5 as x + (-5). What sign do you get when multiplying -2 by -5?',
        },
        miss1General: {
          title: 'Track both negative signs.',
          body: 'Multiply -2 by x for the first region, then multiply -2 by -5 for the second region.',
        },
        missReveal: {
          title: 'Both signs flip to -2x + 10.',
          body: 'Multiplying -2 by x gives -2x, and multiplying -2 by -5 reverses the negative sign to produce + 10.',
        },
      },
      {
        id: 'L2-P5',
        kind: 'tile-canvas-build',
        diagnosticTag: 'conjoining-unlike-terms',
        prompt: 'Build the simplified form of 4x - x + 2 + 5.',
        sourceExprKey: '4x-x+2+5',
        targetExprKey: '3x+7',
        targetX: 3,
        targetOnes: 7,
        maxX: 5,
        maxOnes: 9,
        referenceTray: { xPos: 4, xNeg: 1, onePos: 7, oneGroups: [2, 5] },
        katexKeys: ['4x-x+2+5', '3x+7', 'x', '-x'],
        hit: {
          title: 'Clean cancellation.',
          body: 'One +x bar and one -x bar cancel to zero, leaving 3x alongside 2 + 5 = 7 ones.',
        },
        miss1AddedNegX: {
          title: 'Watch the minus sign on -x.',
          body: 'Subtracting x pairs one -x bar with one +x bar to cancel out, rather than adding a fifth x-bar.',
        },
        miss1Count: {
          title: 'Recount each tile group.',
          body: 'Cancel one +x with the -x first, then combine the 2 and 5 unit tiles.',
        },
        missReveal: {
          title: 'Zero-pairs simplify it to 3x + 7.',
          body: 'One +x bar cancels the -x bar to leave 3x, and the 2 and 5 unit tiles combine to 7.',
        },
      },
      {
        id: 'L2-P6',
        kind: 'multi-select-equiv',
        diagnosticTag: 'negative-distribution-sign-drop',
        prompt: 'Pick every expression equivalent to 2(x + 3) + x.',
        targetExprKey: '2(x+3)+x',
        proofTestX: 2,
        options: [
          { id: '3x+6', exprKey: '3x+6', isMatch: true, valAtTestX: 12, xCount: 3, oneCount: 6 },
          {
            id: '3(x+2)',
            exprKey: '3(x+2)',
            isMatch: true,
            valAtTestX: 12,
            xCount: 3,
            oneCount: 6,
          },
          {
            id: '2x+3+x',
            exprKey: '2x+3+x',
            isMatch: false,
            valAtTestX: 9,
            xCount: 3,
            oneCount: 3,
          },
          {
            id: '2x+6+x',
            exprKey: '2x+6+x',
            isMatch: true,
            valAtTestX: 12,
            xCount: 3,
            oneCount: 6,
          },
        ],
        katexKeys: ['2(x+3)+x', '3x+6', '3(x+2)', '2x+3+x', '2x+6+x', 'x=2'],
        hit: {
          title: 'Every equivalent form spotted.',
          body: 'Distributing gives 2x + 6 + x, which simplifies to 3x + 6 and also factors as 3(x + 2). Only 2x + 3 + x drops half of the constant.',
        },
        miss1Missing: {
          title: 'Keep looking for another match.',
          body: 'Simplify 2(x + 3) + x first, then check whether any unexpanded or factored card builds the exact same value.',
        },
        miss1Wrong: {
          title: 'Check how 2 distributes.',
          body: 'One selected card missed multiplying 2 by 3. Expand every card and compare both the x-term and the constant.',
        },
        miss2: {
          title: 'Three expressions match 3x + 6.',
          body: 'Distributing 2(x + 3) + x yields 2x + 6 + x, which equals 3x + 6 and 3(x + 2). By contrast, 2x + 3 + x equals 3x + 3.',
        },
      },
    ],
  };
}

function createLesson3Raw(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    id: 'math-s3-16-u5-equations-as-balanced-scales',
    slug: 'equations-as-balanced-scales',
    subject: 'mathematics',
    stage: 3,
    unitNumber: 5,
    lessonNumber: 1,
    title: 'Equations as Balanced Scales',
    mobileTitle: 'Balanced Scales',
    meta: 'Stage 3 | Unit 5 | Lesson 1',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: ['math-s3-16-u4-like-terms-and-distributing'],
    dualCue: { xPos: 'leaf-solid', onePos: 'sky-hatch', neg: 'coral-crosshatch' },
    intro: {
      variant: 'balance-scale',
      pillLabel: 'See it first',
      heading: 'How the Balance Scale works',
      caption: 'Make the exact same move on both pans to keep the beam level and isolate x.',
      startCtaLabel: 'Start Practice',
      dummyEquationKey: 'x+2=6',
      dummyResolvedKey: 'x=4',
      startLeft: { x: 1, ones: 2 },
      startRight: { x: 0, ones: 6 },
      afterLeft: { x: 1, ones: 0 },
      afterRight: { x: 0, ones: 4 },
      previewLabel: 'Preview: -2 both pans',
      resetLabel: 'Reset',
      katexKeys: ['x+2=6', 'x=4'],
    },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You read the equal sign as a balance statement and isolated x by applying matching operations to both pans.',
      growingTitle: 'Good practice!',
      growingBody:
        'You practiced matching moves, equal-group splits, and balance checks across one-step and two-pan scales.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Balancing both sides takes practice. Give this set another run now that you have seen each scale proof.',
    },
    puzzles: [
      {
        id: 'L3-P1',
        kind: 'balance-predict',
        veiled: true,
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'What number keeps 7 + 5 = [?] + 3 balanced?',
        equationKey: '7+5=?+3',
        resolvedEquationKey: '7+5=9+3',
        leftBlocks: [7, 5],
        leftTotal: 12,
        rightKnown: 3,
        choices: [
          { value: '12', label: '12' },
          { value: '9', label: '9' },
          { value: '15', label: '15' },
        ],
        correctValue: '9',
        katexKeys: ['7+5=?+3', '7+5=9+3'],
        hit: {
          title: 'Dead level.',
          body: 'The equal sign balances both sides at 12. Since 7 + 5 = 12, the right side needs 9 + 3 = 12.',
        },
        miss1Operational: {
          title: 'Do not stop at the equal sign.',
          body: '12 is the total of 7 + 5, yet the right side also adds 3. What number plus 3 equals 12?',
        },
        miss1High: {
          title: 'Check both totals.',
          body: 'Both sides must hold the exact same total as 7 + 5. What number added to 3 matches 12?',
        },
        miss2: {
          title: '9 balances both pans at 12.',
          body: 'The left pan totals 7 + 5 = 12, so the right pan needs 9 + 3 = 12 to stay level. Placing 12 on the right gives 15 and tips the scale.',
        },
      },
      {
        id: 'L3-P2',
        kind: 'broken-claim',
        claimVariant: 'scale-tip',
        diagnosticTag: 'operational-equals-unbalanced-move',
        context: 'The scale starts balanced at x + 3 = 10. Sam crosses out 3 on the left pan only.',
        prompt: 'Does the scale stay balanced?',
        equationKey: 'x+3=10',
        leftStart: { x: 1, ones: 3 },
        leftAfter: { x: 1, ones: 0 },
        rightPan: { x: 0, ones: 10 },
        panTiltDelta: 3,
        choices: [
          { value: 'yes', label: 'Yes, it stays balanced' },
          { value: 'no', label: 'No, the right pan drops' },
        ],
        correctValue: 'no',
        katexKeys: ['x+3=10', 'x'],
        hit: {
          title: 'Balance broken.',
          body: 'Taking 3 off only the left pan makes the right pan heavier by 3. Every removal must match on both pans.',
        },
        miss: {
          title: 'One-sided removal tips the beam.',
          body: 'Removing 3 from the left pan leaves x alone against 10, so the right pan drops by 3 units.',
        },
      },
      {
        id: 'L3-P3',
        kind: 'equation-stepper',
        visualMode: 'pan-balance',
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Use matching moves on both pans to isolate x in x + 4 = 11.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l3_p3',
        canonicalPath: ['n0', 'done'],
        nodes: {
          n0: {
            equationKey: 'x+4=11',
            left: { x: 1, ones: 4 },
            right: { x: 0, ones: 11 },
            actions: [
              {
                id: 'sub1',
                label: 'Remove 1 from both pans',
                opTag: '- 1 both pans',
                previewTag: '- 1 both pans',
                ghost: { type: 'remove-ones', count: 1 },
                nextNodeId: 'n1',
              },
              {
                id: 'sub4',
                label: 'Remove 4 from both pans',
                opTag: '- 4 both pans',
                previewTag: '- 4 both pans',
                ghost: { type: 'remove-ones', count: 4 },
                nextNodeId: 'done',
              },
              {
                id: 'add4',
                label: 'Add 4 to both pans',
                previewTag: '+ 4 both pans',
                miss: {
                  title: 'Moves away from isolating x.',
                  body: 'Adding 4 to both pans keeps balance, yet leaves 8 ones beside x instead of clearing them.',
                },
              },
            ],
          },
          n1: {
            equationKey: 'x+3=10',
            left: { x: 1, ones: 3 },
            right: { x: 0, ones: 10 },
            actions: [
              {
                id: 'sub1',
                label: 'Remove 1 from both pans',
                opTag: '- 1 both pans',
                previewTag: '- 1 both pans',
                ghost: { type: 'remove-ones', count: 1 },
                nextNodeId: 'n2',
              },
              {
                id: 'sub3',
                label: 'Remove 3 from both pans',
                opTag: '- 3 both pans',
                previewTag: '- 3 both pans',
                ghost: { type: 'remove-ones', count: 3 },
                nextNodeId: 'done',
              },
              {
                id: 'add3',
                label: 'Add 3 to both pans',
                previewTag: '+ 3 both pans',
                miss: {
                  title: 'Moves away from isolating x.',
                  body: 'Adding 3 piles more unit weights onto the left pan instead of clearing the 3 beside x.',
                },
              },
            ],
          },
          n2: {
            equationKey: 'x+2=9',
            left: { x: 1, ones: 2 },
            right: { x: 0, ones: 9 },
            actions: [
              {
                id: 'sub1',
                label: 'Remove 1 from both pans',
                opTag: '- 1 both pans',
                previewTag: '- 1 both pans',
                ghost: { type: 'remove-ones', count: 1 },
                nextNodeId: 'n3',
              },
              {
                id: 'sub2',
                label: 'Remove 2 from both pans',
                opTag: '- 2 both pans',
                previewTag: '- 2 both pans',
                ghost: { type: 'remove-ones', count: 2 },
                nextNodeId: 'done',
              },
              {
                id: 'add2',
                label: 'Add 2 to both pans',
                previewTag: '+ 2 both pans',
                miss: {
                  title: 'Clear the remaining ones.',
                  body: 'You want fewer ones beside x, not more. What balanced move reduces the ones on the left pan?',
                },
              },
            ],
          },
          n3: {
            equationKey: 'x+1=8',
            left: { x: 1, ones: 1 },
            right: { x: 0, ones: 8 },
            actions: [
              {
                id: 'sub1',
                label: 'Remove 1 from both pans',
                opTag: '- 1 both pans',
                previewTag: '- 1 both pans',
                ghost: { type: 'remove-ones', count: 1 },
                nextNodeId: 'done',
              },
              {
                id: 'add1',
                label: 'Add 1 to both pans',
                previewTag: '+ 1 both pans',
                miss: {
                  title: 'Moves away from isolating x.',
                  body: 'Adding 1 leaves 2 ones beside x instead of clearing the remaining unit weight.',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=7',
            left: { x: 1, ones: 0 },
            right: { x: 0, ones: 7 },
            actions: [],
          },
        },
        katexKeys: ['x+4=11', 'x+3=10', 'x+2=9', 'x+1=8', 'x=7', 'chk_l3_p3'],
        hit: {
          title: 'Balanced cleanly.',
          body: 'Removing 4 total weights from both pans isolates x = 7. Checking 7 + 4 confirms 11.',
        },
        missReveal: {
          title: 'Removing 4 from both pans gives x = 7.',
          body: 'Subtracting 4 from both sides keeps the beam level and leaves x = 7. Checking 7 + 4 confirms 11.',
        },
      },
      {
        id: 'L3-P4',
        kind: 'equation-stepper',
        visualMode: 'pan-balance',
        splitGroups: 3,
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Split both pans into equal groups to isolate x in 3x = 12.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l3_p4',
        canonicalPath: ['n0', 'done'],
        nodes: {
          n0: {
            equationKey: '3x=12',
            left: { x: 3, ones: 0 },
            right: { x: 0, ones: 12 },
            actions: [
              {
                id: 'div3',
                label: 'Divide both pans into 3 equal groups',
                opTag: '/ 3 both pans',
                previewTag: '/ 3 both pans',
                ghost: { type: 'split-groups', groups: 3 },
                nextNodeId: 'done',
              },
              {
                id: 'sub3',
                label: 'Remove 3 ones from both pans',
                previewTag: '- 3 both pans',
                miss: {
                  title: '3 is multiplied, not added.',
                  body: 'There are no loose 1-weights on the left pan, only 3 equal x-bars. How can both pans be shared evenly?',
                },
              },
              {
                id: 'div2',
                label: 'Divide both pans into 2 equal groups',
                previewTag: '/ 2 both pans',
                miss: {
                  title: 'Match the number of x-bars.',
                  body: '3 x-bars cannot split into 2 whole bars per group. How many equal groups match 3x?',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=4',
            left: { x: 1, ones: 0 },
            right: { x: 0, ones: 4 },
            splitHighlight: true,
            actions: [],
          },
        },
        katexKeys: ['3x=12', 'x=4', 'chk_l3_p4'],
        hit: {
          title: 'Clean equal split.',
          body: 'Dividing both pans into 3 equal groups matches each x-bar to 4 ones, giving x = 4.',
        },
        missReveal: {
          title: 'Splitting both pans by 3 gives x = 4.',
          body: 'Three equal groups match one x-bar to four unit weights, giving x = 4. Checking 3(4) confirms 12.',
        },
      },
      {
        id: 'L3-P5',
        kind: 'equation-stepper',
        visualMode: 'pan-balance',
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Keep the scale balanced to isolate x in 2x + 3 = x + 8.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l3_p5',
        canonicalPath: ['n0', 'afterX', 'done'],
        nodes: {
          n0: {
            equationKey: '2x+3=x+8',
            left: { x: 2, ones: 3 },
            right: { x: 1, ones: 8 },
            actions: [
              {
                id: 'subX',
                label: 'Remove x from both pans',
                opTag: '- x both pans',
                previewTag: '- x both pans',
                ghost: { type: 'remove-x', count: 1 },
                nextNodeId: 'afterX',
              },
              {
                id: 'sub3',
                label: 'Remove 3 from both pans',
                opTag: '- 3 both pans',
                previewTag: '- 3 both pans',
                ghost: { type: 'remove-ones', count: 3 },
                nextNodeId: 'after3',
              },
              {
                id: 'addX',
                label: 'Add x to both pans',
                previewTag: '+ x both pans',
                miss: {
                  title: 'More x-bars on both pans.',
                  body: 'Adding x puts extra x-bars on both pans instead of simplifying. Which move reduces matching terms on both sides?',
                },
              },
            ],
          },
          afterX: {
            equationKey: 'x+3=8',
            left: { x: 1, ones: 3 },
            right: { x: 0, ones: 8 },
            actions: [
              {
                id: 'sub3',
                label: 'Remove 3 from both pans',
                opTag: '- 3 both pans',
                previewTag: '- 3 both pans',
                ghost: { type: 'remove-ones', count: 3 },
                nextNodeId: 'done',
              },
              {
                id: 'add3',
                label: 'Add 3 to both pans',
                previewTag: '+ 3 both pans',
                miss: {
                  title: 'Clear the 3 ones beside x.',
                  body: 'Adding 3 leaves 6 ones beside x. What matching move clears + 3 from the left pan?',
                },
              },
            ],
          },
          after3: {
            equationKey: '2x=x+5',
            left: { x: 2, ones: 0 },
            right: { x: 1, ones: 5 },
            actions: [
              {
                id: 'subX',
                label: 'Remove x from both pans',
                opTag: '- x both pans',
                previewTag: '- x both pans',
                ghost: { type: 'remove-x', count: 1 },
                nextNodeId: 'done',
              },
              {
                id: 'div2',
                label: 'Divide both pans by 2',
                previewTag: '/ 2 both pans',
                miss: {
                  title: 'Collect x on one pan first.',
                  body: 'There is still an x-bar on the right pan, so splitting by 2 leaves half an x-bar. Clear matching x-bars first.',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=5',
            left: { x: 1, ones: 0 },
            right: { x: 0, ones: 5 },
            actions: [],
          },
        },
        katexKeys: ['2x+3=x+8', 'x+3=8', '2x=x+5', 'x=5', 'chk_l3_p5'],
        hit: {
          title: 'Both sides matched.',
          body: 'Removing x and 3 from both pans in either order isolates x = 5. Both pans total 13.',
        },
        missReveal: {
          title: 'Matching moves isolate x = 5.',
          body: 'Removing one x-bar and 3 unit weights from both pans leaves x = 5. Both sides equal 13 when x = 5.',
        },
      },
      {
        id: 'L3-P6',
        kind: 'balance-predict',
        veiled: false,
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Both pans balance for 3x + 2 = x + 10. What value of x keeps the scale level?',
        equationKey: '3x+2=x+10',
        intermediateKey: '2x=8',
        resolvedEquationKey: 'x=4',
        substitutionKey: 'chk_l3_p6',
        left: { x: 3, ones: 2 },
        right: { x: 1, ones: 10 },
        choices: [
          { value: '2', exprKey: 'x=2' },
          { value: '4', exprKey: 'x=4' },
          { value: '6', exprKey: 'x=6' },
          { value: '8', exprKey: 'x=8' },
        ],
        correctValue: '4',
        katexKeys: ['3x+2=x+10', '2x=8', 'x=2', 'x=4', 'x=6', 'x=8', 'chk_l3_p6'],
        hit: {
          title: 'Checked by substitution.',
          body: 'Removing x and 2 from both pans leaves 2x = 8, so x = 4. Both pans total 14.',
        },
        miss1: {
          title: 'Test your pick on both pans.',
          body: 'Picture removing one x-bar and 2 ones from both pans. How many ones match the 2 remaining x-bars?',
        },
        miss2: {
          title: 'x = 4 balances both pans.',
          body: 'Removing one x-bar and 2 ones from both pans leaves 2x = 8, so x = 4. Both pans total 14 at x = 4.',
        },
      },
    ],
  };
}

function createLesson4Raw(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    id: 'math-s3-16-u5-two-step-equations-undoing',
    slug: 'two-step-equations-undoing',
    subject: 'mathematics',
    stage: 3,
    unitNumber: 5,
    lessonNumber: 2,
    title: 'Two-Step Equations & Undoing Order',
    mobileTitle: 'Two-Step Equations',
    meta: 'Stage 3 | Unit 5 | Lesson 2',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: ['math-s3-16-u5-equations-as-balanced-scales'],
    isCourseFinale: true,
    dualCue: { xPos: 'leaf-solid', onePos: 'sky-hatch', neg: 'coral-crosshatch' },
    intro: {
      variant: 'two-step-undoing',
      pillLabel: 'See it first',
      heading: 'Undoing two steps and checking your root',
      caption:
        'Undo one operation at a time on both sides, then plug your answer back in to verify.',
      startCtaLabel: 'Start Practice',
      transitionBadge: 'Signed tiles replace pans for negatives',
      steps: [
        { equationKey: '2x+1=9', opTag: '- 1 both sides' },
        { equationKey: '2x=8', opTag: '/ 2 both sides' },
        { equationKey: 'x=4', opTag: null },
      ],
      dummyCheckKey: 'chk_intro_l4',
      katexKeys: ['2x+1=9', '2x=8', 'x=4', 'chk_intro_l4'],
    },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You solved two-step, parenthesized, signed, and two-sided equations by applying inverse operations to both sides and checking by substitution.',
      growingTitle: 'Good practice!',
      growingBody:
        'You worked through undoing order, negative coefficients, and substitution checks step by step.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Multi-step equations with negative signs take practice. Run this set again now that you have seen each step-by-step proof.',
      courseCompleteTitle: 'Stage 3 Pre-Algebra complete!',
      courseCompleteKicker: 'All 4 Lessons Finished',
    },
    puzzles: [
      {
        id: 'L4-P1',
        kind: 'equation-stepper',
        visualMode: 'linked-pan',
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Undo the operations in order to solve 2x + 3 = 11.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l4_p1',
        canonicalPath: ['n0', 'n1', 'done'],
        nodes: {
          n0: {
            equationKey: '2x+3=11',
            left: { x: 2, ones: 3 },
            right: { x: 0, ones: 11 },
            actions: [
              {
                id: 'sub3',
                label: 'Subtract 3 from both sides',
                opTag: '- 3 both sides',
                previewTag: '- 3 both sides',
                ghost: { type: 'remove-ones', count: 3 },
                nextNodeId: 'n1',
              },
              {
                id: 'add3',
                label: 'Add 3 to both sides',
                previewTag: '+ 3 both sides',
                miss: {
                  title: 'Use the inverse operation.',
                  body: 'Adding 3 turns + 3 into + 6 instead of clearing the constant term.',
                },
              },
              {
                id: 'div2',
                label: 'Divide both sides by 2',
                previewTag: '/ 2 both sides',
                miss: {
                  title: 'Undo + 3 before dividing.',
                  body: 'Dividing first splits the 3 ones in half. Clear + 3 first to keep whole numbers.',
                },
              },
            ],
          },
          n1: {
            equationKey: '2x=8',
            left: { x: 2, ones: 0 },
            right: { x: 0, ones: 8 },
            actions: [
              {
                id: 'div2',
                label: 'Divide both sides by 2',
                opTag: '/ 2 both sides',
                previewTag: '/ 2 both sides',
                ghost: { type: 'remove-x', count: 1 },
                nextNodeId: 'done',
              },
              {
                id: 'sub2',
                label: 'Subtract 2 from both sides',
                previewTag: '- 2 both sides',
                miss: {
                  title: '2 multiplies x.',
                  body: '2x means 2 times x, not x + 2. Which inverse operation undoes multiplication?',
                },
              },
              {
                id: 'mul2',
                label: 'Multiply both sides by 2',
                previewTag: '* 2 both sides',
                miss: {
                  title: 'Multiplying doubles both sides.',
                  body: 'Multiplying by 2 turns 2x into 4x. Undo multiplying by 2 using its inverse.',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=4',
            left: { x: 1, ones: 0 },
            right: { x: 0, ones: 4 },
            actions: [],
          },
        },
        katexKeys: ['2x+3=11', '2x=8', 'x=4', 'chk_l4_p1'],
        hit: {
          title: 'Clean two-step solve.',
          body: 'Subtracting 3 leaves 2x = 8, and dividing by 2 gives x = 4. Checking 2(4) + 3 confirms 11.',
        },
        missReveal: {
          title: 'Undoing + 3 then times 2 gives x = 4.',
          body: 'Subtracting 3 from both sides leaves 2x = 8, and dividing both sides by 2 gives x = 4. Checking 2(4) + 3 confirms 11.',
        },
      },
      {
        id: 'L4-P2',
        kind: 'broken-claim',
        claimVariant: 'partial-division',
        diagnosticTag: 'negative-distribution-sign-drop',
        context: 'Priya divided 2x and 14 by 2 in 2x + 6 = 14, writing x + 6 = 7 and x = 1.',
        prompt: "Is Priya's first step valid?",
        equationKey: '2x+6=14',
        badStepKey: 'x+6=7',
        goodStepKey: 'x+3=7',
        badRootKey: 'x=1',
        badCheckKey: 'chk_l4_p2_bad',
        goodCheckKey: 'chk_l4_p2_ok',
        choices: [
          { value: 'yes', label: 'Yes, it is valid' },
          { value: 'no', label: 'No, 6 must also be divided by 2' },
        ],
        correctValue: 'no',
        katexKeys: ['2x+6=14', 'x+6=7', 'x+3=7', 'x=4', 'chk_l4_p2_bad', 'chk_l4_p2_ok'],
        hit: {
          title: 'Sharp catch.',
          body: 'Dividing the entire left side by 2 halves both 2x and 6 to give x + 3 = 7 (x = 4). Checking x = 1 fails: 2(1) + 6 = 8.',
        },
        miss: {
          title: 'Every term must be divided by 2.',
          body: "Splitting the full left side (2x + 6) into two equal halves yields x + 3 = 7, so x = 4. Priya's x = 1 fails the check because 2(1) + 6 equals 8, not 14.",
        },
      },
      {
        id: 'L4-P3',
        kind: 'equation-stepper',
        visualMode: 'linked-pan',
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Solve 3(x + 2) = 15. Dividing by 3 first or distributing first both work.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l4_p3',
        canonicalPath: ['n0', 'divPath', 'done'],
        nodes: {
          n0: {
            equationKey: '3(x+2)=15',
            groups: 3,
            groupContents: { x: 1, ones: 2 },
            right: { x: 0, ones: 15, alignGroups: 3 },
            actions: [
              {
                id: 'div3',
                label: 'Divide both sides by 3',
                opTag: '/ 3 both sides',
                previewTag: '/ 3 both sides',
                ghost: { type: 'remove-x', count: 2 },
                nextNodeId: 'divPath',
              },
              {
                id: 'dist3',
                label: 'Distribute 3 across (x + 2)',
                opTag: 'Distribute 3',
                previewTag: 'Distribute 3',
                nextNodeId: 'distPath1',
              },
              {
                id: 'sub2',
                label: 'Subtract 2 from both sides',
                previewTag: '- 2 both sides',
                miss: {
                  title: 'The + 2 sits inside 3 groups.',
                  body: 'Each of the 3 groups contains + 2, so the left side holds 6 ones in total, not 2. Deal with the outer factor of 3 first.',
                },
              },
            ],
          },
          divPath: {
            equationKey: 'x+2=5',
            left: { x: 1, ones: 2 },
            right: { x: 0, ones: 5 },
            actions: [
              {
                id: 'sub2',
                label: 'Subtract 2 from both sides',
                opTag: '- 2 both sides',
                previewTag: '- 2 both sides',
                ghost: { type: 'remove-ones', count: 2 },
                nextNodeId: 'done',
              },
              {
                id: 'add2',
                label: 'Add 2 to both sides',
                previewTag: '+ 2 both sides',
                miss: {
                  title: 'Use the inverse of + 2.',
                  body: 'Adding 2 changes + 2 into + 4 instead of isolating x. Which inverse operation cancels + 2?',
                },
              },
            ],
          },
          distPath1: {
            equationKey: '3x+6=15',
            left: { x: 3, ones: 6 },
            right: { x: 0, ones: 15 },
            actions: [
              {
                id: 'sub6',
                label: 'Subtract 6 from both sides',
                opTag: '- 6 both sides',
                previewTag: '- 6 both sides',
                ghost: { type: 'remove-ones', count: 3 },
                nextNodeId: 'distPath2',
              },
              {
                id: 'sub2',
                label: 'Subtract 2 from both sides',
                previewTag: '- 2 both sides',
                miss: {
                  title: 'Clear the full constant term.',
                  body: 'After distributing 3, the constant term is + 6 rather than + 2. Which move clears the entire constant term?',
                },
              },
            ],
          },
          distPath2: {
            equationKey: '3x=9',
            left: { x: 3, ones: 0 },
            right: { x: 0, ones: 9 },
            actions: [
              {
                id: 'div3',
                label: 'Divide both sides by 3',
                opTag: '/ 3 both sides',
                previewTag: '/ 3 both sides',
                ghost: { type: 'remove-x', count: 2 },
                nextNodeId: 'done',
              },
              {
                id: 'sub3',
                label: 'Subtract 3 from both sides',
                previewTag: '- 3 both sides',
                miss: {
                  title: '3 multiplies x.',
                  body: '3x means 3 times x, not x + 3. Which inverse operation undoes multiplication?',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=3',
            left: { x: 1, ones: 0 },
            right: { x: 0, ones: 3 },
            actions: [],
          },
        },
        katexKeys: ['3(x+2)=15', 'x+2=5', '3x+6=15', '3x=9', 'x=3', 'chk_l4_p3'],
        hit: {
          title: 'Flexible strategy.',
          body: 'Both dividing by 3 first and distributing first lead cleanly to x = 3. Checking 3(3 + 2) confirms 15.',
        },
        missReveal: {
          title: 'Both valid paths reach x = 3.',
          body: 'Dividing both sides by 3 gives x + 2 = 5 and x = 3; distributing first gives 3x + 6 = 15, 3x = 9, and x = 3. Checking 3(3 + 2) confirms 15.',
        },
      },
      {
        id: 'L4-P4',
        kind: 'equation-stepper',
        visualMode: 'signed-zero-pair',
        transitionBadge: 'Signed tiles replace pans for negatives',
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Use signed zero-pairs to solve 2x - 5 = 9.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l4_p4',
        canonicalPath: ['n0', 'n1', 'done'],
        nodes: {
          n0: {
            equationKey: '2x-5=9',
            left: { x: 2, ones: -5 },
            right: { x: 0, ones: 9 },
            actions: [
              {
                id: 'add5',
                label: 'Add 5 to both sides',
                opTag: '+ 5 both sides',
                previewTag: '+ 5 both sides',
                nextNodeId: 'n1',
              },
              {
                id: 'sub5',
                label: 'Subtract 5 from both sides',
                previewTag: '- 5 both sides',
                miss: {
                  title: 'Use the opposite sign.',
                  body: 'Subtracting 5 from -5 produces -10 instead of zero. Which signed move cancels -5 into zero-pairs?',
                },
              },
              {
                id: 'div2',
                label: 'Divide both sides by 2',
                previewTag: '/ 2 both sides',
                miss: {
                  title: 'Cancel -5 first.',
                  body: 'Dividing first splits -5 in half. Clear the -5 constant term first so both sides stay whole numbers.',
                },
              },
            ],
          },
          n1: {
            equationKey: '2x=14',
            left: { x: 2, ones: 0, cancelledPairs: 5 },
            right: { x: 0, ones: 14 },
            actions: [
              {
                id: 'div2',
                label: 'Divide both sides by 2',
                opTag: '/ 2 both sides',
                previewTag: '/ 2 both sides',
                nextNodeId: 'done',
              },
              {
                id: 'sub2',
                label: 'Subtract 2 from both sides',
                previewTag: '- 2 both sides',
                miss: {
                  title: '2 multiplies x.',
                  body: '2x means 2 times x, not x + 2. Which inverse operation undoes multiplying by 2?',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=7',
            left: { x: 1, ones: 0 },
            right: { x: 0, ones: 7 },
            actions: [],
          },
        },
        katexKeys: ['2x-5=9', '2x=14', 'x=7', '+5', '-5', 'chk_l4_p4'],
        hit: {
          title: 'Beyond physical weights.',
          body: 'Adding +5 zero-pairs cancels -5 to leave 2x = 14, and dividing by 2 gives x = 7. Checking 2(7) - 5 confirms 9.',
        },
        missReveal: {
          title: 'Adding 5 then dividing by 2 gives x = 7.',
          body: 'Adding +5 zero-pairs to both sides cancels -5 to leave 2x = 14, and dividing by 2 gives x = 7. Checking 2(7) - 5 confirms 9.',
        },
      },
      {
        id: 'L4-P5',
        kind: 'equation-stepper',
        visualMode: 'symbolic-only',
        subLeftPendingKey: '-3x+4',
        subRightPendingKey: '13',
        diagnosticTag: 'negative-distribution-sign-drop',
        prompt: 'Solve -3x + 4 = 13. Watch the negative coefficient on x.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l4_p5',
        canonicalPath: ['n0', 'n1', 'done'],
        nodes: {
          n0: {
            equationKey: '-3x+4=13',
            actions: [
              {
                id: 'sub4',
                label: 'Subtract 4 from both sides',
                opTag: '- 4 both sides',
                previewTag: '- 4 both sides',
                nextNodeId: 'n1',
              },
              {
                id: 'add4',
                label: 'Add 4 to both sides',
                previewTag: '+ 4 both sides',
                miss: {
                  title: 'Check the sign on + 4.',
                  body: 'Adding 4 changes + 4 into + 8 instead of clearing it. Which inverse operation cancels + 4?',
                },
              },
              {
                id: 'divNeg3',
                label: 'Divide both sides by -3',
                previewTag: '/ (-3) both sides',
                miss: {
                  title: 'Clear the constant term first.',
                  body: 'Dividing before clearing + 4 splits 4 by -3 into a fraction. Clear + 4 before undoing the coefficient.',
                },
              },
            ],
          },
          n1: {
            equationKey: '-3x=9',
            actions: [
              {
                id: 'divNeg3',
                label: 'Divide both sides by -3',
                opTag: '/ (-3) both sides',
                previewTag: '/ (-3) both sides',
                nextNodeId: 'done',
              },
              {
                id: 'div3',
                label: 'Divide both sides by 3',
                previewTag: '/ 3 both sides',
                diagnosticTag: 'negative-distribution-sign-drop',
                miss: {
                  title: 'That leaves -x, not x.',
                  body: 'Dividing -3x by +3 leaves -x = 3. What divisor turns the full coefficient -3 into +1?',
                },
              },
              {
                id: 'add3',
                label: 'Add 3 to both sides',
                previewTag: '+ 3 both sides',
                miss: {
                  title: '-3 multiplies x.',
                  body: 'In -3x, the -3 is a factor multiplying x, not subtraction. Which inverse operation undoes multiplication by -3?',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=-3',
            actions: [],
          },
        },
        katexKeys: ['-3x+4=13', '-3x=9', 'x=-3', '-3', 'chk_l4_p5'],
        hit: {
          title: 'Negative sign mastered.',
          body: 'Dividing 9 by -3 gives x = -3. Checking -3(-3) + 4 = 9 + 4 confirms 13.',
        },
        missReveal: {
          title: 'Dividing by -3 gives x = -3.',
          body: 'Subtracting 4 from both sides leaves -3x = 9, and dividing both sides by -3 yields x = -3. Checking -3(-3) + 4 confirms 13.',
        },
      },
      {
        id: 'L4-P6',
        kind: 'equation-stepper',
        visualMode: 'symbolic-only',
        subLeftPendingKey: '5x-7',
        subRightPendingKey: '2x+8',
        diagnosticTag: 'operational-equals-unbalanced-move',
        prompt: 'Solve 5x - 7 = 2x + 8 step by step without a balance scale.',
        startNodeId: 'n0',
        targetNodeId: 'done',
        substitutionKey: 'chk_l4_p6',
        canonicalPath: ['n0', 'afterSub2x', 'readyDiv', 'done'],
        nodes: {
          n0: {
            equationKey: '5x-7=2x+8',
            actions: [
              {
                id: 'sub2x',
                label: 'Subtract 2x from both sides',
                opTag: '- 2x both sides',
                previewTag: '- 2x both sides',
                nextNodeId: 'afterSub2x',
              },
              {
                id: 'add7',
                label: 'Add 7 to both sides',
                opTag: '+ 7 both sides',
                previewTag: '+ 7 both sides',
                nextNodeId: 'afterAdd7',
              },
              {
                id: 'add2x',
                label: 'Add 2x to both sides',
                previewTag: '+ 2x both sides',
                miss: {
                  title: 'Still x on both sides.',
                  body: 'Adding 2x creates 7x - 7 = 4x + 8, keeping variable terms on both sides. Choose a move that cancels a term on one side.',
                },
              },
              {
                id: 'sub7',
                label: 'Subtract 7 from both sides',
                previewTag: '- 7 both sides',
                miss: {
                  title: 'Use the opposite sign on -7.',
                  body: 'Subtracting 7 from -7 gives -14 instead of zero. Which inverse operation cancels -7?',
                },
              },
            ],
          },
          afterSub2x: {
            equationKey: '3x-7=8',
            actions: [
              {
                id: 'add7',
                label: 'Add 7 to both sides',
                opTag: '+ 7 both sides',
                previewTag: '+ 7 both sides',
                nextNodeId: 'readyDiv',
              },
              {
                id: 'sub7',
                label: 'Subtract 7 from both sides',
                previewTag: '- 7 both sides',
                miss: {
                  title: 'Use the opposite sign on -7.',
                  body: 'Subtracting 7 turns -7 into -14 instead of zero. Which inverse operation clears -7 to isolate 3x?',
                },
              },
              {
                id: 'div3',
                label: 'Divide both sides by 3',
                previewTag: '/ 3 both sides',
                miss: {
                  title: 'Undo -7 before dividing.',
                  body: 'Dividing first leaves a fraction from -7. Clear the constant term first so the numbers stay whole.',
                },
              },
            ],
          },
          afterAdd7: {
            equationKey: '5x=2x+15',
            actions: [
              {
                id: 'sub2x',
                label: 'Subtract 2x from both sides',
                opTag: '- 2x both sides',
                previewTag: '- 2x both sides',
                nextNodeId: 'readyDiv',
              },
              {
                id: 'add2x',
                label: 'Add 2x to both sides',
                previewTag: '+ 2x both sides',
                miss: {
                  title: 'Collect x on one side.',
                  body: 'Adding 2x creates 7x = 4x + 15, leaving variable terms on both sides. Which move clears 2x from the right side?',
                },
              },
              {
                id: 'div5',
                label: 'Divide both sides by 5',
                previewTag: '/ 5 both sides',
                miss: {
                  title: 'Collect x terms first.',
                  body: '2x is still on the right side, so dividing by 5 leaves a fractional variable term. Clear the right-hand variable term first.',
                },
              },
            ],
          },
          readyDiv: {
            equationKey: '3x=15',
            actions: [
              {
                id: 'div3',
                label: 'Divide both sides by 3',
                opTag: '/ 3 both sides',
                previewTag: '/ 3 both sides',
                nextNodeId: 'done',
              },
              {
                id: 'sub3',
                label: 'Subtract 3 from both sides',
                previewTag: '- 3 both sides',
                miss: {
                  title: '3 multiplies x.',
                  body: '3x means 3 times x, not x + 3. Which inverse operation undoes multiplication by 3?',
                },
              },
              {
                id: 'mul3',
                label: 'Multiply both sides by 3',
                previewTag: '* 3 both sides',
                miss: {
                  title: 'Use the inverse of times 3.',
                  body: 'Multiplying turns 3x = 15 into 9x = 45 instead of isolating x. Which inverse operation undoes multiplication?',
                },
              },
            ],
          },
          done: {
            equationKey: 'x=5',
            actions: [],
          },
        },
        katexKeys: ['5x-7=2x+8', '3x-7=8', '5x=2x+15', '3x=15', 'x=5', 'chk_l4_p6'],
        hit: {
          title: 'Every step verified.',
          body: 'Collecting 2x and cancelling -7 leaves 3x = 15, so x = 5. Substituting 5 gives 18 on both sides.',
        },
        missReveal: {
          title: 'Collecting terms gives x = 5.',
          body: 'Subtracting 2x and adding 7 on both sides yields 3x = 15, so x = 5. Substituting 5 gives 18 on both sides.',
        },
      },
    ],
  };
}

function advanceToPuzzle(spec: PreAlgebraLessonSpec, targetIndex: number): PreAlgebraState {
  let state = initPreAlgebra(spec, { sessionNumber: 2 });
  for (let i = 0; i < targetIndex; i += 1) {
    const puzzle = getCurrentPreAlgebraPuzzle(state);
    if (puzzle.kind === 'equation-stepper') {
      for (let stepIdx = 0; stepIdx < puzzle.canonicalPath.length - 1; stepIdx += 1) {
        const fromId = puzzle.canonicalPath[stepIdx];
        const toId = puzzle.canonicalPath[stepIdx + 1];
        const edge = puzzle.nodes[fromId].actions.find(
          (a) => 'nextNodeId' in a && a.nextNodeId === toId,
        )!;
        [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: edge.id });
        [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
      }
    } else {
      switch (puzzle.kind) {
        case 'rule-machine-eval':
        case 'broken-claim':
        case 'rule-machine-probe':
        case 'tile-canvas-choice':
        case 'balance-predict':
          [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: puzzle.correctValue });
          break;
        case 'rule-machine-build':
        case 'tile-canvas-build':
          for (let x = 0; x < puzzle.targetX; x += 1) {
            [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'x', delta: 1 });
          }
          for (let o = 0; o < puzzle.targetOnes; o += 1) {
            [state] = updatePreAlgebra(state, { type: 'AdjustTile', tile: 'one', delta: 1 });
          }
          break;
        case 'rule-machine-constrain':
          [state] = updatePreAlgebra(state, {
            type: 'SelectConstraintCoeff',
            coeff: puzzle.canonicalReveal.coeff,
          });
          [state] = updatePreAlgebra(state, {
            type: 'SelectConstraintConst',
            constant: puzzle.canonicalReveal.constant,
          });
          break;
        case 'multi-select-equiv':
          for (const opt of puzzle.options) {
            if (opt.isMatch) {
              [state] = updatePreAlgebra(state, { type: 'ToggleMultiSelect', id: opt.id });
            }
          }
          break;
        case 'area-canvas':
          [state] = updatePreAlgebra(state, {
            type: 'SelectAreaChoice',
            region: 'left',
            choice: puzzle.correctLeft,
          });
          [state] = updatePreAlgebra(state, {
            type: 'SelectAreaChoice',
            region: 'right',
            choice: puzzle.correctRight,
          });
          break;
      }
      [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    }
    [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
  }
  return state;
}

describe('Pre-Algebra lesson spec validation and security boundaries', () => {
  it('validates all four 6-puzzle Stage 3 lesson specifications cleanly', () => {
    const specs = [
      parsePreAlgebraLessonSpec(createLesson1Raw()),
      parsePreAlgebraLessonSpec(createLesson2Raw()),
      parsePreAlgebraLessonSpec(createLesson3Raw()),
      parsePreAlgebraLessonSpec(createLesson4Raw()),
    ];
    expect(specs.map((s) => s.slug)).toEqual(REGISTERED_PREALGEBRA_SPEC_IDS);
    expect(specs.reduce((sum, s) => sum + s.puzzles.length, 0)).toBe(24);
    expect(specs[3].isCourseFinale).toBe(true);
    expect(isPreAlgebraSpecId('variables-and-structure')).toBe(true);
    expect(isPreAlgebraSpecId('../etc/passwd')).toBe(false);
  });

  it('rejects non-plain objects, symbol keys, prototype pollution, and unknown keys', () => {
    expect(() => parsePreAlgebraLessonSpec(null)).toThrow();
    expect(() => parsePreAlgebraLessonSpec([])).toThrow();
    expect(() => parsePreAlgebraLessonSpec(new Map())).toThrow();

    const withProto = JSON.parse(`{"__proto__":{"polluted":true},"schemaVersion":2}`) as Record<
      string,
      unknown
    >;
    expect(() => parsePreAlgebraLessonSpec(withProto)).toThrow(/forbidden key/);

    const withCtor = { ...createLesson1Raw(), constructor: 'bad' };
    expect(() => parsePreAlgebraLessonSpec(withCtor)).toThrow(/forbidden key/);

    const withUnknown = { ...createLesson1Raw(), unexpectedField: true };
    expect(() => parsePreAlgebraLessonSpec(withUnknown)).toThrow(/unknown key/);

    const withSym: Record<PropertyKey, unknown> = { ...createLesson1Raw() };
    withSym[Symbol('secret')] = 'boom';
    expect(() => parsePreAlgebraLessonSpec(withSym)).toThrow(/symbol keys/);
  });

  it('rejects learner copy containing ASCII arrows, double-hyphen dashes, HTML entities, or smart quotes', () => {
    const arrowSpec = createLesson1Raw();
    arrowSpec.title = 'Variables -> Rules';
    expect(() => parsePreAlgebraLessonSpec(arrowSpec)).toThrow(/dash or arrow/);

    const dashSpec = createLesson1Raw();
    dashSpec.title = 'Variables -- Rules';
    expect(() => parsePreAlgebraLessonSpec(dashSpec)).toThrow(/dash or arrow/);

    const entitySpec = createLesson1Raw();
    entitySpec.title = 'Variables &mdash; Rules';
    expect(() => parsePreAlgebraLessonSpec(entitySpec)).toThrow(/HTML entities/);

    const unicodeSpec = createLesson1Raw();
    unicodeSpec.title = 'Variables \u201CRules\u201D';
    expect(() => parsePreAlgebraLessonSpec(unicodeSpec)).toThrow(/plain ASCII/);
  });

  it('rejects cyclic DAGs, dead-end nodes, unreachable terminals, and broken canonical paths', () => {
    const cyclic = createLesson3Raw();
    const puzzles = cyclic.puzzles as Record<string, unknown>[];
    const p3 = puzzles[2] as Record<string, unknown>;
    const nodes = p3.nodes as Record<string, Record<string, unknown>>;
    (nodes.n1.actions as Record<string, unknown>[]).push({
      id: 'loopBack',
      label: 'Loop back',
      opTag: 'loop',
      previewTag: 'loop',
      nextNodeId: 'n0',
    });
    expect(() => parsePreAlgebraLessonSpec(cyclic)).toThrow(/cycle/);

    const deadEnd = createLesson3Raw();
    const deP3 = (deadEnd.puzzles as Record<string, unknown>[])[2] as Record<string, unknown>;
    const deNodes = deP3.nodes as Record<string, Record<string, unknown>>;
    deNodes.trap = {
      equationKey: 'x+9=16',
      left: { x: 1, ones: 9 },
      right: { x: 0, ones: 16 },
      actions: [],
    };
    (deNodes.n0.actions as Record<string, unknown>[]).push({
      id: 'goTrap',
      label: 'Go to trap',
      opTag: 'trap',
      previewTag: 'trap',
      nextNodeId: 'trap',
    });
    expect(() => parsePreAlgebraLessonSpec(deadEnd)).toThrow(/no valid outgoing transition/);

    const badCanonical = createLesson4Raw();
    const bcP1 = (badCanonical.puzzles as Record<string, unknown>[])[0] as Record<string, unknown>;
    bcP1.canonicalPath = ['n0', 'done'];
    expect(() => parsePreAlgebraLessonSpec(badCanonical)).toThrow(/canonicalPath edge/);
  });

  it('validates canonical LaTeX keys strictly and rejects untrusted commands', () => {
    expect(formatCanonicalPreAlgebraLatex('3x+2')).toBe('3x + 2');
    expect(formatCanonicalPreAlgebraLatex('7+5=?+3')).toBe('7 + 5 = \\square + 3');
    expect(formatCanonicalPreAlgebraLatex('-2(x-5)')).toBe('-2(x - 5)');
    expect(formatCanonicalPreAlgebraLatex('chk_l4_p2_bad')).toBe('2(1) + 6 = 8 \\ne 14');
    expect(formatCanonicalPreAlgebraLatex('5(5)-7=18=2(5)+8')).toBe('5(5) - 7 = 18 = 2(5) + 8');
    expect(formatLinearExprKey(3, 2)).toBe('3x+2');
    expect(formatLinearExprKey(1, 10)).toBe('x+10');
    expect(formatLinearExprKey(4, -2)).toBe('4x-2');
    expect(formatLinearExprKey(0, 0)).toBe('0');
    expect(formatLinearExprDisplay(4, -2)).toBe('4x - 2');

    expect(() => formatCanonicalPreAlgebraLatex('\\href{https://evil.test}{x}')).toThrow();
    expect(() => formatCanonicalPreAlgebraLatex('\\def\\a{1}')).toThrow();
    expect(() => formatCanonicalPreAlgebraLatex('__proto__')).toThrow();
    expect(() => formatCanonicalPreAlgebraLatex('3x+')).toThrow();
    expect(() => formatCanonicalPreAlgebraLatex('()')).toThrow();
    expect(() => formatCanonicalPreAlgebraLatex('3(x+2')).toThrow();
  });

  it('collects complete deterministic SSR KaTeX maps covering intro, examples, builders, and DAG nodes', () => {
    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    const map1 = collectPreAlgebraSpecLatexKeys(l1);
    expect(Object.hasOwn(map1, '2x+3')).toBe(true);
    expect(Object.hasOwn(map1, '2(5)+3')).toBe(true);
    expect(Object.hasOwn(map1, '2(5)+3=13')).toBe(true);
    expect(Object.hasOwn(map1, '2(3)+3=9')).toBe(true);
    expect(Object.hasOwn(map1, '1(4)+10=14')).toBe(true);
    expect(Object.hasOwn(map1, '2(4)+6=14')).toBe(true);
    expect(Object.hasOwn(map1, '3(4)+2=14')).toBe(true);
    expect(Object.hasOwn(map1, '4(4)-2=14')).toBe(true);
    expect(Object.hasOwn(map1, 'x+10')).toBe(true);
    expect(Object.hasOwn(map1, '4x-2')).toBe(true);
    expect(Object.hasOwn(map1, '__proto__')).toBe(false);

    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());
    const map4 = collectPreAlgebraSpecLatexKeys(l4);
    expect(Object.hasOwn(map4, '3(x+2)=15')).toBe(true);
    expect(Object.hasOwn(map4, '3x+6=15')).toBe(true);
    expect(Object.hasOwn(map4, 'x+2=5')).toBe(true);
    expect(Object.hasOwn(map4, 'x+2=6')).toBe(true);
    expect(Object.hasOwn(map4, 'x-2=4')).toBe(true);
    expect(Object.hasOwn(map4, 'chk_l4_p6')).toBe(true);
    expect(Object.hasOwn(map4, 'chk_intro_l4')).toBe(true);
  });

  it('loads live Pre-Algebra lesson specs by slug or canonical ID and fails closed for unregistered or hostile slugs', async () => {
    expect(await loadPreAlgebraLessonSpec('unknown-slug')).toBeNull();
    expect(await loadPreAlgebraLessonSpec('../etc/passwd')).toBeNull();
    expect(await loadPreAlgebraLessonSpec('__proto__')).toBeNull();

    const bySlug = await loadPreAlgebraLessonSpec('variables-and-structure');
    expect(bySlug).not.toBeNull();
    expect(bySlug?.id).toBe('math-s3-16-u1-variables-and-structure');
    expect(bySlug?.slug).toBe('variables-and-structure');
    expect(bySlug?.reviewStatus).toBe('in-review');
    expect(bySlug?.isCourseFinale).toBe(false);
    expect(bySlug?.intro?.variant).toBe('rule-machine');
    expect(bySlug?.puzzles).toHaveLength(6);
    expect(bySlug?.puzzles.every((puzzle) => puzzle.exampleSpec !== undefined)).toBe(true);

    const byCanonicalId = await loadPreAlgebraLessonSpec('math-s3-16-u1-variables-and-structure');
    expect(byCanonicalId).toEqual(bySlug);

    const l2BySlug = await loadPreAlgebraLessonSpec('like-terms-and-distributing');
    expect(l2BySlug).not.toBeNull();
    expect(l2BySlug?.id).toBe('math-s3-16-u4-like-terms-and-distributing');
    expect(l2BySlug?.slug).toBe('like-terms-and-distributing');
    expect(l2BySlug?.unitNumber).toBe(4);
    expect(l2BySlug?.lessonNumber).toBe(1);
    expect(l2BySlug?.reviewStatus).toBe('in-review');
    expect(l2BySlug?.isCourseFinale).toBe(false);
    expect(l2BySlug?.prerequisites).toEqual(['math-s3-16-u1-variables-and-structure']);
    expect(l2BySlug?.intro?.variant).toBe('tiles-and-area');
    expect(l2BySlug?.puzzles).toHaveLength(6);
    expect(l2BySlug?.puzzles.every((puzzle) => puzzle.exampleSpec !== undefined)).toBe(true);

    const l2ByCanonicalId = await loadPreAlgebraLessonSpec(
      'math-s3-16-u4-like-terms-and-distributing',
    );
    expect(l2ByCanonicalId).toEqual(l2BySlug);

    const l3BySlug = await loadPreAlgebraLessonSpec('equations-as-balanced-scales');
    expect(l3BySlug).not.toBeNull();
    expect(l3BySlug?.id).toBe('math-s3-16-u5-equations-as-balanced-scales');
    expect(l3BySlug?.slug).toBe('equations-as-balanced-scales');
    expect(l3BySlug?.unitNumber).toBe(5);
    expect(l3BySlug?.lessonNumber).toBe(1);
    expect(l3BySlug?.reviewStatus).toBe('in-review');
    expect(l3BySlug?.isCourseFinale).toBe(false);
    expect(l3BySlug?.prerequisites).toEqual(['math-s3-16-u4-like-terms-and-distributing']);
    expect(l3BySlug?.intro?.variant).toBe('balance-scale');
    expect(l3BySlug?.puzzles).toHaveLength(6);
    expect(l3BySlug?.puzzles.every((puzzle) => puzzle.exampleSpec !== undefined)).toBe(true);

    const l3ByCanonicalId = await loadPreAlgebraLessonSpec(
      'math-s3-16-u5-equations-as-balanced-scales',
    );
    expect(l3ByCanonicalId).toEqual(l3BySlug);

    const l4BySlug = await loadPreAlgebraLessonSpec('two-step-equations-undoing');
    expect(l4BySlug).not.toBeNull();
    expect(l4BySlug?.id).toBe('math-s3-16-u5-two-step-equations-undoing');
    expect(l4BySlug?.slug).toBe('two-step-equations-undoing');
    expect(l4BySlug?.unitNumber).toBe(5);
    expect(l4BySlug?.lessonNumber).toBe(2);
    expect(l4BySlug?.reviewStatus).toBe('in-review');
    expect(l4BySlug?.isCourseFinale).toBe(true);
    expect(l4BySlug?.prerequisites).toEqual(['math-s3-16-u5-equations-as-balanced-scales']);
    expect(l4BySlug?.intro?.variant).toBe('two-step-undoing');
    expect(l4BySlug?.puzzles).toHaveLength(6);
    expect(l4BySlug?.puzzles.every((puzzle) => puzzle.exampleSpec !== undefined)).toBe(true);

    const l4ByCanonicalId = await loadPreAlgebraLessonSpec(
      'math-s3-16-u5-two-step-equations-undoing',
    );
    expect(l4ByCanonicalId).toEqual(l4BySlug);

    const loaded = await loadPreAlgebraLessonSpec('math-s3-16-u1-variables-and-structure', {
      'variables-and-structure': async () => ({ default: createLesson1Raw() }),
    });
    expect(loaded?.slug).toBe('variables-and-structure');
    expect(loaded?.puzzles).toHaveLength(6);
  });
});

describe('Pre-Algebra diagnostics and honest completion summaries', () => {
  it('classifies all four misconception codes deterministically and returns null on correct answers', () => {
    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    const l2 = parsePreAlgebraLessonSpec(createLesson2Raw());
    const l3 = parsePreAlgebraLessonSpec(createLesson3Raw());
    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());

    expect(
      classifyPreAlgebraAttempt({ puzzle: l1.puzzles[0], isCorrect: true, selectedChoice: '12' }),
    ).toBeNull();
    expect(
      classifyPreAlgebraAttempt({ puzzle: l1.puzzles[0], isCorrect: false, selectedChoice: '34' }),
    ).toBe('concatenation-place-value');
    expect(
      classifyPreAlgebraAttempt({ puzzle: l2.puzzles[0], isCorrect: false, selectedChoice: '6x' }),
    ).toBe('conjoining-unlike-terms');
    expect(
      classifyPreAlgebraAttempt({
        puzzle: l2.puzzles[3],
        isCorrect: false,
        areaLeftPick: '-2x',
        areaRightPick: '-10',
      }),
    ).toBe('negative-distribution-sign-drop');
    expect(
      classifyPreAlgebraAttempt({ puzzle: l3.puzzles[0], isCorrect: false, selectedChoice: '12' }),
    ).toBe('operational-equals-unbalanced-move');
    expect(
      classifyPreAlgebraAttempt({
        puzzle: l1.puzzles[5],
        isCorrect: false,
        selectedMultiIds: ['x+x+x'],
      }),
    ).toBeNull();
    expect(
      classifyPreAlgebraAttempt({
        puzzle: l1.puzzles[5],
        isCorrect: false,
        selectedMultiIds: ['x+x+x', '30+x'],
      }),
    ).toBe('concatenation-place-value');
    expect(
      classifyPreAlgebraAttempt({ puzzle: l4.puzzles[1], isCorrect: false, selectedChoice: 'yes' }),
    ).toBe('negative-distribution-sign-drop');
  });

  it('computes honest three-tier completion bands and gates the course finale strictly on prior completions', () => {
    const makeAttempts = (hits: number): PreAlgebraAttemptRecord[] =>
      Array.from({ length: 6 }, (_, idx) => ({
        puzzleId: `P-${idx}`,
        kind: 'equation-stepper',
        firstTryCorrect: idx < hits,
        attemptsOnPuzzle: idx < hits ? 1 : 2,
        solved: true,
        diagnosticCode: idx < hits ? null : 'operational-equals-unbalanced-move',
      }));

    expect(computePreAlgebraCompletionTier(makeAttempts(6), 6)).toBe('strong');
    expect(computePreAlgebraCompletionTier(makeAttempts(5), 6)).toBe('strong');
    expect(computePreAlgebraCompletionTier(makeAttempts(4), 6)).toBe('growing');
    expect(computePreAlgebraCompletionTier(makeAttempts(3), 6)).toBe('growing');
    expect(computePreAlgebraCompletionTier(makeAttempts(2), 6)).toBe('tricky');
    expect(computePreAlgebraCompletionTier(makeAttempts(0), 6)).toBe('tricky');

    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());

    const l1Strong = summarizePreAlgebraCompletion(l1, 'strong', true);
    expect(l1Strong.title).toBe('Nice work!');
    expect(l1Strong.kicker).toBeNull();
    expect(l1Strong.nextLessonRole).toBe('primary');
    expect(l1Strong.practiceMode).toBe(PREALGEBRA_PRACTICE_MODE);

    const l4Unverified = summarizePreAlgebraCompletion(l4, 'strong', false);
    expect(l4Unverified.title).toBe('Nice work!');
    expect(l4Unverified.kicker).toBeNull();
    expect(l4Unverified.isCourseCompleteBadgeEarned).toBe(false);
    expect(l4Unverified.nextLessonRole).toBe('omitted');

    const l4VerifiedStrong = summarizePreAlgebraCompletion(l4, 'strong', true);
    expect(l4VerifiedStrong.title).toBe('Stage 3 Pre-Algebra complete!');
    expect(l4VerifiedStrong.kicker).toBe('All 4 Lessons Finished');
    expect(l4VerifiedStrong.isCourseCompleteBadgeEarned).toBe(true);

    const l4VerifiedGrowing = summarizePreAlgebraCompletion(l4, 'growing', true);
    expect(l4VerifiedGrowing.title).toBe('Good practice!');
    expect(l4VerifiedGrowing.kicker).toBe('All 4 Lessons Finished');
    expect(l4VerifiedGrowing.isCourseCompleteBadgeEarned).toBe(true);

    const l4VerifiedTricky = summarizePreAlgebraCompletion(l4, 'tricky', true);
    expect(l4VerifiedTricky.title).toBe('That set was tricky.');
    expect(l4VerifiedTricky.kicker).toBeNull();
    expect(l4VerifiedTricky.isCourseCompleteBadgeEarned).toBe(false);
  });
});

describe('Pre-Algebra Roberval kinematics and manipulative geometry', () => {
  it('computes exact zero-drift double-parallel Roberval kinematics across [-14, +14] degrees', () => {
    expect(ROBERVAL_VIEWBOX).toEqual({ width: 440, height: 206 });
    expect(PIVOT_UPPER).toEqual({ x: 220, y: 138 });
    expect(PIVOT_LOWER).toEqual({ x: 220, y: 154 });
    expect(ARM_RADIUS).toBe(120);
    expect(PAN_WIDTH).toBe(164);

    expect(clampBalanceTilt(3)).toBe(6.6);
    expect(clampBalanceTilt(6)).toBe(13.2);
    expect(clampBalanceTilt(10)).toBe(14);
    expect(clampBalanceTilt(-10)).toBe(-14);
    expect(clampBalanceTilt(0)).toBe(0);

    for (const deg of [-14, -6.6, 0, 6.6, 13.2, 14]) {
      const k = computeRobervalKinematics(deg);
      expect(k.maxPinDriftPx).toBeLessThan(1e-6);
      const leftPan = computePanTokenLayout({
        kind: 'terms',
        x: 3,
        ones: 2,
        panCenter: k.leftPanCenter,
      });
      const rightPan = computePanTokenLayout({
        kind: 'terms',
        x: 1,
        ones: 10,
        panCenter: k.rightPanCenter,
      });
      const check = verifyPreAlgebraGeometry({
        kinematics: k,
        leftPanLayout: leftPan,
        rightPanLayout: rightPan,
      });
      expect(check.valid).toBe(true);
      expect(check.errors).toEqual([]);
    }
  });

  it('bundles subitizable 5-bars, lays out grounded split-floor lanes, crates, racks, area models, and zero-pairs', () => {
    expect(bundleSubitizableUnits(11)).toEqual([5, 5, 1]);
    expect(bundleSubitizableUnits(15)).toEqual([5, 5, 5]);
    expect(bundleSubitizableUnits(0)).toEqual([]);
    expect(bundleSubitizableUnits(4)).toEqual([1, 1, 1, 1]);

    const level = computeRobervalKinematics(0);
    const cratesPan = computePanTokenLayout({
      kind: 'crates',
      rows: 3,
      xPerRow: 1,
      onesPerRow: 2,
      keepRows: 3,
      panCenter: level.leftPanCenter,
    });
    const alignedFives = computePanTokenLayout({
      kind: 'terms',
      x: 0,
      ones: 15,
      alignGroups: 3,
      panCenter: level.rightPanCenter,
    });
    const rack = computeTileRackGeometry({ xCount: 3, oneCount: 7, compact: true });
    const area = computeAreaCanvasGeometry({
      isNegativeFactor: true,
      factorKey: '-2',
      leftHeaderKey: 'x',
      rightHeaderKey: '-5',
      activeRegion: 'left',
      leftPick: '-2x',
      rightPick: '-10',
      isLocked: true,
      isAttempt1Miss: true,
      revealProof: false,
    });
    const zp = computeSignedZeroPairGeometry({
      leftXPos: 4,
      leftXNeg: 1,
      leftOnes: 7,
      cancelledXPairs: 1,
    });

    expect(area.leftBox.tone).toBe('miss');
    expect(area.rightBox.tone).toBe('miss');
    expect(zp.cancelledPairCount).toBe(1);
    expect(zp.leftItems.filter((item) => item.cancelled).every((i) => i.finalOpacity === 0)).toBe(
      true,
    );

    const check = verifyPreAlgebraGeometry({
      kinematics: level,
      leftPanLayout: cratesPan,
      rightPanLayout: alignedFives,
      tileRack: rack,
      areaCanvas: area,
      signedZeroPair: zp,
    });
    expect(check.valid).toBe(true);
    expect(check.errors).toEqual([]);

    // Verifier rejects corrupted drift, overlapping tokens, cantilevered x-bar, and non-zero cancelled opacity.
    const badKinematics = { ...level, maxPinDriftPx: 0.25 };
    expect(verifyPreAlgebraGeometry({ kinematics: badKinematics }).valid).toBe(false);

    const cantileveredPan = {
      ...cratesPan,
      tokens: [
        {
          id: 'bad-one',
          shape: 'one-tile' as const,
          label: '1',
          lane: 'const' as const,
          grounded: true,
          dimmed: false,
          localRect: { x: -11, y: -22, width: 22, height: 22 },
          x: level.leftPanCenter.x - 11,
          y: level.leftPanCenter.y - 22,
          width: 22,
          height: 22,
        },
        {
          id: 'bad-x',
          shape: 'x-bar' as const,
          label: 'x',
          lane: 'x' as const,
          grounded: false,
          dimmed: false,
          localRect: { x: -26, y: -47, width: 52, height: 22 },
          x: level.leftPanCenter.x - 26,
          y: level.leftPanCenter.y - 47,
          width: 52,
          height: 22,
        },
      ],
    };
    const cantileverCheck = verifyPreAlgebraGeometry({ leftPanLayout: cantileveredPan });
    expect(cantileverCheck.valid).toBe(false);
    expect(cantileverCheck.errors.some((e) => e.includes('cantilevers'))).toBe(true);

    const badZp = {
      ...zp,
      leftItems: [
        {
          id: 'broken-cancel',
          kind: 'x-neg' as const,
          pairIndex: 0,
          cancelled: true,
          finalOpacity: 1 as const,
        },
      ],
    };
    expect(verifyPreAlgebraGeometry({ signedZeroPair: badZp }).valid).toBe(false);
  });
});

describe('Pre-Algebra MVU state machine', () => {
  it('starts on Puzzle 1 in-stage worked example for session 1, supports 2-step flow, StepBack, SkipExample, auto-skip on repeat formats, and session 2 auto-skip', () => {
    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    let state = initPreAlgebra(l1);
    expect(state.phase).toBe('example');
    expect(state.puzzleIndex).toBe(0);
    expect(state.sessionNumber).toBe(1);
    expect(state.exampleOrigin).toBe('first-visit');
    expect(state.exampleStep).toBe(1);
    expect(state.seenExampleFormats).toEqual([]);

    // Puzzle inputs are strict referential no-ops while in phase 'example'.
    expect(updatePreAlgebra(state, { type: 'SelectChoice', value: '12' })[0]).toBe(state);
    expect(updatePreAlgebra(state, { type: 'StepBackExample' })[0]).toBe(state);

    let vis = getPreAlgebraVisualState(state);
    expect(vis.kind).toBe('example');
    if (vis.kind === 'example') {
      expect(vis.format).toBe('rule-machine');
      expect(vis.step).toBe(1);
      expect(vis.copy.step1Caption).toBe(
        'Substitute x = 5 into 2x + 3 and multiply before adding.',
      );
      expect(vis.copy.step1CtaLabel).toBe('Run Input x = 5');
    }

    // Step 1 -> Step 2 -> Step Back -> Step 2 -> active
    [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
    expect(state.phase).toBe('example');
    expect(state.exampleStep).toBe(2);
    vis = getPreAlgebraVisualState(state);
    expect(vis.kind === 'example' && vis.step === 2).toBe(true);

    [state] = updatePreAlgebra(state, { type: 'StepBackExample' });
    expect(state.phase).toBe('example');
    expect(state.exampleStep).toBe(1);

    [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
    [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
    expect(state.phase).toBe('active');
    expect(state.puzzleIndex).toBe(0);
    expect(state.seenExampleFormats).toEqual(['rule-machine']);

    // Repeating AdvanceExampleStep / SkipExample while active is a referential no-op.
    expect(updatePreAlgebra(state, { type: 'AdvanceExampleStep' })[0]).toBe(state);
    expect(updatePreAlgebra(state, { type: 'SkipExample' })[0]).toBe(state);

    // Solve P1 -> advance to P2 (broken-claim): opens first-visit example
    [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: '12' });
    [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    expect(state.puzzleIndex).toBe(1);
    expect(state.phase).toBe('example');
    expect(state.exampleOrigin).toBe('first-visit');
    expect(state.exampleStep).toBe(1);

    // 1-click SkipExample records broken-claim and enters active
    [state] = updatePreAlgebra(state, { type: 'SkipExample' });
    expect(state.phase).toBe('active');
    expect(state.seenExampleFormats).toEqual(['rule-machine', 'broken-claim']);

    // Solve P2 -> advance to P3 (rule-machine-probe, same 'rule-machine' format as P1): AUTO-SKIPS straight to active!
    [state] = updatePreAlgebra(state, { type: 'SelectChoice', value: 'no' });
    [state] = updatePreAlgebra(state, { type: 'SubmitAnswer' });
    [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    expect(state.puzzleIndex).toBe(2);
    expect(state.phase).toBe('active');

    // RestartLesson increments sessionNumber and auto-skips all examples straight to active.
    [state] = updatePreAlgebra(state, { type: 'RestartLesson' });
    expect(state.sessionNumber).toBe(2);
    expect(state.phase).toBe('active');
    expect(state.seenExampleFormats).toContain('rule-machine');
    expect(state.seenExampleFormats).toContain('broken-claim');
    expect(state.seenExampleFormats).toContain('tile-builder');
    expect(state.seenExampleFormats).toContain('constraint-builder');
    expect(state.seenExampleFormats).toContain('multi-select-equiv');

    // Stepper-pan emits scale lift-off effect on Step 1 -> Step 2; balance-predict emits level-lock.
    const l3 = parsePreAlgebraLessonSpec(createLesson3Raw());
    const l3p1 = initPreAlgebra(l3);
    const [l3p1Step2, l3p1Effects] = updatePreAlgebra(l3p1, { type: 'AdvanceExampleStep' });
    expect(l3p1Step2.exampleStep).toBe(2);
    expect(l3p1Effects).toEqual([{ type: 'TriggerScaleAction', action: { kind: 'level-lock' } }]);

    let l3p3 = advanceToPuzzle(l3, 2);
    [l3p3] = updatePreAlgebra(l3p3, { type: 'OpenExample' });
    const [l3p3Step2, l3p3Effects] = updatePreAlgebra(l3p3, { type: 'AdvanceExampleStep' });
    expect(l3p3Step2.exampleStep).toBe(2);
    expect(l3p3Effects).toEqual([
      {
        type: 'TriggerScaleAction',
        action: {
          kind: 'lift-off',
          ghost: { type: 'remove-ones', count: 2, side: 'both' },
          rebound: true,
        },
      },
    ]);
  });

  it('distinguishes standard tile-builder from zero-pair tile-builder and returns exact verbatim copy for all 11 variants', () => {
    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    const l2 = parsePreAlgebraLessonSpec(createLesson2Raw());
    const l3 = parsePreAlgebraLessonSpec(createLesson3Raw());
    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());

    expect(resolvePreAlgebraExampleKey(l1.puzzles[3])).toBe('tile-builder');
    expect(resolvePreAlgebraExampleKey(l2.puzzles[4])).toBe('tile-builder:zero-pair');

    const cases: ReadonlyArray<
      readonly [ReturnType<typeof getPreAlgebraExampleCopy>, string, string, string]
    > = [
      [
        getPreAlgebraExampleCopy(l1.puzzles[0]),
        'Substitute x = 5 into 2x + 3 and multiply before adding.',
        'Run Input x = 5',
        '2(5) + 3 equals 13.',
      ],
      [
        getPreAlgebraExampleCopy(l1.puzzles[1]),
        'Test more than one value of x to check an always claim.',
        'Test x = 1 and x = 2',
        'At x = 2, 2 + 2 = 4 is even, so one counterexample disproves it.',
      ],
      [
        getPreAlgebraExampleCopy(l1.puzzles[3]),
        'Place x-bars in the green lane and 1-tiles in the blue lane.',
        'Build 2x + 1',
        '2 green x-bars and 1 blue 1-tile model 2x + 1.',
      ],
      [
        getPreAlgebraExampleCopy(l2.puzzles[4]),
        'First cancel matching +x and -x tiles to 0, then build what stays.',
        'Cancel Pair and Build',
        'After cancelling +x and -x, 2x + 1 remains.',
      ],
      [
        getPreAlgebraExampleCopy(l1.puzzles[4]),
        'Pick x groups and extra ones that hit the target output at x = 3.',
        'Test 2x + 5',
        'At x = 3, 2(3) + 5 equals 11.',
      ],
      [
        getPreAlgebraExampleCopy(l1.puzzles[5]),
        'Select every card that matches 2x for any value of x.',
        'Check Both at x = 3',
        'x + x equals 6 like 2x, while 2 + x equals 5.',
      ],
      [
        getPreAlgebraExampleCopy(l2.puzzles[0]),
        'Group matching x-bars together and keep plain 1-tiles separate.',
        'Group Matching Tiles',
        'Two x-bars and two 1-tiles simplify to 2x + 2.',
      ],
      [
        getPreAlgebraExampleCopy(l2.puzzles[2]),
        'Tap each area box and multiply the outer factor by its top label.',
        'Multiply Both Boxes',
        '2 times x is 2x and 2 times 1 is +2, giving 2x + 2.',
      ],
      [
        getPreAlgebraExampleCopy(l3.puzzles[0]),
        'Both pans must hold the exact same total to stay level.',
        'Balance Both Pans',
        'Left pan totals 7, so 6 + 1 = 7 keeps the scale level.',
      ],
      [
        getPreAlgebraExampleCopy(l3.puzzles[2]),
        'x + 2 = 6: apply the same move to both pans to stay level.',
        'Remove 2 From Both Pans',
        'Both pans stay level, leaving x balanced with 4.',
      ],
      [
        getPreAlgebraExampleCopy(l4.puzzles[3]),
        'x - 2 = 4: add 2 to both sides to cancel -2 with a zero pair.',
        'Add 2 to Both Sides',
        'Adding 2 leaves x = 6, and 6 - 2 = 4 checks out.',
      ],
    ];

    for (const [copy, step1, cta, step2] of cases) {
      expect(copy.step1Caption).toBe(step1);
      expect(copy.step1CtaLabel).toBe(cta);
      expect(copy.step2Caption).toBe(step2);
    }
  });

  it('opens and closes mid-puzzle worked examples while preserving 100% of active puzzle inputs and feedback state', () => {
    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    const l2 = parsePreAlgebraLessonSpec(createLesson2Raw());
    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());

    // Preserve tile-builder + zero-pair state across OpenExample -> CloseExample
    let zpState = advanceToPuzzle(l2, 4);
    [zpState] = updatePreAlgebra(zpState, { type: 'CancelZeroPair' });
    [zpState] = updatePreAlgebra(zpState, { type: 'AdjustTile', tile: 'x', delta: 1 });
    [zpState] = updatePreAlgebra(zpState, { type: 'AdjustTile', tile: 'x', delta: 1 });
    [zpState] = updatePreAlgebra(zpState, { type: 'AdjustTile', tile: 'one', delta: 1 });
    [zpState] = updatePreAlgebra(zpState, { type: 'OpenExample' });
    expect(zpState.phase).toBe('example');
    expect(zpState.exampleOrigin).toBe('mid-puzzle');
    expect(zpState.exampleStep).toBe(1);
    const [zpStep2, zpEffects] = updatePreAlgebra(zpState, { type: 'AdvanceExampleStep' });
    expect(zpEffects).toEqual([
      { type: 'TriggerScaleAction', action: { kind: 'zero-pair-cancel', count: 1 } },
    ]);
    [zpState] = updatePreAlgebra(zpStep2, { type: 'CloseExample' });
    expect(zpState.phase).toBe('active');
    expect(zpState.zeroPairCancelled).toBe(true);
    expect(zpState.xTileCount).toBe(2);
    expect(zpState.oneTileCount).toBe(1);

    // Preserve equation-stepper history + armed action across OpenExample -> AdvanceExampleStep x2
    let stepState = advanceToPuzzle(l4, 5);
    [stepState] = updatePreAlgebra(stepState, { type: 'SelectEquationStep', actionId: 'sub2x' });
    [stepState] = updatePreAlgebra(stepState, { type: 'ApplyEquationStep' });
    [stepState] = updatePreAlgebra(stepState, { type: 'SelectEquationStep', actionId: 'add7' });
    [stepState] = updatePreAlgebra(stepState, { type: 'OpenExample' });
    expect(stepState.phase).toBe('example');
    [stepState] = updatePreAlgebra(stepState, { type: 'AdvanceExampleStep' });
    [stepState] = updatePreAlgebra(stepState, { type: 'AdvanceExampleStep' });
    expect(stepState.phase).toBe('active');
    expect(stepState.currentStepNodeId).toBe('afterSub2x');
    expect(stepState.selectedStepActionId).toBe('add7');
    expect(stepState.stepHistory).toHaveLength(1);

    // Preserve feedback phase and feedback object when opening example from feedback
    let fbState = initPreAlgebra(l1, { sessionNumber: 2 });
    [fbState] = updatePreAlgebra(fbState, { type: 'SelectChoice', value: '12' });
    [fbState] = updatePreAlgebra(fbState, { type: 'SubmitAnswer' });
    expect(fbState.phase).toBe('feedback');
    const savedFeedback = fbState.feedback;
    [fbState] = updatePreAlgebra(fbState, { type: 'OpenExample' });
    expect(fbState.phase).toBe('example');
    expect(fbState.exampleOrigin).toBe('mid-puzzle');
    [fbState] = updatePreAlgebra(fbState, { type: 'CloseExample' });
    expect(fbState.phase).toBe('feedback');
    expect(fbState.feedback).toBe(savedFeedback);
    expect(fbState.selectedChoice).toBe('12');
  });

  it('enforces anti-spoiler invariants across L1-P1, L1-P3, L1-P5, L1-P6, L2-P3/P4/P5, and L3-P1', () => {
    // L1-P1: shutter closed and 0 proof bars pre-commit and on Attempt-1 retry.
    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    let s1 = initPreAlgebra(l1, { sessionNumber: 2 });
    let v1 = getPreAlgebraVisualState(s1);
    expect(
      v1.kind === 'rule-machine-eval' && v1.bayShutterClosed && v1.proofBars.length === 0,
    ).toBe(true);
    [s1] = updatePreAlgebra(s1, { type: 'SelectChoice', value: '34' });
    [s1] = updatePreAlgebra(s1, { type: 'SubmitAnswer' });
    expect(s1.feedback?.outcome).toBe('retry');
    expect(s1.feedback?.title).toBe('Watch out for place value.');
    v1 = getPreAlgebraVisualState(s1);
    expect(
      v1.kind === 'rule-machine-eval' && v1.bayShutterClosed && v1.proofBars.length === 0,
    ).toBe(true);
    [s1] = updatePreAlgebra(s1, { type: 'RetryPuzzle' });
    [s1] = updatePreAlgebra(s1, { type: 'SelectChoice', value: '7' });
    [s1] = updatePreAlgebra(s1, { type: 'SubmitAnswer' });
    expect(s1.feedback?.outcome).toBe('reveal-miss');
    v1 = getPreAlgebraVisualState(s1);
    expect(
      v1.kind === 'rule-machine-eval' && !v1.bayShutterClosed && v1.proofBars.length === 3,
    ).toBe(true);

    // L1-P3: ProbeInput switches and single-probe vs multi-probe nudges.
    let s3 = advanceToPuzzle(l1, 2);
    [s3] = updatePreAlgebra(s3, { type: 'SelectChoice', value: 'x+3' });
    [s3] = updatePreAlgebra(s3, { type: 'SubmitAnswer' });
    expect(s3.feedback?.title).toBe('Test another input.');
    [s3] = updatePreAlgebra(s3, { type: 'RetryPuzzle' });
    [s3] = updatePreAlgebra(s3, { type: 'ProbeInput', input: 5 });
    [s3] = updatePreAlgebra(s3, { type: 'ProbeInput', input: 10 });
    expect(s3.testedProbeInputs).toEqual([2, 5, 10]);
    [s3] = updatePreAlgebra(s3, { type: 'SelectChoice', value: '2x+1' });
    [s3] = updatePreAlgebra(s3, { type: 'SubmitAnswer' });
    expect(s3.feedback?.outcome).toBe('correct');

    // L1-P5: locked 0 coeff rejected; pre-commit output hidden; accepts all 4 valid solutions.
    let s5 = advanceToPuzzle(l1, 4);
    const [lockedNoOp] = updatePreAlgebra(s5, { type: 'SelectConstraintCoeff', coeff: 0 });
    expect(lockedNoOp).toBe(s5);
    [s5] = updatePreAlgebra(s5, { type: 'SelectConstraintCoeff', coeff: 2 });
    [s5] = updatePreAlgebra(s5, { type: 'SelectConstraintConst', constant: 6 });
    const v5Active = getPreAlgebraVisualState(s5);
    expect(v5Active.kind === 'rule-machine-constrain' && v5Active.showEvaluatedOutput).toBe(false);
    expect(v5Active.kind === 'rule-machine-constrain' ? v5Active.evaluatedTotal : -1).toBeNull();
    [s5] = updatePreAlgebra(s5, { type: 'SubmitAnswer' });
    expect(s5.feedback?.outcome).toBe('correct');
    expect(s5.feedback?.body).toContain('2x + 6');
    const v5Done = getPreAlgebraVisualState(s5);
    expect(v5Done.kind === 'rule-machine-constrain' && v5Done.evaluatedTotal === 14).toBe(true);

    // L1-P6: ALL selected multi-select cards style non-spoiling amber on Attempt-1 miss.
    let s6 = advanceToPuzzle(l1, 5);
    [s6] = updatePreAlgebra(s6, { type: 'ToggleMultiSelect', id: 'x+x+x' });
    [s6] = updatePreAlgebra(s6, { type: 'ToggleMultiSelect', id: '30+x' });
    [s6] = updatePreAlgebra(s6, { type: 'SubmitAnswer' });
    expect(s6.feedback?.outcome).toBe('retry');
    const v6Miss = getPreAlgebraVisualState(s6);
    expect(v6Miss.kind === 'multi-select-equiv' ? v6Miss.amberCardIds : []).toEqual([
      'x+x+x',
      '30+x',
    ]);

    // L2-P4 & L2-P5: both area cells amber on Attempt-1 miss; CancelZeroPair emits effect.
    const l2 = parsePreAlgebraLessonSpec(createLesson2Raw());
    let l2p4 = advanceToPuzzle(l2, 3);
    [l2p4] = updatePreAlgebra(l2p4, { type: 'SetActiveAreaRegion', region: 'left' });
    [l2p4] = updatePreAlgebra(l2p4, { type: 'SelectAreaChoice', choice: '-2x' });
    expect(l2p4.activeAreaRegion).toBe('right');
    [l2p4] = updatePreAlgebra(l2p4, { type: 'SelectAreaChoice', choice: '-10' });
    [l2p4] = updatePreAlgebra(l2p4, { type: 'SubmitAnswer' });
    expect(l2p4.feedback?.title).toBe('Check the second sign closely.');
    const vAreaMiss = getPreAlgebraVisualState(l2p4);
    expect(
      vAreaMiss.kind === 'area-canvas' &&
        vAreaMiss.areaGeometry.leftBox.tone === 'miss' &&
        vAreaMiss.areaGeometry.rightBox.tone === 'miss',
    ).toBe(true);

    const l2p5 = advanceToPuzzle(l2, 4);
    const [cancelled, zpEffects] = updatePreAlgebra(l2p5, { type: 'CancelZeroPair' });
    expect(cancelled.zeroPairCancelled).toBe(true);
    expect(zpEffects).toEqual([
      { type: 'TriggerScaleAction', action: { kind: 'zero-pair-cancel', count: 1 } },
    ]);

    // L3-P1: clamped pre-commit & Attempt-1; holds +6.6deg or +13.2deg on Attempt-2 reveal-miss.
    const l3 = parsePreAlgebraLessonSpec(createLesson3Raw());
    let l3p1 = initPreAlgebra(l3, { sessionNumber: 2 });
    const v3Pre = getPreAlgebraVisualState(l3p1);
    expect(v3Pre.kind === 'balance-predict' && v3Pre.clamped && v3Pre.angleDeg === 0).toBe(true);
    [l3p1] = updatePreAlgebra(l3p1, { type: 'SelectChoice', value: '12' });
    [l3p1] = updatePreAlgebra(l3p1, { type: 'SubmitAnswer' });
    expect(l3p1.feedback?.outcome).toBe('retry');
    const v3Miss1 = getPreAlgebraVisualState(l3p1);
    expect(v3Miss1.kind === 'balance-predict' && v3Miss1.clamped && v3Miss1.angleDeg === 0).toBe(
      true,
    );
    [l3p1] = updatePreAlgebra(l3p1, { type: 'RetryPuzzle' });
    [l3p1] = updatePreAlgebra(l3p1, { type: 'SelectChoice', value: '15' });
    const [l3p1Miss2, tiltEffects] = updatePreAlgebra(l3p1, { type: 'SubmitAnswer' });
    expect(l3p1Miss2.feedback?.outcome).toBe('reveal-miss');
    expect(tiltEffects).toEqual([
      { type: 'TriggerScaleAction', action: { kind: 'tilt', fromDeg: 0, toDeg: 13.2 } },
    ]);
    const v3Miss2 = getPreAlgebraVisualState(l3p1Miss2);
    expect(
      v3Miss2.kind === 'balance-predict' && !v3Miss2.clamped && v3Miss2.angleDeg === 13.2,
    ).toBe(true);
  });

  it('reveals binary broken-claim counterexamples immediately on commit across all 4 lessons', () => {
    const l3 = parsePreAlgebraLessonSpec(createLesson3Raw());
    let s = advanceToPuzzle(l3, 1);
    [s] = updatePreAlgebra(s, { type: 'SelectChoice', value: 'yes' });
    const [afterMiss, effects] = updatePreAlgebra(s, { type: 'SubmitAnswer' });
    expect(afterMiss.feedback?.outcome).toBe('reveal-miss');
    expect(afterMiss.feedback?.revealProof).toBe(true);
    expect(afterMiss.feedback?.allowTryAgainOnReveal).toBe(true);
    expect(effects).toEqual([
      { type: 'TriggerScaleAction', action: { kind: 'tilt', fromDeg: 0, toDeg: 6.6 } },
    ]);
    const vis = getPreAlgebraVisualState(afterMiss);
    expect(
      vis.kind === 'broken-claim' && vis.showCounterexample && vis.kinematics?.angleDeg === 6.6,
    ).toBe(true);
  });

  it('supports BOTH valid DAG solution paths on L3-P3, L3-P5, L4-P3, and L4-P6 with armed preview chips', () => {
    const l3 = parsePreAlgebraLessonSpec(createLesson3Raw());
    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());

    // L3-P3: path A (-4 once) and path B (-1 four times).
    let l3p3a = advanceToPuzzle(l3, 2);
    expect(canApplyEquationStep(l3p3a)).toBe(false);
    [l3p3a] = updatePreAlgebra(l3p3a, { type: 'SelectEquationStep', actionId: 'sub4' });
    expect(canApplyEquationStep(l3p3a)).toBe(true);
    const armedVis = getPreAlgebraVisualState(l3p3a);
    expect(armedVis.kind === 'equation-stepper' ? armedVis.armedPreviewText : null).toBe(
      '- 4 both pans',
    );
    [l3p3a] = updatePreAlgebra(l3p3a, { type: 'ApplyEquationStep' });
    expect(l3p3a.feedback?.outcome).toBe('correct');

    let l3p3b = advanceToPuzzle(l3, 2);
    for (let i = 0; i < 4; i += 1) {
      [l3p3b] = updatePreAlgebra(l3p3b, { type: 'SelectEquationStep', actionId: 'sub1' });
      [l3p3b] = updatePreAlgebra(l3p3b, { type: 'ApplyEquationStep' });
    }
    expect(l3p3b.feedback?.outcome).toBe('correct');
    expect(l3p3b.stepHistory).toHaveLength(4);

    // L3-P5: path A (-x then -3) and path B (-3 then -x).
    let l3p5b = advanceToPuzzle(l3, 4);
    [l3p5b] = updatePreAlgebra(l3p5b, { type: 'SelectEquationStep', actionId: 'sub3' });
    [l3p5b] = updatePreAlgebra(l3p5b, { type: 'ApplyEquationStep' });
    expect(l3p5b.currentStepNodeId).toBe('after3');
    [l3p5b] = updatePreAlgebra(l3p5b, { type: 'SelectEquationStep', actionId: 'subX' });
    [l3p5b] = updatePreAlgebra(l3p5b, { type: 'ApplyEquationStep' });
    expect(l3p5b.feedback?.outcome).toBe('correct');

    // L4-P3: path A (/3 then -2) and path B (dist3, -6, /3).
    let l4p3b = advanceToPuzzle(l4, 2);
    for (const actionId of ['dist3', 'sub6', 'div3']) {
      [l4p3b] = updatePreAlgebra(l4p3b, { type: 'SelectEquationStep', actionId });
      [l4p3b] = updatePreAlgebra(l4p3b, { type: 'ApplyEquationStep' });
    }
    expect(l4p3b.feedback?.outcome).toBe('correct');
    expect(l4p3b.currentStepNodeId).toBe('done');

    // L4-P6: path A (-2x, +7, /3) and path B (+7, -2x, /3).
    let l4p6b = advanceToPuzzle(l4, 5);
    for (const actionId of ['add7', 'sub2x', 'div3']) {
      [l4p6b] = updatePreAlgebra(l4p6b, { type: 'SelectEquationStep', actionId });
      [l4p6b] = updatePreAlgebra(l4p6b, { type: 'ApplyEquationStep' });
    }
    expect(l4p6b.feedback?.outcome).toBe('correct');
    const solvedVis = getPreAlgebraVisualState(l4p6b);
    expect(
      solvedVis.kind === 'equation-stepper' &&
        solvedVis.showSubstitutionProof &&
        solvedVis.substitutionKey === 'chk_l4_p6',
    ).toBe(true);
  });

  it('auto-reveals canonical step chain on Attempt-2 equation-stepper miss and keeps single non-PII attempt record on retry', () => {
    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());
    let state = advanceToPuzzle(l4, 4); // L4-P5: -3x + 4 = 13

    [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'add4' });
    [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    expect(state.feedback?.outcome).toBe('retry');
    expect(state.currentStepNodeId).toBe('n0');

    [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
    [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'divNeg3' });
    [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    expect(state.feedback?.outcome).toBe('reveal-miss');
    expect(state.currentStepNodeId).toBe('done');
    expect(state.stepHistory).toHaveLength(2);
    expect(state.attempts).toHaveLength(5);

    // Retry after reveal resets back to startNodeId and upserts single record upon solve.
    [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
    expect(state.currentStepNodeId).toBe('n0');
    expect(state.stepHistory).toHaveLength(0);
    [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'sub4' });
    [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    [state] = updatePreAlgebra(state, { type: 'SelectEquationStep', actionId: 'divNeg3' });
    [state] = updatePreAlgebra(state, { type: 'ApplyEquationStep' });
    expect(state.feedback?.outcome).toBe('correct');
    expect(state.attempts).toHaveLength(5);

    const record = state.attempts[4];
    expect(record.puzzleId).toBe('L4-P5');
    expect(record.firstTryCorrect).toBe(false);
    expect(record.solved).toBe(true);
    for (const key of Object.keys(record)) {
      expect(ALLOWED_ATTEMPT_KEYS.has(key as keyof PreAlgebraAttemptRecord)).toBe(true);
    }

    // ResetPuzzle resets workspace cleanly and preserves referential equality when already at defaults.
    let resettable = advanceToPuzzle(l4, 0);
    [resettable] = updatePreAlgebra(resettable, { type: 'SelectEquationStep', actionId: 'sub3' });
    [resettable] = updatePreAlgebra(resettable, { type: 'ApplyEquationStep' });
    expect(resettable.currentStepNodeId).toBe('n1');
    [resettable] = updatePreAlgebra(resettable, { type: 'ResetPuzzle' });
    expect(resettable.currentStepNodeId).toBe('n0');
    expect(resettable.stepHistory).toHaveLength(0);
    const [sameAfterReset] = updatePreAlgebra(resettable, { type: 'ResetPuzzle' });
    expect(sameAfterReset).toBe(resettable);
    expect(canSubmitPreAlgebraAnswer(resettable)).toBe(false);
  });

  it('covers tile adjustments, all four L1-P5 constraint solutions, L2-P1/L2-P3/L3-P4/L4-P4/L4-P5 specifics, and completion stars', () => {
    const l1 = parsePreAlgebraLessonSpec(createLesson1Raw());
    const l2 = parsePreAlgebraLessonSpec(createLesson2Raw());
    const l3 = parsePreAlgebraLessonSpec(createLesson3Raw());
    const l4 = parsePreAlgebraLessonSpec(createLesson4Raw());

    // StepBackExample is a referential no-op on step 1 or outside example phase.
    const l2Init = initPreAlgebra(l2);
    expect(updatePreAlgebra(l2Init, { type: 'StepBackExample' })[0]).toBe(l2Init);

    // L1-P4: AdjustTile clamping, decrement, collapsed miss, count miss, and Attempt-2 reveal.
    let s4 = advanceToPuzzle(l1, 3);
    expect(updatePreAlgebra(s4, { type: 'AdjustTile', tile: 'x', delta: -1 })[0]).toBe(s4);
    for (let i = 0; i < 6; i += 1) {
      [s4] = updatePreAlgebra(s4, { type: 'AdjustTile', tile: 'x', delta: 1 });
    }
    expect(s4.xTileCount).toBe(5);
    [s4] = updatePreAlgebra(s4, { type: 'SubmitAnswer' });
    expect(s4.feedback?.title).toBe('Keep x-bars and 1-tiles separate.');
    [s4] = updatePreAlgebra(s4, { type: 'RetryPuzzle' });
    [s4] = updatePreAlgebra(s4, { type: 'AdjustTile', tile: 'x', delta: -1 });
    expect(s4.xTileCount).toBe(4);
    [s4] = updatePreAlgebra(s4, { type: 'SubmitAnswer' });
    expect(s4.feedback?.outcome).toBe('reveal-miss');
    expect(s4.xTileCount).toBe(3);
    expect(s4.oneTileCount).toBe(2);

    // L1-P5: all four valid (coeff, constant) solutions succeed; Attempt-1 low/high nudges & Attempt-2 reveal.
    for (const [coeff, constant, expectedExpr] of [
      [1, 10, 'x + 10'],
      [2, 6, '2x + 6'],
      [3, 2, '3x + 2'],
      [4, -2, '4x - 2'],
    ] as const) {
      let cState = advanceToPuzzle(l1, 4);
      [cState] = updatePreAlgebra(cState, { type: 'SelectConstraintCoeff', coeff });
      [cState] = updatePreAlgebra(cState, { type: 'SelectConstraintConst', constant });
      [cState] = updatePreAlgebra(cState, { type: 'SubmitAnswer' });
      expect(cState.feedback?.outcome).toBe('correct');
      expect(cState.feedback?.body).toContain(expectedExpr);
    }

    let cMiss = advanceToPuzzle(l1, 4);
    [cMiss] = updatePreAlgebra(cMiss, { type: 'SelectConstraintCoeff', coeff: 1 });
    [cMiss] = updatePreAlgebra(cMiss, { type: 'SelectConstraintConst', constant: 0 });
    [cMiss] = updatePreAlgebra(cMiss, { type: 'SubmitAnswer' });
    expect(cMiss.feedback?.missDetail).toBe('below-target');
    [cMiss] = updatePreAlgebra(cMiss, { type: 'RetryPuzzle' });
    [cMiss] = updatePreAlgebra(cMiss, { type: 'SelectConstraintCoeff', coeff: 4 });
    [cMiss] = updatePreAlgebra(cMiss, { type: 'SelectConstraintConst', constant: 10 });
    [cMiss] = updatePreAlgebra(cMiss, { type: 'SubmitAnswer' });
    expect(cMiss.feedback?.missDetail).toBe('above-target');
    expect(cMiss.feedback?.outcome).toBe('reveal-miss');
    expect(cMiss.selectedConstraintCoeff).toBe(3);
    expect(cMiss.selectedConstraintConst).toBe(2);

    // L1-P6: ToggleMultiSelect deselect works cleanly.
    let ms = advanceToPuzzle(l1, 5);
    [ms] = updatePreAlgebra(ms, { type: 'ToggleMultiSelect', id: 'x+x+x' });
    [ms] = updatePreAlgebra(ms, { type: 'ToggleMultiSelect', id: 'x+x+x' });
    expect(ms.selectedMultiIds).toEqual([]);

    // L2-P1: conjoin vs lone-x Attempt-1 nudges; L2-P3 drop-second nudge.
    let l2p1 = initPreAlgebra(l2, { sessionNumber: 2 });
    [l2p1] = updatePreAlgebra(l2p1, { type: 'SelectChoice', value: '6x' });
    [l2p1] = updatePreAlgebra(l2p1, { type: 'SubmitAnswer' });
    expect(l2p1.feedback?.missDetail).toBe('conjoined-terms');

    let l2p3 = advanceToPuzzle(l2, 2);
    [l2p3] = updatePreAlgebra(l2p3, { type: 'SelectAreaChoice', region: 'left', choice: '3x' });
    [l2p3] = updatePreAlgebra(l2p3, { type: 'SelectAreaChoice', region: 'right', choice: '+2' });
    [l2p3] = updatePreAlgebra(l2p3, { type: 'SubmitAnswer' });
    expect(l2p3.feedback?.missDetail).toBe('dropped-second-term');

    // L3-P4 emits split-groups effect; L4-P4 emits zero-pair-cancel effect; SubmitAnswer is no-op on stepper.
    let l3p4 = advanceToPuzzle(l3, 3);
    expect(updatePreAlgebra(l3p4, { type: 'SubmitAnswer' })[0]).toBe(l3p4);
    [l3p4] = updatePreAlgebra(l3p4, { type: 'SelectEquationStep', actionId: 'div3' });
    const [l3p4Done, l3p4Effects] = updatePreAlgebra(l3p4, { type: 'ApplyEquationStep' });
    expect(l3p4Done.feedback?.outcome).toBe('correct');
    expect(l3p4Effects[0]).toEqual({
      type: 'TriggerScaleAction',
      action: { kind: 'split-groups', groups: 3 },
    });
    expect(l3p4Effects[1]).toEqual({ type: 'TriggerBurstVfx', triggerCount: 4 });

    let l4p4 = advanceToPuzzle(l4, 3);
    [l4p4] = updatePreAlgebra(l4p4, { type: 'SelectEquationStep', actionId: 'add5' });
    const [l4p4Mid, l4p4Effects] = updatePreAlgebra(l4p4, { type: 'ApplyEquationStep' });
    expect(l4p4Mid.currentStepNodeId).toBe('n1');
    expect(l4p4Effects).toEqual([
      { type: 'TriggerScaleAction', action: { kind: 'zero-pair-cancel', count: 5 } },
    ]);

    // L4-P5 dividing -3x = 9 by +3 classifies negative-distribution-sign-drop.
    let l4p5 = advanceToPuzzle(l4, 4);
    [l4p5] = updatePreAlgebra(l4p5, { type: 'SelectEquationStep', actionId: 'sub4' });
    [l4p5] = updatePreAlgebra(l4p5, { type: 'ApplyEquationStep' });
    [l4p5] = updatePreAlgebra(l4p5, { type: 'SelectEquationStep', actionId: 'div3' });
    [l4p5] = updatePreAlgebra(l4p5, { type: 'ApplyEquationStep' });
    expect(l4p5.feedback?.diagnosticCode).toBe('negative-distribution-sign-drop');

    // Completing Lesson 3 cleanly triggers TriggerCompletionStars on Strong tier.
    let l3Final = advanceToPuzzle(l3, 5);
    [l3Final] = updatePreAlgebra(l3Final, { type: 'SelectChoice', value: '4' });
    [l3Final] = updatePreAlgebra(l3Final, { type: 'SubmitAnswer' });
    const [l3Complete, completeEffects] = updatePreAlgebra(l3Final, { type: 'AdvancePuzzle' });
    expect(l3Complete.phase).toBe('complete');
    expect(l3Complete.completionTier).toBe('strong');
    expect(completeEffects).toHaveLength(1);
    expect(completeEffects[0].type).toBe('TriggerCompletionStars');
  });
});
