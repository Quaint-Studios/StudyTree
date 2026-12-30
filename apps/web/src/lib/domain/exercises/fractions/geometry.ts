/**
 * Pure deterministic geometry computations and invariant verifiers for Stage 2 Fractions.
 *
 * Guarantees finite coordinates, non-overlapping segment/tick ordering, and strict
 * [0, 100]% containment across equal-cut bars, unequal-fourth ladders, bare 0..1 / 0..2
 * number lines, parabolic hop arcs, residual-to-1 calipers, and ordering staircases.
 */

import type {
  BarDualCueFill,
  BarSeamGeometry,
  BarSegmentGeometry,
  BrokenClaimGeometry,
  BrokenClaimPieceGeometry,
  DuelComparePuzzleSpec,
  DuelProofGeometry,
  EqualBarGeometry,
  FractionsGeometryVerification,
  FractionsMissDetail,
  FractionsTone,
  GapBracketGeometry,
  MultiSelectEquivPuzzleSpec,
  MultiSelectProofGeometry,
  MultiSelectProofRowGeometry,
  NumberLineAttempt1Landmark,
  NumberLineGeometry,
  NumberLineHopArcGeometry,
  NumberLinePuzzleSpec,
  NumberLineStepDirection,
  NumberLineTickGeometry,
  OrderSlotIndex,
  OrderSlotsTuple,
  OrderThreeProofGeometry,
  OrderThreeRulerTick,
  OrderThreeStaircaseRow,
  OrderThreePuzzleSpec,
  TickMistakeGeometry,
  TickMistakePuzzleSpec,
} from '#lib/domain/exercises/fractions/types.ts';

export const NUMBER_LINE_KEYBOARD_STEP = 0.05;
export const NUMBER_LINE_KEYBOARD_FINE_STEP = 0.01;
export const NUMBER_LINE_ARC_VIEWBOX = Object.freeze({
  width: 1000,
  height: 50,
  baseY: 46,
  peakY: 6,
});

export function clampPct(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.max(0, Math.min(100, value));
}

export function roundPct(value: number): number {
  return Math.round(clampPct(value) * 10000) / 10000;
}

export function fillCueForTone(tone: FractionsTone): BarDualCueFill {
  return tone === 'sky' ? 'diagonal-hatch-45' : 'solid';
}

export interface EqualBarGeometryInput {
  readonly cuts: number;
  readonly shaded: number;
  readonly tone: FractionsTone;
  readonly mergeOddSeams?: boolean;
  readonly overlayFractions?: readonly number[];
}

export function computeEqualBarGeometry(input: EqualBarGeometryInput): EqualBarGeometry {
  const safeCuts = Number.isInteger(input.cuts) ? Math.max(1, Math.min(12, input.cuts)) : 2;
  const safeShaded = Number.isInteger(input.shaded)
    ? Math.max(0, Math.min(safeCuts, input.shaded))
    : 0;
  const fillCue = fillCueForTone(input.tone);
  const mergeOddSeams = Boolean(input.mergeOddSeams);

  const segments: BarSegmentGeometry[] = [];
  for (let i = 0; i < safeCuts; i += 1) {
    const leftPct = roundPct((i / safeCuts) * 100);
    const rightPct = i === safeCuts - 1 ? 100 : roundPct(((i + 1) / safeCuts) * 100);
    const widthPct = roundPct(rightPct - leftPct);
    segments.push({
      index: i,
      leftPct,
      widthPct,
      rightPct,
      shaded: i < safeShaded,
      tone: input.tone,
      fillCue,
    });
  }

  const seams: BarSeamGeometry[] = [];
  for (let i = 1; i < safeCuts; i += 1) {
    const merging = mergeOddSeams && i % 2 === 1;
    seams.push({
      index: i,
      leftPct: roundPct((i / safeCuts) * 100),
      shadedEdge: i < safeShaded,
      merging,
      finalOpacity: merging ? 0 : 1,
    });
  }

  const overlaySeamsPct: number[] = [];
  if (input.overlayFractions) {
    for (const frac of input.overlayFractions) {
      if (Number.isFinite(frac) && frac > 0 && frac < 1) {
        overlaySeamsPct.push(roundPct(frac * 100));
      }
    }
    overlaySeamsPct.sort((a, b) => a - b);
  }

  return {
    cuts: safeCuts,
    shaded: safeShaded,
    shadedPct: roundPct((safeShaded / safeCuts) * 100),
    tone: input.tone,
    fillCue,
    segments,
    seams,
    overlaySeamsPct,
  };
}

