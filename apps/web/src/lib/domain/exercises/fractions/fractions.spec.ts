/**
 * Comprehensive unit and adversarial boundary tests for Stage 2 Fractions
 * schema validation, SSR KaTeX key collection, diagnostics, geometry, and MVU engine.
 */

import { describe, expect, it } from 'vitest';
import {
  canSubmitFractionsAnswer,
  classifyFractionsAttempt,
  collectFractionsSpecLatexKeys,
  computeBrokenClaimGeometry,
  computeDuelProofGeometry,
  computeEqualBarGeometry,
  computeFractionsCompletionTier,
  computeGapBracketGeometry,
  computeMultiSelectProofGeometry,
  computeNumberLineGeometry,
  computeOrderThreeProofGeometry,
  computeRefSplitOverlayFractions,
  computeTickMistakeGeometry,
  formatCanonicalFractionLatex,
  formatFractionSpokenLabel,
  FRACTIONS_PRACTICE_MODE,
  getCanonicalEquivProof,
  getCurrentFractionsPuzzle,
  getFractionsExampleCopy,
  getFractionsVisualState,
  initFractions,
  isFractionsSpecId,
  loadFractionsLessonSpec,
  summarizeFractionsCompletion,
  updateFractions,
  validateFractionsLessonSpec,
  verifyBrokenClaimGeometry,
  verifyDuelProofGeometry,
  verifyEqualBarGeometry,
  verifyGapBracketGeometry,
  verifyMultiSelectProofGeometry,
  verifyNumberLineGeometry,
  verifyOrderThreeProofGeometry,
  verifyTickMistakeGeometry,
  type FractionsAttemptRecord,
  type FractionsLessonSpec,
  type FractionsPuzzleKind,
  type FractionsSpecId,
  type FractionsState,
} from '#lib/domain/exercises/fractions/index.ts';

const ALLOWED_ATTEMPT_KEYS = new Set<keyof FractionsAttemptRecord>([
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
    id: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
    slug: 'more-cuts-make-smaller-pieces',
    subject: 'mathematics',
    stage: 2,
    unitNumber: 1,
    lessonNumber: 1,
    title: 'Why More Cuts Shrink Each Piece',
    mobileTitle: 'Why More Cuts Shrink Pieces',
    meta: 'Stage 2 | Unit 1 | Lesson 1',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: [],
    dualCue: { a: 'leaf-solid', b: 'sky-hatch' },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You sized unit pieces, spotted unequal cuts, and ordered fractions by piece width.',
      growingTitle: 'Good practice!',
      growingBody:
        'You worked through tricky cuts and mystery bars and checked each proof closely.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Comparing piece sizes takes practice. Give this set another run now that you have seen the visual proofs.',
    },
    puzzles: [
      {
        id: 'L1-P1',
        kind: 'veiled-compare',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Which piece is bigger: 1/4 or 1/8?',
        top: { num: 1, den: 4 },
        bot: { num: 1, den: 8 },
        proofMode: 'slide-double-eighth',
        proofPill: '2 pieces of 1/8 = 1/4',
        choices: [
          { value: '1/4', label: '1/4 is bigger' },
          { value: '1/8', label: '1/8 is bigger' },
          { value: 'same', label: 'Same size' },
        ],
        correctValue: '1/4',
        katexKeys: ['1/4', '1/8'],
        hit: {
          title: 'You got it.',
          body: 'Fewer cuts leave bigger pieces. Two 1/8 pieces fit inside one 1/4 piece.',
        },
        miss1: {
          title: 'Picture the cuts first.',
          body: 'Both bars start the exact same length. Does cutting into more pieces make each piece bigger or smaller?',
        },
        miss2: {
          title: 'Take a closer look.',
          body: 'Cutting the same whole into 8 pieces makes each piece smaller. Two 1/8 pieces fit inside one 1/4.',
        },
      },
      {
        id: 'L1-P2',
        kind: 'broken-claim',
        diagnosticTag: 'unequal-partition',
        context: 'Maya shaded 1 of 4 pieces and called it 1/4.',
        prompt: 'Is the shaded piece equal to 1/4?',
        pieces: [14, 34, 20, 32],
        referenceLabel: 'Equal fourths',
        stackLabel: "Maya's 4 pieces",
        choices: [
          { value: 'yes', label: 'Yes, it is 1/4' },
          { value: 'no', label: 'No, it is not 1/4' },
        ],
        correctValue: 'no',
        katexKeys: ['1/4'],
        hit: {
          title: 'Good catch.',
          body: "1 of 4 pieces only guarantees 1/4 when all 4 pieces are the same size. Maya's shaded piece is smaller than 1/4.",
        },
        miss: {
          title: 'Compare the piece sizes.',
          body: "Counting 1 of 4 pieces only makes 1/4 when all 4 pieces match. Compare Maya's shaded piece to one equal 1/4 above.",
        },
      },
      {
        id: 'L1-P3',
        kind: 'mystery-bar',
        diagnosticTag: 'unequal-partition',
        prompt: 'Slice and shade your bar to match the exact target length.',
        cutOptions: [2, 3, 4, 5, 6, 8],
        lockedCuts: [],
        targetNum: 1,
        targetDen: 3,
        katexKeys: ['1/3', '2/6'],
        hitExact: {
          title: 'Exact match.',
          body: 'You split the whole into 3 equal pieces and shaded 1/3.',
        },
        hitEquivalent: {
          title: 'Exact match.',
          bodyTemplate: 'Your {shaded}/{cuts} bar covers the exact same length as 1/3.',
        },
        missShort: {
          title: 'A bit too short.',
          body: 'Look at the gap between your shaded bar and the target, then adjust your cuts or shading.',
        },
        missLong: {
          title: 'A bit too long.',
          body: 'Your shaded bar passes the target edge. Try adjusting your cuts or shading.',
        },
        missReveal: {
          title: 'Target revealed: 1/3.',
          body: 'Three equal pieces make thirds, and 1/3 matches the target bar above.',
        },
      },
      {
        id: 'L1-P4',
        kind: 'open-constraint',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Build a single piece smaller than 1/3, but bigger than 1/6.',
        cutOptions: [2, 3, 4, 5, 6, 8],
        lockedCuts: [],
        upperNum: 1,
        upperDen: 3,
        lowerNum: 1,
        lowerDen: 6,
        katexKeys: ['1/3', '1/4', '1/5', '1/6'],
        hit: {
          title: 'Nice fit.',
          bodyTemplate:
            '1/{cuts} has more cuts than 1/3 and fewer cuts than 1/6, so it sits right between them.',
        },
        missNotUnit: {
          title: 'Use one piece.',
          body: 'Shade just 1 piece, then pick a number of cuts that makes it fit between 1/3 and 1/6.',
        },
        missTooBig: {
          title: 'Too big.',
          body: 'Your piece is not smaller than 1/3. Try cutting the whole into more equal pieces.',
        },
        missTooSmall: {
          title: 'Too small.',
          body: 'Your piece is not bigger than 1/6. Try using fewer equal pieces.',
        },
        missReveal: {
          title: 'Both bounds revealed.',
          body: '1/4 and 1/5 both use 1 piece and sit right between 1/6 and 1/3.',
        },
      },
      {
        id: 'L1-P5',
        kind: 'veiled-compare',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Which piece is bigger: 1/9 or 1/5?',
        top: { num: 1, den: 9 },
        bot: { num: 1, den: 5 },
        proofMode: 'compare-edges',
        winnerPct: 20,
        proofPill: '1/5 is wider than 1/9',
        choices: [
          { value: '1/9', label: '1/9 is bigger' },
          { value: '1/5', label: '1/5 is bigger' },
          { value: 'same', label: 'Same size' },
        ],
        correctValue: '1/5',
        katexKeys: ['1/9', '1/5'],
        hit: {
          title: 'Sharp eye.',
          body: 'Splitting the whole into 5 pieces leaves wider pieces than splitting it into 9.',
        },
        miss1: {
          title: 'Watch out for big bottom numbers.',
          body: '9 is larger than 5, so ask what happens to each piece when the same whole is cut into 9 parts instead of 5.',
        },
        miss2: {
          title: 'See why 1/5 is bigger.',
          body: 'More cuts shrink each piece, so 1/5 is nearly twice as wide as 1/9.',
        },
      },
      {
        id: 'L1-P6',
        kind: 'order-three',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Order these unit fractions from smallest to largest.',
        tiles: [
          { id: '1/3', num: 1, den: 3, tone: 'leaf' },
          { id: '1/8', num: 1, den: 8, tone: 'sky' },
          { id: '1/5', num: 1, den: 5, tone: 'amber' },
        ],
        correctOrder: ['1/8', '1/5', '1/3'],
        katexKeys: ['1/2', '1/3', '1/5', '1/8'],
        hit: {
          title: 'Clean staircase.',
          body: 'Eighths have the most cuts, fifths sit in the middle, and thirds leave the widest piece.',
        },
        miss1: {
          title: 'Check the order again.',
          body: 'More equal cuts make each unit piece smaller. Place the most-cut fraction in Smallest.',
        },
        miss2: {
          title: 'Compare the bar lengths.',
          body: 'From smallest to largest, the bars line up as 1/8, then 1/5, then 1/3.',
        },
      },
    ],
  };
}

