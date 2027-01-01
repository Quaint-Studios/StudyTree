/**
 * Deterministic Zero-Cost Curriculum Evals for Stage 3 Pre-Algebra.
 *
 * Verifies:
 * - 100-seed deterministic MVU simulation across all 4 lessons (24 puzzles) and
 *   multiple learner personas (dual-path perfect solver, Attempt-1 retry recovery,
 *   misconception struggler hitting Attempt-2 reveals, reveal-retry explorer, and
 *   seeded fuzz) checking DAG reachability, anti-spoiler invariants, single-record
 *   attempt accounting, honest completion tiers, and intro auto-skip on restart.
 * - 1,000-seed deterministic Roberval balance and tile geometry verification checking
 *   zero pin drift (< 1e-6 px), zero token overlap, strict viewBox containment across
 *   [-14, +14] degrees, non-integer x-bar aspect ratios, and 5-bar subitizable bundling.
 * - Adversarial schema & real server KaTeX compilation Eval verifying every collected
 *   expression key across all 4 lessons compiles cleanly under strict KaTeX settings
 *   while malformed and hostile inputs fail closed.
 */

import { describe, expect, it } from 'vitest';
import { createSeededRng, type Rng } from '#lib/domain/exercises/prng.ts';
import {
  bundleSubitizableUnits,
  clampBalanceTilt,
  collectPreAlgebraSpecLatexKeys,
  computeAreaCanvasGeometry,
  computePanTokenLayout,
  computePreAlgebraCompletionTier,
  computeRobervalKinematics,
  computeSignedZeroPairGeometry,
  computeTileRackGeometry,
  formatCanonicalPreAlgebraLatex,
  getCurrentPreAlgebraPuzzle,
  getPreAlgebraVisualState,
  initPreAlgebra,
  isBinaryCounterexamplePuzzle,
  loadPreAlgebraLessonSpec,
  parsePreAlgebraLessonSpec,
  PIN_DRIFT_EPSILON_PX,
  resolvePreAlgebraExampleKey,
  summarizePreAlgebraCompletion,
  updatePreAlgebra,
  verifyPreAlgebraGeometry,
  type PanLayoutInput,
  type PreAlgebraAttemptRecord,
  type PreAlgebraLessonSpec,
  type PreAlgebraState,
} from '#lib/domain/exercises/prealgebra/index.ts';
import { renderLatexToHtml } from '#lib/server/math/katex.ts';

const ALLOWED_ATTEMPT_KEYS = new Set<keyof PreAlgebraAttemptRecord>([
  'puzzleId',
  'kind',
  'firstTryCorrect',
  'attemptsOnPuzzle',
  'solved',
  'diagnosticCode',
]);

