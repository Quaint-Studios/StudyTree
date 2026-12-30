/**
 * Pure deterministic stimulus geometry generator and invariant verifier for Subitizing.
 *
 * Guarantees for every dot stimulus (`n = 1..10`, any seed):
 * - Exact cardinality: `tokens.length === round.targetCount`.
 * - Strict non-overlap: `distance(dot_i, dot_j) >= 2 * r + minGap`.
 * - Strict containment: every dot lies strictly within `[pad + r, W - pad - r] x [pad + r, H - pad - r]`.
 */

import { createSeededRng, randomInRange, type Rng } from '#lib/domain/exercises/prng.ts';
import type {
  DotStimulus,
  DotToken,
  FiveFrameStimulus,
  FrameCell,
  ManipulativeShape,
  StimulusSpec,
  SubitizingRoundSpec,
  TenFrameStimulus,
  TokenGroup,
  TwinFrameStimulus,
  VisualMatchChoice,
} from '#lib/domain/exercises/subitizing/types.ts';

export const DOT_CANVAS = {
  width: 320 as const,
  height: 200 as const,
  padding: 24,
  tokenRadius: 17,
  minGap: 10,
} as const;

export const MIN_CENTER_DISTANCE = DOT_CANVAS.tokenRadius * 2 + DOT_CANVAS.minGap;

const MIN_X = DOT_CANVAS.padding + DOT_CANVAS.tokenRadius;
const MAX_X = DOT_CANVAS.width - DOT_CANVAS.padding - DOT_CANVAS.tokenRadius;
const MIN_Y = DOT_CANVAS.padding + DOT_CANVAS.tokenRadius;
const MAX_Y = DOT_CANVAS.height - DOT_CANVAS.padding - DOT_CANVAS.tokenRadius;

interface Point {
  readonly x: number;
  readonly y: number;
}