function createLesson2Raw(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    id: 'math-s2-09-u1-fractions-on-the-number-line',
    slug: 'fractions-on-the-number-line',
    subject: 'mathematics',
    stage: 2,
    unitNumber: 1,
    lessonNumber: 2,
    title: 'Fractions on the Number Line',
    mobileTitle: 'Fractions on the Number Line',
    meta: 'Stage 2 | Unit 1 | Lesson 2',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: ['math-s2-09-u1-more-cuts-make-smaller-pieces'],
    dualCue: { a: 'leaf-solid', b: 'sky-hatch' },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You counted equal spaces instead of tick marks and placed fractions cleanly past 1.',
      growingTitle: 'Good practice!',
      growingBody: 'You estimated on bare number lines and checked each jump proof along the way.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Bare number lines take practice. Try this set again now that you have seen the jump proofs.',
    },
    puzzles: [
      {
        id: 'L2-P1',
        kind: 'number-line',
        diagnosticTag: 'endpoint-counting-on-number-line',
        prompt: 'Place 1/2 on the number line.',
        maxVal: 1,
        endpoints: [0, 1],
        targetVal: 0.5,
        tolerance: 0.05,
        targetNum: 1,
        targetDen: 2,
        nlMode: 'half-warmup',
        katexKeys: ['1/2'],
        hit: {
          title: 'Dead center.',
          body: 'Two equal jumps of 1/2 cover the full span from 0 to 1.',
        },
        missLeft: {
          title: 'A little too far left.',
          body: '1/2 splits the distance from 0 to 1 into two equal halves. Slide closer to the middle.',
        },
        missRight: {
          title: 'A little too far right.',
          body: '1/2 splits the distance from 0 to 1 into two equal halves. Slide back toward the middle.',
        },
        missReveal: {
          title: 'See the jump proof.',
          body: 'Two equal jumps of 1/2 span 0 to 1, and 1 jump lands right in the middle at 1/2.',
        },
      },
      {
        id: 'L2-P2',
        kind: 'tick-mistake',
        diagnosticTag: 'endpoint-counting-on-number-line',
        context: 'Leo drew 4 ticks between 0 and 1 and put his pin on the 4th tick.',
        prompt: 'Wait, is that really 1/4?',
        interiorTicks: 4,
        pinFraction: [4, 5],
        trueFraction: [1, 4],
        choices: [
          { value: 'yes', label: 'Yes, that is 1/4' },
          { value: 'no', label: 'No, count equal spaces not ticks' },
        ],
        correctValue: 'no',
        katexKeys: ['1/4', '4/5'],
        hit: {
          title: 'Great catch.',
          body: 'Fractions count equal spaces from 0, not tick marks. Four inside ticks create 5 spaces, putting the pin at 4/5.',
        },
        miss: {
          title: 'Count the spaces between ticks.',
          body: 'Four marks inside 0 to 1 create 5 equal spaces. One fourth stops after 1 of 4 equal spaces.',
        },
      },
      {
        id: 'L2-P3',
        kind: 'number-line',
        diagnosticTag: 'endpoint-counting-on-number-line',
        prompt: 'Place 3/4 on the number line.',
        maxVal: 1,
        endpoints: [0, 1],
        targetVal: 0.75,
        tolerance: 0.045,
        targetNum: 3,
        targetDen: 4,
        nlMode: 'three-fourths',
        katexKeys: ['1/2', '1/4', '3/4'],
        hit: {
          title: 'Right on target.',
          body: 'Three equal jumps of 1/4 from 0 land right on 3/4.',
        },
        missBelowHalf: {
          title: 'Too far left.',
          body: '3/4 is past 1/2. Imagine 4 equal jumps from 0 to 1, and stop at 3.',
        },
        missBetweenHalfTarget: {
          title: 'Almost there.',
          body: 'You passed 1/2, but stopped a little early. Aim halfway between 1/2 and 1.',
        },
        missAboveTarget: {
          title: 'A little too far right.',
          body: 'Leave room for one more 1/4 jump before 1.',
        },
        missReveal: {
          title: 'See the jump proof.',
          body: 'Four equal jumps of 1/4 span 0 to 1, and 3 jumps land at 3/4.',
        },
      },
      {
        id: 'L2-P4',
        kind: 'number-line',
        diagnosticTag: 'endpoint-counting-on-number-line',
        prompt: 'Place 2/5 on the number line.',
        maxVal: 1,
        endpoints: [0, 1],
        targetVal: 0.4,
        tolerance: 0.045,
        targetNum: 2,
        targetDen: 5,
        nlMode: 'two-fifths',
        katexKeys: ['1/2', '1/5', '2/5'],
        hit: {
          title: 'Spot on.',
          body: 'Two equal jumps of 1/5 land just below 1/2.',
        },
        missAboveHalf: {
          title: 'Past halfway.',
          body: '2 and 2 make 4, which is short of 5, so 2/5 sits just to the left of 1/2.',
        },
        missCloseToHalf: {
          title: 'A touch too close to 1/2.',
          body: 'Slide slightly left so 5 equal jumps fit cleanly from 0 to 1.',
        },
        missTooFarLeft: {
          title: 'A bit too far left.',
          body: '2/5 is closer to 1/2 than to 0. Imagine 5 equal jumps and stop after 2.',
        },
        missReveal: {
          title: 'See the jump proof.',
          body: 'Five equal jumps of 1/5 span 0 to 1, and 2 jumps land at 2/5.',
        },
      },
      {
        id: 'L2-P5',
        kind: 'number-line',
        diagnosticTag: 'endpoint-counting-on-number-line',
        prompt: 'Place 5/4 on the number line.',
        maxVal: 2,
        endpoints: [0, 1, 2],
        targetVal: 1.25,
        tolerance: 0.06,
        targetNum: 5,
        targetDen: 4,
        nlMode: 'five-fourths',
        katexKeys: ['1/4', '4/4', '5/4'],
        hit: {
          title: 'Well done.',
          body: 'Four fourths reach 1 whole, and one more 1/4 lands right on 5/4.',
        },
        missAtOrBelowOne: {
          title: 'Keep going past 1.',
          body: '4/4 already fills all the way to 1. Where does one more 1/4 land?',
        },
        missJustPastOne: {
          title: 'A little close to 1.',
          body: 'Make one full 1/4 jump past 1.',
        },
        missTooFarPastOne: {
          title: 'Too far past 1.',
          body: '5/4 is only one 1/4 past 1, so it sits before halfway to 2.',
        },
        missReveal: {
          title: 'See the jump proof.',
          body: 'Four jumps of 1/4 reach 1 whole, and 1 more jump lands at 5/4.',
        },
      },
      {
        id: 'L2-P6',
        kind: 'number-line',
        diagnosticTag: 'endpoint-counting-on-number-line',
        prompt: 'Place 3/2 on the number line.',
        maxVal: 2,
        endpoints: [0, 1, 2],
        targetVal: 1.5,
        tolerance: 0.06,
        targetNum: 3,
        targetDen: 2,
        nlMode: 'three-halves',
        katexKeys: ['1/2', '2/2', '3/2', '4/2'],
        hit: {
          title: 'Right past 1 whole.',
          body: 'Two halves reach 1, and one more 1/2 lands halfway between 1 and 2 at 3/2.',
        },
        missAtOrBelowOne: {
          title: 'Keep going past 1.',
          body: 'Two halves already reach 1 whole. Where does a third half land?',
        },
        missTooCloseOne: {
          title: 'Not far enough past 1.',
          body: 'Each jump is a full 1/2. Aim halfway between 1 and 2.',
        },
        missTooCloseTwo: {
          title: 'Too close to 2.',
          body: '4/2 reaches 2 whole units, so 3/2 sits halfway between 1 and 2.',
        },
        missReveal: {
          title: 'See the jump proof.',
          body: 'Two jumps of 1/2 reach 1 whole, and a third jump lands halfway to 2 at 3/2.',
        },
      },
    ],
  };
}

function createLesson3Raw(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    id: 'math-s2-09-u2-same-size-different-cuts',
    slug: 'same-size-different-cuts',
    subject: 'mathematics',
    stage: 2,
    unitNumber: 2,
    lessonNumber: 1,
    title: 'Same Size, Different Cuts',
    mobileTitle: 'Same Size, Different Cuts',
    meta: 'Stage 2 | Unit 2 | Lesson 1',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: ['math-s2-09-u1-fractions-on-the-number-line'],
    dualCue: { a: 'leaf-solid', b: 'sky-hatch' },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You split, simplified, and matched equivalent fractions without relying on hints.',
      growingTitle: 'Good practice!',
      growingBody:
        'You tested different cut counts and saw how pieces split and merge while keeping the same length.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Finding matching cuts takes practice. Give this set another run to lock in the patterns.',
    },
    puzzles: [
      {
        id: 'L3-P1',
        kind: 'equiv-bar',
        mode: 'exact-fourths',
        diagnosticTag: 'numerator-only-comparison',
        prompt: 'Cut the bottom bar into fourths and shade the same amount as 1/2.',
        cutOptions: [2, 3, 4, 5, 6, 8],
        lockedCuts: [],
        refNum: 1,
        refDen: 2,
        exactDen: 4,
        katexKeys: ['1/2', '2/4'],
        hit: {
          title: 'Same length.',
          body: 'Cutting halves into fourths doubles the pieces, so 2/4 equals 1/2.',
        },
        missWrongCuts: {
          title: 'Check the cuts.',
          body: 'Fourths means 4 equal pieces. Pick 4 pieces, then shade to match 1/2.',
        },
        missShade: {
          title: 'Almost matched.',
          body: 'You cut the bar into fourths. Adjust how many pieces are shaded to match 1/2.',
        },
        missReveal: {
          title: 'Here is the equal match: 2/4.',
          body: 'Splitting each half into 2 pieces gives 2/4, the exact same length as 1/2.',
        },
      },
      {
        id: 'L3-P2',
        kind: 'equiv-bar',
        mode: 'forbidden-thirds',
        diagnosticTag: 'numerator-only-comparison',
        prompt: 'Build a fraction equal to 2/3 without using thirds.',
        cutOptions: [2, 3, 4, 5, 6, 8, 9, 12],
        lockedCuts: [3],
        refNum: 2,
        refDen: 3,
        katexKeys: ['2/3', '4/6', '6/9', '8/12'],
        hit: {
          title: 'Great discovery.',
          bodyTemplate:
            'Splitting each third into {mult} pieces gives {shaded}/{cuts}, the exact same length as 2/3.',
        },
        missShort: {
          title: 'Slightly too short.',
          body: 'Compare the shaded edges closely. Try cutting each third into equal smaller parts.',
        },
        missLong: {
          title: 'Slightly too long.',
          body: 'Your shaded bar extends past 2/3. Try a cut count that splits thirds evenly.',
        },
        missReveal: {
          title: 'Here is one equal match: 4/6.',
          body: 'Splitting each third into 2 pieces gives 4/6, the exact same length as 2/3.',
        },
      },
      {
        id: 'L3-P3',
        kind: 'equiv-bar',
        mode: 'forbidden-thirds-one',
        diagnosticTag: 'numerator-only-comparison',
        prompt: 'Build a fraction equal to 1/3 without using thirds.',
        cutOptions: [2, 3, 4, 5, 6, 8, 9, 12],
        lockedCuts: [3],
        refNum: 1,
        refDen: 3,
        katexKeys: ['1/3', '2/6', '3/9', '4/12'],
        hit: {
          title: 'Great discovery.',
          bodyTemplate:
            'Splitting each third into {mult} pieces gives {shaded}/{cuts}, the exact same length as 1/3.',
        },
        missShort: {
          title: 'Slightly too short.',
          body: 'Compare the shaded edges closely. Try cutting each third into equal smaller parts.',
        },
        missLong: {
          title: 'Slightly too long.',
          body: 'Your shaded bar extends past 1/3. Try a cut count that splits thirds evenly.',
        },
        missReveal: {
          title: 'Here is one equal match: 2/6.',
          body: 'Splitting each third into 2 pieces gives 2/6, the exact same length as 1/3.',
        },
      },
      {
        id: 'L3-P4',
        kind: 'equiv-bar',
        mode: 'simplify-eighths',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Rebuild 6/8 using fewer than 8 pieces.',
        cutOptions: [2, 3, 4, 5, 6, 7, 8],
        lockedCuts: [8],
        refNum: 6,
        refDen: 8,
        katexKeys: ['6/8', '3/4'],
        hit: {
          title: 'Clean simplification.',
          body: 'Every 2 eighths combine into 1 fourth, so 6/8 equals 3/4.',
        },
        missShort: {
          title: 'Not quite the same length.',
          body: 'Your bar comes up short of 6/8. Group pairs of eighths into larger equal pieces.',
        },
        missLong: {
          title: 'Not quite the same length.',
          body: 'Your bar passes 6/8. Group pairs of eighths into larger equal pieces.',
        },
        missReveal: {
          title: 'Here is the simplified match: 3/4.',
          body: 'Every 2 eighths combine into 1 fourth, so 6/8 equals 3/4.',
        },
      },
      {
        id: 'L3-P5',
        kind: 'equiv-bar',
        mode: 'simplify-sixths',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Rebuild 4/6 using fewer than 6 pieces.',
        cutOptions: [2, 3, 4, 5, 6],
        lockedCuts: [6],
        refNum: 4,
        refDen: 6,
        katexKeys: ['4/6', '2/3'],
        hit: {
          title: 'Clean simplification.',
          body: 'Every 2 sixths combine into 1 third, so 4/6 equals 2/3.',
        },
        missShort: {
          title: 'Not quite the same length.',
          body: 'Your bar comes up short of 4/6. Group pairs of sixths into larger equal pieces.',
        },
        missLong: {
          title: 'Not quite the same length.',
          body: 'Your bar passes 4/6. Group pairs of sixths into larger equal pieces.',
        },
        missReveal: {
          title: 'Here is the simplified match: 2/3.',
          body: 'Every 2 sixths combine into 1 third, so 4/6 equals 2/3.',
        },
      },
      {
        id: 'L3-P6',
        kind: 'multi-select-equiv',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Pick every fraction equal to 1/2.',
        options: [
          { id: '2/4', num: 2, den: 4, isHalf: true },
          { id: '3/8', num: 3, den: 8, isHalf: false },
          { id: '4/8', num: 4, den: 8, isHalf: true },
          { id: '3/6', num: 3, den: 6, isHalf: true },
        ],
        katexKeys: ['1/2', '2/4', '3/8', '4/8', '3/6'],
        hit: {
          title: 'All matches found.',
          body: '2/4, 4/8, and 3/6 all land dead-on 1/2, while 3/8 stops one eighth short.',
        },
        miss1Missing: {
          title: 'Keep looking.',
          body: 'There is at least one more match. Check whether each top number is exactly half of the bottom number.',
        },
        miss1Wrong: {
          title: 'Check each tile closely.',
          body: 'One of your picks is not equal to 1/2. A fraction equals 1/2 when the top number is half of the bottom.',
        },
        miss2: {
          title: 'See how each bar lines up.',
          body: '2/4, 4/8, and 3/6 all reach exact 1/2, while 3/8 falls short of the 1/2 line.',
        },
      },
    ],
  };
}