function buildAllFourLockedLessonSpecs(): readonly PreAlgebraLessonSpec[] {
  const rawLessons: readonly Record<string, unknown>[] = [
    {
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
          hit: { title: 'Exact reading.', body: 'Three groups of 4 equal 12.' },
          miss1Concat: {
            title: 'Watch out for place value.',
            body: 'What operation joins 3 and x?',
          },
          miss1Add: { title: 'Check the operation.', body: 'Adding 3 and 4 is 3 + x.' },
          miss2: { title: 'Here is how 3x expands.', body: 'Three bars of 4 total 12.' },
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
            body: 'At x = 8, 2x reaches 16 while x + 5 is 13.',
          },
          miss: {
            title: 'One counterexample settles it.',
            body: 'At x = 8, x + 5 equals 13 while 2x equals 16.',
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
          hit: { title: 'Rule deduced.', body: 'Only 2x + 1 matches all three inputs.' },
          miss1OneProbe: {
            title: 'Test another input.',
            body: 'Run x = 5 or x = 10 through the machine.',
          },
          miss1MultiProbe: {
            title: 'Check every tested row.',
            body: 'Match every pair in your table.',
          },
          miss2: { title: 'Here is the hidden rule.', body: 'All three pairs match 2x + 1.' },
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
          hit: { title: 'Clean structure.', body: '3x + 2 pairs three x-bars with two 1-tiles.' },
          miss1Collapsed: {
            title: 'Keep x-bars and 1-tiles separate.',
            body: '3x + 2 is not 5 of the same piece.',
          },
          miss1Count: {
            title: 'Check each tile count.',
            body: 'Match x-bars to 3x and 1-tiles to + 2.',
          },
          missReveal: {
            title: 'Here is 3x + 2.',
            body: 'Three x-bars and two 1-tiles stay in separate groups.',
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
          hit: { title: 'Valid rule.', bodyTemplate: 'When x = 4, {expr} outputs 14.' },
          miss1Low: { title: 'Below 14 when x = 4.', body: 'Your current rule lands below 14.' },
          miss1High: { title: 'Above 14 when x = 4.', body: 'Your current rule lands above 14.' },
          missReveal: { title: 'One valid match is 3x + 2.', body: '3(4) + 2 = 14.' },
        },
        {
          id: 'L1-P6',
          kind: 'multi-select-equiv',
          diagnosticTag: 'concatenation-place-value',
          prompt: 'Pick every expression equal to 3x.',
          targetExprKey: '3x',
          proofTestX: 4,
          options: [
            {
              id: 'x+x+x',
              exprKey: 'x+x+x',
              isMatch: true,
              valAtTestX: 12,
              xCount: 3,
              oneCount: 0,
            },
            { id: '3+x', exprKey: '3+x', isMatch: false, valAtTestX: 7, xCount: 1, oneCount: 3 },
            { id: 'x+2x', exprKey: 'x+2x', isMatch: true, valAtTestX: 12, xCount: 3, oneCount: 0 },
            {
              id: '30+x',
              exprKey: '30+x',
              isMatch: false,
              valAtTestX: 34,
              xCount: 1,
              oneCount: 30,
            },
          ],
          katexKeys: ['3x', 'x=4', 'x+x+x', '3+x', 'x+2x', '30+x'],
          hit: { title: 'All matches found.', body: 'Both x + x + x and x + 2x equal 3x.' },
          miss1Missing: {
            title: 'One match is still missing.',
            body: 'Find every expression with three copies of x.',
          },
          miss1Wrong: { title: 'Check each selected card.', body: 'Test x = 4 across your picks.' },
          miss2: {
            title: 'These two expressions equal 3x.',
            body: 'Both x + x + x and x + 2x equal 3x.',
          },
        },
      ],
    },
    {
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
        strongBody: 'You grouped like terms and distributed cleanly.',
        growingTitle: 'Good practice!',
        growingBody: 'You checked tile groupings and area models.',
        trickyTitle: 'That set was tricky.',
        trickyBody: 'Run this set again now that you have seen each visual proof.',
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
          hit: { title: 'Grouped cleanly.', body: 'Two x-bars plus one x-bar make 3x, plus 3.' },
          miss1Conjoin: {
            title: 'Do not merge x-bars with 1-tiles.',
            body: 'Count x-bars and 1-tiles separately.',
          },
          miss1AddOne: {
            title: 'Count what the single x represents.',
            body: 'A lone x is one x-bar.',
          },
          miss2: {
            title: 'Like terms combine to 3x + 3.',
            body: 'Like terms stay separated from constants.',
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
          hit: { title: 'Good catch.', body: 'At x = 2, 3x + 5 equals 11 while 8x equals 16.' },
          miss: { title: 'Testing x = 2 separates them.', body: 'At x = 2, 11 does not equal 16.' },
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
          hit: { title: 'Full distribution.', body: 'Three rows of (x + 2) give 3x + 6.' },
          miss1DropSecond: {
            title: 'Multiply both terms inside.',
            body: 'Multiply 3 by + 2 as well.',
          },
          miss1General: {
            title: 'Multiply height by each width.',
            body: 'Multiply 3 by x and by + 2.',
          },
          missReveal: { title: 'The full area is 3x + 6.', body: 'Three rows form 3x and + 6.' },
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
          hit: { title: 'Sign flip caught.', body: 'Multiplying -2 by -5 reverses to + 10.' },
          miss1SignDrop: {
            title: 'Check the second sign closely.',
            body: 'What sign is -2 times -5?',
          },
          miss1General: {
            title: 'Track both negative signs.',
            body: 'Multiply -2 by x and by -5.',
          },
          missReveal: {
            title: 'Both signs flip to -2x + 10.',
            body: '(-2)(x) is -2x and (-2)(-5) is +10.',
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
          hit: { title: 'Clean cancellation.', body: 'One zero-pair cancels to leave 3x + 7.' },
          miss1AddedNegX: {
            title: 'Watch the minus sign on -x.',
            body: 'Subtracting x cancels one +x bar.',
          },
          miss1Count: {
            title: 'Recount each tile group.',
            body: 'Cancel +x and -x first, then add 2 + 5.',
          },
          missReveal: {
            title: 'Zero-pairs simplify it to 3x + 7.',
            body: 'Three x-bars and seven 1-tiles remain.',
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
            body: 'All three matching forms simplify to 3x + 6.',
          },
          miss1Missing: {
            title: 'Keep looking for another match.',
            body: 'Check unexpanded and factored cards.',
          },
          miss1Wrong: { title: 'Check how 2 distributes.', body: '2 multiplies both x and 3.' },
          miss2: { title: 'Three expressions match 3x + 6.', body: '2x + 3 + x equals 3x + 3.' },
        },
      ],
    },
    {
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
        strongBody: 'You read the equal sign as a balance statement and isolated x.',
        growingTitle: 'Good practice!',
        growingBody: 'You practiced matching moves and equal-group splits.',
        trickyTitle: 'That set was tricky.',
        trickyBody: 'Give this set another run now that you have seen each scale proof.',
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
          hit: { title: 'Dead level.', body: 'Both sides total 12.' },
          miss1Operational: {
            title: 'Do not stop at the equal sign.',
            body: 'What number plus 3 equals 12?',
          },
          miss1High: { title: 'Check both totals.', body: 'Both sides must total 12.' },
          miss2: { title: '9 balances both pans at 12.', body: '9 + 3 = 12 stays level.' },
        },
        {
          id: 'L3-P2',
          kind: 'broken-claim',
          claimVariant: 'scale-tip',
          diagnosticTag: 'operational-equals-unbalanced-move',
          context:
            'The scale starts balanced at x + 3 = 10. Sam crosses out 3 on the left pan only.',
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
          hit: { title: 'Balance broken.', body: 'Every removal must match on both pans.' },
          miss: {
            title: 'One-sided removal tips the beam.',
            body: 'The right pan drops by 3 units.',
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
                    body: 'Adding 4 leaves 8 ones beside x.',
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
                    body: 'Adding 3 piles more weights on.',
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
                    body: 'Reduce the ones on the left pan.',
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
                    body: 'Adding 1 leaves 2 ones beside x.',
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
          hit: { title: 'Balanced cleanly.', body: 'x = 7 and 7 + 4 = 11.' },
          missReveal: { title: 'Removing 4 from both pans gives x = 7.', body: '7 + 4 = 11.' },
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
                    body: 'Share both pans into equal groups.',
                  },
                },
                {
                  id: 'div2',
                  label: 'Divide both pans into 2 equal groups',
                  previewTag: '/ 2 both pans',
                  miss: {
                    title: 'Match the number of x-bars.',
                    body: 'How many equal groups match 3x?',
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
          hit: { title: 'Clean equal split.', body: 'x = 4.' },
          missReveal: { title: 'Splitting both pans by 3 gives x = 4.', body: '3(4) = 12.' },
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
                    body: 'Reduce matching terms on both sides.',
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
                    body: 'Clear + 3 from the left pan.',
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
                    body: 'Clear matching x-bars first.',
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
          hit: { title: 'Both sides matched.', body: 'x = 5.' },
          missReveal: {
            title: 'Matching moves isolate x = 5.',
            body: 'Both sides equal 13 at x = 5.',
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
          hit: { title: 'Checked by substitution.', body: 'x = 4 balances both pans at 14.' },
          miss1: {
            title: 'Test your pick on both pans.',
            body: 'Picture removing x and 2 from both pans.',
          },
          miss2: { title: 'x = 4 balances both pans.', body: '2x = 8 gives x = 4.' },
        },
      ],
    },
    {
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
        strongBody: 'You solved two-step, parenthesized, signed, and two-sided equations.',
        growingTitle: 'Good practice!',
        growingBody: 'You worked through undoing order and substitution checks.',
        trickyTitle: 'That set was tricky.',
        trickyBody: 'Run this set again now that you have seen each proof.',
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
                  miss: { title: 'Use the inverse operation.', body: 'Clear + 3.' },
                },
                {
                  id: 'div2',
                  label: 'Divide both sides by 2',
                  previewTag: '/ 2 both sides',
                  miss: { title: 'Undo + 3 before dividing.', body: 'Clear + 3 first.' },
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
                  miss: { title: '2 multiplies x.', body: 'Undo multiplication.' },
                },
                {
                  id: 'mul2',
                  label: 'Multiply both sides by 2',
                  previewTag: '* 2 both sides',
                  miss: { title: 'Multiplying doubles both sides.', body: 'Use division.' },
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
          hit: { title: 'Clean two-step solve.', body: 'x = 4.' },
          missReveal: { title: 'Undoing + 3 then times 2 gives x = 4.', body: '2(4) + 3 = 11.' },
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
          hit: { title: 'Sharp catch.', body: 'Both 2x and 6 must be divided by 2.' },
          miss: { title: 'Every term must be divided by 2.', body: 'x + 3 = 7 gives x = 4.' },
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
                  miss: { title: 'The + 2 sits inside 3 groups.', body: 'Deal with 3 first.' },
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
                  miss: { title: 'Use the inverse of + 2.', body: 'Subtract 2.' },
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
                  miss: { title: 'Clear the full constant term.', body: 'Clear + 6.' },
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
                  miss: { title: '3 multiplies x.', body: 'Divide by 3.' },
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
          hit: { title: 'Flexible strategy.', body: 'Both paths reach x = 3.' },
          missReveal: { title: 'Both valid paths reach x = 3.', body: '3(3 + 2) = 15.' },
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
                  miss: { title: 'Use the opposite sign.', body: 'Add 5 to cancel -5.' },
                },
                {
                  id: 'div2',
                  label: 'Divide both sides by 2',
                  previewTag: '/ 2 both sides',
                  miss: { title: 'Cancel -5 first.', body: 'Clear -5 first.' },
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
                  miss: { title: '2 multiplies x.', body: 'Divide by 2.' },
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
          hit: { title: 'Beyond physical weights.', body: 'x = 7.' },
          missReveal: { title: 'Adding 5 then dividing by 2 gives x = 7.', body: '2(7) - 5 = 9.' },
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
                  miss: { title: 'Check the sign on + 4.', body: 'Subtract 4.' },
                },
                {
                  id: 'divNeg3',
                  label: 'Divide both sides by -3',
                  previewTag: '/ (-3) both sides',
                  miss: { title: 'Clear the constant term first.', body: 'Subtract 4 first.' },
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
                  miss: { title: 'That leaves -x, not x.', body: 'Divide by -3.' },
                },
                {
                  id: 'add3',
                  label: 'Add 3 to both sides',
                  previewTag: '+ 3 both sides',
                  miss: { title: '-3 multiplies x.', body: 'Divide by -3.' },
                },
              ],
            },
            done: { equationKey: 'x=-3', actions: [] },
          },
          katexKeys: ['-3x+4=13', '-3x=9', 'x=-3', '-3', 'chk_l4_p5'],
          hit: { title: 'Negative sign mastered.', body: 'x = -3.' },
          missReveal: { title: 'Dividing by -3 gives x = -3.', body: '-3(-3) + 4 = 13.' },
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
                  miss: { title: 'Still x on both sides.', body: 'Cancel a term on one side.' },
                },
                {
                  id: 'sub7',
                  label: 'Subtract 7 from both sides',
                  previewTag: '- 7 both sides',
                  miss: { title: 'Use the opposite sign on -7.', body: 'Add 7.' },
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
                  miss: { title: 'Use the opposite sign on -7.', body: 'Add 7.' },
                },
                {
                  id: 'div3',
                  label: 'Divide both sides by 3',
                  previewTag: '/ 3 both sides',
                  miss: { title: 'Undo -7 before dividing.', body: 'Clear -7 first.' },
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
                  miss: { title: 'Collect x on one side.', body: 'Subtract 2x.' },
                },
                {
                  id: 'div5',
                  label: 'Divide both sides by 5',
                  previewTag: '/ 5 both sides',
                  miss: { title: 'Collect x terms first.', body: 'Subtract 2x first.' },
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
                  miss: { title: '3 multiplies x.', body: 'Divide by 3.' },
                },
                {
                  id: 'mul3',
                  label: 'Multiply both sides by 3',
                  previewTag: '* 3 both sides',
                  miss: { title: 'Use the inverse of times 3.', body: 'Divide by 3.' },
                },
              ],
            },
            done: { equationKey: 'x=5', actions: [] },
          },
          katexKeys: ['5x-7=2x+8', '3x-7=8', '5x=2x+15', '3x=15', 'x=5', 'chk_l4_p6'],
          hit: { title: 'Every step verified.', body: 'x = 5.' },
          missReveal: { title: 'Collecting terms gives x = 5.', body: '5(5) - 7 = 18 = 2(5) + 8.' },
        },
      ],
    },
  ];

  return rawLessons.map((raw) => parsePreAlgebraLessonSpec(raw));
}