/**
 * Computes strictly interior fractional cut positions that subdivide a reference bar of
 * `refDen` equal pieces into `resolvedCuts` equal pieces, excluding existing reference seams.
 */
export function computeRefSplitOverlayFractions(
  refDen: number,
  resolvedCuts: number,
): readonly number[] {
  if (
    !Number.isInteger(refDen) ||
    !Number.isInteger(resolvedCuts) ||
    refDen < 2 ||
    resolvedCuts <= refDen ||
    resolvedCuts % refDen !== 0
  ) {
    return [];
  }
  const fractions: number[] = [];
  for (let k = 1; k < resolvedCuts; k += 1) {
    if ((k * refDen) % resolvedCuts === 0) {
      continue;
    }
    fractions.push(k / resolvedCuts);
  }
  return fractions;
}

export function computeBrokenClaimGeometry(
  pieces: readonly [number, number, number, number],
): BrokenClaimGeometry {
  const referenceQuarters: BarSegmentGeometry[] = [0, 1, 2, 3].map((index) => ({
    index,
    leftPct: index * 25,
    widthPct: 25,
    rightPct: (index + 1) * 25,
    shaded: index === 0,
    tone: 'amber',
    fillCue: 'solid',
  }));

  const pieceGeometries: BrokenClaimPieceGeometry[] = [];
  let cursor = 0;
  for (let i = 0; i < 4; i += 1) {
    const rawW = Number.isFinite(pieces[i]) ? Math.max(0, pieces[i]) : 0;
    const widthPct = roundPct(rawW);
    const initialLeftPct = roundPct(cursor);
    cursor += rawW;
    const initialRightPct = i === 3 ? 100 : roundPct(cursor);
    pieceGeometries.push({
      index: i,
      widthPct,
      initialLeftPct,
      initialRightPct,
      stackedLeftPct: 0,
      stackedRowIndex: i,
      isShaded: i === 0,
      isShorterThanQuarter: widthPct < 25,
    });
  }

  return {
    referenceQuarters,
    quarterGuidePct: 25,
    pieces: pieceGeometries,
  };
}

export function computeGapBracketGeometry(
  userPctRaw: number,
  targetPctRaw: number,
): GapBracketGeometry {
  const userPct = roundPct(userPctRaw);
  const targetPct = roundPct(targetPctRaw);
  const diff = userPct - targetPct;
  const direction = Math.abs(diff) < 1e-4 ? 'exact' : diff < 0 ? 'short' : 'long';
  const leftPct = roundPct(Math.min(userPct, targetPct));
  const rightPct = roundPct(Math.max(userPct, targetPct));
  const widthPct = roundPct(rightPct - leftPct);
  const midPct = roundPct(leftPct + widthPct / 2);

  return {
    leftPct,
    widthPct,
    rightPct,
    midPct,
    direction,
  };
}

export function roundNumberLineValue(value: number, maxVal: 1 | 2): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const clamped = Math.max(0, Math.min(maxVal, value));
  return Math.round(clamped * 200) / 200;
}

export function mapValueToNumberLinePct(value: number, maxVal: 1 | 2): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return roundPct((value / maxVal) * 100);
}

export function stepNumberLineValue(
  currentValue: number,
  pinPlaced: boolean,
  maxVal: 1 | 2,
  direction: NumberLineStepDirection,
  fine = false,
): number {
  if (direction === 'home') {
    return 0;
  }
  if (direction === 'end') {
    return maxVal;
  }
  const step = fine ? NUMBER_LINE_KEYBOARD_FINE_STEP : NUMBER_LINE_KEYBOARD_STEP;
  const base = pinPlaced ? currentValue : 0;
  const raw = direction === 'right' ? base + step : base - step;
  return roundNumberLineValue(raw, maxVal);
}

export function isNumberLineHit(pinValue: number, targetVal: number, tolerance: number): boolean {
  if (!Number.isFinite(pinValue) || !Number.isFinite(targetVal) || !Number.isFinite(tolerance)) {
    return false;
  }
  return Math.abs(pinValue - targetVal) <= tolerance + 1e-9;
}

