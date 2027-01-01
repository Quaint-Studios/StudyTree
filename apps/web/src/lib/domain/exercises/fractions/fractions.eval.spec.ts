/**
 * Deterministic Zero-Cost Curriculum Evals for Stage 2 Fractions.
 *
 * Verifies:
 * - 100-seed deterministic MVU simulation across all 4 lessons and 6 learner personas
 *   (perfect solver, Attempt-1 retry recovery, whole-number-bias struggler, mixed growing,
 *   reveal-retry explorer, and seeded fuzz) checking reachability, zero stuck states,
 *   anti-spoiler invariants, single-record attempt accounting, and non-PII telemetry.
 * - 1,000-seed deterministic geometry verification across equal-cut bars, unequal-4
 *   ladders, 0..1 / 0..2 bare number lines, hop arcs, gap brackets, residual calipers,
 *   multi-select parallel proofs, and 3-fraction ordering staircases.
 */

import { describe, expect, it } from 'vitest';
import { createSeededRng } from '#lib/domain/exercises/prng.ts';
import {
  computeBrokenClaimGeometry,
  computeDuelProofGeometry,
  computeEqualBarGeometry,
  computeGapBracketGeometry,
  computeMultiSelectProofGeometry,
  computeNumberLineGeometry,
  computeOrderThreeProofGeometry,
  computeTickMistakeGeometry,
  getCurrentFractionsPuzzle,
  getFractionsVisualState,
  initFractions,
  isBinaryCounterexamplePuzzle,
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
  type DuelComparePuzzleSpec,
  type FractionsAttemptRecord,
  type FractionsLessonSpec,
  type FractionsState,
  type MultiSelectEquivPuzzleSpec,
  type NumberLinePuzzleSpec,
  type OrderThreePuzzleSpec,
  type TickMistakePuzzleSpec,
} from '#lib/domain/exercises/fractions/index.ts';

const ALLOWED_ATTEMPT_KEYS = new Set<keyof FractionsAttemptRecord>([
  'puzzleId',
  'kind',
  'firstTryCorrect',
  'attemptsOnPuzzle',
  'solved',
  'diagnosticCode',
]);