function assertAntiSpoilerOnActiveOrRetry(state: PreAlgebraState): void {
  const isRetry = state.phase === 'feedback' && state.feedback?.isRetry === true;
  if (state.phase !== 'active' && !isRetry) {
    return;
  }
  const vis = getPreAlgebraVisualState(state);
  switch (vis.kind) {
    case 'rule-machine-eval':
      expect(vis.outputShutterClosed).toBe(true);
      expect(vis.bayShutterClosed).toBe(true);
      expect(vis.showProofBars).toBe(false);
      expect(vis.proofBars).toHaveLength(0);
      break;
    case 'rule-machine-probe':
      expect(vis.chamberShutterClosed).toBe(true);
      expect(vis.revealedRuleKey).toBeNull();
      break;
    case 'rule-machine-constrain':
      expect(vis.showEvaluatedOutput).toBe(false);
      expect(vis.evaluatedTotal).toBeNull();
      break;
    case 'multi-select-equiv':
      expect(vis.showProofRows).toBe(false);
      expect(vis.proofRows).toHaveLength(0);
      if (isRetry) {
        expect(vis.amberCardIds).toEqual(state.selectedMultiIds);
      }
      break;
    case 'tile-canvas-choice':
      expect(vis.showGroupedLanes).toBe(false);
      expect(vis.groupedRackGeometry).toBeNull();
      break;
    case 'area-canvas':
      if (isRetry) {
        expect(vis.areaGeometry.leftBox.tone).toBe('miss');
        expect(vis.areaGeometry.rightBox.tone).toBe('miss');
      }
      expect(vis.areaGeometry.polarityFlipRevealed).toBe(false);
      expect(vis.areaGeometry.unfoldedRowCount).toBe(0);
      break;
    case 'balance-predict':
      if (vis.veiled) {
        expect(vis.clamped).toBe(true);
        expect(vis.angleDeg).toBe(0);
      }
      expect(vis.showResolvedProof).toBe(false);
      break;
    case 'broken-claim':
      if (state.phase === 'active') {
        expect(vis.showCounterexample).toBe(false);
        if (vis.kinematics) {
          expect(vis.kinematics.clamped).toBe(true);
          expect(vis.kinematics.angleDeg).toBe(0);
        }
      }
      break;
    case 'equation-stepper':
      expect(vis.isSolvedNode).toBe(false);
      expect(vis.showSubstitutionProof).toBe(false);
      break;
    default:
      break;
  }
}