export interface ComputeNumberLineGeometryInput {
  readonly puzzle: NumberLinePuzzleSpec;
  readonly pinPlaced: boolean;
  readonly pinValue: number;
  readonly isCorrect: boolean;
  readonly isRetryMiss: boolean;
  readonly revealProof: boolean;
  readonly missDetail: FractionsMissDetail | null;
}

export function computeNumberLineGeometry(
  input: ComputeNumberLineGeometryInput,
): NumberLineGeometry {
  const { puzzle, pinPlaced, pinValue, isCorrect, isRetryMiss, revealProof, missDetail } = input;
  const maxVal = puzzle.maxVal;

  const endpoints: NumberLineTickGeometry[] = puzzle.endpoints.map((ep) => ({
    value: ep,
    pct: mapValueToNumberLinePct(ep, maxVal),
    label: String(ep),
    kind: 'major',
  }));

  const displayPinValue = isCorrect ? puzzle.targetVal : pinValue;
  const pinPct = pinPlaced ? mapValueToNumberLinePct(displayPinValue, maxVal) : null;

  let attempt1Landmark: NumberLineAttempt1Landmark | null = null;
  if (isRetryMiss && !revealProof) {
    if (puzzle.nlMode === 'three-fourths' || puzzle.nlMode === 'two-fifths') {
      attempt1Landmark = { kind: 'amber-tick', pct: 50, label: '1/2' };
    } else if (puzzle.nlMode === 'five-fourths' || puzzle.nlMode === 'three-halves') {
      if (missDetail === 'at-or-below-one') {
        attempt1Landmark = {
          kind: 'span-highlight',
          leftPct: 0,
          widthPct: 50,
          label: `${puzzle.targetDen}/${puzzle.targetDen} = 1`,
          labelPct: 25,
        };
      } else if (missDetail === 'too-far-past-one') {
        attempt1Landmark = {
          kind: 'amber-tick',
          pct: 75,
          label: 'Halfway to 2',
        };
      } else {
        attempt1Landmark = {
          kind: 'span-highlight',
          leftPct: 50,
          widthPct: 50,
          label: null,
          labelPct: null,
        };
      }
    } else if (puzzle.nlMode === 'half-warmup') {
      attempt1Landmark = {
        kind: 'span-highlight',
        leftPct: 0,
        widthPct: mapValueToNumberLinePct(pinValue, 1),
        label: null,
        labelPct: null,
      };
    }
  }

  const proofTicks: NumberLineTickGeometry[] = [];
  const hopArcs: NumberLineHopArcGeometry[] = [];
  let targetPct: number | null = null;
  let wholePillLabel: string | null = null;

  if (revealProof) {
    const totalParts = maxVal * puzzle.targetDen;
    for (let t = 1; t < totalParts; t += 1) {
      if (t % puzzle.targetDen === 0) {
        continue;
      }
      const value = t / puzzle.targetDen;
      proofTicks.push({
        value,
        pct: roundPct((t / totalParts) * 100),
        label: null,
        kind: 'proof',
      });
    }

    const stepW = NUMBER_LINE_ARC_VIEWBOX.width / totalParts;
    const hopsToDraw = puzzle.nlMode === 'half-warmup' ? 2 : puzzle.targetNum;
    for (let h = 0; h < hopsToDraw; h += 1) {
      const startPct = roundPct((h / totalParts) * 100);
      const endPct = roundPct(((h + 1) / totalParts) * 100);
      const x1 = Math.round(h * stepW * 100) / 100;
      const x2 = Math.round((h + 1) * stepW * 100) / 100;
      const xm = Math.round(((x1 + x2) / 2) * 100) / 100;
      const isPastOne = maxVal > 1 && h >= puzzle.targetDen;
      const isSecondHalfConfirm = puzzle.nlMode === 'half-warmup' && h === 1;
      hopArcs.push({
        index: h,
        startPct,
        endPct,
        x1,
        xm,
        x2,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: isPastOne || isSecondHalfConfirm ? 'sky' : 'leaf',
        dashed: false,
      });
    }

    targetPct = mapValueToNumberLinePct(puzzle.targetVal, maxVal);
    if (maxVal === 2) {
      wholePillLabel = `${puzzle.targetDen}/${puzzle.targetDen} = 1`;
    }
  }

  return {
    maxVal,
    endpoints,
    pinPct,
    attempt1Landmark,
    proofTicks,
    hopArcs,
    targetPct,
    wholePillLabel,
  };
}