function createLesson4Raw(): Record<string, unknown> {
  return {
    schemaVersion: 2,
    id: 'math-s2-09-u2-benchmark-comparing',
    slug: 'benchmark-comparing',
    subject: 'mathematics',
    stage: 2,
    unitNumber: 2,
    lessonNumber: 2,
    title: 'Smart Comparing and Benchmarks',
    mobileTitle: 'Smart Comparing',
    meta: 'Stage 2 | Unit 2 | Lesson 2',
    license: 'CC-BY-SA-4.0',
    reviewStatus: 'in-review',
    prerequisites: ['math-s2-09-u2-same-size-different-cuts'],
    isCourseFinale: true,
    dualCue: { a: 'leaf-solid', b: 'sky-hatch' },
    completion: {
      strongTitle: 'Nice work!',
      strongBody:
        'You used 1/2 landmarks, same-numerator width, and missing-piece gaps to compare fractions without guessing.',
      growingTitle: 'Good practice!',
      growingBody:
        'You practiced mental comparing strategies and checked each visual proof carefully.',
      trickyTitle: 'That set was tricky.',
      trickyBody:
        'Comparing fractions without bars takes practice. Run this set again to sharpen your landmark instincts.',
      courseCompleteTitle: 'Stage 2 Fractions complete!',
      courseCompleteKicker: 'All 4 Lessons Finished',
    },
    puzzles: [
      {
        id: 'L4-P1',
        kind: 'duel-compare',
        proofStyle: 'half-landmark',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Which fraction is bigger: 3/8 or 4/6?',
        left: { num: 3, den: 8, tone: 'leaf' },
        right: { num: 4, den: 6, tone: 'sky' },
        choices: [
          { value: '3/8', label: '3/8 is bigger' },
          { value: '4/6', label: '4/6 is bigger' },
          { value: 'equal', label: 'They are equal' },
        ],
        correctValue: '4/6',
        katexKeys: ['1/2', '3/8', '4/6'],
        hit: {
          title: 'Smart landmark check.',
          body: '3/8 is less than 1/2, while 4/6 is greater than 1/2.',
        },
        miss1: {
          title: 'Try using 1/2 as a landmark.',
          body: 'Compare 3/8 to half of 8, and compare 4/6 to half of 6.',
        },
        miss2: {
          title: 'Use 1/2 as a landmark.',
          body: 'Half of 8 is 4, so 3/8 falls below 1/2. Half of 6 is 3, so 4/6 crosses past 1/2.',
        },
      },
      {
        id: 'L4-P2',
        kind: 'duel-compare',
        proofStyle: 'half-landmark',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Which fraction is bigger: 5/8 or 2/5?',
        left: { num: 5, den: 8, tone: 'leaf' },
        right: { num: 2, den: 5, tone: 'sky' },
        choices: [
          { value: '5/8', label: '5/8 is bigger' },
          { value: '2/5', label: '2/5 is bigger' },
          { value: 'equal', label: 'They are equal' },
        ],
        correctValue: '5/8',
        katexKeys: ['1/2', '5/8', '2/5'],
        hit: {
          title: 'Clean split.',
          body: '5/8 crosses past 1/2, while 2/5 stays below 1/2.',
        },
        miss1: {
          title: 'Check both against 1/2.',
          body: 'Ask which fraction crosses past half of its pieces and which stays below half.',
        },
        miss2: {
          title: 'Compare each to 1/2.',
          body: 'Half of 8 is 4, so 5/8 passes 1/2. 2 and 2 make 4, which is short of 5, so 2/5 stops short of 1/2.',
        },
      },
      {
        id: 'L4-P3',
        kind: 'veiled-compare',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Both have 3 pieces. Which is bigger: 3/5 or 3/8?',
        top: { num: 3, den: 5 },
        bot: { num: 3, den: 8 },
        proofMode: 'compare-edges',
        winnerPct: 60,
        proofPill: '3 wider fifths beat 3 eighths',
        choices: [
          { value: '3/5', label: '3/5 is bigger' },
          { value: '3/8', label: '3/8 is bigger' },
          { value: 'equal', label: 'They are equal' },
        ],
        correctValue: '3/5',
        katexKeys: ['3/5', '3/8'],
        hit: {
          title: 'Same count, bigger pieces.',
          body: 'Fifths are wider than eighths, so 3 fifths reach much farther than 3 eighths.',
        },
        miss1: {
          title: 'Compare the piece sizes.',
          body: 'Both bars shade 3 pieces. Which single piece is wider: one fifth or one eighth?',
        },
        miss2: {
          title: 'Look at the width of 3 pieces.',
          body: 'Cutting into 5 pieces leaves wider slices than cutting into 8, so 3/5 is much longer than 3/8.',
        },
      },
      {
        id: 'L4-P4',
        kind: 'duel-compare',
        proofStyle: 'residual-to-one',
        diagnosticTag: 'whole-number-bias',
        prompt: 'Both are 1 piece short of 1 whole. Which is bigger: 5/6 or 7/8?',
        left: { num: 5, den: 6, tone: 'leaf' },
        right: { num: 7, den: 8, tone: 'sky' },
        choices: [
          { value: '5/6', label: '5/6 is bigger' },
          { value: '7/8', label: '7/8 is bigger' },
          { value: 'equal', label: 'They are equal' },
        ],
        correctValue: '7/8',
        katexKeys: ['5/6', '7/8', '1/6', '1/8'],
        hit: {
          title: 'Sharp reasoning.',
          body: 'Because 1/8 is smaller than 1/6, 7/8 is missing less and reaches closer to 1.',
        },
        miss1: {
          title: 'Compare the missing piece.',
          body: 'Each fraction is 1 piece away from 1 whole. Which missing gap is smaller: 1/6 or 1/8?',
        },
        miss2: {
          title: 'Check the missing piece.',
          body: '1/8 is a smaller gap than 1/6, so 7/8 is closer to 1 whole than 5/6.',
        },
      },
      {
        id: 'L4-P5',
        kind: 'duel-compare',
        proofStyle: 'equal-half-lock',
        diagnosticTag: 'numerator-only-comparison',
        prompt: 'Which fraction is bigger: 4/8 or 3/6?',
        left: { num: 4, den: 8, tone: 'leaf' },
        right: { num: 3, den: 6, tone: 'sky' },
        choices: [
          { value: '4/8', label: '4/8 is bigger' },
          { value: '3/6', label: '3/6 is bigger' },
          { value: 'equal', label: 'They are equal' },
        ],
        correctValue: 'equal',
        katexKeys: ['1/2', '4/8', '3/6'],
        hit: {
          title: 'Spotted the tie.',
          body: 'Both 4/8 and 3/6 cover exactly half of the whole, so they are equal.',
        },
        miss1: {
          title: 'Check both against 1/2.',
          body: 'Do not assume one must be bigger. How does 4 compare to 8, and how does 3 compare to 6?',
        },
        miss2: {
          title: 'Both land right on 1/2.',
          body: '4 is half of 8 and 3 is half of 6, so 4/8 and 3/6 cover the exact same length.',
        },
      },
      {
        id: 'L4-P6',
        kind: 'order-three',
        diagnosticTag: 'numerator-only-comparison',
        prompt: 'Order these fractions from smallest to largest.',
        tiles: [
          { id: '7/8', num: 7, den: 8, tone: 'amber' },
          { id: '4/9', num: 4, den: 9, tone: 'leaf' },
          { id: '1/2', num: 1, den: 2, tone: 'sky' },
        ],
        correctOrder: ['4/9', '1/2', '7/8'],
        katexKeys: ['4/9', '1/2', '7/8'],
        hit: {
          title: 'Perfect order.',
          body: '4/9 sits just under 1/2, while 7/8 reaches almost all the way to 1.',
        },
        miss1: {
          title: 'Use 1/2 and 1 as guides.',
          body: 'Check which fraction sits just below 1/2 and which reaches almost to 1 whole, then swap your tiles.',
        },
        miss2: {
          title: 'Check the bar lengths.',
          body: '4/9 sits just under 1/2, then comes 1/2, and 7/8 reaches almost to 1.',
        },
      },
    ],
  };
}

function getAllCanonicalSpecs(): readonly FractionsLessonSpec[] {
  return [
    validateFractionsLessonSpec(createLesson1Raw()),
    validateFractionsLessonSpec(createLesson2Raw()),
    validateFractionsLessonSpec(createLesson3Raw()),
    validateFractionsLessonSpec(createLesson4Raw()),
  ];
}

function advanceToPuzzle(spec: FractionsLessonSpec, targetIndex: number): FractionsState {
  let state = initFractions(spec);
  if (state.phase === 'example') {
    [state] = updateFractions(state, { type: 'SkipExample' });
  }
  while (state.puzzleIndex < targetIndex) {
    if (state.phase === 'example') {
      [state] = updateFractions(state, { type: 'SkipExample' });
    }
    const puzzle = getCurrentFractionsPuzzle(state);
    switch (puzzle.kind) {
      case 'veiled-compare':
      case 'broken-claim':
      case 'tick-mistake':
      case 'duel-compare':
        [state] = updateFractions(state, { type: 'SelectChoice', value: puzzle.correctValue });
        break;
      case 'mystery-bar':
        [state] = updateFractions(state, { type: 'SelectCut', cuts: puzzle.targetDen });
        [state] = updateFractions(state, { type: 'SetShadedCount', shaded: puzzle.targetNum });
        break;
      case 'open-constraint':
        [state] = updateFractions(state, { type: 'SelectCut', cuts: 4 });
        [state] = updateFractions(state, { type: 'SetShadedCount', shaded: 1 });
        break;
      case 'number-line':
        [state] = updateFractions(state, { type: 'SetNumberLinePos', value: puzzle.targetVal });
        break;
      case 'equiv-bar': {
        const cuts =
          puzzle.mode === 'exact-fourths'
            ? puzzle.exactDen
            : puzzle.mode === 'simplify-eighths'
              ? 4
              : puzzle.mode === 'simplify-sixths'
                ? 3
                : 6;
        const shaded = (puzzle.refNum * cuts) / puzzle.refDen;
        [state] = updateFractions(state, { type: 'SelectCut', cuts });
        [state] = updateFractions(state, { type: 'SetShadedCount', shaded });
        break;
      }
      case 'multi-select-equiv':
        for (const opt of puzzle.options) {
          if (opt.isHalf) {
            [state] = updateFractions(state, { type: 'ToggleMultiSelect', id: opt.id });
          }
        }
        break;
      case 'order-three':
        for (let i = 0; i < 3; i += 1) {
          [state] = updateFractions(state, {
            type: 'PlaceOrderTile',
            tileId: puzzle.correctOrder[i],
            slotIndex: i as 0 | 1 | 2,
          });
        }
        break;
    }
    [state] = updateFractions(state, { type: 'SubmitAnswer' });
    [state] = updateFractions(state, { type: 'AdvancePuzzle' });
    if (state.phase === 'example') {
      [state] = updateFractions(state, { type: 'SkipExample' });
    }
  }
  return state;
}