function roundCoord(value: number): number {
  return Math.round(value * 10) / 10;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function isInsideBounds(p: Point): boolean {
  return p.x >= MIN_X && p.x <= MAX_X && p.y >= MIN_Y && p.y <= MAX_Y;
}

function hasClearance(candidate: Point, placed: readonly Point[], minDist: number): boolean {
  for (const existing of placed) {
    if (distance(candidate, existing) < minDist) {
      return false;
    }
  }
  return true;
}

function shuffleInPlace<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/**
 * Canonical dice / structured symmetric dot layouts (`1..10`).
 * Every pair has center distance >= 52px (> MIN_CENTER_DISTANCE = 44px).
 */
const CANONICAL_TEMPLATES: Readonly<Record<number, readonly Point[]>> = {
  1: [{ x: 160, y: 100 }],
  2: [
    { x: 122, y: 100 },
    { x: 198, y: 100 },
  ],
  3: [
    { x: 108, y: 138 },
    { x: 160, y: 100 },
    { x: 212, y: 62 },
  ],
  4: [
    { x: 118, y: 66 },
    { x: 202, y: 66 },
    { x: 118, y: 134 },
    { x: 202, y: 134 },
  ],
  5: [
    { x: 108, y: 62 },
    { x: 212, y: 62 },
    { x: 160, y: 100 },
    { x: 108, y: 138 },
    { x: 212, y: 138 },
  ],
  6: [
    { x: 102, y: 66 },
    { x: 160, y: 66 },
    { x: 218, y: 66 },
    { x: 102, y: 134 },
    { x: 160, y: 134 },
    { x: 218, y: 134 },
  ],
  7: [
    { x: 56, y: 66 },
    { x: 108, y: 66 },
    { x: 160, y: 66 },
    { x: 212, y: 66 },
    { x: 264, y: 66 },
    { x: 108, y: 134 },
    { x: 212, y: 134 },
  ],
  8: [
    { x: 56, y: 66 },
    { x: 108, y: 66 },
    { x: 160, y: 66 },
    { x: 212, y: 66 },
    { x: 264, y: 66 },
    { x: 108, y: 134 },
    { x: 160, y: 134 },
    { x: 212, y: 134 },
  ],
  9: [
    { x: 56, y: 66 },
    { x: 108, y: 66 },
    { x: 160, y: 66 },
    { x: 212, y: 66 },
    { x: 264, y: 66 },
    { x: 82, y: 134 },
    { x: 134, y: 134 },
    { x: 186, y: 134 },
    { x: 238, y: 134 },
  ],
  10: [
    { x: 56, y: 66 },
    { x: 108, y: 66 },
    { x: 160, y: 66 },
    { x: 212, y: 66 },
    { x: 264, y: 66 },
    { x: 56, y: 134 },
    { x: 108, y: 134 },
    { x: 160, y: 134 },
    { x: 212, y: 134 },
    { x: 264, y: 134 },
  ],
};

function generateScatterPoints(count: number, rng: Rng): readonly Point[] {
  const placed: Point[] = [];
  const maxAttemptsPerDot = 80;

  // Use a comfortably centered inner box for very small sets so dots feel balanced.
  const marginBonus = count <= 4 ? 22 : 0;
  const xLow = MIN_X + marginBonus;
  const xHigh = MAX_X - marginBonus;
  const yLow = MIN_Y + (count <= 4 ? 10 : 0);
  const yHigh = MAX_Y - (count <= 4 ? 10 : 0);

  for (let i = 0; i < count; i += 1) {
    let found: Point | null = null;
    for (let attempt = 0; attempt < maxAttemptsPerDot; attempt += 1) {
      const candidate: Point = {
        x: roundCoord(randomInRange(rng, xLow, xHigh)),
        y: roundCoord(randomInRange(rng, yLow, yHigh)),
      };
      if (isInsideBounds(candidate) && hasClearance(candidate, placed, MIN_CENTER_DISTANCE + 2)) {
        found = candidate;
        break;
      }
    }
    if (!found) {
      break;
    }
    placed.push(found);
  }

  if (placed.length === count) {
    return placed;
  }

  // Deterministic jittered 5x2 stratified grid fallback (pitch: 58px x 70px -> min dist >= 52px > 44px).
  const slots = generateStratifiedGridSlots(rng);
  shuffleInPlace(slots, rng);
  return slots.slice(0, count);
}

function defaultPartsForCount(count: number): readonly [number, number] | null {
  if (count <= 1) return null;
  if (count <= 5) {
    const a = Math.ceil(count / 2);
    return [a, count - a] as const;
  }
  return [5, count - 5] as const;
}

function normalizeClusterParts(
  count: number,
  parts: readonly [number, number] | null,
): readonly [number, number] | null {
  if (count <= 1) {
    return null;
  }
  if (
    parts !== null &&
    Number.isInteger(parts[0]) &&
    Number.isInteger(parts[1]) &&
    parts[0] >= 1 &&
    parts[1] >= 1 &&
    parts[0] + parts[1] === count
  ) {
    return parts;
  }
  return defaultPartsForCount(count);
}

function generateStratifiedGridSlots(rng: Rng): Point[] {
  const slots: Point[] = [];
  const cols = [44, 102, 160, 218, 276];
  const rows = [65, 135];
  for (const baseY of rows) {
    for (const baseX of cols) {
      slots.push({
        x: roundCoord(Math.max(MIN_X, Math.min(MAX_X, baseX + randomInRange(rng, -3, 3)))),
        y: roundCoord(Math.max(MIN_Y, Math.min(MAX_Y, baseY + randomInRange(rng, -8, 8)))),
      });
    }
  }
  return slots;
}

function generateClusteredDots(
  count: number,
  parts: readonly [number, number] | null,
  shape: ManipulativeShape,
  rng: Rng,
): readonly DotToken[] {
  const effectiveParts = normalizeClusterParts(count, parts);
  if (!effectiveParts) {
    const pt = { x: 160, y: 100 };
    return [{ id: 'dot-0', x: pt.x, y: pt.y, r: DOT_CANVAS.tokenRadius, group: 'A', shape }];
  }

  const [countA, countB] = effectiveParts;

  // Fallback for asymmetric splits (> 6 on either side): pick from the 10-slot 5x2 grid
  // (min pairwise distance >= 52px > 44px) and assign leftmost countA to A, rightmost countB to B.
  if (countA > 6 || countB > 6) {
    const safeCount = Math.min(10, count);
    const chosen = shuffleInPlace(generateStratifiedGridSlots(rng), rng).slice(0, safeCount);
    chosen.sort((a, b) => a.x - b.x || a.y - b.y);
    const safeA = Math.min(countA, chosen.length);
    const safeB = Math.min(countB, chosen.length - safeA);
    const tokens: DotToken[] = [];
    for (let i = 0; i < safeA; i += 1) {
      const pt = chosen[i];
      tokens.push({
        id: `dot-a-${i}`,
        x: pt.x,
        y: pt.y,
        r: DOT_CANVAS.tokenRadius,
        group: 'A',
        shape,
      });
    }
    for (let i = 0; i < safeB; i += 1) {
      const pt = chosen[safeA + i];
      tokens.push({
        id: `dot-b-${i}`,
        x: pt.x,
        y: pt.y,
        r: DOT_CANVAS.tokenRadius,
        group: 'B',
        shape,
      });
    }
    return tokens;
  }

  // Left sub-grid (max 6 slots): x in {42, 89, 136} (dx = 47), y in {65, 135} (dy = 70).
  // Right sub-grid (max 6 slots): x in {184, 231, 278} (dx = 47), y in {65, 135}.
  // Inter-cluster gap: 184 - 136 = 48px >= 44px.
  const leftSlots = shuffleInPlace(
    [
      { x: 42, y: 65 },
      { x: 89, y: 65 },
      { x: 136, y: 65 },
      { x: 42, y: 135 },
      { x: 89, y: 135 },
      { x: 136, y: 135 },
    ].map((p) => ({
      x: roundCoord(Math.max(MIN_X, Math.min(136, p.x + randomInRange(rng, -1, 1)))),
      y: roundCoord(Math.max(MIN_Y, Math.min(MAX_Y, p.y + randomInRange(rng, -8, 8)))),
    })),
    rng,
  );

  const rightSlots = shuffleInPlace(
    [
      { x: 184, y: 65 },
      { x: 231, y: 65 },
      { x: 278, y: 65 },
      { x: 184, y: 135 },
      { x: 231, y: 135 },
      { x: 278, y: 135 },
    ].map((p) => ({
      x: roundCoord(Math.max(184, Math.min(MAX_X, p.x + randomInRange(rng, -1, 1)))),
      y: roundCoord(Math.max(MIN_Y, Math.min(MAX_Y, p.y + randomInRange(rng, -8, 8)))),
    })),
    rng,
  );

  const tokens: DotToken[] = [];
  for (let i = 0; i < countA; i += 1) {
    const pt = leftSlots[i];
    tokens.push({
      id: `dot-a-${i}`,
      x: pt.x,
      y: pt.y,
      r: DOT_CANVAS.tokenRadius,
      group: 'A',
      shape,
    });
  }
  for (let i = 0; i < countB; i += 1) {
    const pt = rightSlots[i];
    tokens.push({
      id: `dot-b-${i}`,
      x: pt.x,
      y: pt.y,
      r: DOT_CANVAS.tokenRadius,
      group: 'B',
      shape,
    });
  }
  return tokens;
}

function buildFrameCells(
  capacity: 5 | 10,
  targetCount: number,
  parts: readonly [number, number] | null,
): readonly FrameCell[] {
  // On a ten-frame with two parts of at most 5 whose sum exceeds 5, keep Group A
  // on the top row and Group B on the bottom row so each part stays visually intact.
  if (
    capacity === 10 &&
    parts !== null &&
    parts[0] <= 5 &&
    parts[1] <= 5 &&
    parts[0] + parts[1] > 5
  ) {
    const [countA, countB] = parts;
    return Array.from({ length: 10 }, (_, index) => {
      let group: TokenGroup | null = null;
      if (index < 5 && index < countA) {
        group = 'A';
      } else if (index >= 5 && index - 5 < countB) {
        group = 'B';
      }
      return { index, group };
    });
  }

  const splitA = parts ? parts[0] : targetCount;
  return Array.from({ length: capacity }, (_, index) => {
    let group: TokenGroup | null = null;
    if (index < targetCount) {
      group = index < splitA ? 'A' : 'B';
    }
    return { index, group };
  });
}

function buildFrameStimulus(
  capacity: 5 | 10,
  targetCount: number,
  parts: readonly [number, number] | null,
  shape: ManipulativeShape,
): FiveFrameStimulus | TenFrameStimulus {
  if (capacity === 5) {
    return {
      kind: 'five-frame',
      layout: 'five-frame',
      viewBox: { width: 320, height: 100 },
      targetCount,
      parts,
      shape,
      cells: buildFrameCells(5, targetCount, parts),
    };
  }
  return {
    kind: 'ten-frame',
    layout: 'ten-frame',
    viewBox: { width: 320, height: 164 },
    targetCount,
    parts,
    shape,
    cells: buildFrameCells(10, targetCount, parts),
  };
}

export function generateStimulus(round: SubitizingRoundSpec, seed: number): StimulusSpec {
  const rng = createSeededRng(seed);
  const parts = round.parts ?? null;

  if (round.layout === 'five-frame') {
    return buildFrameStimulus(5, round.targetCount, parts, round.shape);
  }

  if (round.layout === 'ten-frame') {
    return buildFrameStimulus(10, round.targetCount, parts, round.shape);
  }

  if (round.layout === 'twin-frame') {
    const wholeCount =
      round.wholeCount ?? (parts !== null ? parts[0] + parts[1] : Math.max(2, round.targetCount));
    const capacity: 5 | 10 = wholeCount <= 5 ? 5 : 10;
    const fallbackHalf = Math.ceil(wholeCount / 2);
    const referenceParts: readonly [number, number] = round.referenceParts ?? [
      fallbackHalf,
      wholeCount - fallbackHalf,
    ];
    const targetParts: readonly [number, number] = parts ?? [
      Math.max(1, wholeCount - fallbackHalf),
      Math.min(wholeCount - 1, fallbackHalf),
    ];
    const referenceFrame = buildFrameStimulus(capacity, wholeCount, referenceParts, round.shape);
    const targetFrame = buildFrameStimulus(capacity, wholeCount, targetParts, round.shape);

    let matchChoices: readonly [VisualMatchChoice, VisualMatchChoice] | undefined;
    if (round.taskMode === 'visual-match' && round.distractorParts !== undefined) {
      const distractorParts = round.distractorParts;
      const distractorTotal = distractorParts[0] + distractorParts[1];
      const distractorCapacity: 5 | 10 = distractorTotal <= capacity ? capacity : 10;
      const matchChoice: VisualMatchChoice = {
        id: 'match',
        parts: targetParts,
        total: wholeCount,
        frame: buildFrameStimulus(capacity, wholeCount, targetParts, round.shape),
        isMatch: true,
      };
      const distractorChoice: VisualMatchChoice = {
        id: 'distractor',
        parts: distractorParts,
        total: distractorTotal,
        frame: buildFrameStimulus(
          distractorCapacity,
          distractorTotal,
          distractorParts,
          round.shape,
        ),
        isMatch: false,
      };
      matchChoices =
        rng() < 0.5 ? [matchChoice, distractorChoice] : [distractorChoice, matchChoice];
    }

    const stimulus: TwinFrameStimulus = {
      kind: 'twin-frame',
      layout: 'twin-frame',
      viewBox: { width: 320, height: capacity === 5 ? 100 : 164 },
      wholeCount,
      targetCount: wholeCount,
      shape: round.shape,
      referenceParts,
      referenceFrame,
      targetParts,
      targetFrame,
      parts: targetParts,
      ...(matchChoices !== undefined ? { matchChoices } : {}),
      showTargetTray: true,
      equalsLit: true,
    };
    return stimulus;
  }

  if (round.layout === 'grouped-clusters') {
    const effectiveParts = normalizeClusterParts(round.targetCount, parts);
    const stimulus: DotStimulus = {
      kind: 'dots',
      layout: 'grouped-clusters',
      viewBox: { width: DOT_CANVAS.width, height: DOT_CANVAS.height },
      targetCount: round.targetCount,
      parts: effectiveParts,
      tokens: generateClusteredDots(round.targetCount, effectiveParts, round.shape, rng),
    };
    return stimulus;
  }

  const points =
    round.layout === 'canonical-dice'
      ? (CANONICAL_TEMPLATES[round.targetCount] ?? generateScatterPoints(round.targetCount, rng))
      : generateScatterPoints(round.targetCount, rng);

  const splitA = parts ? parts[0] : round.targetCount;
  const tokens: DotToken[] = points.map((pt, index) => ({
    id: `dot-${index}`,
    x: pt.x,
    y: pt.y,
    r: DOT_CANVAS.tokenRadius,
    group: index < splitA ? 'A' : 'B',
    shape: round.shape,
  }));

  return {
    kind: 'dots',
    layout: round.layout,
    viewBox: { width: DOT_CANVAS.width, height: DOT_CANVAS.height },
    targetCount: round.targetCount,
    parts,
    tokens,
  };
}

export interface GeometryVerificationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

export function verifyStimulusGeometry(stimulus: StimulusSpec): GeometryVerificationResult {
  const errors: string[] = [];

  if (stimulus.kind === 'twin-frame') {
    if (
      !Number.isInteger(stimulus.wholeCount) ||
      stimulus.wholeCount < 2 ||
      stimulus.wholeCount > 10
    ) {
      errors.push(`Twin wholeCount (${stimulus.wholeCount}) must be an integer between 2 and 10.`);
    }
    if (stimulus.targetCount !== stimulus.wholeCount) {
      errors.push(
        `Twin targetCount (${stimulus.targetCount}) must equal wholeCount (${stimulus.wholeCount}).`,
      );
    }

    const expectedFrameKind = stimulus.wholeCount <= 5 ? 'five-frame' : 'ten-frame';
    if (stimulus.referenceFrame.kind !== expectedFrameKind) {
      errors.push(
        `Twin referenceFrame kind (${stimulus.referenceFrame.kind}) must be ${expectedFrameKind} for wholeCount ${stimulus.wholeCount}.`,
      );
    }
    if (stimulus.targetFrame.kind !== expectedFrameKind) {
      errors.push(
        `Twin targetFrame kind (${stimulus.targetFrame.kind}) must be ${expectedFrameKind} for wholeCount ${stimulus.wholeCount}.`,
      );
    }

    if (
      !Number.isInteger(stimulus.referenceParts[0]) ||
      !Number.isInteger(stimulus.referenceParts[1]) ||
      stimulus.referenceParts[0] < 1 ||
      stimulus.referenceParts[1] < 1 ||
      stimulus.referenceParts[0] + stimulus.referenceParts[1] !== stimulus.wholeCount
    ) {
      errors.push(
        `Twin referenceParts [${stimulus.referenceParts[0]}, ${stimulus.referenceParts[1]}] must sum to wholeCount (${stimulus.wholeCount}).`,
      );
    }
    if (
      !Number.isInteger(stimulus.targetParts[0]) ||
      !Number.isInteger(stimulus.targetParts[1]) ||
      stimulus.targetParts[0] < 1 ||
      stimulus.targetParts[1] < 1 ||
      stimulus.targetParts[0] + stimulus.targetParts[1] !== stimulus.wholeCount
    ) {
      errors.push(
        `Twin targetParts [${stimulus.targetParts[0]}, ${stimulus.targetParts[1]}] must sum to wholeCount (${stimulus.wholeCount}).`,
      );
    }
    if (
      stimulus.parts[0] !== stimulus.targetParts[0] ||
      stimulus.parts[1] !== stimulus.targetParts[1]
    ) {
      errors.push(
        `Twin parts [${stimulus.parts[0]}, ${stimulus.parts[1]}] must equal targetParts [${stimulus.targetParts[0]}, ${stimulus.targetParts[1]}].`,
      );
    }

    const refCheck = verifyStimulusGeometry(stimulus.referenceFrame);
    for (const err of refCheck.errors) {
      errors.push(`Twin referenceFrame: ${err}`);
    }
    if (stimulus.referenceFrame.targetCount !== stimulus.wholeCount) {
      errors.push(
        `Twin referenceFrame targetCount (${stimulus.referenceFrame.targetCount}) must equal wholeCount (${stimulus.wholeCount}).`,
      );
    }
    if (
      stimulus.referenceFrame.parts === null ||
      stimulus.referenceFrame.parts[0] !== stimulus.referenceParts[0] ||
      stimulus.referenceFrame.parts[1] !== stimulus.referenceParts[1]
    ) {
      errors.push('Twin referenceFrame parts must match referenceParts.');
    }

    const targetCheck = verifyStimulusGeometry(stimulus.targetFrame);
    for (const err of targetCheck.errors) {
      errors.push(`Twin targetFrame: ${err}`);
    }
    if (stimulus.targetFrame.targetCount !== stimulus.wholeCount) {
      errors.push(
        `Twin targetFrame targetCount (${stimulus.targetFrame.targetCount}) must equal wholeCount (${stimulus.wholeCount}).`,
      );
    }
    if (
      stimulus.targetFrame.parts === null ||
      stimulus.targetFrame.parts[0] !== stimulus.targetParts[0] ||
      stimulus.targetFrame.parts[1] !== stimulus.targetParts[1]
    ) {
      errors.push('Twin targetFrame parts must match targetParts.');
    }

    if (stimulus.matchChoices !== undefined) {
      if (stimulus.matchChoices.length !== 2) {
        errors.push(`Expected 2 matchChoices, got ${stimulus.matchChoices.length}.`);
      }
      let matchCount = 0;
      let distractorCount = 0;
      for (const choice of stimulus.matchChoices) {
        if (choice.isMatch) {
          matchCount += 1;
          if (choice.id !== 'match') {
            errors.push(`Matching choice must have id "match", got "${choice.id}".`);
          }
          if (choice.total !== stimulus.wholeCount) {
            errors.push(
              `Matching choice total (${choice.total}) must equal wholeCount (${stimulus.wholeCount}).`,
            );
          }
          if (
            choice.parts[0] !== stimulus.targetParts[0] ||
            choice.parts[1] !== stimulus.targetParts[1]
          ) {
            errors.push('Matching choice parts must equal targetParts.');
          }
        } else {
          distractorCount += 1;
          if (choice.id !== 'distractor') {
            errors.push(`Distractor choice must have id "distractor", got "${choice.id}".`);
          }
          if (choice.total === stimulus.wholeCount) {
            errors.push(
              `Distractor choice total (${choice.total}) must not equal wholeCount (${stimulus.wholeCount}).`,
            );
          }
        }
        if (choice.parts[0] + choice.parts[1] !== choice.total) {
          errors.push(
            `Choice "${choice.id}" parts [${choice.parts[0]}, ${choice.parts[1]}] must sum to total (${choice.total}).`,
          );
        }
        if (choice.frame.targetCount !== choice.total) {
          errors.push(
            `Choice "${choice.id}" frame targetCount (${choice.frame.targetCount}) must equal total (${choice.total}).`,
          );
        }
        if (
          choice.frame.parts === null ||
          choice.frame.parts[0] !== choice.parts[0] ||
          choice.frame.parts[1] !== choice.parts[1]
        ) {
          errors.push(`Choice "${choice.id}" frame parts must match choice parts.`);
        }
        const choiceCheck = verifyStimulusGeometry(choice.frame);
        for (const err of choiceCheck.errors) {
          errors.push(`Twin choice "${choice.id}": ${err}`);
        }
      }
      if (matchCount !== 1 || distractorCount !== 1) {
        errors.push(
          `Expected exactly 1 match choice and 1 distractor choice, got ${matchCount} match and ${distractorCount} distractor.`,
        );
      }
    }

    return { valid: errors.length === 0, errors };
  }

  if (stimulus.kind === 'five-frame' || stimulus.kind === 'ten-frame') {
    const expectedCapacity = stimulus.kind === 'five-frame' ? 5 : 10;
    if (
      !Number.isInteger(stimulus.targetCount) ||
      stimulus.targetCount < 1 ||
      stimulus.targetCount > expectedCapacity
    ) {
      errors.push(
        `Frame targetCount (${stimulus.targetCount}) must be an integer between 1 and ${expectedCapacity}.`,
      );
    }
    if (stimulus.cells.length !== expectedCapacity) {
      errors.push(`Expected ${expectedCapacity} frame cells, got ${stimulus.cells.length}.`);
    }
    for (let i = 0; i < stimulus.cells.length; i += 1) {
      if (stimulus.cells[i].index !== i) {
        errors.push(`Frame cell at position ${i} has mismatched index ${stimulus.cells[i].index}.`);
      }
    }
    const filledCount = stimulus.cells.filter((cell) => cell.group !== null).length;
    if (filledCount !== stimulus.targetCount) {
      errors.push(
        `Frame filled count (${filledCount}) does not equal targetCount (${stimulus.targetCount}).`,
      );
    }
    if (stimulus.parts) {
      const countA = stimulus.cells.filter((cell) => cell.group === 'A').length;
      const countB = stimulus.cells.filter((cell) => cell.group === 'B').length;
      if (
        stimulus.parts[0] + stimulus.parts[1] !== stimulus.targetCount ||
        countA !== stimulus.parts[0] ||
        countB !== stimulus.parts[1]
      ) {
        errors.push(
          `Frame parts mismatch: expected [${stimulus.parts[0]}, ${stimulus.parts[1]}], got [${countA}, ${countB}].`,
        );
      }
    }
    return { valid: errors.length === 0, errors };
  }

  if (!Number.isInteger(stimulus.targetCount) || stimulus.targetCount < 1) {
    errors.push(`Dot targetCount (${stimulus.targetCount}) must be a positive integer.`);
  }

  if (stimulus.tokens.length !== stimulus.targetCount) {
    errors.push(
      `Dot token count (${stimulus.tokens.length}) does not equal targetCount (${stimulus.targetCount}).`,
    );
  }

  const { width, height } = stimulus.viewBox;
  for (let i = 0; i < stimulus.tokens.length; i += 1) {
    const t = stimulus.tokens[i];
    if (!Number.isFinite(t.x) || !Number.isFinite(t.y) || !Number.isFinite(t.r) || t.r <= 0) {
      errors.push(`Token ${t.id} contains non-finite coordinates or non-positive radius.`);
      continue;
    }
    const minX = DOT_CANVAS.padding + t.r;
    const maxX = width - DOT_CANVAS.padding - t.r;
    const minY = DOT_CANVAS.padding + t.r;
    const maxY = height - DOT_CANVAS.padding - t.r;
    if (t.x < minX || t.x > maxX || t.y < minY || t.y > maxY) {
      errors.push(`Token ${t.id} (${t.x}, ${t.y}) exceeds safe viewport bounds.`);
    }

    for (let j = i + 1; j < stimulus.tokens.length; j += 1) {
      const other = stimulus.tokens[j];
      if (
        !Number.isFinite(other.x) ||
        !Number.isFinite(other.y) ||
        !Number.isFinite(other.r) ||
        other.r <= 0
      ) {
        continue;
      }
      const minRequired = t.r + other.r + DOT_CANVAS.minGap;
      const dist = distance(t, other);
      if (dist + 1e-6 < minRequired) {
        errors.push(
          `Tokens ${t.id} and ${other.id} overlap or violate minGap: dist=${dist.toFixed(2)} < ${minRequired}.`,
        );
      }
    }
  }

  if (stimulus.parts) {
    const countA = stimulus.tokens.filter((t) => t.group === 'A').length;
    const countB = stimulus.tokens.filter((t) => t.group === 'B').length;
    if (
      stimulus.parts[0] + stimulus.parts[1] !== stimulus.targetCount ||
      countA !== stimulus.parts[0] ||
      countB !== stimulus.parts[1]
    ) {
      errors.push(
        `Dot parts mismatch: expected [${stimulus.parts[0]}, ${stimulus.parts[1]}], got [${countA}, ${countB}].`,
      );
    }
  }

  return { valid: errors.length === 0, errors };
}