export function computeTickMistakeGeometry(
  puzzle: TickMistakePuzzleSpec,
  revealProof: boolean,
): TickMistakeGeometry {
  const totalSpaces = puzzle.interiorTicks + 1;
  const endpoints: NumberLineTickGeometry[] = [
    { value: 0, pct: 0, label: '0', kind: 'major' },
    { value: 1, pct: 100, label: '1', kind: 'major' },
  ];

  const interiorTicks: NumberLineTickGeometry[] = [];
  for (let i = 1; i <= puzzle.interiorTicks; i += 1) {
    interiorTicks.push({
      value: i / totalSpaces,
      pct: roundPct((i / totalSpaces) * 100),
      label: null,
      kind: 'interior',
    });
  }

  const pinPct = roundPct((puzzle.pinFraction[0] / puzzle.pinFraction[1]) * 100);
  const trueMarkerPct = revealProof
    ? roundPct((puzzle.trueFraction[0] / puzzle.trueFraction[1]) * 100)
    : null;

  const hopArcs: NumberLineHopArcGeometry[] = [];
  if (revealProof) {
    const stepW = NUMBER_LINE_ARC_VIEWBOX.width / totalSpaces;
    for (let h = 0; h < totalSpaces; h += 1) {
      const x1 = Math.round(h * stepW * 100) / 100;
      const x2 = Math.round((h + 1) * stepW * 100) / 100;
      const xm = Math.round(((x1 + x2) / 2) * 100) / 100;
      const pastPin = h >= puzzle.pinFraction[0];
      hopArcs.push({
        index: h,
        startPct: roundPct((h / totalSpaces) * 100),
        endPct: roundPct(((h + 1) / totalSpaces) * 100),
        x1,
        xm,
        x2,
        yBase: NUMBER_LINE_ARC_VIEWBOX.baseY,
        yPeak: NUMBER_LINE_ARC_VIEWBOX.peakY,
        tone: pastPin ? 'muted' : 'amber',
        dashed: pastPin,
      });
    }
  }

  return {
    endpoints,
    interiorTicks,
    pinPct,
    trueMarkerPct,
    hopArcs,
  };
}

export function computeMultiSelectProofGeometry(
  puzzle: MultiSelectEquivPuzzleSpec,
): MultiSelectProofGeometry {
  const rows: MultiSelectProofRowGeometry[] = puzzle.options.map((opt) => {
    const tone: FractionsTone = opt.isHalf ? 'leaf' : 'sky';
    const bar = computeEqualBarGeometry({ cuts: opt.den, shaded: opt.num, tone });
    let shortfallRangePct: readonly [number, number] | null = null;
    if (!opt.isHalf) {
      const low = roundPct(Math.min(bar.shadedPct, 50));
      const high = roundPct(Math.max(bar.shadedPct, 50));
      shortfallRangePct = [low, high] as const;
    }
    return {
      id: opt.id,
      num: opt.num,
      den: opt.den,
      isHalf: opt.isHalf,
      bar,
      shortfallRangePct,
    };
  });

  return {
    landmarkPct: 50,
    rows,
  };
}

export function computeDuelProofGeometry(puzzle: DuelComparePuzzleSpec): DuelProofGeometry {
  const leftBar = computeEqualBarGeometry({
    cuts: puzzle.left.den,
    shaded: puzzle.left.num,
    tone: puzzle.left.tone,
  });
  const rightBar = computeEqualBarGeometry({
    cuts: puzzle.right.den,
    shaded: puzzle.right.num,
    tone: puzzle.right.tone,
  });
  const isResidual = puzzle.proofStyle === 'residual-to-one';
  const leftGapNum = puzzle.left.den - puzzle.left.num;
  const rightGapNum = puzzle.right.den - puzzle.right.num;

  return {
    proofStyle: puzzle.proofStyle,
    leftBar,
    rightBar,
    guidePct: isResidual ? 100 : 50,
    leftResidualPct: isResidual ? roundPct((leftGapNum / puzzle.left.den) * 100) : 0,
    rightResidualPct: isResidual ? roundPct((rightGapNum / puzzle.right.den) * 100) : 0,
    leftResidualLabel: isResidual ? `${leftGapNum}/${puzzle.left.den} left` : null,
    rightResidualLabel: isResidual ? `${rightGapNum}/${puzzle.right.den} left` : null,
  };
}

