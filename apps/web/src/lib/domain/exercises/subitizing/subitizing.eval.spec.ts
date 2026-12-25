/**
 * Deterministic Zero-Cost Curriculum Evals for Stage 1 Math 01. Subitizing.
 *
 * Verifies:
 * - 1,000-seed geometric non-overlap and viewport containment across all layouts (n = 1..10).
 * - Symmetric, asymmetric, and n = 1 grouped-clusters splits plus verifier self-checks.
 * - 100-seed MVU reachability, solvability, remediation caps, non-PII telemetry, and determinism.
 */

import { describe, expect, it } from 'vitest';
import {
  buildTeachStimulus,
  DOT_CANVAS,
  generateStimulus,
  getCurrentRound,
  initSubitizing,
  parseSubitizingLessonSpec,
  SUBITIZING_DEFAULT_SPEC,
  updateSubitizing,
  verifyStimulusGeometry,
  type AttemptRecord,
  type DotStimulus,
  type FiveFrameStimulus,
  type SubitizingRoundSpec,
} from '#lib/domain/exercises/subitizing/index.ts';

const ALLOWED_ATTEMPT_KEYS = new Set<keyof AttemptRecord>([
  'roundId',
  'layout',
  'band',
  'targetCount',
  'answeredCount',
  'correct',
  'peekCount',
  'latencyMs',
  'usedSteadyMode',
  'diagnosticCode',
]);