function buildEvalLessonSpecs(): readonly FractionsLessonSpec[] {
  const rawLessons: readonly Record<string, unknown>[] = [
    {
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
          hit: { title: 'You got it.', body: 'Fewer cuts leave bigger pieces.' },
          miss1: { title: 'Picture the cuts first.', body: 'More cuts shrink each piece.' },
          miss2: { title: 'Take a closer look.', body: 'Two 1/8 pieces fit inside one 1/4.' },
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
          hit: { title: 'Good catch.', body: 'All 4 pieces must be the same size.' },
          miss: { title: 'Compare the piece sizes.', body: 'All 4 pieces must match.' },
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
          hitExact: { title: 'Exact match.', body: 'You shaded 1/3.' },
          hitEquivalent: {
            title: 'Exact match.',
            bodyTemplate: 'Your {shaded}/{cuts} bar covers the exact same length as 1/3.',
          },
          missShort: { title: 'A bit too short.', body: 'Adjust your cuts or shading.' },
          missLong: { title: 'A bit too long.', body: 'Adjust your cuts or shading.' },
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
            bodyTemplate: '1/{cuts} sits right between 1/6 and 1/3.',
          },
          missNotUnit: { title: 'Use one piece.', body: 'Shade just 1 piece.' },
          missTooBig: { title: 'Too big.', body: 'Try more equal pieces.' },
          missTooSmall: { title: 'Too small.', body: 'Try fewer equal pieces.' },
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
          hit: { title: 'Sharp eye.', body: 'Fifths are wider than ninths.' },
          miss1: { title: 'Watch out for big bottom numbers.', body: 'More cuts shrink pieces.' },
          miss2: { title: 'See why 1/5 is bigger.', body: '1/5 is wider than 1/9.' },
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
          hit: { title: 'Clean staircase.', body: 'Eighths, fifths, thirds.' },
          miss1: { title: 'Check the order again.', body: 'More cuts make smaller pieces.' },
          miss2: { title: 'Compare the bar lengths.', body: 'Compare 1/8, 1/5, and 1/3.' },
        },
      ],
    },
    {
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
        strongBody: 'You placed fractions cleanly on bare rails.',
        growingTitle: 'Good practice!',
        growingBody: 'You checked each jump proof carefully.',
        trickyTitle: 'That set was tricky.',
        trickyBody: 'Try this set again to build your number-line feel.',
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
          hit: { title: 'Dead center.', body: 'Two equal jumps of 1/2 reach 1.' },
          missLeft: { title: 'A little too far left.', body: 'Slide closer to the middle.' },
          missRight: { title: 'A little too far right.', body: 'Slide back toward the middle.' },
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
          hit: { title: 'Great catch.', body: 'Four ticks create 5 spaces.' },
          miss: { title: 'Count the spaces between ticks.', body: 'Count spaces, not marks.' },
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
          hit: { title: 'Right on target.', body: 'Three jumps of 1/4 land on 3/4.' },
          missBelowHalf: { title: 'Too far left.', body: '3/4 is past 1/2.' },
          missBetweenHalfTarget: { title: 'Almost there.', body: 'Aim halfway between 1/2 and 1.' },
          missAboveTarget: {
            title: 'A little too far right.',
            body: 'Leave room for one 1/4 jump.',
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
          hit: { title: 'Spot on.', body: 'Two jumps of 1/5 sit just below 1/2.' },
          missAboveHalf: { title: 'Past halfway.', body: '2/5 sits left of 1/2.' },
          missCloseToHalf: { title: 'A touch too close to 1/2.', body: 'Slide slightly left.' },
          missTooFarLeft: { title: 'A bit too far left.', body: '2/5 is closer to 1/2.' },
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
          hit: { title: 'Well done.', body: 'One more 1/4 past 1 reaches 5/4.' },
          missAtOrBelowOne: { title: 'Keep going past 1.', body: '4/4 already reaches 1.' },
          missJustPastOne: { title: 'A little close to 1.', body: 'Make one full 1/4 jump.' },
          missTooFarPastOne: { title: 'Too far past 1.', body: 'Stay before halfway to 2.' },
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
          hit: { title: 'Right past 1 whole.', body: 'Three halves land halfway between 1 and 2.' },
          missAtOrBelowOne: { title: 'Keep going past 1.', body: 'Two halves reach 1.' },
          missTooCloseOne: { title: 'Not far enough past 1.', body: 'Aim halfway to 2.' },
          missTooCloseTwo: { title: 'Too close to 2.', body: '4/2 reaches 2.' },
        },
      ],
    },
    {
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
        strongBody: 'You matched equivalent fractions cleanly.',
        growingTitle: 'Good practice!',
        growingBody: 'You tested different cut counts carefully.',
        trickyTitle: 'That set was tricky.',
        trickyBody: 'Run this set again to lock in the patterns.',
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
          hit: { title: 'Same length.', body: '2/4 equals 1/2.' },
          missWrongCuts: { title: 'Check the cuts.', body: 'Pick 4 pieces.' },
          missShade: { title: 'Almost matched.', body: 'Adjust shaded fourths.' },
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
            bodyTemplate: 'Splitting each third into {mult} pieces gives {shaded}/{cuts}.',
          },
          missShort: { title: 'Slightly too short.', body: 'Try splitting thirds evenly.' },
          missLong: { title: 'Slightly too long.', body: 'Try splitting thirds evenly.' },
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
            bodyTemplate: 'Splitting each third into {mult} pieces gives {shaded}/{cuts}.',
          },
          missShort: { title: 'Slightly too short.', body: 'Try splitting thirds evenly.' },
          missLong: { title: 'Slightly too long.', body: 'Try splitting thirds evenly.' },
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
          hit: { title: 'Clean simplification.', body: '6/8 equals 3/4.' },
          missShort: { title: 'Not quite the same length.', body: 'Group pairs of eighths.' },
          missLong: { title: 'Not quite the same length.', body: 'Group pairs of eighths.' },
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
          hit: { title: 'Clean simplification.', body: '4/6 equals 2/3.' },
          missShort: { title: 'Not quite the same length.', body: 'Group pairs of sixths.' },
          missLong: { title: 'Not quite the same length.', body: 'Group pairs of sixths.' },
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
          hit: { title: 'All matches found.', body: '2/4, 4/8, and 3/6 equal 1/2.' },
          miss1Missing: { title: 'Keep looking.', body: 'Find every match.' },
          miss1Wrong: { title: 'Check each tile closely.', body: 'One pick is not 1/2.' },
          miss2: { title: 'See how each bar lines up.', body: '3/8 stops short of 1/2.' },
        },
      ],
    },
    {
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
        strongBody: 'You compared fractions cleanly using landmarks.',
        growingTitle: 'Good practice!',
        growingBody: 'You practiced mental comparing strategies carefully.',
        trickyTitle: 'That set was tricky.',
        trickyBody: 'Run this set again to sharpen your landmark instincts.',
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
          hit: { title: 'Smart landmark check.', body: '4/6 is greater than 1/2.' },
          miss1: { title: 'Try using 1/2 as a landmark.', body: 'Compare both to 1/2.' },
          miss2: { title: 'Use 1/2 as a landmark.', body: '3/8 < 1/2 < 4/6.' },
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
          hit: { title: 'Clean split.', body: '5/8 crosses past 1/2.' },
          miss1: { title: 'Check both against 1/2.', body: 'Compare to half.' },
          miss2: { title: 'Compare each to 1/2.', body: '5/8 > 1/2 > 2/5.' },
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
          hit: { title: 'Same count, bigger pieces.', body: 'Fifths are wider than eighths.' },
          miss1: { title: 'Compare the piece sizes.', body: 'Which single piece is wider?' },
          miss2: { title: 'Look at the width of 3 pieces.', body: '3/5 is longer than 3/8.' },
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
          hit: { title: 'Sharp reasoning.', body: '7/8 is missing a smaller gap.' },
          miss1: { title: 'Compare the missing piece.', body: 'Compare 1/6 and 1/8.' },
          miss2: { title: 'Check the missing piece.', body: '1/8 is smaller than 1/6.' },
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
          hit: { title: 'Spotted the tie.', body: 'Both equal 1/2.' },
          miss1: { title: 'Check both against 1/2.', body: 'Compare tops and bottoms.' },
          miss2: { title: 'Both land right on 1/2.', body: '4/8 and 3/6 equal 1/2.' },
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
          hit: { title: 'Perfect order.', body: '4/9, 1/2, 7/8.' },
          miss1: { title: 'Use 1/2 and 1 as guides.', body: 'Check each against 1/2.' },
          miss2: { title: 'Check the bar lengths.', body: 'Compare each bar against 1/2 and 1.' },
        },
      ],
    },
  ];

  return rawLessons.map((raw) => validateFractionsLessonSpec(raw));
}