export function computeOrderThreeProofGeometry(
  puzzle: OrderThreePuzzleSpec,
  slots: OrderSlotsTuple,
): OrderThreeProofGeometry {
  const rulerTicks: readonly [OrderThreeRulerTick, OrderThreeRulerTick, OrderThreeRulerTick] = [
    { value: 0, pct: 0, label: '0' },
    { value: 0.5, pct: 50, label: '1/2' },
    { value: 1, pct: 100, label: '1' },
  ];

  const tileMap = new Map(puzzle.tiles.map((t) => [t.id, t]));
  const placedTiles = slots.map((id) => (id !== null ? (tileMap.get(id) ?? null) : null));
  const rows: OrderThreeStaircaseRow[] = [];

  for (let i = 0; i < 3; i += 1) {
    const tile = placedTiles[i];
    if (!tile) {
      continue;
    }
    const prevTile = i > 0 ? placedTiles[i - 1] : null;
    const nextTile = i < 2 ? placedTiles[i + 1] : null;
    const isOutOfOrder =
      (prevTile !== null && prevTile.num * tile.den > tile.num * prevTile.den) ||
      (nextTile !== null && tile.num * nextTile.den > nextTile.num * tile.den);

    rows.push({
      slotIndex: i as OrderSlotIndex,
      tileId: tile.id,
      num: tile.num,
      den: tile.den,
      tone: tile.tone,
      fillCue: fillCueForTone(tile.tone),
      fillPct: roundPct((tile.num / tile.den) * 100),
      isOutOfOrder,
    });
  }

  return {
    rulerTicks,
    rows,
  };
}

function isPctInBounds(value: number): boolean {
  return Number.isFinite(value) && value >= 0 && value <= 100;
}

export function verifyEqualBarGeometry(bar: EqualBarGeometry): FractionsGeometryVerification {
  const errors: string[] = [];
  if (!isPctInBounds(bar.shadedPct)) {
    errors.push(`shadedPct (${bar.shadedPct}) is out of [0, 100] bounds.`);
  }
  if (bar.segments.length !== bar.cuts) {
    errors.push(`Expected ${bar.cuts} segments, got ${bar.segments.length}.`);
  }
  let prevRight = 0;
  for (let i = 0; i < bar.segments.length; i += 1) {
    const seg = bar.segments[i];
    if (
      !isPctInBounds(seg.leftPct) ||
      !isPctInBounds(seg.rightPct) ||
      !isPctInBounds(seg.widthPct) ||
      seg.widthPct <= 0
    ) {
      errors.push(`Segment ${i} has invalid bounds.`);
    }
    if (Math.abs(seg.leftPct - prevRight) > 1e-3) {
      errors.push(`Segment ${i} overlaps or gaps with predecessor.`);
    }
    if (seg.rightPct <= seg.leftPct) {
      errors.push(`Segment ${i} rightPct <= leftPct.`);
    }
    prevRight = seg.rightPct;
  }
  if (bar.segments.length > 0 && Math.abs(prevRight - 100) > 1e-3) {
    errors.push(`Segments end at ${prevRight}% instead of 100%.`);
  }

  let prevSeam = 0;
  for (const seam of bar.seams) {
    if (!isPctInBounds(seam.leftPct) || seam.leftPct <= prevSeam || seam.leftPct >= 100) {
      errors.push(`Seam ${seam.index} position (${seam.leftPct}) is unordered or out of bounds.`);
    }
    if (seam.merging && seam.finalOpacity !== 0) {
      errors.push(`Merging seam ${seam.index} must have finalOpacity === 0.`);
    }
    prevSeam = seam.leftPct;
  }

  for (const ov of bar.overlaySeamsPct) {
    if (!Number.isFinite(ov) || ov <= 0 || ov >= 100) {
      errors.push(`Overlay seam (${ov}) must be strictly in (0, 100).`);
    }
  }

  return { valid: errors.length === 0, errors };
}