function solveCurrentPuzzleRandomValidPath(state: PreAlgebraState, rng: Rng): PreAlgebraState {
  let next = state;
  const puzzle = getCurrentPreAlgebraPuzzle(next);

  if (puzzle.kind === 'equation-stepper') {
    let guard = 0;
    while (next.phase === 'active' && guard < 12) {
      guard += 1;
      assertAntiSpoilerOnActiveOrRetry(next);
      const node = puzzle.nodes[next.currentStepNodeId!];
      const validActions = node.actions.filter((a) => 'nextNodeId' in a);
      const pick = validActions[Math.floor(rng() * validActions.length)];
      [next] = updatePreAlgebra(next, { type: 'SelectEquationStep', actionId: pick.id });
      const armedVis = getPreAlgebraVisualState(next);
      expect(armedVis.kind === 'equation-stepper' ? armedVis.armedPreviewText : null).toBe(
        pick.previewTag,
      );
      [next] = updatePreAlgebra(next, { type: 'ApplyEquationStep' });
    }
    return next;
  }

  [next] = updatePreAlgebra(next, { type: 'ResetPuzzle' });

  switch (puzzle.kind) {
    case 'rule-machine-eval':
    case 'broken-claim':
    case 'tile-canvas-choice':
    case 'balance-predict':
      [next] = updatePreAlgebra(next, { type: 'SelectChoice', value: puzzle.correctValue });
      break;
    case 'rule-machine-probe': {
      for (const pr of puzzle.probes) {
        if (rng() > 0.3) {
          [next] = updatePreAlgebra(next, { type: 'ProbeInput', input: pr.input });
        }
      }
      [next] = updatePreAlgebra(next, { type: 'SelectChoice', value: puzzle.correctValue });
      break;
    }
    case 'rule-machine-build':
    case 'tile-canvas-build': {
      if (puzzle.kind === 'tile-canvas-build' && rng() > 0.4) {
        [next] = updatePreAlgebra(next, { type: 'CancelZeroPair' });
      }
      for (let i = 0; i < puzzle.targetX; i += 1) {
        [next] = updatePreAlgebra(next, { type: 'AdjustTile', tile: 'x', delta: 1 });
      }
      for (let i = 0; i < puzzle.targetOnes; i += 1) {
        [next] = updatePreAlgebra(next, { type: 'AdjustTile', tile: 'one', delta: 1 });
      }
      break;
    }
    case 'rule-machine-constrain': {
      const validPairs: { coeff: number; constant: number }[] = [];
      for (const coeff of puzzle.coeffOptions) {
        if (coeff <= 0 || puzzle.lockedCoeffs.includes(coeff)) continue;
        for (const constant of puzzle.constOptions) {
          if (coeff * puzzle.xValue + constant === puzzle.targetTotal) {
            validPairs.push({ coeff, constant });
          }
        }
      }
      const chosen = validPairs[Math.floor(rng() * validPairs.length)];
      [next] = updatePreAlgebra(next, { type: 'SelectConstraintCoeff', coeff: chosen.coeff });
      [next] = updatePreAlgebra(next, { type: 'SelectConstraintConst', constant: chosen.constant });
      break;
    }
    case 'multi-select-equiv': {
      for (const opt of puzzle.options) {
        if (opt.isMatch) {
          [next] = updatePreAlgebra(next, { type: 'ToggleMultiSelect', id: opt.id });
        }
      }
      break;
    }
    case 'area-canvas': {
      [next] = updatePreAlgebra(next, {
        type: 'SelectAreaChoice',
        region: 'left',
        choice: puzzle.correctLeft,
      });
      [next] = updatePreAlgebra(next, {
        type: 'SelectAreaChoice',
        region: 'right',
        choice: puzzle.correctRight,
      });
      break;
    }
  }

  assertAntiSpoilerOnActiveOrRetry(next);
  [next] = updatePreAlgebra(next, { type: 'SubmitAnswer' });
  return next;
}