function assertAntiSpoilerOnActiveOrRetry(state: FractionsState): void {
  const vis = getFractionsVisualState(state);
  const isRetry = state.phase === 'feedback' && state.feedback?.isRetry === true;
  if (state.phase !== 'active' && !isRetry) {
    return;
  }

  switch (vis.kind) {
    case 'veiled-compare':
      expect(vis.showSegments).toBe(false);
      expect(vis.showCuts).toBe(false);
      expect(vis.shutterClosed).toBe(true);
      break;
    case 'number-line':
      expect(vis.showProofArcs).toBe(false);
      expect(vis.showTargetTick).toBe(false);
      expect(vis.geometry.proofTicks).toHaveLength(0);
      expect(vis.geometry.hopArcs).toHaveLength(0);
      expect(vis.geometry.targetPct).toBeNull();
      break;
    case 'mystery-bar':
      expect(vis.revealTargetValue).toBe(false);
      expect(vis.showLockLine).toBe(false);
      if (state.phase === 'active') {
        expect(vis.showAlignmentGuide).toBe(false);
      }
      break;
    case 'open-constraint':
      expect(vis.showLowerBoundBar).toBe(false);
      expect(vis.showLowerBoundGuide).toBe(false);
      if (state.phase === 'active') {
        expect(vis.showAlignmentGuide).toBe(false);
      }
      break;
    case 'equiv-bar':
      expect(vis.showLockLine).toBe(false);
      if (state.phase === 'active') {
        expect(vis.showAlignmentGuide).toBe(false);
      }
      break;
    case 'multi-select-equiv':
    case 'duel-compare':
    case 'order-three':
      expect(vis.showProofBars).toBe(false);
      expect(vis.proof).toBeNull();
      break;
    case 'broken-claim':
      if (state.phase === 'active') {
        expect(vis.showReferenceBar).toBe(false);
      }
      break;
    case 'tick-mistake':
      if (state.phase === 'active') {
        expect(vis.showProofArcs).toBe(false);
      }
      break;
  }
}