describe('Fractions lesson schema validation and security boundaries', () => {
  it('validates all 4 full Stage 2 lesson specs (24 puzzles, all 10 kinds) with round-trip idempotence', () => {
    const specs = getAllCanonicalSpecs();
    expect(specs).toHaveLength(4);
    const totalPuzzles = specs.reduce((acc, s) => acc + s.puzzles.length, 0);
    expect(totalPuzzles).toBe(24);

    const observedKinds = new Set(specs.flatMap((s) => s.puzzles.map((p) => p.kind)));
    expect(observedKinds.size).toBe(10);

    for (const spec of specs) {
      expect(validateFractionsLessonSpec(spec)).toEqual(spec);
      expect(spec.license).toBe('CC-BY-SA-4.0');
      expect(spec.stage).toBe(2);
      expect(spec.dualCue).toEqual({ a: 'leaf-solid', b: 'sky-hatch' });
    }
  });

  it('rejects non-plain objects, unknown keys, symbol keys, and prototype pollution', () => {
    for (const bad of [null, undefined, [], 'str', 123, new Date(), new Map(), /rx/]) {
      expect(() => validateFractionsLessonSpec(bad)).toThrow(/root must be an object/i);
    }

    const base = createLesson1Raw();
    expect(() => validateFractionsLessonSpec({ ...base, extraField: true })).toThrow(
      /unknown key/i,
    );

    const withSymbol = { ...base };
    Object.defineProperty(withSymbol, Symbol('secret'), { value: 1, enumerable: true });
    expect(() => validateFractionsLessonSpec(withSymbol)).toThrow(/symbol keys/i);

    const pollutedRoot = JSON.parse(
      `{"__proto__":{"polluted":true},${JSON.stringify(base).slice(1)}`,
    );
    expect(() => validateFractionsLessonSpec(pollutedRoot)).toThrow(/forbidden key "__proto__"/i);

    const pollutedDualCue = JSON.parse('{"__proto__":{},"a":"leaf-solid","b":"sky-hatch"}');
    expect(() => validateFractionsLessonSpec({ ...base, dualCue: pollutedDualCue })).toThrow(
      /forbidden key "__proto__"/i,
    );

    const pollutedCompletion = JSON.parse(
      `{"constructor":{},${JSON.stringify(base.completion).slice(1)}`,
    );
    expect(() => validateFractionsLessonSpec({ ...base, completion: pollutedCompletion })).toThrow(
      /forbidden key "constructor"/i,
    );
  });

  it('rejects invalid numeric bounds, unsolvable puzzles, bad permutations, and forbidden copy', () => {
    const l1 = createLesson1Raw();
    const l1Puzzles = l1.puzzles as Record<string, unknown>[];

    // Broken claim pieces must sum to 100 and not be equal fourths.
    expect(() =>
      validateFractionsLessonSpec({
        ...l1,
        puzzles: [{ ...l1Puzzles[1], pieces: [20, 30, 20, 20] }],
      }),
    ).toThrow(/sum to 100/i);
    expect(() =>
      validateFractionsLessonSpec({
        ...l1,
        puzzles: [{ ...l1Puzzles[1], pieces: [25, 25, 25, 25] }],
      }),
    ).toThrow(/unequal pieces/i);

    // Locked cuts must be a strict subset of cutOptions and leave puzzle solvable.
    expect(() =>
      validateFractionsLessonSpec({
        ...l1,
        puzzles: [{ ...l1Puzzles[2], lockedCuts: [9] }],
      }),
    ).toThrow(/must exist in cutOptions/i);
    expect(() =>
      validateFractionsLessonSpec({
        ...l1,
        puzzles: [{ ...l1Puzzles[2], cutOptions: [2, 4, 5], lockedCuts: [] }],
      }),
    ).toThrow(/no unlocked cut option equivalent/i);

    // Order-three correctOrder must be exact strictly increasing permutation of tiles.
    expect(() =>
      validateFractionsLessonSpec({
        ...l1,
        puzzles: [{ ...l1Puzzles[5], correctOrder: ['1/3', '1/5', '1/8'] }],
      }),
    ).toThrow(/strictly increasing from smallest to largest/i);
    expect(() =>
      validateFractionsLessonSpec({
        ...l1,
        puzzles: [{ ...l1Puzzles[5], correctOrder: ['1/8', '1/8', '1/3'] }],
      }),
    ).toThrow(/exact permutation/i);
    expect(() =>
      validateFractionsLessonSpec({
        ...l1,
        puzzles: [
          {
            ...l1Puzzles[5],
            tiles: [
              { id: '1/2', num: 1, den: 2, tone: 'leaf' },
              { id: '2/4', num: 2, den: 4, tone: 'sky' },
              { id: '3/4', num: 3, den: 4, tone: 'amber' },
            ],
            correctOrder: ['1/2', '2/4', '3/4'],
          },
        ],
      }),
    ).toThrow(/strictly increasing/i);

    // Number-line tolerance bounds, sparse endpoints arrays, and targetVal consistency.
    const l2 = createLesson2Raw();
    const l2Puzzles = l2.puzzles as Record<string, unknown>[];
    const sparseEndpoints: unknown[] = [];
    sparseEndpoints[0] = 0;
    sparseEndpoints[2] = 2;
    expect(() =>
      validateFractionsLessonSpec({
        ...l2,
        puzzles: [{ ...l2Puzzles[4], endpoints: sparseEndpoints }],
      }),
    ).toThrow(/endpoints must equal/i);
    expect(() =>
      validateFractionsLessonSpec({
        ...l2,
        puzzles: [{ ...l2Puzzles[0], tolerance: 0 }],
      }),
    ).toThrow(/tolerance/i);
    expect(() =>
      validateFractionsLessonSpec({
        ...l2,
        puzzles: [{ ...l2Puzzles[0], tolerance: 1 }],
      }),
    ).toThrow(/tolerance/i);
    expect(() =>
      validateFractionsLessonSpec({
        ...l2,
        puzzles: [{ ...l2Puzzles[0], targetVal: 0.75 }],
      }),
    ).toThrow(/targetVal/i);

    // Equiv-bar forbidden-thirds requires an unlocked integer multiple strictly > refDen.
    const l3 = createLesson3Raw();
    const l3Puzzles = l3.puzzles as Record<string, unknown>[];
    expect(() =>
      validateFractionsLessonSpec({
        ...l3,
        puzzles: [
          {
            ...l3Puzzles[1],
            refNum: 2,
            refDen: 4,
            cutOptions: [2, 4, 6],
            lockedCuts: [4],
          },
        ],
      }),
    ).toThrow(/integer-multiple cut greater than 4/i);

    // Multi-select must match actual isHalf math and have >= 1 match.
    expect(() =>
      validateFractionsLessonSpec({
        ...l3,
        puzzles: [
          {
            ...l3Puzzles[5],
            options: [
              { id: '1/3', num: 1, den: 3, isHalf: false },
              { id: '3/8', num: 3, den: 8, isHalf: false },
            ],
          },
        ],
      }),
    ).toThrow(/at least one 1\/2 match/i);

    // Learner copy sanity: reject ASCII stand-ins, HTML entities, and smart punctuation.
    expect(() =>
      validateFractionsLessonSpec({ ...l1, title: 'Why Cuts -- Shrink Pieces' }),
    ).toThrow(/ASCII dash or arrow/i);
    expect(() => validateFractionsLessonSpec({ ...l1, title: 'Cuts -> Smaller Pieces' })).toThrow(
      /ASCII dash or arrow/i,
    );
    expect(() => validateFractionsLessonSpec({ ...l1, title: 'Fractions &amp; Cuts' })).toThrow(
      /raw HTML entities/i,
    );
    expect(() => validateFractionsLessonSpec({ ...l1, title: 'Fractions \u2014 Cuts' })).toThrow(
      /plain ASCII punctuation/i,
    );
  });

  it('fails closed in loadFractionsLessonSpec and validates injected loaders', async () => {
    expect(isFractionsSpecId('more-cuts-make-smaller-pieces')).toBe(true);
    expect(isFractionsSpecId('unknown-lesson')).toBe(false);
    expect(isFractionsSpecId('__proto__')).toBe(false);

    for (const badId of [
      undefined,
      '',
      'unknown',
      '../etc/passwd',
      '__proto__',
      'constructor',
      'toString',
    ]) {
      expect(await loadFractionsLessonSpec(badId)).toBeNull();
    }

    // Default loader loads and validates all 4 live Unit 1 and Unit 2 lessons by slug
    // and canonical ID, while unknown/hostile/traversal/prototype IDs fail closed to null.
    const liveL1BySlug = await loadFractionsLessonSpec('more-cuts-make-smaller-pieces');
    expect(liveL1BySlug).not.toBeNull();
    expect(liveL1BySlug).toEqual(validateFractionsLessonSpec(createLesson1Raw()));
    expect(liveL1BySlug?.puzzles).toHaveLength(6);

    const liveL1ByCanonicalId = await loadFractionsLessonSpec(
      'math-s2-09-u1-more-cuts-make-smaller-pieces',
    );
    expect(liveL1ByCanonicalId).toEqual(liveL1BySlug);

    const liveL2BySlug = await loadFractionsLessonSpec('fractions-on-the-number-line');
    expect(liveL2BySlug).not.toBeNull();
    expect(liveL2BySlug).toEqual(validateFractionsLessonSpec(createLesson2Raw()));
    expect(liveL2BySlug?.puzzles).toHaveLength(6);

    const liveL2ByCanonicalId = await loadFractionsLessonSpec(
      'math-s2-09-u1-fractions-on-the-number-line',
    );
    expect(liveL2ByCanonicalId).toEqual(liveL2BySlug);

    const liveL3BySlug = await loadFractionsLessonSpec('same-size-different-cuts');
    expect(liveL3BySlug).not.toBeNull();
    expect(liveL3BySlug).toEqual(validateFractionsLessonSpec(createLesson3Raw()));
    expect(liveL3BySlug?.puzzles).toHaveLength(6);

    const liveL3ByCanonicalId = await loadFractionsLessonSpec(
      'math-s2-09-u2-same-size-different-cuts',
    );
    expect(liveL3ByCanonicalId).toEqual(liveL3BySlug);

    const liveL4BySlug = await loadFractionsLessonSpec('benchmark-comparing');
    expect(liveL4BySlug).not.toBeNull();
    expect(liveL4BySlug).toEqual(validateFractionsLessonSpec(createLesson4Raw()));
    expect(liveL4BySlug?.puzzles).toHaveLength(6);
    expect(liveL4BySlug?.isCourseFinale).toBe(true);

    const liveL4ByCanonicalId = await loadFractionsLessonSpec('math-s2-09-u2-benchmark-comparing');
    expect(liveL4ByCanonicalId).toEqual(liveL4BySlug);

    // Accepts allowlisted slug and canonical lesson ID via injected loader map.
    const loaders = {
      'more-cuts-make-smaller-pieces': async () => ({ default: createLesson1Raw() }),
      'benchmark-comparing': async () => createLesson4Raw(),
    };
    const loadedBySlug = await loadFractionsLessonSpec('more-cuts-make-smaller-pieces', loaders);
    expect(loadedBySlug?.id).toBe('math-s2-09-u1-more-cuts-make-smaller-pieces');

    const loadedByCanonicalId = await loadFractionsLessonSpec(
      'math-s2-09-u2-benchmark-comparing',
      loaders,
    );
    expect(loadedByCanonicalId?.slug).toBe('benchmark-comparing');

    // Unlisted allowlisted ID returns null cleanly.
    expect(await loadFractionsLessonSpec('fractions-on-the-number-line', loaders)).toBeNull();

    // Rejects loader returning a spec whose slug does not match the requested specId.
    const mismatchedLoaders = {
      'more-cuts-make-smaller-pieces': async () => createLesson4Raw(),
    };
    await expect(
      loadFractionsLessonSpec('more-cuts-make-smaller-pieces', mismatchedLoaders),
    ).rejects.toThrow(/does not match requested/i);
  });

  it('collects deterministic SSR KaTeX keys including dynamic Cut-Picker badges with zero raw LaTeX', () => {
    const specs = getAllCanonicalSpecs();
    const l1Map = collectFractionsSpecLatexKeys(specs[0]);
    const l2Map = collectFractionsSpecLatexKeys(specs[1]);
    const l3Map = collectFractionsSpecLatexKeys(specs[2]);
    const l4Map = collectFractionsSpecLatexKeys(specs[3]);

    // Lesson 1 includes unlocked Cut-Picker denominators [2,3,4,5,6,8] badges 0/d..d/d.
    expect(l1Map['0/3']).toBe('\\frac{0}{3}');
    expect(l1Map['1/3']).toBe('\\frac{1}{3}');
    expect(l1Map['3/3']).toBe('\\frac{3}{3}');
    expect(l1Map['8/8']).toBe('\\frac{8}{8}');
    expect(l1Map['1/9']).toBe('\\frac{1}{9}');

    // Lesson 2 includes bare rail integer endpoints and improper targets.
    expect(l2Map['0']).toBe('0');
    expect(l2Map['1']).toBe('1');
    expect(l2Map['2']).toBe('2');
    expect(l2Map['5/4']).toBe('\\frac{5}{4}');
    expect(l2Map['3/2']).toBe('\\frac{3}{2}');

    // Lesson 3 includes 0/12..12/12 for unlocked 12-cut picker, plus static 2/3, 6/8.
    expect(l3Map['0/12']).toBe('\\frac{0}{12}');
    expect(l3Map['8/12']).toBe('\\frac{8}{12}');
    expect(l3Map['12/12']).toBe('\\frac{12}{12}');
    expect(l3Map['6/8']).toBe('\\frac{6}{8}');

    // Lesson 4 includes residual-to-one gap keys, ordering keys, and duel/order worked-example keys.
    expect(l4Map['1/6']).toBe('\\frac{1}{6}');
    expect(l4Map['1/8']).toBe('\\frac{1}{8}');
    expect(l4Map['4/9']).toBe('\\frac{4}{9}');
    expect(l4Map['7/8']).toBe('\\frac{7}{8}');
    expect(l4Map['1/3']).toBe('\\frac{1}{3}');
    expect(l4Map['3/4']).toBe('\\frac{3}{4}');
    expect(l4Map['1/4']).toBe('\\frac{1}{4}');

    // All 10 worked-example dummy fraction keys are collected across the 4 lessons.
    const combinedExampleMap = { ...l1Map, ...l2Map, ...l3Map, ...l4Map };
    for (const key of [
      '0',
      '1',
      '0/4',
      '1/2',
      '1/3',
      '1/4',
      '1/5',
      '1/6',
      '2/4',
      '2/5',
      '2/6',
      '3/4',
      '3/9',
    ]) {
      expect(combinedExampleMap[key], `Missing example KaTeX key ${key}`).toBe(
        formatCanonicalFractionLatex(key),
      );
    }
    expect(l2Map['1/3']).toBe('\\frac{1}{3}');
    expect(l3Map['2/5']).toBe('\\frac{2}{5}');
    expect(l3Map['2/6']).toBe('\\frac{2}{6}');
    expect(l3Map['3/9']).toBe('\\frac{3}{9}');

    // Rejects arbitrary raw LaTeX injection attempts.
    for (const hostile of [
      '\\href{javascript:alert(1)}{x}',
      '\\frac{1}{2}',
      '1/0',
      '25/12',
      '1/13',
      '-1/4',
      '3',
      '',
    ]) {
      expect(() => formatCanonicalFractionLatex(hostile)).toThrow(/Invalid fraction LaTeX key/i);
    }

    expect(formatFractionSpokenLabel('1/2')).toBe('one half');
    expect(formatFractionSpokenLabel('3/2')).toBe('three halves');
    expect(formatFractionSpokenLabel('1/4')).toBe('one fourth');
    expect(formatFractionSpokenLabel('0/8')).toBe('zero eighths');
    expect(formatFractionSpokenLabel('2')).toBe('two');
  });
});