function submitWrongOnCurrentPuzzle(state: PreAlgebraState, rng: Rng): PreAlgebraState {
  let next = state;
  const puzzle = getCurrentPreAlgebraPuzzle(next);

  if (puzzle.kind === 'equation-stepper') {
    const node = puzzle.nodes[next.currentStepNodeId!];
    const missActions = node.actions.filter((a) => 'miss' in a);
    const pick = missActions[Math.floor(rng() * missActions.length)];
    [next] = updatePreAlgebra(next, { type: 'SelectEquationStep', actionId: pick.id });
    [next] = updatePreAlgebra(next, { type: 'ApplyEquationStep' });
    return next;
  }

  [next] = updatePreAlgebra(next, { type: 'ResetPuzzle' });

  switch (puzzle.kind) {
    case 'rule-machine-eval':
    case 'broken-claim':
    case 'rule-machine-probe':
    case 'tile-canvas-choice':
    case 'balance-predict': {
      const wrongChoices = puzzle.choices.filter((c) => c.value !== puzzle.correctValue);
      const pick = wrongChoices[Math.floor(rng() * wrongChoices.length)];
      [next] = updatePreAlgebra(next, { type: 'SelectChoice', value: pick.value });
      break;
    }
    case 'rule-machine-build':
    case 'tile-canvas-build':
      [next] = updatePreAlgebra(next, { type: 'AdjustTile', tile: 'x', delta: 1 });
      break;
    case 'rule-machine-constrain': {
      const unlockedCoeff = puzzle.coeffOptions.find(
        (c) => c > 0 && !puzzle.lockedCoeffs.includes(c),
      )!;
      const wrongConst = puzzle.constOptions.find(
        (k) => unlockedCoeff * puzzle.xValue + k !== puzzle.targetTotal,
      )!;
      [next] = updatePreAlgebra(next, { type: 'SelectConstraintCoeff', coeff: unlockedCoeff });
      [next] = updatePreAlgebra(next, { type: 'SelectConstraintConst', constant: wrongConst });
      break;
    }
    case 'multi-select-equiv': {
      const wrongOpt = puzzle.options.find((o) => !o.isMatch)!;
      [next] = updatePreAlgebra(next, { type: 'ToggleMultiSelect', id: wrongOpt.id });
      break;
    }
    case 'area-canvas': {
      const wrongRight = puzzle.rightOptions.find((opt) => opt !== puzzle.correctRight)!;
      [next] = updatePreAlgebra(next, {
        type: 'SelectAreaChoice',
        region: 'left',
        choice: puzzle.correctLeft,
      });
      [next] = updatePreAlgebra(next, {
        type: 'SelectAreaChoice',
        region: 'right',
        choice: wrongRight,
      });
      break;
    }
  }

  [next] = updatePreAlgebra(next, { type: 'SubmitAnswer' });
  return next;
}