function applyCorrectSubmission(state: FractionsState, seed: number): FractionsState {
  const puzzle = getCurrentFractionsPuzzle(state);
  let next = state;

  switch (puzzle.kind) {
    case 'veiled-compare':
    case 'broken-claim':
    case 'tick-mistake':
    case 'duel-compare':
      [next] = updateFractions(next, { type: 'SelectChoice', value: puzzle.correctValue });
      break;
    case 'mystery-bar': {
      const useEquiv = seed % 2 === 0;
      const cuts = useEquiv ? 6 : 3;
      const shaded = useEquiv ? 2 : 1;
      [next] = updateFractions(next, { type: 'SelectCut', cuts });
      [next] = updateFractions(next, { type: 'SetShadedCount', shaded });
      break;
    }
    case 'open-constraint': {
      const cuts = seed % 2 === 0 ? 4 : 5;
      [next] = updateFractions(next, { type: 'SelectCut', cuts });
      [next] = updateFractions(next, { type: 'SetShadedCount', shaded: 1 });
      break;
    }
    case 'number-line':
      [next] = updateFractions(next, { type: 'SetNumberLinePos', value: puzzle.targetVal });
      break;
    case 'equiv-bar': {
      let cuts = 4;
      if (puzzle.mode === 'exact-fourths') {
        cuts = puzzle.exactDen;
      } else if (puzzle.mode === 'forbidden-thirds' || puzzle.mode === 'forbidden-thirds-one') {
        const validCuts = [6, 9, 12];
        cuts = validCuts[seed % validCuts.length];
      } else if (puzzle.mode === 'simplify-eighths') {
        cuts = 4;
      } else if (puzzle.mode === 'simplify-sixths') {
        cuts = 3;
      }
      const shaded = (puzzle.refNum * cuts) / puzzle.refDen;
      [next] = updateFractions(next, { type: 'SelectCut', cuts });
      [next] = updateFractions(next, { type: 'SetShadedCount', shaded });
      break;
    }
    case 'multi-select-equiv': {
      [next] = updateFractions(next, { type: 'ResetPuzzle' });
      for (const opt of puzzle.options) {
        if (opt.isHalf) {
          [next] = updateFractions(next, { type: 'ToggleMultiSelect', id: opt.id });
        }
      }
      break;
    }
    case 'order-three': {
      [next] = updateFractions(next, { type: 'ResetPuzzle' });
      for (let i = 0; i < 3; i += 1) {
        [next] = updateFractions(next, {
          type: 'PlaceOrderTile',
          tileId: puzzle.correctOrder[i],
          slotIndex: i as 0 | 1 | 2,
        });
      }
      break;
    }
  }

  [next] = updateFractions(next, { type: 'SubmitAnswer' });
  return next;
}