describe('Fractions MVU engine interactions, anti-spoiler invariants, and attempt accounting', () => {
  it('enforces veiled-compare anti-spoiler shutter invariant across pre-commit, Attempt-1 retry, and Attempt-2 reveal', () => {
    const [l1] = getAllCanonicalSpecs();
    let state = initFractions(l1);
    expect(state.phase).toBe('example');
    [state] = updateFractions(state, { type: 'SkipExample' });
    expect(state.phase).toBe('active');

    // Pre-commit: shutters closed, zero segments/cuts exposed.
    const activeVis = getFractionsVisualState(state);
    expect(activeVis.kind).toBe('veiled-compare');
    if (activeVis.kind === 'veiled-compare') {
      expect(activeVis.showSegments).toBe(false);
      expect(activeVis.showCuts).toBe(false);
      expect(activeVis.shutterClosed).toBe(true);
      expect(activeVis.topBar).toBeNull();
      expect(activeVis.botBar).toBeNull();
    }

    // Cannot submit without a choice.
    expect(canSubmitFractionsAnswer(state)).toBe(false);
    const [noopSubmit, noopFx] = updateFractions(state, { type: 'SubmitAnswer' });
    expect(noopSubmit).toBe(state);
    expect(noopFx).toHaveLength(0);

    // Attempt-1 miss: non-spoiling retry keeps shutters closed and blocks AdvancePuzzle.
    [state] = updateFractions(state, { type: 'SelectChoice', value: '1/8' });
    const [afterMiss1, fx1] = updateFractions(state, { type: 'SubmitAnswer' });
    state = afterMiss1;
    expect(fx1).toHaveLength(0);
    expect(state.phase).toBe('feedback');
    expect(state.feedback?.outcome).toBe('retry');
    expect(state.feedback?.isRetry).toBe(true);
    expect(state.feedback?.revealProof).toBe(false);
    expect(state.feedback?.diagnosticCode).toBe('whole-number-bias');
    expect(state.attempts).toHaveLength(0);

    const retryVis = getFractionsVisualState(state);
    if (retryVis.kind === 'veiled-compare') {
      expect(retryVis.showSegments).toBe(false);
      expect(retryVis.showCuts).toBe(false);
      expect(retryVis.shutterClosed).toBe(true);
    }

    // AdvancePuzzle is blocked on Attempt-1 retry (referential no-op).
    const [blockedAdvance] = updateFractions(state, { type: 'AdvancePuzzle' });
    expect(blockedAdvance).toBe(state);

    // RetryPuzzle clears selectedChoice and advances puzzleAttempt to 2.
    [state] = updateFractions(state, { type: 'RetryPuzzle' });
    expect(state.phase).toBe('active');
    expect(state.puzzleAttempt).toBe(2);
    expect(state.selectedChoice).toBeNull();

    // Attempt-2 miss reveals proof and allows BOTH Continue and RetryPuzzle.
    [state] = updateFractions(state, { type: 'SelectChoice', value: 'same' });
    [state] = updateFractions(state, { type: 'SubmitAnswer' });
    expect(state.feedback?.outcome).toBe('reveal-miss');
    expect(state.feedback?.revealProof).toBe(true);
    expect(state.feedback?.allowTryAgainOnReveal).toBe(true);
    expect(state.feedback?.diagnosticCode).toBe('numerator-only-comparison');
    expect(state.attempts).toHaveLength(1);
    expect(state.attempts[0]).toEqual({
      puzzleId: 'L1-P1',
      kind: 'veiled-compare',
      firstTryCorrect: false,
      attemptsOnPuzzle: 2,
      solved: false,
      diagnosticCode: 'numerator-only-comparison',
    });

    const revealVis = getFractionsVisualState(state);
    if (revealVis.kind === 'veiled-compare') {
      expect(revealVis.showSegments).toBe(true);
      expect(revealVis.showCuts).toBe(true);
      expect(revealVis.shutterClosed).toBe(false);
      expect(revealVis.ghostSlice).toEqual({ leftPct: 12.5, widthPct: 12.5 });
    }

    // Optional RetryPuzzle on reveal updates the single attempt record without double-counting!
    [state] = updateFractions(state, { type: 'RetryPuzzle' });
    expect(state.puzzleAttempt).toBe(3);
    [state] = updateFractions(state, { type: 'SelectChoice', value: '1/4' });
    const [afterSolve3, fx3] = updateFractions(state, { type: 'SubmitAnswer' });
    state = afterSolve3;
    expect(fx3).toEqual([{ type: 'TriggerBurstVfx', triggerCount: 1 }]);
    expect(state.attempts).toHaveLength(1);
    expect(state.attempts[0]).toEqual({
      puzzleId: 'L1-P1',
      kind: 'veiled-compare',
      firstTryCorrect: false,
      attemptsOnPuzzle: 3,
      solved: true,
      diagnosticCode: 'whole-number-bias',
    });
  });

  it('reveals broken-claim and tick-mistake binary counterexamples immediately on miss', () => {
    const [l1, l2] = getAllCanonicalSpecs();

    // L1-P2 broken-claim.
    let s1 = advanceToPuzzle(l1, 1);
    expect(getCurrentFractionsPuzzle(s1).kind).toBe('broken-claim');
    [s1] = updateFractions(s1, { type: 'SelectChoice', value: 'yes' });
    [s1] = updateFractions(s1, { type: 'SubmitAnswer' });
    expect(s1.feedback?.outcome).toBe('reveal-miss');
    expect(s1.feedback?.isRetry).toBe(false);
    expect(s1.feedback?.revealProof).toBe(true);
    expect(s1.feedback?.allowTryAgainOnReveal).toBe(true);
    expect(s1.feedback?.diagnosticCode).toBe('unequal-partition');
    const vis1 = getFractionsVisualState(s1);
    expect(vis1.kind === 'broken-claim' && vis1.showReferenceBar && vis1.showStackedLadder).toBe(
      true,
    );

    // L2-P2 tick-mistake.
    let s2 = advanceToPuzzle(l2, 1);
    expect(getCurrentFractionsPuzzle(s2).kind).toBe('tick-mistake');
    const preVis = getFractionsVisualState(s2);
    expect(preVis.kind === 'tick-mistake' && preVis.showProofArcs).toBe(false);
    [s2] = updateFractions(s2, { type: 'SelectChoice', value: 'yes' });
    [s2] = updateFractions(s2, { type: 'SubmitAnswer' });
    expect(s2.feedback?.outcome).toBe('reveal-miss');
    expect(s2.feedback?.revealProof).toBe(true);
    expect(s2.feedback?.diagnosticCode).toBe('endpoint-counting-on-number-line');
    const postVis = getFractionsVisualState(s2);
    if (postVis.kind === 'tick-mistake') {
      expect(postVis.showProofArcs).toBe(true);
      expect(postVis.showTrueFractionMarker).toBe(true);
      expect(postVis.geometry.trueMarkerPct).toBe(25);
      expect(postVis.geometry.hopArcs).toHaveLength(5);
    }
  });

  it('handles mystery-bar (1/3 and equivalent 2/6) and open-constraint (1/4, 1/5) anti-spoiler bounds', () => {
    const [l1] = getAllCanonicalSpecs();

    // L1-P3 mystery-bar: Attempt-1 miss hides target value while showing learner's own fraction,
    // preserves workspace across retry, reveals target on Attempt-2 with post-reveal copy, and accepts 2/6.
    let s3 = advanceToPuzzle(l1, 2);
    const pre3 = getFractionsVisualState(s3);
    expect(
      pre3.kind === 'mystery-bar' &&
        !pre3.showAlignmentGuide &&
        !pre3.revealTargetValue &&
        !pre3.showUserBadge,
    ).toBe(true);
    [s3] = updateFractions(s3, { type: 'SelectCut', cuts: 4 });
    [s3] = updateFractions(s3, { type: 'ToggleSegment', segmentIndex: 0 });
    expect(s3.shaded).toBe(1);
    [s3] = updateFractions(s3, { type: 'SubmitAnswer' });
    expect(s3.feedback?.outcome).toBe('retry');
    const missVis3 = getFractionsVisualState(s3);
    if (missVis3.kind === 'mystery-bar') {
      expect(missVis3.revealTargetValue).toBe(false);
      expect(missVis3.showUserBadge).toBe(true);
      expect(missVis3.gapDirection).toBe('short');
      expect(missVis3.gapBracket).not.toBeNull();
    }
    let s3Reveal = s3;
    [s3Reveal] = updateFractions(s3Reveal, { type: 'RetryPuzzle' });
    [s3Reveal] = updateFractions(s3Reveal, { type: 'SubmitAnswer' });
    expect(s3Reveal.feedback?.outcome).toBe('reveal-miss');
    expect(s3Reveal.feedback?.title).toBe('Target revealed: 1/3.');
    expect(s3Reveal.feedback?.body).not.toMatch(/adjust your cuts/i);
    const missVis3Reveal = getFractionsVisualState(s3Reveal);
    if (missVis3Reveal.kind === 'mystery-bar') {
      expect(missVis3Reveal.revealTargetValue).toBe(true);
      expect(missVis3Reveal.showUserBadge).toBe(true);
    }
    [s3] = updateFractions(s3, { type: 'RetryPuzzle' });
    expect(s3.cuts).toBe(4);
    expect(s3.shaded).toBe(1);
    [s3] = updateFractions(s3, { type: 'SelectCut', cuts: 6 });
    [s3] = updateFractions(s3, { type: 'SetShadedCount', shaded: 2 });
    [s3] = updateFractions(s3, { type: 'SubmitAnswer' });
    expect(s3.feedback?.outcome).toBe('correct');
    expect(s3.feedback?.body).toContain('2/6');

    // L1-P4 open-constraint: 1/3 guide shown ONLY when cuts <= 3 on Attempt-1; 1/6 hidden until Solve/Attempt-2+.
    let s4 = advanceToPuzzle(l1, 3);
    const pre4 = getFractionsVisualState(s4);
    expect(pre4.kind === 'open-constraint' && !pre4.showAlignmentGuide).toBe(true);

    // Attempt-1 miss with cuts = 3 (too-big): shows 1/3 guide, hides 1/6 bar.
    [s4] = updateFractions(s4, { type: 'SelectCut', cuts: 3 });
    [s4] = updateFractions(s4, { type: 'SetShadedCount', shaded: 1 });
    [s4] = updateFractions(s4, { type: 'SubmitAnswer' });
    const missTooBig = getFractionsVisualState(s4);
    if (missTooBig.kind === 'open-constraint') {
      expect(missTooBig.showUpperBoundGuide).toBe(true);
      expect(missTooBig.showLowerBoundBar).toBe(false);
      expect(missTooBig.showLowerBoundGuide).toBe(false);
    }

    // Fresh Attempt-1 miss with cuts = 6 (too-small): hides BOTH 1/3 guide and 1/6 bar.
    let s4Small = advanceToPuzzle(l1, 3);
    [s4Small] = updateFractions(s4Small, { type: 'SelectCut', cuts: 6 });
    [s4Small] = updateFractions(s4Small, { type: 'SetShadedCount', shaded: 1 });
    [s4Small] = updateFractions(s4Small, { type: 'SubmitAnswer' });
    const missSmall1 = getFractionsVisualState(s4Small);
    if (missSmall1.kind === 'open-constraint') {
      expect(missSmall1.showUpperBoundGuide).toBe(false);
      expect(missSmall1.showLowerBoundBar).toBe(false);
      expect(missSmall1.showLowerBoundGuide).toBe(false);
    }

    // Attempt-2 miss reveals 1/6 bar and guide.
    [s4Small] = updateFractions(s4Small, { type: 'RetryPuzzle' });
    [s4Small] = updateFractions(s4Small, { type: 'SubmitAnswer' });
    const missSmall2 = getFractionsVisualState(s4Small);
    if (missSmall2.kind === 'open-constraint') {
      expect(missSmall2.showLowerBoundBar).toBe(true);
      expect(missSmall2.showLowerBoundGuide).toBe(true);
    }

    // Accepts 1/5 on solve.
    [s4] = updateFractions(s4, { type: 'RetryPuzzle' });
    [s4] = updateFractions(s4, { type: 'SelectCut', cuts: 5 });
    [s4] = updateFractions(s4, { type: 'SubmitAnswer' });
    expect(s4.feedback?.outcome).toBe('correct');
    expect(s4.feedback?.body).toContain('1/5');
  });

  it('enforces bare number-line zero ghost pin, keyboard steps, Attempt-1 spatial cues, and 0..2 crossing', () => {
    const [, l2] = getAllCanonicalSpecs();
    let s = initFractions(l2);
    expect(s.phase).toBe('example');
    [s] = updateFractions(s, { type: 'SkipExample' });

    // Initial state: zero ghost pin, zero proof arcs, zero target ticks.
    const pre = getFractionsVisualState(s);
    if (pre.kind === 'number-line') {
      expect(pre.pinPlaced).toBe(false);
      expect(pre.showProofArcs).toBe(false);
      expect(pre.showTargetTick).toBe(false);
      expect(pre.geometry.pinPct).toBeNull();
      expect(pre.geometry.proofTicks).toHaveLength(0);
      expect(pre.geometry.hopArcs).toHaveLength(0);
    }

    // Keyboard steps start at 0 with 0.05 standard and 0.01 fine steps.
    [s] = updateFractions(s, { type: 'StepNumberLine', direction: 'right' });
    expect(s.pinPlaced).toBe(true);
    expect(s.pinValue).toBe(0.05);
    [s] = updateFractions(s, { type: 'StepNumberLine', direction: 'right', fine: true });
    expect(s.pinValue).toBe(0.06);
    [s] = updateFractions(s, { type: 'StepNumberLine', direction: 'end' });
    expect(s.pinValue).toBe(1);
    [s] = updateFractions(s, { type: 'StepNumberLine', direction: 'home' });
    expect(s.pinValue).toBe(0);

    // Attempt-1 miss on half-warmup (0.40 -> general estimation error => null diagnostic, uneven span only!).
    [s] = updateFractions(s, { type: 'SetNumberLinePos', value: 0.4 });
    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    expect(s.feedback?.outcome).toBe('retry');
    expect(s.feedback?.diagnosticCode).toBeNull();
    const missHalf = getFractionsVisualState(s);
    if (missHalf.kind === 'number-line') {
      expect(missHalf.showProofArcs).toBe(false);
      expect(missHalf.showTargetTick).toBe(false);
      expect(missHalf.geometry.attempt1Landmark).toEqual({
        kind: 'span-highlight',
        leftPct: 0,
        widthPct: 40,
        label: null,
        labelPct: null,
      });
    }

    // Jump to L2-P5 (5/4 on 0..2): stopping at 0.8 triggers endpoint-counting diagnostic & [0,1] cue.
    let s5 = advanceToPuzzle(l2, 4);
    [s5] = updateFractions(s5, { type: 'SetNumberLinePos', value: 0.8 });
    [s5] = updateFractions(s5, { type: 'SubmitAnswer' });
    expect(s5.feedback?.diagnosticCode).toBe('endpoint-counting-on-number-line');
    const miss5 = getFractionsVisualState(s5);
    if (miss5.kind === 'number-line') {
      expect(miss5.geometry.attempt1Landmark).toEqual({
        kind: 'span-highlight',
        leftPct: 0,
        widthPct: 50,
        label: '4/4 = 1',
        labelPct: 25,
      });
    }
    [s5] = updateFractions(s5, { type: 'RetryPuzzle' });
    [s5] = updateFractions(s5, { type: 'SetNumberLinePos', value: 1.25 });
    [s5] = updateFractions(s5, { type: 'SubmitAnswer' });
    expect(s5.feedback?.outcome).toBe('correct');
    const hit5 = getFractionsVisualState(s5);
    if (hit5.kind === 'number-line') {
      expect(hit5.showProofArcs).toBe(true);
      expect(hit5.geometry.hopArcs).toHaveLength(5);
      expect(hit5.geometry.hopArcs[4].tone).toBe('sky');
    }
  });

  it('rejects locked denominators, merges simplification odd seams, and enforces multi-select / duel / order proofs', () => {
    const [, , l3, l4] = getAllCanonicalSpecs();

    // L3-P2 forbidden-thirds: SelectCut(3) is referential no-op; showLockLine stays false
    // pre-commit and on Attempt-1 / Attempt-2 misses, turning true only on integer-multiple solve.
    let s32 = advanceToPuzzle(l3, 1);
    const vis32Pre = getFractionsVisualState(s32);
    expect(
      vis32Pre.kind === 'equiv-bar' && !vis32Pre.showAlignmentGuide && !vis32Pre.showLockLine,
    ).toBe(true);
    const [lockedNoop] = updateFractions(s32, { type: 'SelectCut', cuts: 3 });
    expect(lockedNoop).toBe(s32);

    // Attempt-1 miss slides bars with gap bracket while keeping showLockLine strictly false.
    [s32] = updateFractions(s32, { type: 'SelectCut', cuts: 6 });
    [s32] = updateFractions(s32, { type: 'SetShadedCount', shaded: 3 });
    [s32] = updateFractions(s32, { type: 'SubmitAnswer' });
    const vis32Miss1 = getFractionsVisualState(s32);
    if (vis32Miss1.kind === 'equiv-bar') {
      expect(vis32Miss1.showAlignmentGuide).toBe(true);
      expect(vis32Miss1.showLockLine).toBe(false);
      expect(vis32Miss1.gapBracket).not.toBeNull();
    }

    // Attempt-2 miss auto-reveals canonical 4/6 proof bar with lock line and top-bar dashed split cuts.
    [s32] = updateFractions(s32, { type: 'RetryPuzzle' });
    [s32] = updateFractions(s32, { type: 'SubmitAnswer' });
    expect(s32.feedback?.outcome).toBe('reveal-miss');
    expect(s32.feedback?.title).toBe('Here is one equal match: 4/6.');
    expect(s32.feedback?.body).not.toMatch(/try cutting|try a cut/i);
    const vis32Miss2 = getFractionsVisualState(s32);
    if (vis32Miss2.kind === 'equiv-bar') {
      expect(vis32Miss2.revealProof).toBe(true);
      expect(vis32Miss2.showLockLine).toBe(true);
      expect(vis32Miss2.showAlignmentGuide).toBe(true);
      expect(vis32Miss2.gapBracket).toBeNull();
      expect(vis32Miss2.userBar.cuts).toBe(6);
      expect(vis32Miss2.userBar.shaded).toBe(4);
      expect(vis32Miss2.refBar.overlaySeamsPct).toEqual([16.6667, 50, 83.3333]);
      expect(vis32Miss2.userBar.overlaySeamsPct).toEqual([]);
    }

    // Solve with 8/12 (mult = 4) lights showLockLine and projects 9 dashed split cuts onto top reference bar.
    [s32] = updateFractions(s32, { type: 'RetryPuzzle' });
    [s32] = updateFractions(s32, { type: 'SelectCut', cuts: 12 });
    [s32] = updateFractions(s32, { type: 'SetShadedCount', shaded: 8 });
    [s32] = updateFractions(s32, { type: 'SubmitAnswer' });
    expect(s32.feedback?.outcome).toBe('correct');
    expect(s32.feedback?.body).toContain('4 pieces gives 8/12');
    const vis32Hit = getFractionsVisualState(s32);
    expect(vis32Hit.kind === 'equiv-bar' && vis32Hit.showLockLine).toBe(true);
    if (vis32Hit.kind === 'equiv-bar') {
      expect(vis32Hit.refBar.overlaySeamsPct).toHaveLength(9);
      expect(vis32Hit.userBar.overlaySeamsPct).toEqual([]);
    }

    // Verify canonical proof targets and split overlay helper across all 5 equiv-bar puzzles.
    expect(computeRefSplitOverlayFractions(2, 4)).toEqual([0.25, 0.75]);
    expect(computeRefSplitOverlayFractions(3, 6)).toEqual([1 / 6, 3 / 6, 5 / 6]);
    expect(computeRefSplitOverlayFractions(3, 9)).toHaveLength(6);
    expect(computeRefSplitOverlayFractions(8, 4)).toEqual([]);
    expect(getCanonicalEquivProof(l3.puzzles[0] as never)).toEqual({ cuts: 4, shaded: 2 });
    expect(getCanonicalEquivProof(l3.puzzles[1] as never)).toEqual({ cuts: 6, shaded: 4 });
    expect(getCanonicalEquivProof(l3.puzzles[2] as never)).toEqual({ cuts: 6, shaded: 2 });
    expect(getCanonicalEquivProof(l3.puzzles[3] as never)).toEqual({ cuts: 4, shaded: 3 });
    expect(getCanonicalEquivProof(l3.puzzles[4] as never)).toEqual({ cuts: 3, shaded: 2 });

    // Engine guard rejects non-integer-multiple cuts even on a synthetic unreduced equiv-bar spec.
    const unreducedSpec = validateFractionsLessonSpec({
      ...createLesson3Raw(),
      puzzles: [
        {
          ...(createLesson3Raw().puzzles as Record<string, unknown>[])[1],
          refNum: 2,
          refDen: 4,
          cutOptions: [2, 4, 6, 8],
          lockedCuts: [4],
        },
      ],
    });
    let sUnreduced = initFractions(unreducedSpec);
    [sUnreduced] = updateFractions(sUnreduced, { type: 'SkipExample' });
    [sUnreduced] = updateFractions(sUnreduced, { type: 'SelectCut', cuts: 6 });
    [sUnreduced] = updateFractions(sUnreduced, { type: 'SetShadedCount', shaded: 3 });
    [sUnreduced] = updateFractions(sUnreduced, { type: 'SubmitAnswer' });
    expect(sUnreduced.feedback?.outcome).toBe('retry');
    [sUnreduced] = updateFractions(sUnreduced, { type: 'RetryPuzzle' });
    [sUnreduced] = updateFractions(sUnreduced, { type: 'SelectCut', cuts: 8 });
    [sUnreduced] = updateFractions(sUnreduced, { type: 'SetShadedCount', shaded: 4 });
    [sUnreduced] = updateFractions(sUnreduced, { type: 'SubmitAnswer' });
    expect(sUnreduced.feedback?.outcome).toBe('correct');
    expect(sUnreduced.feedback?.body).toContain('2 pieces gives 4/8');

    // L3-P4 simplify-eighths: locked 8 rejected; Attempt-2 auto-reveal merges odd seams and shows 3/4.
    let s34 = advanceToPuzzle(l3, 3);
    expect(updateFractions(s34, { type: 'SelectCut', cuts: 8 })[0]).toBe(s34);
    [s34] = updateFractions(s34, { type: 'SelectCut', cuts: 5 });
    [s34] = updateFractions(s34, { type: 'SetShadedCount', shaded: 2 });
    [s34] = updateFractions(s34, { type: 'SubmitAnswer' });
    expect(s34.feedback?.outcome).toBe('retry');
    [s34] = updateFractions(s34, { type: 'RetryPuzzle' });
    [s34] = updateFractions(s34, { type: 'SubmitAnswer' });
    expect(s34.feedback?.outcome).toBe('reveal-miss');
    expect(s34.feedback?.title).toBe('Here is the simplified match: 3/4.');
    const vis34Reveal = getFractionsVisualState(s34);
    if (vis34Reveal.kind === 'equiv-bar') {
      expect(vis34Reveal.showLockLine).toBe(true);
      expect(vis34Reveal.mergeOddRefSeams).toBe(true);
      expect(vis34Reveal.gapBracket).toBeNull();
      expect(vis34Reveal.userBar.cuts).toBe(4);
      expect(vis34Reveal.userBar.shaded).toBe(3);
      expect(vis34Reveal.refBar.overlaySeamsPct).toEqual([]);
      const oddSeams = vis34Reveal.refBar.seams.filter((seam) => seam.index % 2 === 1);
      expect(oddSeams).toHaveLength(4);
      expect(oddSeams.every((seam) => seam.merging && seam.finalOpacity === 0)).toBe(true);
    }

    // Solve with 3/4 merges odd seams to finalOpacity 0.
    [s34] = updateFractions(s34, { type: 'RetryPuzzle' });
    [s34] = updateFractions(s34, { type: 'SelectCut', cuts: 4 });
    [s34] = updateFractions(s34, { type: 'SetShadedCount', shaded: 3 });
    [s34] = updateFractions(s34, { type: 'SubmitAnswer' });
    const vis34 = getFractionsVisualState(s34);
    if (vis34.kind === 'equiv-bar') {
      expect(vis34.mergeOddRefSeams).toBe(true);
      const oddSeams = vis34.refBar.seams.filter((seam) => seam.index % 2 === 1);
      expect(oddSeams).toHaveLength(4);
      expect(oddSeams.every((seam) => seam.merging && seam.finalOpacity === 0)).toBe(true);
    }

    // L3-P6 multi-select-equiv: proof bars stay hidden pre-commit & Attempt-1 retry; reveal on Solve.
    let s36 = advanceToPuzzle(l3, 5);
    expect(getFractionsVisualState(s36).kind === 'multi-select-equiv').toBe(true);
    [s36] = updateFractions(s36, { type: 'ToggleMultiSelect', id: '2/4' });
    [s36] = updateFractions(s36, { type: 'SubmitAnswer' });
    expect(s36.feedback?.outcome).toBe('retry');
    expect(s36.feedback?.title).toBe('Keep looking.');
    const vis36Retry = getFractionsVisualState(s36);
    expect(vis36Retry.kind === 'multi-select-equiv' && vis36Retry.showProofBars).toBe(false);

    [s36] = updateFractions(s36, { type: 'RetryPuzzle' });
    [s36] = updateFractions(s36, { type: 'ToggleMultiSelect', id: '4/8' });
    [s36] = updateFractions(s36, { type: 'ToggleMultiSelect', id: '3/6' });
    [s36] = updateFractions(s36, { type: 'SubmitAnswer' });
    const vis36Hit = getFractionsVisualState(s36);
    if (vis36Hit.kind === 'multi-select-equiv') {
      expect(vis36Hit.showProofBars).toBe(true);
      expect(vis36Hit.proof?.rows.find((r) => r.id === '3/8')?.shortfallRangePct).toEqual([
        37.5, 50,
      ]);
    }

    // L4-P4 residual-to-one duel-compare: bars hidden pre-commit & retry; gap labels revealed on solve.
    let s44 = advanceToPuzzle(l4, 3);
    const vis44Pre = getFractionsVisualState(s44);
    expect(vis44Pre.kind === 'duel-compare' && vis44Pre.showProofBars).toBe(false);
    [s44] = updateFractions(s44, { type: 'SelectChoice', value: '7/8' });
    [s44] = updateFractions(s44, { type: 'SubmitAnswer' });
    const vis44Hit = getFractionsVisualState(s44);
    if (vis44Hit.kind === 'duel-compare') {
      expect(vis44Hit.showProofBars).toBe(true);
      expect(vis44Hit.proof?.leftResidualLabel).toBe('1/6 left');
      expect(vis44Hit.proof?.rightResidualLabel).toBe('1/8 left');
    }

    // L4-P6 order-three: tile place, swap, remove, non-spoiling retry, and staircase proof.
    let s46 = advanceToPuzzle(l4, 5);
    [s46] = updateFractions(s46, { type: 'PlaceOrderTile', tileId: '1/2' });
    [s46] = updateFractions(s46, { type: 'PlaceOrderTile', tileId: '4/9' });
    [s46] = updateFractions(s46, { type: 'PlaceOrderTile', tileId: '7/8' });
    expect(s46.orderSlots).toEqual(['1/2', '4/9', '7/8']);

    // Attempt-1 miss classifies numerator-only-comparison (1 < 4 < 7) and hides proof bars.
    [s46] = updateFractions(s46, { type: 'SubmitAnswer' });
    expect(s46.feedback?.outcome).toBe('retry');
    expect(s46.feedback?.diagnosticCode).toBe('numerator-only-comparison');
    const vis46Retry = getFractionsVisualState(s46);
    expect(vis46Retry.kind === 'order-three' && vis46Retry.showProofBars).toBe(false);

    // Swap slots 0 and 1 via PlaceOrderTile and remove/re-place via RemoveOrderSlot.
    [s46] = updateFractions(s46, { type: 'RetryPuzzle' });
    [s46] = updateFractions(s46, { type: 'PlaceOrderTile', tileId: '4/9', slotIndex: 0 });
    expect(s46.orderSlots).toEqual(['4/9', '1/2', '7/8']);
    [s46] = updateFractions(s46, { type: 'RemoveOrderSlot', slotIndex: 2 });
    expect(s46.orderSlots).toEqual(['4/9', '1/2', null]);
    [s46] = updateFractions(s46, { type: 'PlaceOrderTile', tileId: '7/8' });
    [s46] = updateFractions(s46, { type: 'SubmitAnswer' });
    expect(s46.feedback?.outcome).toBe('correct');
    const vis46Hit = getFractionsVisualState(s46);
    if (vis46Hit.kind === 'order-three') {
      expect(vis46Hit.showProofBars).toBe(true);
      expect(vis46Hit.proof?.rows.every((row) => !row.isOutOfOrder)).toBe(true);
    }
  });

  it('preserves referential no-ops, prevents ResetPuzzle score cheating, and computes honest 3-tier completion', () => {
    const [l1, , , l4] = getAllCanonicalSpecs();
    let s = initFractions(l1);
    [s] = updateFractions(s, { type: 'SkipExample' });

    // Invalid/redundant messages return identical state reference.
    expect(updateFractions(s, { type: 'SelectChoice', value: 'nonexistent' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'SelectCut', cuts: 4 })[0]).toBe(s);
    expect(updateFractions(s, { type: 'ToggleSegment', segmentIndex: 0 })[0]).toBe(s);
    expect(updateFractions(s, { type: 'SetShadedCount', shaded: 1 })[0]).toBe(s);
    expect(updateFractions(s, { type: 'SetNumberLinePos', value: 0.5 })[0]).toBe(s);
    expect(updateFractions(s, { type: 'StepNumberLine', direction: 'right' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'ToggleMultiSelect', id: '2/4' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'PlaceOrderTile', tileId: '1/3' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'RemoveOrderSlot', slotIndex: 0 })[0]).toBe(s);
    expect(updateFractions(s, { type: 'ResetPuzzle' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'RetryPuzzle' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'AdvancePuzzle' })[0]).toBe(s);

    // ResetPuzzle clears workspace without wiping Attempt-1 miss history.
    [s] = updateFractions(s, { type: 'SelectChoice', value: '1/8' });
    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    [s] = updateFractions(s, { type: 'RetryPuzzle' });
    [s] = updateFractions(s, { type: 'SelectChoice', value: '1/4' });
    [s] = updateFractions(s, { type: 'ResetPuzzle' });
    expect(s.selectedChoice).toBeNull();
    expect(s.puzzleAttempt).toBe(2);
    expect(s.currentPuzzleFirstTryCorrect).toBe(false);

    // RestartLesson increments sessionNumber cleanly.
    const [restarted] = updateFractions(s, { type: 'RestartLesson' });
    expect(restarted.sessionNumber).toBe(2);
    expect(restarted.puzzleIndex).toBe(0);
    expect(restarted.attempts).toHaveLength(0);

    // Completion tier thresholds & standard practice mode without raw scores.
    const makeAttempts = (firstTryCount: number): readonly FractionsAttemptRecord[] =>
      Array.from({ length: 6 }, (_, i) => ({
        puzzleId: `P-${i + 1}`,
        kind: 'veiled-compare',
        firstTryCorrect: i < firstTryCount,
        attemptsOnPuzzle: i < firstTryCount ? 1 : 2,
        solved: true,
        diagnosticCode: null,
      }));

    expect(computeFractionsCompletionTier(makeAttempts(6), 6)).toBe('strong');
    expect(computeFractionsCompletionTier(makeAttempts(5), 6)).toBe('strong');
    expect(computeFractionsCompletionTier(makeAttempts(4), 6)).toBe('growing');
    expect(computeFractionsCompletionTier(makeAttempts(3), 6)).toBe('growing');
    expect(computeFractionsCompletionTier(makeAttempts(2), 6)).toBe('tricky');
    expect(computeFractionsCompletionTier(makeAttempts(0), 6)).toBe('tricky');

    // Single-lesson default omits course-complete celebration until prior course lessons are verified.
    const finaleDefaultStrong = summarizeFractionsCompletion(l4, makeAttempts(6));
    expect(finaleDefaultStrong.tier).toBe('strong');
    expect(finaleDefaultStrong.title).toBe('Nice work!');
    expect(finaleDefaultStrong.kicker).toBeNull();
    expect(finaleDefaultStrong.practiceMode).toBe(FRACTIONS_PRACTICE_MODE);
    expect(finaleDefaultStrong.body).not.toMatch(/\d+\/\d+\s*correct|%/i);

    const finaleDefaultGrowing = summarizeFractionsCompletion(l4, makeAttempts(3));
    expect(finaleDefaultGrowing.tier).toBe('growing');
    expect(finaleDefaultGrowing.title).toBe('Good practice!');
    expect(finaleDefaultGrowing.kicker).toBeNull();

    const finaleVerifiedStrong = summarizeFractionsCompletion(l4, makeAttempts(6), {
      priorCourseLessonsCompleted: true,
    });
    expect(finaleVerifiedStrong.tier).toBe('strong');
    expect(finaleVerifiedStrong.title).toBe('Stage 2 Fractions complete!');
    expect(finaleVerifiedStrong.kicker).toBe('All 4 Lessons Finished');

    const finaleVerifiedGrowing = summarizeFractionsCompletion(l4, makeAttempts(3), {
      priorCourseLessonsCompleted: true,
    });
    expect(finaleVerifiedGrowing.tier).toBe('growing');
    expect(finaleVerifiedGrowing.title).toBe('Good practice!');
    expect(finaleVerifiedGrowing.kicker).toBe('All 4 Lessons Finished');

    const finaleVerifiedTricky = summarizeFractionsCompletion(l4, makeAttempts(0), {
      priorCourseLessonsCompleted: true,
    });
    expect(finaleVerifiedTricky.tier).toBe('tricky');
    expect(finaleVerifiedTricky.kicker).toBeNull();

    // Verify all 4 canonical specs contain zero decimal 2.5 leaks and zero gamified slang.
    for (const spec of getAllCanonicalSpecs()) {
      const serialized = JSON.stringify(spec);
      expect(serialized, spec.slug).not.toContain('2.5');
      expect(serialized, spec.slug).not.toContain('Boss cleared');
    }

    // Verify all attempt record keys are strictly non-PII.
    for (const record of makeAttempts(4)) {
      for (const key of Object.keys(record)) {
        expect(ALLOWED_ATTEMPT_KEYS.has(key as keyof FractionsAttemptRecord)).toBe(true);
      }
    }

    // Verify pure diagnostic classifier returns null on correct answers, classifies
    // endpoint-counting-on-number-line across Lesson 2 number-line modes, and validates geometry.
    expect(
      classifyFractionsAttempt({
        puzzle: l1.puzzles[0],
        isCorrect: true,
        selectedChoice: '1/4',
        cuts: 2,
        shaded: 0,
        pinValue: 0,
        selectedMultiIds: [],
        orderSlots: [null, null, null],
      }),
    ).toBeNull();

    const l2Spec = getAllCanonicalSpecs()[1];
    expect(
      classifyFractionsAttempt({
        puzzle: l2Spec.puzzles[1],
        isCorrect: false,
        selectedChoice: 'yes',
        cuts: 2,
        shaded: 0,
        pinValue: 0,
        selectedMultiIds: [],
        orderSlots: [null, null, null],
      }),
    ).toBe('endpoint-counting-on-number-line');
    expect(
      classifyFractionsAttempt({
        puzzle: l2Spec.puzzles[2],
        isCorrect: false,
        selectedChoice: null,
        cuts: 2,
        shaded: 0,
        pinValue: 0.4,
        selectedMultiIds: [],
        orderSlots: [null, null, null],
      }),
    ).toBe('endpoint-counting-on-number-line');
    expect(
      classifyFractionsAttempt({
        puzzle: l2Spec.puzzles[3],
        isCorrect: false,
        selectedChoice: null,
        cuts: 2,
        shaded: 0,
        pinValue: 0.65,
        selectedMultiIds: [],
        orderSlots: [null, null, null],
      }),
    ).toBe('endpoint-counting-on-number-line');
    expect(
      classifyFractionsAttempt({
        puzzle: l2Spec.puzzles[5],
        isCorrect: false,
        selectedChoice: null,
        cuts: 2,
        shaded: 0,
        pinValue: 0.9,
        selectedMultiIds: [],
        orderSlots: [null, null, null],
      }),
    ).toBe('endpoint-counting-on-number-line');

    expect(
      verifyEqualBarGeometry(
        computeEqualBarGeometry({ cuts: 8, shaded: 6, tone: 'leaf', mergeOddSeams: true }),
      ).valid,
    ).toBe(true);
    expect(verifyBrokenClaimGeometry(computeBrokenClaimGeometry([14, 34, 20, 32])).valid).toBe(
      true,
    );
    expect(verifyGapBracketGeometry(computeGapBracketGeometry(25, 33.3333)).valid).toBe(true);
    expect(
      verifyTickMistakeGeometry(
        computeTickMistakeGeometry(getAllCanonicalSpecs()[1].puzzles[1] as never, true),
      ).valid,
    ).toBe(true);
    expect(
      verifyMultiSelectProofGeometry(
        computeMultiSelectProofGeometry(getAllCanonicalSpecs()[2].puzzles[5] as never),
      ).valid,
    ).toBe(true);
    expect(verifyDuelProofGeometry(computeDuelProofGeometry(l4.puzzles[3] as never)).valid).toBe(
      true,
    );
    expect(
      verifyOrderThreeProofGeometry(
        computeOrderThreeProofGeometry(l4.puzzles[5] as never, ['4/9', '1/2', '7/8']),
      ).valid,
    ).toBe(true);
    expect(
      verifyNumberLineGeometry(
        computeNumberLineGeometry({
          puzzle: getAllCanonicalSpecs()[1].puzzles[4] as never,
          pinPlaced: true,
          pinValue: 1.25,
          isCorrect: true,
          isRetryMiss: false,
          revealProof: true,
          missDetail: null,
        }),
      ).valid,
    ).toBe(true);

    // Explicitly check all 4 spec IDs are registered.
    const expectedIds: readonly FractionsSpecId[] = [
      'more-cuts-make-smaller-pieces',
      'fractions-on-the-number-line',
      'same-size-different-cuts',
      'benchmark-comparing',
    ];
    for (const id of expectedIds) {
      expect(isFractionsSpecId(id)).toBe(true);
    }
  });

  it('manages 2-step in-stage examples, auto-skip on repeat formats and repeat sessions, mid-puzzle input preservation, and verbatim copy across all 10 formats', () => {
    const [l1, l2, l3, l4] = getAllCanonicalSpecs();

    // Verify all 10 formats expose exact founder-approved example copy.
    const expectedCopyByKind: Readonly<
      Record<
        FractionsPuzzleKind,
        {
          readonly step1Caption: string;
          readonly step1CtaLabel: string;
          readonly step2Caption: string;
        }
      >
    > = {
      'veiled-compare': {
        step1Caption: '1/2 vs 1/6: more cuts make each piece smaller.',
        step1CtaLabel: 'Reveal Both Bars',
        step2Caption: '1/2 is wider than 1/6 because 2 cuts are larger than 6 cuts.',
      },
      'broken-claim': {
        step1Caption: 'Check whether all 3 pieces are the exact same size.',
        step1CtaLabel: 'Compare to Equal Thirds',
        step2Caption: 'Unequal pieces do not make thirds, even with 3 pieces.',
      },
      'mystery-bar': {
        step1Caption: 'Pick a cut size below, then tap pieces to match the top bar.',
        step1CtaLabel: 'Shade 2 Fourths',
        step2Caption: '2/4 matches the hidden 1/2 bar edge to edge.',
      },
      'open-constraint': {
        step1Caption: 'Pick a cut size and shade 1 piece between 1/5 and 1/2.',
        step1CtaLabel: 'Try 1 Third',
        step2Caption: '1/3 sits neatly between 1/5 and 1/2.',
      },
      'tick-mistake': {
        step1Caption: 'Count the equal spaces between 0 and 1, not the tick marks.',
        step1CtaLabel: 'Count the Equal Spaces',
        step2Caption: '2 marks create 3 equal spaces, so the first mark is 1/3.',
      },
      'number-line': {
        step1Caption: 'Tap or drag along the line to mark 1 of 3 equal jumps.',
        step1CtaLabel: 'Place 1/3 on the Line',
        step2Caption: 'Three equal jumps from 0 to 1 land 1/3 on the first jump.',
      },
      'equiv-bar': {
        step1Caption: 'Pick a cut size below to split the bar into 4ths.',
        step1CtaLabel: 'Shade 2 Fourths',
        step2Caption: '2 fourths reach the exact same edge as 1/2.',
      },
      'multi-select-equiv': {
        step1Caption: 'Tap every fraction card that covers the same length as 1/3.',
        step1CtaLabel: 'Compare All Bars',
        step2Caption: '2/6 and 3/9 line up with 1/3, while 2/5 is longer.',
      },
      'duel-compare': {
        step1Caption: 'Compare each fraction to the 1/2 landmark first.',
        step1CtaLabel: 'Reveal Both Bars',
        step2Caption: '1/3 is less than 1/2 and 3/4 is greater than 1/2, so 3/4 is larger.',
      },
      'order-three': {
        step1Caption: 'Place the three fraction tiles from smallest to largest.',
        step1CtaLabel: 'Check Bar Lengths',
        step2Caption: 'From smallest to largest: 1/6, then 1/4, then 1/2.',
      },
    };
    for (const [kind, expected] of Object.entries(expectedCopyByKind)) {
      expect(getFractionsExampleCopy(kind as FractionsPuzzleKind)).toEqual(expected);
    }

    // Session 1 starts in first-visit example Step 1 with empty seenExampleKinds.
    let s = initFractions(l1);
    expect(s.phase).toBe('example');
    expect(s.exampleOrigin).toBe('first-visit');
    expect(s.exampleStep).toBe(1);
    expect(s.seenExampleKinds).toEqual([]);
    expect(canSubmitFractionsAnswer(s)).toBe(false);

    // Interactive puzzle actions and StepBackExample on step 1 are referential no-ops in example phase.
    expect(updateFractions(s, { type: 'SelectChoice', value: '1/4' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'SubmitAnswer' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'StepBackExample' })[0]).toBe(s);
    expect(updateFractions(s, { type: 'OpenExample' })[0]).toBe(s);

    // Step 1 -> Step 2 -> Step Back -> Step 2 -> Start Practice.
    [s] = updateFractions(s, { type: 'AdvanceExampleStep' });
    expect(s.phase).toBe('example');
    expect(s.exampleStep).toBe(2);
    expect(s.seenExampleKinds).toEqual([]);

    [s] = updateFractions(s, { type: 'StepBackExample' });
    expect(s.phase).toBe('example');
    expect(s.exampleStep).toBe(1);

    [s] = updateFractions(s, { type: 'AdvanceExampleStep' });
    [s] = updateFractions(s, { type: 'AdvanceExampleStep' });
    expect(s.phase).toBe('active');
    expect(s.seenExampleKinds).toEqual(['veiled-compare']);

    // Mid-puzzle OpenExample -> CloseExample preserves active puzzle selection and feedback.
    [s] = updateFractions(s, { type: 'SelectChoice', value: '1/8' });
    [s] = updateFractions(s, { type: 'OpenExample' });
    expect(s.phase).toBe('example');
    expect(s.exampleOrigin).toBe('mid-puzzle');
    expect(s.exampleStep).toBe(1);
    expect(s.selectedChoice).toBe('1/8');

    [s] = updateFractions(s, { type: 'CloseExample' });
    expect(s.phase).toBe('active');
    expect(s.selectedChoice).toBe('1/8');

    // Mid-feedback OpenExample -> AdvanceExampleStep(1->2->exit) returns directly to feedback untouched.
    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    expect(s.phase).toBe('feedback');
    expect(s.feedback?.outcome).toBe('retry');
    const savedFeedback = s.feedback;
    [s] = updateFractions(s, { type: 'OpenExample' });
    expect(s.phase).toBe('example');
    expect(s.exampleOrigin).toBe('mid-puzzle');
    expect(s.feedback).toBe(savedFeedback);
    [s] = updateFractions(s, { type: 'AdvanceExampleStep' });
    [s] = updateFractions(s, { type: 'AdvanceExampleStep' });
    expect(s.phase).toBe('feedback');
    expect(s.feedback).toBe(savedFeedback);

    // Solve P1..P4 (each new format opens example) and verify P5 (repeat veiled-compare) auto-skips!
    [s] = updateFractions(s, { type: 'RetryPuzzle' });
    [s] = updateFractions(s, { type: 'SelectChoice', value: '1/4' });
    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    [s] = updateFractions(s, { type: 'AdvancePuzzle' });
    expect(s.puzzleIndex).toBe(1);
    expect(s.phase).toBe('example');
    expect(s.exampleOrigin).toBe('first-visit');
    [s] = updateFractions(s, { type: 'SkipExample' });
    expect(s.seenExampleKinds).toEqual(['veiled-compare', 'broken-claim']);
    [s] = updateFractions(s, { type: 'SelectChoice', value: 'no' });
    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    [s] = updateFractions(s, { type: 'AdvancePuzzle' });
    expect(s.puzzleIndex).toBe(2);
    expect(s.phase).toBe('example');

    // Preserve cuts and shaded across mid-puzzle OpenExample / CloseExample on mystery-bar.
    [s] = updateFractions(s, { type: 'SkipExample' });
    [s] = updateFractions(s, { type: 'SelectCut', cuts: 6 });
    [s] = updateFractions(s, { type: 'SetShadedCount', shaded: 2 });
    [s] = updateFractions(s, { type: 'OpenExample' });
    expect(s.cuts).toBe(6);
    expect(s.shaded).toBe(2);
    [s] = updateFractions(s, { type: 'CloseExample' });
    expect(s.phase).toBe('active');
    expect(s.cuts).toBe(6);
    expect(s.shaded).toBe(2);

    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    [s] = updateFractions(s, { type: 'AdvancePuzzle' });
    expect(s.puzzleIndex).toBe(3);
    expect(s.phase).toBe('example');
    [s] = updateFractions(s, { type: 'SkipExample' });
    [s] = updateFractions(s, { type: 'SelectCut', cuts: 4 });
    [s] = updateFractions(s, { type: 'SetShadedCount', shaded: 1 });
    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    [s] = updateFractions(s, { type: 'AdvancePuzzle' });
    expect(s.puzzleIndex).toBe(4);
    expect(getCurrentFractionsPuzzle(s).kind).toBe('veiled-compare');
    expect(s.phase).toBe('active');

    // P6 (unseen order-three) opens example; preserve orderSlots across mid-puzzle OpenExample / CloseExample.
    [s] = updateFractions(s, { type: 'SelectChoice', value: '1/5' });
    [s] = updateFractions(s, { type: 'SubmitAnswer' });
    [s] = updateFractions(s, { type: 'AdvancePuzzle' });
    expect(s.puzzleIndex).toBe(5);
    expect(s.phase).toBe('example');
    [s] = updateFractions(s, { type: 'SkipExample' });
    [s] = updateFractions(s, { type: 'PlaceOrderTile', tileId: '1/8', slotIndex: 0 });
    [s] = updateFractions(s, { type: 'PlaceOrderTile', tileId: '1/5', slotIndex: 1 });
    [s] = updateFractions(s, { type: 'OpenExample' });
    [s] = updateFractions(s, { type: 'CloseExample' });
    expect(s.orderSlots).toEqual(['1/8', '1/5', null]);

    // Preserve pinPlaced/pinValue on number-line and selectedMultiIds on multi-select-equiv.
    let s2 = initFractions(l2);
    [s2] = updateFractions(s2, { type: 'SkipExample' });
    [s2] = updateFractions(s2, { type: 'SetNumberLinePos', value: 0.45 });
    [s2] = updateFractions(s2, { type: 'OpenExample' });
    [s2] = updateFractions(s2, { type: 'CloseExample' });
    expect(s2.pinPlaced).toBe(true);
    expect(s2.pinValue).toBe(0.45);

    let s3 = advanceToPuzzle(l3, 5);
    [s3] = updateFractions(s3, { type: 'ToggleMultiSelect', id: '2/4' });
    [s3] = updateFractions(s3, { type: 'ToggleMultiSelect', id: '4/8' });
    [s3] = updateFractions(s3, { type: 'OpenExample' });
    [s3] = updateFractions(s3, { type: 'CloseExample' });
    expect(s3.selectedMultiIds).toEqual(['2/4', '4/8']);

    // Repeat session (RestartLesson / sessionNumber > 1) starts active with all unique kinds pre-seen.
    const [restartedL1] = updateFractions(s, { type: 'RestartLesson' });
    expect(restartedL1.sessionNumber).toBe(2);
    expect(restartedL1.phase).toBe('active');
    expect(restartedL1.seenExampleKinds).toEqual([
      'veiled-compare',
      'broken-claim',
      'mystery-bar',
      'open-constraint',
      'order-three',
    ]);

    const repeatL4 = initFractions(l4, { sessionNumber: 2 });
    expect(repeatL4.phase).toBe('active');
    expect(repeatL4.seenExampleKinds).toEqual(['duel-compare', 'veiled-compare', 'order-three']);
  });
});
