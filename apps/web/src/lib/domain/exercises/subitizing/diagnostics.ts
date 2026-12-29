/**
 * Pure misconception diagnostic classifier & remediation round generator for Subitizing.
 *
 * Classifies four subitizing misconception patterns:
 * - `serial-counting-regression`
 * - `canonical-rigidity`
 * - `grouping-blindness`
 * - `off-by-one-boundary-slip`
 *
 * Zero child PII is accepted, stored, or emitted.
 */

import type {
  AttemptRecord,
  DiagnosticCode,
  SubitizingRoundSpec,
  SubitizingTimingConfig,
} from '#lib/domain/exercises/subitizing/types.ts';

export const SERIAL_COUNTING_LATENCY_MS = 4500;
export const SERIAL_COUNTING_PEEK_THRESHOLD = 2;

export interface ClassifyAttemptInput {
  readonly round: SubitizingRoundSpec;
  readonly answeredCount: number;
  readonly peekCount: number;
  readonly latencyMs: number;
  readonly usedSteadyMode: boolean;
  readonly priorAttempts: readonly AttemptRecord[];
}

export function classifyAttempt(input: ClassifyAttemptInput): DiagnosticCode | null {
  const { round, answeredCount, peekCount, latencyMs, usedSteadyMode, priorAttempts } = input;
  const target = round.targetCount;
  const correct = answeredCount === target;

  // Repeated peeks, or high latency paired with a peek or miss on small Flash sets,
  // indicate serial counting rather than post-flash motor response latency.
  if (!usedSteadyMode && target >= 2 && target <= 4) {
    const repeatedPeeks = peekCount >= SERIAL_COUNTING_PEEK_THRESHOLD;
    const slowWithPeekOrMiss =
      latencyMs >= SERIAL_COUNTING_LATENCY_MS && (peekCount >= 1 || !correct);
    if (repeatedPeeks || slowWithPeekOrMiss) {
      return 'serial-counting-regression';
    }
  }

  if (correct) {
    return null;
  }

  // Twin-frame visual-match and build-other-way rounds provide inline side-by-side proof on miss.
  if (round.layout === 'twin-frame') {
    return null;
  }

  // Misses on conceptual sets (n = 5..10) indicate difficulty grouping parts.
  if (target >= 5) {
    return 'grouping-blindness';
  }

  // Missing irregular scatter after solving the same canonical dice pattern indicates canonical rigidity.
  if (round.layout === 'irregular-scatter' && (target === 3 || target === 4)) {
    const solvedSameCanonical = priorAttempts.some(
      (attempt) =>
        attempt.correct && attempt.layout === 'canonical-dice' && attempt.targetCount === target,
    );
    const alreadySolvedScatter = priorAttempts.some(
      (attempt) =>
        attempt.correct && attempt.layout === 'irregular-scatter' && attempt.targetCount === target,
    );
    if (solvedSameCanonical && !alreadySolvedScatter) {
      return 'canonical-rigidity';
    }
  }

  // A first off-by-one miss at the upper perceptual boundary (n = 4) indicates a boundary slip.
  if (target === 4 && Math.abs(answeredCount - target) === 1) {
    const hadPriorBoundaryMiss = priorAttempts.some(
      (attempt) => !attempt.correct && attempt.targetCount === 4,
    );
    if (!hadPriorBoundaryMiss) {
      return 'off-by-one-boundary-slip';
    }
  }

  return null;
}

function buildConceptualSplit(targetCount: number): readonly [number, number] {
  if (targetCount <= 5) {
    const a = Math.min(3, Math.max(1, targetCount - 1));
    return [a, targetCount - a] as const;
  }
  return [5, targetCount - 5] as const;
}

function resolveGroupingScaffoldParts(
  failedRound: SubitizingRoundSpec,
  targetCount: number,
): readonly [number, number] {
  const parts = failedRound.parts;
  if (
    parts !== undefined &&
    Number.isInteger(parts[0]) &&
    Number.isInteger(parts[1]) &&
    parts[0] >= 1 &&
    parts[1] >= 1 &&
    parts[0] + parts[1] === targetCount
  ) {
    return [parts[0], parts[1]] as const;
  }
  return buildConceptualSplit(targetCount);
}

function clampFlashMs(
  ms: number,
  timing?: Pick<SubitizingTimingConfig, 'minFlashMs' | 'maxFlashMs'>,
): number {
  if (!timing) {
    return ms;
  }
  return Math.max(timing.minFlashMs, Math.min(timing.maxFlashMs, ms));
}

export function buildRemediationRound(
  code: DiagnosticCode,
  failedRound: SubitizingRoundSpec,
  remediationNumber: number,
  timing?: Pick<SubitizingTimingConfig, 'minFlashMs' | 'maxFlashMs'>,
): SubitizingRoundSpec {
  const suffix = `rem-${remediationNumber}`;

  switch (code) {
    case 'serial-counting-regression': {
      const stepDownTarget = failedRound.targetCount > 2 ? failedRound.targetCount - 1 : 2;
      return {
        id: `${suffix}-step-down-${stepDownTarget}`,
        layout: 'canonical-dice',
        targetCount: stepDownTarget,
        maxKeys: 5,
        shape: 'cushion',
        flashMs: clampFlashMs(1000, timing),
        band: 'remediation',
        remediationFor: code,
      };
    }

    case 'canonical-rigidity': {
      const target = Math.max(1, Math.min(10, failedRound.targetCount));
      return {
        id: `${suffix}-layout-bridge-${target}`,
        layout: 'irregular-scatter',
        targetCount: target,
        maxKeys: target <= 5 ? 5 : 10,
        shape: 'cushion',
        flashMs: clampFlashMs(1050, timing),
        band: 'remediation',
        remediationFor: code,
      };
    }

    case 'grouping-blindness': {
      const target = Math.max(5, Math.min(10, failedRound.targetCount));
      const isFiveFrame = target === 5;
      return {
        id: `${suffix}-parts-scaffold-${target}`,
        layout: isFiveFrame ? 'five-frame' : 'ten-frame',
        targetCount: target,
        parts: resolveGroupingScaffoldParts(failedRound, target),
        maxKeys: isFiveFrame ? 5 : 10,
        shape: 'cushion',
        flashMs: clampFlashMs(1000, timing),
        band: 'remediation',
        remediationFor: code,
        ...(failedRound.emptyWellOutline ? { emptyWellOutline: true } : {}),
      };
    }

    case 'off-by-one-boundary-slip': {
      const alternateLayout =
        failedRound.layout === 'canonical-dice' ? 'irregular-scatter' : 'canonical-dice';
      return {
        id: `${suffix}-boundary-retry-4`,
        layout: alternateLayout,
        targetCount: 4,
        maxKeys: 5,
        shape: 'cushion',
        flashMs: clampFlashMs(950, timing),
        band: 'remediation',
        remediationFor: code,
      };
    }
  }
}