function applyWrongSubmission(state: FractionsState): FractionsState {
  const puzzle = getCurrentFractionsPuzzle(state);
  let next = state;

  switch (puzzle.kind) {
    case 'veiled-compare':
    case 'broken-claim':
    case 'tick-mistake':
    case 'duel-compare': {
      const wrong = puzzle.choices.find((c) => c.value !== puzzle.correctValue)!;
      [next] = updateFractions(next, { type: 'SelectChoice', value: wrong.value });
      break;
    }
    case 'mystery-bar':
      [next] = updateFractions(next, { type: 'SelectCut', cuts: 4 });
      [next] = updateFractions(next, { type: 'SetShadedCount', shaded: 1 });
      break;
    case 'open-constraint':
      [next] = updateFractions(next, { type: 'SelectCut', cuts: 2 });
      [next] = updateFractions(next, { type: 'SetShadedCount', shaded: 1 });
      break;
    case 'number-line': {
      const wrongPos = puzzle.maxVal === 2 ? 0.5 : puzzle.targetVal >= 0.5 ? 0.1 : 0.9;
      [next] = updateFractions(next, { type: 'SetNumberLinePos', value: wrongPos });
      break;
    }
    case 'equiv-bar':
      [next] = updateFractions(next, { type: 'SelectCut', cuts: 2 });
      [next] = updateFractions(next, { type: 'SetShadedCount', shaded: 2 });
      break;
    case 'multi-select-equiv': {
      [next] = updateFractions(next, { type: 'ResetPuzzle' });
      const wrongOpt = puzzle.options.find((o) => !o.isHalf)!;
      [next] = updateFractions(next, { type: 'ToggleMultiSelect', id: wrongOpt.id });
      break;
    }
    case 'order-three': {
      [next] = updateFractions(next, { type: 'ResetPuzzle' });
      [next] = updateFractions(next, {
        type: 'PlaceOrderTile',
        tileId: puzzle.correctOrder[2],
        slotIndex: 0,
      });
      [next] = updateFractions(next, {
        type: 'PlaceOrderTile',
        tileId: puzzle.correctOrder[1],
        slotIndex: 1,
      });
      [next] = updateFractions(next, {
        type: 'PlaceOrderTile',
        tileId: puzzle.correctOrder[0],
        slotIndex: 2,
      });
      break;
    }
  }

  [next] = updateFractions(next, { type: 'SubmitAnswer' });
  return next;
}