export function verifyBrokenClaimGeometry(
  geometry: BrokenClaimGeometry,
): FractionsGeometryVerification {
  const errors: string[] = [];
  if (geometry.referenceQuarters.length !== 4 || geometry.pieces.length !== 4) {
    errors.push('Broken claim must have 4 reference quarters and 4 pieces.');
  }
  let cursor = 0;
  for (let i = 0; i < geometry.pieces.length; i += 1) {
    const piece = geometry.pieces[i];
    if (
      !isPctInBounds(piece.widthPct) ||
      piece.widthPct <= 0 ||
      !isPctInBounds(piece.initialLeftPct) ||
      !isPctInBounds(piece.initialRightPct)
    ) {
      errors.push(`Piece ${i} has invalid bounds.`);
    }
    if (Math.abs(piece.initialLeftPct - cursor) > 1e-3) {
      errors.push(`Piece ${i} initialLeftPct does not align contiguously.`);
    }
    if (piece.stackedLeftPct !== 0 || piece.stackedRowIndex !== i) {
      errors.push(`Piece ${i} stacked ladder placement is invalid.`);
    }
    cursor = piece.initialRightPct;
  }
  if (Math.abs(cursor - 100) > 1e-3) {
    errors.push(`Broken claim pieces sum to ${cursor}% instead of 100%.`);
  }
  return { valid: errors.length === 0, errors };
}