describe('Pre-Algebra 100-seed deterministic MVU walk and fuzz Eval', () => {
  it('completes all 4 lessons cleanly across 100 seeds without stuck states, spoiler leaks, or duplicate attempt records', () => {
    const specs = buildAllFourLockedLessonSpecs();
    let totalWalks = 0;

    for (let seed = 1; seed <= 100; seed += 1) {
      const rng = createSeededRng(seed * 7919 + 17);
      const spec = specs[(seed - 1) % specs.length];
      const persona = seed % 5; // 0: perfect, 1: attempt-1 recovery, 2: struggler reveal, 3: reveal-retry, 4: mixed fuzz

      let state = initPreAlgebra(spec, { sessionNumber: 1 });
      expect(state.phase).toBe('example');
      expect(state.puzzleIndex).toBe(0);
      expect(state.exampleOrigin).toBe('first-visit');
      expect(state.exampleStep).toBe(1);

      const expectedSeenKeys = new Set<string>();

      for (let pIdx = 0; pIdx < spec.puzzles.length; pIdx += 1) {
        expect(state.puzzleIndex).toBe(pIdx);
        const puzzle = getCurrentPreAlgebraPuzzle(state);
        const exampleKey = resolvePreAlgebraExampleKey(puzzle);

        if (!expectedSeenKeys.has(exampleKey)) {
          expect(state.phase).toBe('example');
          expect(state.exampleOrigin).toBe('first-visit');
          if (rng() < 0.4) {
            [state] = updatePreAlgebra(state, { type: 'SkipExample' });
          } else {
            [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
            expect(state.exampleStep).toBe(2);
            if (rng() < 0.3) {
              [state] = updatePreAlgebra(state, { type: 'StepBackExample' });
              expect(state.exampleStep).toBe(1);
              [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
            }
            [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
          }
          expectedSeenKeys.add(exampleKey);
        } else {
          expect(state.phase).toBe('active');
        }

        expect(state.phase).toBe('active');
        assertAntiSpoilerOnActiveOrRetry(state);

        // Interleave mid-puzzle OpenExample -> CloseExample / AdvanceExampleStep verifying clean return.
        if (rng() > 0.5) {
          [state] = updatePreAlgebra(state, { type: 'OpenExample' });
          expect(state.phase).toBe('example');
          expect(state.exampleOrigin).toBe('mid-puzzle');
          if (rng() > 0.5) {
            [state] = updatePreAlgebra(state, { type: 'CloseExample' });
          } else {
            [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
            [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
          }
          expect(state.phase).toBe('active');
        }

        const binary = isBinaryCounterexamplePuzzle(puzzle);

        if (persona === 0) {
          state = solveCurrentPuzzleRandomValidPath(state, rng);
          expect(state.feedback?.outcome).toBe('correct');
        } else if (persona === 1) {
          state = submitWrongOnCurrentPuzzle(state, rng);
          expect(state.phase).toBe('feedback');
          if (binary) {
            expect(state.feedback?.outcome).toBe('reveal-miss');
          } else {
            expect(state.feedback?.outcome).toBe('retry');
            assertAntiSpoilerOnActiveOrRetry(state);
            [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
            state = solveCurrentPuzzleRandomValidPath(state, rng);
            expect(state.feedback?.outcome).toBe('correct');
          }
        } else if (persona === 2) {
          state = submitWrongOnCurrentPuzzle(state, rng);
          if (!binary) {
            assertAntiSpoilerOnActiveOrRetry(state);
            [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
            state = submitWrongOnCurrentPuzzle(state, rng);
          }
          expect(state.feedback?.outcome).toBe('reveal-miss');
          expect(state.feedback?.revealProof).toBe(true);
        } else if (persona === 3) {
          state = submitWrongOnCurrentPuzzle(state, rng);
          if (!binary) {
            [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
            state = submitWrongOnCurrentPuzzle(state, rng);
          }
          expect(state.feedback?.allowTryAgainOnReveal).toBe(true);
          [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
          state = solveCurrentPuzzleRandomValidPath(state, rng);
          expect(state.feedback?.outcome).toBe('correct');
        } else {
          // Mixed persona: sometimes miss once, sometimes solve directly.
          if (rng() < 0.45) {
            state = submitWrongOnCurrentPuzzle(state, rng);
            if (!binary) {
              assertAntiSpoilerOnActiveOrRetry(state);
              [state] = updatePreAlgebra(state, { type: 'RetryPuzzle' });
              if (rng() < 0.65) {
                state = solveCurrentPuzzleRandomValidPath(state, rng);
              } else {
                state = submitWrongOnCurrentPuzzle(state, rng);
              }
            }
          } else {
            state = solveCurrentPuzzleRandomValidPath(state, rng);
          }
        }

        expect(state.phase).toBe('feedback');
        [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
      }

      expect(state.phase).toBe('complete');
      expect(state.attempts).toHaveLength(spec.puzzles.length);

      const expectedTier = computePreAlgebraCompletionTier(state.attempts, spec.puzzles.length);
      expect(state.completionTier).toBe(expectedTier);
      const summary = summarizePreAlgebraCompletion(spec, expectedTier, false);
      expect(summary.title).not.toMatch(/\d+\s*\/\s*\d+|\d+%/);

      for (const rec of state.attempts) {
        for (const key of Object.keys(rec)) {
          expect(ALLOWED_ATTEMPT_KEYS.has(key as keyof PreAlgebraAttemptRecord)).toBe(true);
        }
      }

      // RestartLesson auto-skips all examples on repeat session.
      const [restarted] = updatePreAlgebra(state, { type: 'RestartLesson' });
      expect(restarted.sessionNumber).toBe(2);
      expect(restarted.phase).toBe('active');
      totalWalks += 1;
    }

    expect(totalWalks).toBe(100);
  });
});

describe('Pre-Algebra 1,000-seed Roberval balance and tile geometry Eval', () => {
  it('enforces zero pin drift, zero overlap, strict 440x206 viewBox containment, non-integer x-bar ratio, and 5-bar bundling across 1,000 seeds', () => {
    const rng = createSeededRng(20261230);
    let verifiedCount = 0;

    for (let i = 0; i < 1000; i += 1) {
      const clamped = i % 11 === 0;
      const delta = (rng() * 2 - 1) * 9;
      const tiltDeg = clamped ? 0 : clampBalanceTilt(delta);
      const kinematics = computeRobervalKinematics(tiltDeg, { clamped });

      expect(kinematics.maxPinDriftPx).toBeLessThan(PIN_DRIFT_EPSILON_PX);

      const mode = i % 4;
      let leftSpec: PanLayoutInput;
      let rightSpec: PanLayoutInput;

      if (mode === 0) {
        const lx = Math.floor(rng() * 4); // 0..3
        const lOnes = Math.floor(rng() * 16); // 0..15
        const rx = Math.floor(rng() * 4);
        const rOnes = Math.floor(rng() * 16);
        const lBundles = bundleSubitizableUnits(lOnes);
        const rBundles = bundleSubitizableUnits(rOnes);
        expect(lBundles.reduce((acc, v) => acc + v, 0)).toBe(lOnes);
        expect(rBundles.reduce((acc, v) => acc + v, 0)).toBe(rOnes);

        leftSpec = { kind: 'terms', x: lx, ones: lOnes, panCenter: kinematics.leftPanCenter };
        rightSpec = { kind: 'terms', x: rx, ones: rOnes, panCenter: kinematics.rightPanCenter };
      } else if (mode === 1) {
        leftSpec = {
          kind: 'blocks',
          items: [Math.floor(rng() * 15) + 1, Math.floor(rng() * 15) + 1],
          panCenter: kinematics.leftPanCenter,
        };
        rightSpec = {
          kind: 'blocks',
          items: [i % 2 === 0 ? '?' : Math.floor(rng() * 15) + 1, Math.floor(rng() * 10) + 1],
          panCenter: kinematics.rightPanCenter,
        };
      } else if (mode === 2) {
        const rows = (i % 3) + 1;
        const keepRows = i % 2 === 0 ? rows : 1;
        leftSpec = {
          kind: 'crates',
          rows,
          xPerRow: 1,
          onesPerRow: 2,
          keepRows,
          panCenter: kinematics.leftPanCenter,
        };
        rightSpec = {
          kind: 'terms',
          x: 0,
          ones: 15,
          alignGroups: 3,
          panCenter: kinematics.rightPanCenter,
        };
      } else {
        const rows = (i % 3) + 1;
        const keepRows = i % 2 === 0 ? rows : 1;
        leftSpec = {
          kind: 'equal-groups',
          rows,
          xPerRow: 1,
          onesPerRow: 0,
          keepRows,
          panCenter: kinematics.leftPanCenter,
        };
        rightSpec = {
          kind: 'equal-groups',
          rows,
          xPerRow: 0,
          onesPerRow: 4,
          keepRows,
          panCenter: kinematics.rightPanCenter,
        };
      }

      const leftPanLayout = computePanTokenLayout(leftSpec);
      const rightPanLayout = computePanTokenLayout(rightSpec);
      const tileRack = computeTileRackGeometry({
        xCount: Math.floor(rng() * 6),
        oneCount: Math.floor(rng() * 10),
        compact: i % 2 === 0,
      });
      const areaCanvas = computeAreaCanvasGeometry({
        isNegativeFactor: i % 2 === 1,
        factorKey: i % 2 === 1 ? '-2' : '3',
        leftHeaderKey: 'x',
        rightHeaderKey: i % 2 === 1 ? '-5' : '+2',
        activeRegion: i % 3 === 0 ? 'right' : 'left',
        leftPick: i % 2 === 1 ? '-2x' : '3x',
        rightPick: i % 2 === 1 ? '+10' : '+6',
        isLocked: i % 4 === 0,
        isAttempt1Miss: i % 4 === 1,
        revealProof: i % 4 === 2,
        rows: 3,
        onesPerRow: 2,
      });
      const signedZeroPair = computeSignedZeroPairGeometry({
        leftXPos: Math.floor(rng() * 4) + 1,
        leftXNeg: 1,
        leftOnes: Math.floor(rng() * 11) - 5,
        rightOnes: Math.floor(rng() * 15),
        cancelledXPairs: i % 2,
        cancelledOnePairs: i % 3,
      });

      const verification = verifyPreAlgebraGeometry({
        kinematics,
        leftPanLayout,
        rightPanLayout,
        tileRack,
        areaCanvas,
        signedZeroPair,
      });
      expect(verification.errors).toEqual([]);
      expect(verification.valid).toBe(true);
      verifiedCount += 1;
    }

    expect(verifiedCount).toBe(1000);
  });
});

describe('Pre-Algebra adversarial schema and real server KaTeX compilation Eval', () => {
  it('compiles every collected SSR KaTeX key across all 4 lessons with strict KaTeX settings and zero errors', () => {
    const specs = buildAllFourLockedLessonSpecs();
    let totalCompiledKeys = 0;

    for (const spec of specs) {
      const latexMap = collectPreAlgebraSpecLatexKeys(spec);
      const entries = Object.entries(latexMap);
      expect(entries.length).toBeGreaterThan(15);

      for (const [exprKey, latex] of entries) {
        expect(exprKey.length).toBeGreaterThan(0);
        const html = renderLatexToHtml(latex);
        expect(html).toContain('katex');
        expect(html).not.toContain('katex-error');
        totalCompiledKeys += 1;
      }
    }

    expect(totalCompiledKeys).toBeGreaterThan(120);
  });

  it('loads the live variables-and-structure JSON spec by slug and canonical ID, passes full MVU playability, and compiles every SSR KaTeX key', async () => {
    const bySlug = await loadPreAlgebraLessonSpec('variables-and-structure');
    const byCanonicalId = await loadPreAlgebraLessonSpec('math-s3-16-u1-variables-and-structure');
    expect(bySlug).not.toBeNull();
    expect(byCanonicalId).toEqual(bySlug);
    if (!bySlug) return;

    expect(bySlug.puzzles).toHaveLength(6);
    expect(bySlug.intro?.variant).toBe('rule-machine');

    const latexMap = collectPreAlgebraSpecLatexKeys(bySlug);
    const entries = Object.entries(latexMap);
    expect(entries.length).toBeGreaterThan(50);
    for (const [exprKey, latex] of entries) {
      expect(exprKey.length).toBeGreaterThan(0);
      const html = renderLatexToHtml(latex);
      expect(html).toContain('katex');
      expect(html).not.toContain('katex-error');
    }

    const rng = createSeededRng(20261231);
    let state = initPreAlgebra(bySlug);
    expect(state.phase).toBe('example');
    for (let idx = 0; idx < bySlug.puzzles.length; idx += 1) {
      if (state.phase === 'example') {
        [state] = updatePreAlgebra(state, { type: 'SkipExample' });
      }
      assertAntiSpoilerOnActiveOrRetry(state);
      state = solveCurrentPuzzleRandomValidPath(state, rng);
      expect(state.feedback?.outcome).toBe('correct');
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    }
    expect(state.phase).toBe('complete');
    expect(state.completionTier).toBe('strong');
  });

  it('loads the live like-terms-and-distributing JSON spec by slug and canonical ID, passes full MVU playability, and compiles every SSR KaTeX key', async () => {
    const bySlug = await loadPreAlgebraLessonSpec('like-terms-and-distributing');
    const byCanonicalId = await loadPreAlgebraLessonSpec(
      'math-s3-16-u4-like-terms-and-distributing',
    );
    expect(bySlug).not.toBeNull();
    expect(byCanonicalId).toEqual(bySlug);
    if (!bySlug) return;

    expect(bySlug.unitNumber).toBe(4);
    expect(bySlug.lessonNumber).toBe(1);
    expect(bySlug.isCourseFinale).toBe(false);
    expect(bySlug.puzzles).toHaveLength(6);
    expect(bySlug.intro?.variant).toBe('tiles-and-area');

    const latexMap = collectPreAlgebraSpecLatexKeys(bySlug);
    const entries = Object.entries(latexMap);
    expect(entries.length).toBeGreaterThan(70);
    for (const [exprKey, latex] of entries) {
      expect(exprKey.length).toBeGreaterThan(0);
      const html = renderLatexToHtml(latex);
      expect(html).toContain('katex');
      expect(html).not.toContain('katex-error');
    }

    const rng = createSeededRng(20261232);
    let state = initPreAlgebra(bySlug);
    expect(state.phase).toBe('example');
    for (let idx = 0; idx < bySlug.puzzles.length; idx += 1) {
      if (state.phase === 'example') {
        [state] = updatePreAlgebra(state, { type: 'SkipExample' });
      }
      assertAntiSpoilerOnActiveOrRetry(state);
      state = solveCurrentPuzzleRandomValidPath(state, rng);
      expect(state.feedback?.outcome).toBe('correct');
      [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
    }
    expect(state.phase).toBe('complete');
    expect(state.completionTier).toBe('strong');
  });

  it('loads the live equations-as-balanced-scales JSON spec by slug and canonical ID, passes full MVU playability and Roberval geometry verification, and compiles every SSR KaTeX key', async () => {
    const bySlug = await loadPreAlgebraLessonSpec('equations-as-balanced-scales');
    const byCanonicalId = await loadPreAlgebraLessonSpec(
      'math-s3-16-u5-equations-as-balanced-scales',
    );
    expect(bySlug).not.toBeNull();
    expect(byCanonicalId).toEqual(bySlug);
    if (!bySlug) return;

    expect(bySlug.unitNumber).toBe(5);
    expect(bySlug.lessonNumber).toBe(1);
    expect(bySlug.isCourseFinale).toBe(false);
    expect(bySlug.prerequisites).toEqual(['math-s3-16-u4-like-terms-and-distributing']);
    expect(bySlug.puzzles).toHaveLength(6);
    expect(bySlug.intro?.variant).toBe('balance-scale');

    const latexMap = collectPreAlgebraSpecLatexKeys(bySlug);
    const entries = Object.entries(latexMap);
    expect(entries.length).toBeGreaterThan(25);
    for (const [exprKey, latex] of entries) {
      expect(exprKey.length).toBeGreaterThan(0);
      const html = renderLatexToHtml(latex);
      expect(html).toContain('katex');
      expect(html).not.toContain('katex-error');
    }

    const rng = createSeededRng(20261233);
    for (let run = 0; run < 20; run += 1) {
      let state = initPreAlgebra(bySlug, { sessionNumber: run === 0 ? 1 : 2 });
      if (run === 0) {
        expect(state.phase).toBe('example');
      } else {
        expect(state.phase).toBe('active');
      }
      for (let idx = 0; idx < bySlug.puzzles.length; idx += 1) {
        if (state.phase === 'example') {
          const exStep1 = getPreAlgebraVisualState(state);
          expect(exStep1.kind).toBe('example');
          if (exStep1.kind === 'example' && exStep1.kinematics) {
            const check1 = verifyPreAlgebraGeometry({
              kinematics: exStep1.kinematics,
              leftPanLayout: exStep1.leftPanLayout ?? undefined,
              rightPanLayout: exStep1.rightPanLayout ?? undefined,
            });
            expect(check1.errors).toEqual([]);
          }
          [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
          const exStep2 = getPreAlgebraVisualState(state);
          if (exStep2.kind === 'example' && exStep2.kinematics) {
            const check2 = verifyPreAlgebraGeometry({
              kinematics: exStep2.kinematics,
              leftPanLayout: exStep2.leftPanLayout ?? undefined,
              rightPanLayout: exStep2.rightPanLayout ?? undefined,
            });
            expect(check2.errors).toEqual([]);
          }
          [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
        }
        assertAntiSpoilerOnActiveOrRetry(state);
        state = solveCurrentPuzzleRandomValidPath(state, rng);
        expect(state.feedback?.outcome).toBe('correct');
        const solvedVis = getPreAlgebraVisualState(state);
        if (
          (solvedVis.kind === 'balance-predict' ||
            solvedVis.kind === 'broken-claim' ||
            solvedVis.kind === 'equation-stepper') &&
          solvedVis.kinematics
        ) {
          const check = verifyPreAlgebraGeometry({
            kinematics: solvedVis.kinematics,
            leftPanLayout: solvedVis.leftPanLayout ?? undefined,
            rightPanLayout: solvedVis.rightPanLayout ?? undefined,
          });
          expect(check.errors).toEqual([]);
        }
        [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
      }
      expect(state.phase).toBe('complete');
      expect(state.completionTier).toBe('strong');
    }
  });

  it('loads the live two-step-equations-undoing JSON spec by slug and canonical ID, passes full MVU playability and geometry verification, and compiles every SSR KaTeX key', async () => {
    const bySlug = await loadPreAlgebraLessonSpec('two-step-equations-undoing');
    const byCanonicalId = await loadPreAlgebraLessonSpec(
      'math-s3-16-u5-two-step-equations-undoing',
    );
    expect(bySlug).not.toBeNull();
    expect(byCanonicalId).toEqual(bySlug);
    if (!bySlug) return;

    expect(bySlug.unitNumber).toBe(5);
    expect(bySlug.lessonNumber).toBe(2);
    expect(bySlug.isCourseFinale).toBe(true);
    expect(bySlug.prerequisites).toEqual(['math-s3-16-u5-equations-as-balanced-scales']);
    expect(bySlug.puzzles).toHaveLength(6);
    expect(bySlug.intro?.variant).toBe('two-step-undoing');

    const latexMap = collectPreAlgebraSpecLatexKeys(bySlug);
    const entries = Object.entries(latexMap);
    expect(entries.length).toBeGreaterThan(45);
    for (const requiredSplitKey of [
      '2x+1',
      '9',
      '2x',
      '8',
      'x',
      '4',
      '2x+3',
      '11',
      '2x+6',
      '14',
      'x+6',
      '7',
      'x+3',
      '3(x+2)',
      '15',
      'x+2',
      '5',
      '3x+6',
      '3x',
      '3',
      '2x-5',
      '-3x+4',
      '13',
      '-3x',
      '-3',
      '5x-7',
      '2x+8',
      '3x-7',
      '5x',
      '2x+15',
      'x-2',
      '6',
    ]) {
      expect(
        Object.hasOwn(latexMap, requiredSplitKey),
        `missing split key ${requiredSplitKey}`,
      ).toBe(true);
    }

    for (const [exprKey, latex] of entries) {
      expect(exprKey.length).toBeGreaterThan(0);
      const html = renderLatexToHtml(latex);
      expect(html).toContain('katex');
      expect(html).not.toContain('katex-error');
    }

    const rng = createSeededRng(20261234);
    for (let run = 0; run < 20; run += 1) {
      let state = initPreAlgebra(bySlug, { sessionNumber: run === 0 ? 1 : 2 });
      if (run === 0) {
        expect(state.phase).toBe('example');
      } else {
        expect(state.phase).toBe('active');
      }
      for (let idx = 0; idx < bySlug.puzzles.length; idx += 1) {
        if (state.phase === 'example') {
          const exStep1 = getPreAlgebraVisualState(state);
          expect(exStep1.kind).toBe('example');
          if (exStep1.kind === 'example') {
            const check1 = verifyPreAlgebraGeometry({
              kinematics: exStep1.kinematics ?? undefined,
              leftPanLayout: exStep1.leftPanLayout ?? undefined,
              rightPanLayout: exStep1.rightPanLayout ?? undefined,
              signedZeroPair: exStep1.signedZeroPairGeometry ?? undefined,
            });
            expect(check1.errors).toEqual([]);
          }
          [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
          [state] = updatePreAlgebra(state, { type: 'AdvanceExampleStep' });
        }
        assertAntiSpoilerOnActiveOrRetry(state);
        state = solveCurrentPuzzleRandomValidPath(state, rng);
        expect(state.feedback?.outcome).toBe('correct');
        const solvedVis = getPreAlgebraVisualState(state);
        if (solvedVis.kind === 'equation-stepper') {
          const check = verifyPreAlgebraGeometry({
            kinematics: solvedVis.kinematics ?? undefined,
            leftPanLayout: solvedVis.leftPanLayout ?? undefined,
            rightPanLayout: solvedVis.rightPanLayout ?? undefined,
            signedZeroPair: solvedVis.signedZeroPairGeometry ?? undefined,
          });
          expect(check.errors).toEqual([]);
        }
        [state] = updatePreAlgebra(state, { type: 'AdvancePuzzle' });
      }
      expect(state.phase).toBe('complete');
      expect(state.completionTier).toBe('strong');
    }
  });

  it('rejects hostile LaTeX payloads and malformed specs fail-closed', () => {
    const hostileKeys = [
      '\\href{javascript:alert(1)}{x}',
      '\\url{https://evil.example}',
      '\\htmlClass{evil}{x}',
      '\\def\\x{\\x}\\x',
      '\\includegraphics{foo}',
      '\\input{/etc/passwd}',
      'x + <script>alert(1)</script>',
      'x\u0000+1',
      'constructor',
      'prototype',
      '__proto__',
      '((()))',
      'x==2',
      '1000x',
      '007+x',
    ];

    for (const hostile of hostileKeys) {
      expect(() => formatCanonicalPreAlgebraLatex(hostile)).toThrow();
    }

    const badRootPayloads: unknown[] = [
      undefined,
      null,
      'string',
      42,
      [],
      new Date(),
      { schemaVersion: 1 },
      { schemaVersion: 2, stage: 2 },
    ];
    for (const payload of badRootPayloads) {
      expect(() => parsePreAlgebraLessonSpec(payload)).toThrow();
    }
  });
});