describe('Fractions Curriculum Eval: 100-seed deterministic MVU simulation', () => {
  it('completes all 4 lessons across 100 seeds and 6 personas with zero leaks, deadlocks, or double-counted attempts', () => {
    const specs = buildEvalLessonSpecs();
    expect(specs).toHaveLength(4);

    for (const spec of specs) {
      let completedCount = 0;

      for (let seed = 1; seed <= 100; seed += 1) {
        const persona = seed % 6;
        const rng = createSeededRng(seed * 7919 + spec.lessonNumber * 131 + spec.unitNumber * 17);
        let state = initFractions(spec, { sessionNumber: seed });

        // Determinism check: identical inputs produce identical initial state.
        expect(initFractions(spec, { sessionNumber: seed })).toEqual(state);

        if (seed === 1) {
          expect(state.phase).toBe('example');
          expect(state.exampleOrigin).toBe('first-visit');
          expect(state.exampleStep).toBe(1);
          expect(state.seenExampleKinds).toEqual([]);
        } else {
          expect(state.phase).toBe('active');
          expect(state.seenExampleKinds.length).toBeGreaterThan(0);
        }

        const seenKindsInRun = new Set<string>(seed > 1 ? state.seenExampleKinds : []);
        let guardSteps = 0;
        while (state.phase !== 'complete') {
          guardSteps += 1;
          if (guardSteps > 120) {
            throw new Error(`Deadlock detected on ${spec.slug} seed ${seed} persona ${persona}`);
          }

          if (state.phase === 'example') {
            const examplePuzzle = getCurrentFractionsPuzzle(state);
            expect(seed).toBe(1);
            expect(seenKindsInRun.has(examplePuzzle.kind)).toBe(false);
            if (state.puzzleIndex % 2 === 0) {
              [state] = updateFractions(state, { type: 'AdvanceExampleStep' });
              expect(state.exampleStep).toBe(2);
              [state] = updateFractions(state, { type: 'StepBackExample' });
              expect(state.exampleStep).toBe(1);
              [state] = updateFractions(state, { type: 'AdvanceExampleStep' });
              [state] = updateFractions(state, { type: 'AdvanceExampleStep' });
            } else {
              [state] = updateFractions(state, { type: 'SkipExample' });
            }
            expect(state.phase).toBe('active');
            seenKindsInRun.add(examplePuzzle.kind);
          }

          assertAntiSpoilerOnActiveOrRetry(state);
          const puzzle = getCurrentFractionsPuzzle(state);

          // Exercise mid-puzzle OpenExample -> CloseExample input preservation deterministically.
          if (persona === 5 && rng() < 0.35) {
            const snapBefore = {
              cuts: state.cuts,
              shaded: state.shaded,
              pinPlaced: state.pinPlaced,
              pinValue: state.pinValue,
              selectedChoice: state.selectedChoice,
              selectedMultiIds: state.selectedMultiIds,
              orderSlots: state.orderSlots,
            };
            [state] = updateFractions(state, { type: 'OpenExample' });
            expect(state.phase).toBe('example');
            expect(state.exampleOrigin).toBe('mid-puzzle');
            [state] = updateFractions(state, { type: 'AdvanceExampleStep' });
            [state] = updateFractions(state, { type: 'CloseExample' });
            expect(state.phase).toBe('active');
            expect({
              cuts: state.cuts,
              shaded: state.shaded,
              pinPlaced: state.pinPlaced,
              pinValue: state.pinValue,
              selectedChoice: state.selectedChoice,
              selectedMultiIds: state.selectedMultiIds,
              orderSlots: state.orderSlots,
            }).toEqual(snapBefore);
          }

          // Persona 5 sends randomized valid and hostile fuzz messages before solving cleanly.
          if (persona === 5) {
            for (let f = 0; f < 5; f += 1) {
              const op = Math.floor(rng() * 8);
              if (op === 0) {
                [state] = updateFractions(state, { type: 'SelectChoice', value: '__bad__' });
              } else if (op === 1) {
                [state] = updateFractions(state, { type: 'SelectCut', cuts: 3 });
              } else if (op === 2) {
                [state] = updateFractions(state, { type: 'ToggleSegment', segmentIndex: -1 });
              } else if (op === 3) {
                [state] = updateFractions(state, { type: 'SetNumberLinePos', value: Number.NaN });
              } else if (op === 4) {
                [state] = updateFractions(state, {
                  type: 'StepNumberLine',
                  direction: rng() < 0.5 ? 'right' : 'left',
                  fine: rng() < 0.5,
                });
              } else if (op === 5) {
                [state] = updateFractions(state, { type: 'ToggleMultiSelect', id: '9/9' });
              } else if (op === 6) {
                [state] = updateFractions(state, { type: 'RemoveOrderSlot', slotIndex: 2 });
              } else {
                [state] = updateFractions(state, { type: 'AdvancePuzzle' });
              }
              assertAntiSpoilerOnActiveOrRetry(state);
            }
          }

          const shouldMissFirst =
            persona === 1 ||
            persona === 2 ||
            persona === 4 ||
            (persona === 3 && state.puzzleIndex >= 4) ||
            (persona === 5 && rng() < 0.5);

          if (!shouldMissFirst) {
            state = applyCorrectSubmission(state, seed);
            expect(state.phase).toBe('feedback');
            expect(state.feedback?.outcome).toBe('correct');
          } else {
            state = applyWrongSubmission(state);
            expect(state.phase).toBe('feedback');

            if (!isBinaryCounterexamplePuzzle(puzzle)) {
              expect(state.feedback?.outcome).toBe('retry');
              expect(state.feedback?.isRetry).toBe(true);
              expect(state.feedback?.revealProof).toBe(false);
              assertAntiSpoilerOnActiveOrRetry(state);

              // Blocked advance must remain referential no-op.
              expect(updateFractions(state, { type: 'AdvancePuzzle' })[0]).toBe(state);

              [state] = updateFractions(state, { type: 'RetryPuzzle' });
              expect(state.phase).toBe('active');
              expect(state.puzzleAttempt).toBe(2);

              if (persona === 2 || persona === 4) {
                state = applyWrongSubmission(state);
                expect(state.feedback?.outcome).toBe('reveal-miss');
                expect(state.feedback?.revealProof).toBe(true);
                if (persona === 4) {
                  [state] = updateFractions(state, { type: 'RetryPuzzle' });
                  state = applyCorrectSubmission(state, seed);
                  expect(state.feedback?.outcome).toBe('correct');
                }
              } else {
                state = applyCorrectSubmission(state, seed);
                expect(state.feedback?.outcome).toBe('correct');
              }
            } else {
              expect(state.feedback?.outcome).toBe('reveal-miss');
              expect(state.feedback?.revealProof).toBe(true);
              if (persona === 4) {
                [state] = updateFractions(state, { type: 'RetryPuzzle' });
                state = applyCorrectSubmission(state, seed);
                expect(state.feedback?.outcome).toBe('correct');
              }
            }
          }

          const settledVis = getFractionsVisualState(state);
          if (settledVis.kind === 'mystery-bar') {
            expect(settledVis.showLockLine).toBe(state.feedback?.outcome === 'correct');
            expect(settledVis.showUserBadge).toBe(true);
          } else if (settledVis.kind === 'equiv-bar') {
            expect(settledVis.showLockLine).toBe(true);
            expect(settledVis.gapBracket).toBeNull();
            expect(settledVis.userBar.shadedPct).toBe(settledVis.refBar.shadedPct);
            expect(settledVis.userBar.overlaySeamsPct).toEqual([]);
          }

          [state] = updateFractions(state, { type: 'AdvancePuzzle' });
        }

        expect(state.attempts).toHaveLength(spec.puzzles.length);
        expect(state.completionTier).not.toBeNull();

        for (const record of state.attempts) {
          expect(record.attemptsOnPuzzle).toBeGreaterThanOrEqual(1);
          for (const key of Object.keys(record)) {
            expect(ALLOWED_ATTEMPT_KEYS.has(key as keyof FractionsAttemptRecord)).toBe(true);
          }
        }

        if (persona === 0) {
          expect(state.completionTier).toBe('strong');
          expect(state.attempts.every((a) => a.firstTryCorrect && a.solved)).toBe(true);
        } else if (persona === 1) {
          expect(state.completionTier).toBe('tricky');
          expect(state.attempts.every((a) => !a.firstTryCorrect)).toBe(true);
        } else if (persona === 2) {
          expect(state.completionTier).toBe('tricky');
          expect(state.attempts.every((a) => !a.solved)).toBe(true);
        } else if (persona === 3) {
          expect(state.completionTier).toBe('growing');
        } else if (persona === 4) {
          expect(state.completionTier).toBe('tricky');
          expect(state.attempts.every((a) => !a.firstTryCorrect && a.solved)).toBe(true);
        }

        completedCount += 1;
      }

      expect(completedCount).toBe(100);
    }
  });
});