export function verifyNumberLineGeometry(
  geometry: NumberLineGeometry,
): FractionsGeometryVerification {
  const errors: string[] = [];
  if (geometry.pinPct !== null && !isPctInBounds(geometry.pinPct)) {
    errors.push(`pinPct (${geometry.pinPct}) out of bounds.`);
  }
  if (geometry.targetPct !== null && !isPctInBounds(geometry.targetPct)) {
    errors.push(`targetPct (${geometry.targetPct}) out of bounds.`);
  }

  let prevEndpoint = -1;
  for (const ep of geometry.endpoints) {
    if (!isPctInBounds(ep.pct) || ep.pct <= prevEndpoint) {
      errors.push(`Endpoint ${ep.value} pct (${ep.pct}) is unordered or out of bounds.`);
    }
    prevEndpoint = ep.pct;
  }

  let prevTick = 0;
  for (const tick of geometry.proofTicks) {
    if (!isPctInBounds(tick.pct) || tick.pct <= prevTick || tick.pct >= 100) {
      errors.push(`Proof tick pct (${tick.pct}) is unordered or out of bounds.`);
    }
    prevTick = tick.pct;
  }

  let prevArcEnd = 0;
  for (const arc of geometry.hopArcs) {
    if (
      !isPctInBounds(arc.startPct) ||
      !isPctInBounds(arc.endPct) ||
      arc.endPct <= arc.startPct ||
      arc.startPct + 1e-3 < prevArcEnd
    ) {
      errors.push(`Hop arc ${arc.index} percentages are invalid or overlapping.`);
    }
    if (
      !Number.isFinite(arc.x1) ||
      !Number.isFinite(arc.xm) ||
      !Number.isFinite(arc.x2) ||
      arc.x1 < 0 ||
      arc.x2 > NUMBER_LINE_ARC_VIEWBOX.width ||
      arc.x2 <= arc.x1
    ) {
      errors.push(`Hop arc ${arc.index} SVG coordinates are out of viewBox bounds.`);
    }
    prevArcEnd = arc.endPct;
  }

  if (geometry.attempt1Landmark) {
    if (geometry.attempt1Landmark.kind === 'amber-tick') {
      if (!isPctInBounds(geometry.attempt1Landmark.pct)) {
        errors.push('Attempt-1 amber tick out of bounds.');
      }
    } else {
      const { leftPct, widthPct } = geometry.attempt1Landmark;
      if (!isPctInBounds(leftPct) || !isPctInBounds(widthPct) || leftPct + widthPct > 100 + 1e-3) {
        errors.push('Attempt-1 span highlight out of [0, 100] bounds.');
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

export function verifyDuelProofGeometry(
  geometry: DuelProofGeometry,
): FractionsGeometryVerification {
  const errors: string[] = [];
  const leftCheck = verifyEqualBarGeometry(geometry.leftBar);
  const rightCheck = verifyEqualBarGeometry(geometry.rightBar);
  errors.push(...leftCheck.errors, ...rightCheck.errors);
  if (!isPctInBounds(geometry.leftResidualPct) || !isPctInBounds(geometry.rightResidualPct)) {
    errors.push('Residual percentage out of [0, 100] bounds.');
  }
  if (geometry.proofStyle === 'residual-to-one') {
    if (Math.abs(geometry.leftBar.shadedPct + geometry.leftResidualPct - 100) > 1e-2) {
      errors.push('Left shadedPct + leftResidualPct must equal 100%.');
    }
    if (Math.abs(geometry.rightBar.shadedPct + geometry.rightResidualPct - 100) > 1e-2) {
      errors.push('Right shadedPct + rightResidualPct must equal 100%.');
    }
  }
  return { valid: errors.length === 0, errors };
}

export function verifyOrderThreeProofGeometry(
  geometry: OrderThreeProofGeometry,
): FractionsGeometryVerification {
  const errors: string[] = [];
  if (
    geometry.rulerTicks[0].pct !== 0 ||
    geometry.rulerTicks[1].pct !== 50 ||
    geometry.rulerTicks[2].pct !== 100
  ) {
    errors.push('Order-three ruler ticks must be at 0%, 50%, and 100%.');
  }
  for (const row of geometry.rows) {
    if (!isPctInBounds(row.fillPct) || row.fillPct <= 0) {
      errors.push(`Order-three row ${row.tileId} fillPct (${row.fillPct}) is out of bounds.`);
    }
  }
  return { valid: errors.length === 0, errors };
}

export function verifyTickMistakeGeometry(
  geometry: TickMistakeGeometry,
): FractionsGeometryVerification {
  const errors: string[] = [];
  if (!isPctInBounds(geometry.pinPct)) {
    errors.push(`Tick-mistake pinPct (${geometry.pinPct}) out of bounds.`);
  }
  if (geometry.trueMarkerPct !== null && !isPctInBounds(geometry.trueMarkerPct)) {
    errors.push(`Tick-mistake trueMarkerPct (${geometry.trueMarkerPct}) out of bounds.`);
  }
  let prevTick = 0;
  for (const tick of geometry.interiorTicks) {
    if (!isPctInBounds(tick.pct) || tick.pct <= prevTick || tick.pct >= 100) {
      errors.push(`Interior tick pct (${tick.pct}) unordered or out of bounds.`);
    }
    prevTick = tick.pct;
  }
  let prevArcEnd = 0;
  for (const arc of geometry.hopArcs) {
    if (
      !isPctInBounds(arc.startPct) ||
      !isPctInBounds(arc.endPct) ||
      arc.endPct <= arc.startPct ||
      arc.startPct + 1e-3 < prevArcEnd
    ) {
      errors.push(`Tick-mistake hop arc ${arc.index} bounds invalid.`);
    }
    prevArcEnd = arc.endPct;
  }
  return { valid: errors.length === 0, errors };
}

export function verifyMultiSelectProofGeometry(
  geometry: MultiSelectProofGeometry,
): FractionsGeometryVerification {
  const errors: string[] = [];
  if (geometry.landmarkPct !== 50) {
    errors.push(`Multi-select landmarkPct must be 50, got ${geometry.landmarkPct}.`);
  }
  for (const row of geometry.rows) {
    const barCheck = verifyEqualBarGeometry(row.bar);
    errors.push(...barCheck.errors);
    if (row.shortfallRangePct !== null) {
      const [low, high] = row.shortfallRangePct;
      if (!isPctInBounds(low) || !isPctInBounds(high) || high <= low) {
        errors.push(`Shortfall range [${low}, ${high}] invalid for ${row.id}.`);
      }
    }
  }
  return { valid: errors.length === 0, errors };
}

export function verifyGapBracketGeometry(
  bracket: GapBracketGeometry,
): FractionsGeometryVerification {
  const errors: string[] = [];
  if (
    !isPctInBounds(bracket.leftPct) ||
    !isPctInBounds(bracket.rightPct) ||
    !isPctInBounds(bracket.widthPct) ||
    !isPctInBounds(bracket.midPct)
  ) {
    errors.push('Gap bracket percentages must be within [0, 100].');
  }
  if (bracket.rightPct + 1e-3 < bracket.leftPct) {
    errors.push('Gap bracket rightPct must be >= leftPct.');
  }
  if (Math.abs(bracket.rightPct - bracket.leftPct - bracket.widthPct) > 1e-2) {
    errors.push('Gap bracket widthPct must match rightPct - leftPct.');
  }
  return { valid: errors.length === 0, errors };
}