describe('Subitizing Curriculum Eval: 1,000-seed geometric invariants', () => {
  it('holds non-overlap, bounds, and cardinality across 1,000 irregular-scatter seeds', () => {
    let totalChecked = 0;

    for (let seed = 1; seed <= 1000; seed += 1) {
      const targetCount = ((seed - 1) % 10) + 1;
      const round: SubitizingRoundSpec = {
        id: `eval-scatter-${seed}`,
        layout: 'irregular-scatter',
        targetCount,
        maxKeys: targetCount <= 5 ? 5 : 10,
        shape: seed % 5 === 0 ? 'hex' : 'cushion',
        flashMs: 850,
        band: targetCount <= 4 ? 'perceptual' : 'conceptual',
      };
      const stimulus = generateStimulus(round, seed * 7919);
      const check = verifyStimulusGeometry(stimulus);
      if (!check.valid) {
        throw new Error(`Seed ${seed} (n=${targetCount}) failed: ${check.errors.join('; ')}`);
      }
      totalChecked += 1;
    }

    expect(totalChecked).toBe(1000);
  });

  it('holds non-overlap and splits across 1,000 grouped-clusters seeds (all splits & n = 1)', () => {
    const pairs: [number, number][] = [];
    for (let total = 2; total <= 10; total += 1) {
      for (let partA = 1; partA < total; partA += 1) {
        pairs.push([partA, total - partA]);
      }
    }
    expect(pairs.length).toBe(45);

    let totalChecked = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const [partA, partB] = pairs[(seed - 1) % pairs.length];
      const targetCount = partA + partB;
      const round: SubitizingRoundSpec = {
        id: `eval-cluster-${seed}`,
        layout: 'grouped-clusters',
        targetCount,
        parts: [partA, partB],
        maxKeys: targetCount <= 5 ? 5 : 10,
        shape: 'cushion',
        flashMs: 850,
        band: 'conceptual',
      };
      const stimulus = generateStimulus(round, seed * 6271);
      const check = verifyStimulusGeometry(stimulus);
      if (!check.valid) {
        throw new Error(
          `Cluster seed ${seed} (parts=[${partA},${partB}]) failed: ${check.errors.join('; ')}`,
        );
      }
      totalChecked += 1;
    }

    // Defensive check for n = 1 grouped-clusters (no valid two-part split).
    const singleCluster = generateStimulus(
      {
        id: 'eval-cluster-1',
        layout: 'grouped-clusters',
        targetCount: 1,
        maxKeys: 5,
        shape: 'cushion',
        flashMs: 850,
        band: 'perceptual',
      },
      101,
    );
    expect(singleCluster.parts).toBeNull();
    expect(verifyStimulusGeometry(singleCluster).valid).toBe(true);

    expect(totalChecked).toBe(1000);
  });

  it('validates canonical-dice (1..10), five-frame (1..5), and ten-frame (1..10) templates', () => {
    let checked = 0;

    for (let n = 1; n <= 10; n += 1) {
      const dice = generateStimulus(
        {
          id: `dice-${n}`,
          layout: 'canonical-dice',
          targetCount: n,
          maxKeys: n <= 5 ? 5 : 10,
          shape: 'cushion',
          flashMs: 850,
          band: n <= 4 ? 'perceptual' : 'conceptual',
        },
        n * 101,
      );
      expect(verifyStimulusGeometry(dice).valid).toBe(true);
      checked += 1;

      const tenFrame = generateStimulus(
        {
          id: `ten-${n}`,
          layout: 'ten-frame',
          targetCount: n,
          parts: n > 5 ? [5, n - 5] : undefined,
          maxKeys: 10,
          shape: 'cushion',
          flashMs: 850,
          band: 'conceptual',
        },
        n * 202,
      );
      expect(verifyStimulusGeometry(tenFrame).valid).toBe(true);
      checked += 1;
    }

    for (let n = 1; n <= 5; n += 1) {
      const fiveFrame = generateStimulus(
        {
          id: `five-${n}`,
          layout: 'five-frame',
          targetCount: n,
          parts: n >= 2 ? [Math.ceil(n / 2), n - Math.ceil(n / 2)] : undefined,
          maxKeys: 5,
          shape: 'cushion',
          flashMs: 850,
          band: 'conceptual',
        },
        n * 303,
      );
      expect(verifyStimulusGeometry(fiveFrame).valid).toBe(true);
      checked += 1;
    }

    expect(checked).toBe(25);
  });

  it('holds non-overlap across 1,000 seeds for all 9 canonical lesson rounds and teach steps', () => {
    const teachSpec = SUBITIZING_DEFAULT_SPEC.teach!;
    expect(verifyStimulusGeometry(buildTeachStimulus(teachSpec, 1)).valid).toBe(true);
    expect(verifyStimulusGeometry(buildTeachStimulus(teachSpec, 2)).valid).toBe(true);

    let totalChecked = 0;
    for (let seed = 1; seed <= 1000; seed += 1) {
      const round =
        SUBITIZING_DEFAULT_SPEC.rounds[(seed - 1) % SUBITIZING_DEFAULT_SPEC.rounds.length];
      const stimulus = generateStimulus(round, seed * 4999);
      const check = verifyStimulusGeometry(stimulus);
      if (!check.valid) {
        throw new Error(
          `Canonical round ${round.id} seed ${seed} failed: ${check.errors.join('; ')}`,
        );
      }
      totalChecked += 1;
    }

    expect(totalChecked).toBe(1000);
  });

  it('verifies verifyStimulusGeometry rejects overlaps, bounds, r <= 0, NaN, and bad frames', () => {
    const overlapping: DotStimulus = {
      kind: 'dots',
      layout: 'irregular-scatter',
      viewBox: { width: DOT_CANVAS.width, height: DOT_CANVAS.height },
      targetCount: 2,
      parts: null,
      tokens: [
        { id: 'a', x: 100, y: 100, r: 17, group: 'A', shape: 'cushion' },
        { id: 'b', x: 120, y: 100, r: 17, group: 'A', shape: 'cushion' },
      ],
    };
    expect(verifyStimulusGeometry(overlapping).valid).toBe(false);

    const outOfBounds: DotStimulus = {
      ...overlapping,
      targetCount: 1,
      tokens: [{ id: 'a', x: 10, y: 100, r: 17, group: 'A', shape: 'cushion' }],
    };
    expect(verifyStimulusGeometry(outOfBounds).valid).toBe(false);

    const zeroRadius: DotStimulus = {
      ...outOfBounds,
      tokens: [{ id: 'a', x: 160, y: 100, r: 0, group: 'A', shape: 'cushion' }],
    };
    expect(verifyStimulusGeometry(zeroRadius).valid).toBe(false);

    const nanCoords: DotStimulus = {
      ...outOfBounds,
      tokens: [{ id: 'a', x: Number.NaN, y: 100, r: 17, group: 'A', shape: 'cushion' }],
    };
    expect(verifyStimulusGeometry(nanCoords).valid).toBe(false);

    const badFrame: FiveFrameStimulus = {
      kind: 'five-frame',
      layout: 'five-frame',
      viewBox: { width: 320, height: 100 },
      targetCount: 3,
      parts: [2, 1],
      shape: 'cushion',
      cells: [
        { index: 0, group: 'A' },
        { index: 2, group: 'A' },
        { index: 2, group: 'A' },
        { index: 3, group: null },
        { index: 4, group: null },
      ],
    };
    expect(verifyStimulusGeometry(badFrame).valid).toBe(false);
  });
});