describe('Fractions Curriculum Eval: 1,000-seed deterministic geometry invariants', () => {
  it('holds finite, ordered, non-overlapping [0, 100]% bounds across 1,000 seeds for all geometry primitives', () => {
    const specs = buildEvalLessonSpecs();
    const nlPuzzles = specs[1].puzzles.filter(
      (p): p is NumberLinePuzzleSpec => p.kind === 'number-line',
    );
    const tickPuzzle = specs[1].puzzles[1] as TickMistakePuzzleSpec;
    const multiPuzzle = specs[2].puzzles[5] as MultiSelectEquivPuzzleSpec;
    const duelPuzzles = specs[3].puzzles.filter(
      (p): p is DuelComparePuzzleSpec => p.kind === 'duel-compare',
    );
    const orderPuzzles = [
      specs[0].puzzles[5] as OrderThreePuzzleSpec,
      specs[3].puzzles[5] as OrderThreePuzzleSpec,
    ];
    const tones = ['leaf', 'sky', 'amber'] as const;

    let checked = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const rng = createSeededRng(seed * 6271);

      // Equal-cut bars with arbitrary denominators 2..12, shaded 0..cuts, seam merging, and overlays.
      const cuts = 2 + Math.floor(rng() * 11);
      const shaded = Math.floor(rng() * (cuts + 1));
      const bar = computeEqualBarGeometry({
        cuts,
        shaded,
        tone: tones[seed % 3],
        mergeOddSeams: cuts % 2 === 0 && seed % 2 === 0,
        overlayFractions: [1 / 3, 1 / 2, 2 / 3],
      });
      const barCheck = verifyEqualBarGeometry(bar);
      if (!barCheck.valid) {
        throw new Error(`Equal bar seed ${seed} failed: ${barCheck.errors.join('; ')}`);
      }

      // Unequal-4 broken-claim partitions summing strictly to 100.
      const p0 = 5 + Math.floor(rng() * 30);
      const p1 = 5 + Math.floor(rng() * 30);
      const p2 = 5 + Math.floor(rng() * 30);
      const p3 = 100 - p0 - p1 - p2;
      const claim = computeBrokenClaimGeometry([p0, p1, p2, p3]);
      const claimCheck = verifyBrokenClaimGeometry(claim);
      if (!claimCheck.valid) {
        throw new Error(`Broken claim seed ${seed} failed: ${claimCheck.errors.join('; ')}`);
      }

      // Gap brackets across arbitrary user/target percentages.
      const gap = computeGapBracketGeometry(rng() * 100, rng() * 100);
      const gapCheck = verifyGapBracketGeometry(gap);
      if (!gapCheck.valid) {
        throw new Error(`Gap bracket seed ${seed} failed: ${gapCheck.errors.join('; ')}`);
      }

      // Bare 0..1 and 0..2 number lines across active, Attempt-1 retry, and solved states.
      const nlPuzzle = nlPuzzles[seed % nlPuzzles.length];
      const nlModePhase = seed % 3;
      const pinVal = rng() * nlPuzzle.maxVal;
      const nlGeom = computeNumberLineGeometry({
        puzzle: nlPuzzle,
        pinPlaced: nlModePhase !== 0,
        pinValue: pinVal,
        isCorrect: nlModePhase === 2,
        isRetryMiss: nlModePhase === 1,
        revealProof: nlModePhase === 2,
        missDetail:
          nlModePhase === 1 ? (pinVal <= 1 ? 'at-or-below-one' : 'too-far-past-one') : null,
      });
      const nlCheck = verifyNumberLineGeometry(nlGeom);
      if (!nlCheck.valid) {
        throw new Error(`Number line seed ${seed} failed: ${nlCheck.errors.join('; ')}`);
      }

      // Tick-mistake proof geometry.
      const tmCheck = verifyTickMistakeGeometry(
        computeTickMistakeGeometry(tickPuzzle, seed % 2 === 0),
      );
      if (!tmCheck.valid) {
        throw new Error(`Tick mistake seed ${seed} failed: ${tmCheck.errors.join('; ')}`);
      }

      // Multi-select parallel bar proof.
      const msCheck = verifyMultiSelectProofGeometry(computeMultiSelectProofGeometry(multiPuzzle));
      if (!msCheck.valid) {
        throw new Error(`Multi-select seed ${seed} failed: ${msCheck.errors.join('; ')}`);
      }

      // Duel-compare proof (half-landmark, residual-to-one, equal-half-lock).
      const duelCheck = verifyDuelProofGeometry(
        computeDuelProofGeometry(duelPuzzles[seed % duelPuzzles.length]),
      );
      if (!duelCheck.valid) {
        throw new Error(`Duel compare seed ${seed} failed: ${duelCheck.errors.join('; ')}`);
      }

      // Order-three staircase across random slot permutations.
      const orderPuzzle = orderPuzzles[seed % orderPuzzles.length];
      const tileIds = orderPuzzle.tiles.map((t) => t.id);
      const shift = seed % 3;
      const slots: readonly [string, string, string] = [
        tileIds[shift],
        tileIds[(shift + 1) % 3],
        tileIds[(shift + 2) % 3],
      ];
      const orderCheck = verifyOrderThreeProofGeometry(
        computeOrderThreeProofGeometry(orderPuzzle, slots),
      );
      if (!orderCheck.valid) {
        throw new Error(`Order-three seed ${seed} failed: ${orderCheck.errors.join('; ')}`);
      }

      checked += 1;
    }

    expect(checked).toBe(1000);
  });
});