describe('Subitizing Curriculum Eval: 100-seed MVU reachability and determinism', () => {
  it('validates canonical curriculum schema integrity and DAG non-circularity', () => {
    const reparsed = parseSubitizingLessonSpec(SUBITIZING_DEFAULT_SPEC);
    expect(reparsed).toEqual(SUBITIZING_DEFAULT_SPEC);
    expect(reparsed.prerequisites).not.toContain(reparsed.id);
  });

  it('completes without deadlock across 100 seeds for 6 personas with non-PII telemetry', () => {
    let sessionsCompleted = 0;

    for (let seed = 1; seed <= 100; seed += 1) {
      // Identical seed must produce byte-identical initial state.
      const runA = initSubitizing({ seed });
      const runB = initSubitizing({ seed });
      expect(runA.state).toEqual(runB.state);

      // Rotate 6 personas: fluent, growing, tricky, reduced-motion, scaffold-graduate, high-peek.
      const persona = seed % 6;
      let { state } = initSubitizing({
        seed,
        prefersReducedMotion: persona === 3,
        initialSteadyMode: persona === 4 ? true : undefined,
        initialSteadyOrigin: persona === 4 ? 'scaffold' : undefined,
      });

      let guardSteps = 0;
      while (state.phase !== 'complete') {
        guardSteps += 1;
        if (guardSteps > 50) {
          throw new Error(`Deadlock detected on seed ${seed}, persona ${persona}`);
        }

        expect(verifyStimulusGeometry(state.stimulus).valid).toBe(true);

        if (state.phase === 'teach') {
          if (state.teachStep === 1) {
            ({ state } = updateSubitizing(state, { type: 'AdvanceTeach' }));
          }
          const started = updateSubitizing(state, { type: 'StartPractice' });
          state = started.state;
          if (state.steadyMode) {
            expect(state.phase).toBe('awaiting-answer');
            expect(started.effects).toEqual([]);
          } else {
            expect(state.phase).toBe('flashing');
            expect(started.effects).toEqual([
              { type: 'ScheduleFlashTimer', durationMs: getCurrentRound(state).flashMs },
            ]);
          }
        }

        if (state.phase === 'ready') {
          ({ state } = updateSubitizing(state, { type: 'StartFlash' }));
        }

        if (state.phase === 'flashing') {
          ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
        }

        if (persona === 5 && !state.steadyMode && state.roundIndex === 1) {
          ({ state } = updateSubitizing(state, { type: 'PeekAgain' }));
          ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
          ({ state } = updateSubitizing(state, { type: 'PeekAgain' }));
          ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
        }

        const round = getCurrentRound(state);
        let answer = round.targetCount;
        if (persona === 2) {
          answer = round.targetCount === 1 ? 2 : round.targetCount - 1;
        } else if (persona === 1 && round.band !== 'remediation' && state.roundIndex % 2 === 1) {
          answer = round.targetCount === 1 ? 2 : round.targetCount - 1;
        }

        ({ state } = updateSubitizing(state, {
          type: 'SubmitAnswer',
          answer,
          latencyMs: persona === 5 ? 5000 : 900,
        }));
        expect(state.phase).toBe('feedback');
        ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
      }

      expect(state.rounds.length).toBeGreaterThanOrEqual(9);
      expect(state.rounds.length).toBeLessThanOrEqual(11);
      expect(state.completionTier).not.toBeNull();

      for (const attempt of state.attempts) {
        expect(Number.isFinite(attempt.latencyMs)).toBe(true);
        expect(attempt.roundId.length).toBeGreaterThan(0);
        for (const key of Object.keys(attempt)) {
          expect(ALLOWED_ATTEMPT_KEYS.has(key as keyof AttemptRecord)).toBe(true);
        }
      }

      if (persona === 0 || persona === 3 || persona === 5) {
        expect(state.completionTier).toBe('strong');
      } else if (persona === 1) {
        expect(state.completionTier).toBe('growing');
      } else if (persona === 2) {
        expect(state.completionTier).toBe('tricky');
      } else if (persona === 4) {
        expect(state.completionTier).toBe('graduate');
      }

      sessionsCompleted += 1;
    }

    expect(sessionsCompleted).toBe(100);
  });

  it('avoids false serial-counting remediation for accurate slow-motor learners across 100 seeds', () => {
    for (let seed = 1; seed <= 100; seed += 1) {
      let { state } = initSubitizing({ seed });
      let guardSteps = 0;

      while (state.phase !== 'complete') {
        guardSteps += 1;
        if (guardSteps > 20) {
          throw new Error(`Unexpected step count on slow-motor seed ${seed}`);
        }

        if (state.phase === 'teach') {
          if (state.teachStep === 1) {
            ({ state } = updateSubitizing(state, { type: 'AdvanceTeach' }));
          }
          ({ state } = updateSubitizing(state, { type: 'StartPractice' }));
        }

        if (state.phase === 'ready') {
          ({ state } = updateSubitizing(state, { type: 'StartFlash' }));
        }

        if (state.phase === 'flashing') {
          ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
        }

        const round = getCurrentRound(state);
        ({ state } = updateSubitizing(state, {
          type: 'SubmitAnswer',
          answer: round.targetCount,
          latencyMs: 6000,
        }));
        ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
      }

      expect(state.remediationCount).toBe(0);
      expect(state.rounds).toHaveLength(9);
      expect(state.completionTier).toBe('strong');
      expect(state.attempts.every((a) => a.diagnosticCode === null)).toBe(true);
    }
  });
});
