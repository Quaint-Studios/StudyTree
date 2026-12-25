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
  buildRoundStimulus,
  buildTeachStimulus,
  DOT_CANVAS,
  generateStimulus,
  getCurrentRound,
  getVisibleStimulus,
  initSubitizing,
  isFillToTargetRound,
  loadSubitizingLessonSpec,
  parseSubitizingLessonSpec,
  SUBITIZING_DEFAULT_SPEC,
  updateSubitizing,
  verifyStimulusGeometry,
  type AttemptRecord,
  type DotStimulus,
  type FiveFrameStimulus,
  type SubitizingLessonSpec,
  type SubitizingRoundSpec,
  type SubitizingSpecId,
} from '#lib/domain/exercises/subitizing/index.ts';

const ALL_SUBITIZING_SPEC_IDS: readonly SubitizingSpecId[] = [
  'flash-and-five-frames',
  'seeing-five-as-parts',
  'building-six-to-ten-ten-frame',
];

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

  it('holds non-overlap across 1,000 seeds for every canonical lesson spec round and teach step', async () => {
    for (const specId of ALL_SUBITIZING_SPEC_IDS) {
      const spec = await loadSubitizingLessonSpec(specId);
      expect(spec, specId).not.toBeNull();
      if (!spec) continue;

      const teachSpec = spec.teach!;
      expect(verifyStimulusGeometry(buildTeachStimulus(teachSpec, 1)).valid, specId).toBe(true);
      expect(verifyStimulusGeometry(buildTeachStimulus(teachSpec, 2)).valid, specId).toBe(true);

      let totalChecked = 0;
      for (let seed = 1; seed <= 1000; seed += 1) {
        const round = spec.rounds[(seed - 1) % spec.rounds.length];
        const stimulus = buildRoundStimulus(round, seed * 4999);
        const check = verifyStimulusGeometry(stimulus);
        if (!check.valid) {
          throw new Error(
            `${specId} round ${round.id} seed ${seed} failed: ${check.errors.join('; ')}`,
          );
        }
        totalChecked += 1;
      }

      expect(totalChecked).toBe(1000);
    }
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
  it('validates canonical curriculum schema integrity and DAG non-circularity across all specs', async () => {
    const loadedSpecs: SubitizingLessonSpec[] = [];
    for (const specId of ALL_SUBITIZING_SPEC_IDS) {
      const spec = await loadSubitizingLessonSpec(specId);
      expect(spec, specId).not.toBeNull();
      if (!spec) continue;
      const reparsed = parseSubitizingLessonSpec(spec);
      expect(reparsed).toEqual(spec);
      expect(reparsed.prerequisites).not.toContain(reparsed.id);
      loadedSpecs.push(spec);
    }
    expect(loadedSpecs).toHaveLength(3);
    expect(loadedSpecs[1]?.prerequisites).toEqual([SUBITIZING_DEFAULT_SPEC.id]);
    expect(loadedSpecs[2]?.prerequisites).toEqual(['math-s1-01-u2-seeing-five-as-parts']);
  });

  it('completes without deadlock across 100 seeds for 6 personas across all specs with non-PII telemetry', async () => {
    for (const specId of ALL_SUBITIZING_SPEC_IDS) {
      const spec = (await loadSubitizingLessonSpec(specId))!;
      const baseRoundCount = spec.rounds.length;
      const maxRoundCount = baseRoundCount + spec.maxRemediationRounds;
      let sessionsCompleted = 0;

      for (let seed = 1; seed <= 100; seed += 1) {
        // Identical seed must produce byte-identical initial state.
        const runA = initSubitizing({ spec, seed });
        const runB = initSubitizing({ spec, seed });
        expect(runA.state).toEqual(runB.state);

        // Rotate 6 personas: fluent, growing, tricky, reduced-motion, scaffold-graduate, high-peek.
        const persona = seed % 6;
        let { state } = initSubitizing({
          spec,
          seed,
          prefersReducedMotion: persona === 3,
          initialSteadyMode: persona === 4 ? true : undefined,
          initialSteadyOrigin: persona === 4 ? 'scaffold' : undefined,
        });

        let guardSteps = 0;
        while (state.phase !== 'complete') {
          guardSteps += 1;
          if (guardSteps > 50) {
            throw new Error(`Deadlock detected on ${specId} seed ${seed}, persona ${persona}`);
          }

          expect(verifyStimulusGeometry(state.stimulus).valid).toBe(true);

          if (state.phase === 'teach') {
            if (state.teachStep === 1) {
              ({ state } = updateSubitizing(state, { type: 'AdvanceTeach' }));
            }
            const started = updateSubitizing(state, { type: 'StartPractice' });
            state = started.state;
            const currentRound = getCurrentRound(state);
            if (state.steadyMode || isFillToTargetRound(currentRound)) {
              expect(state.phase).toBe('awaiting-answer');
              expect(started.effects).toEqual([]);
            } else {
              expect(state.phase).toBe('flashing');
              expect(started.effects).toEqual([
                { type: 'ScheduleFlashTimer', durationMs: currentRound.flashMs },
              ]);
            }
          }

          if (state.phase === 'ready') {
            ({ state } = updateSubitizing(state, { type: 'StartFlash' }));
          }

          if (state.phase === 'flashing') {
            if (getCurrentRound(state).uniformStimulusColor) {
              const visible = getVisibleStimulus(state);
              if (visible.kind === 'five-frame' || visible.kind === 'ten-frame') {
                expect(visible.cells.every((cell) => cell.group !== 'B')).toBe(true);
              }
            }
            ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
          }

          const round = getCurrentRound(state);

          if (
            persona === 5 &&
            !state.steadyMode &&
            !isFillToTargetRound(round) &&
            state.roundIndex === 1
          ) {
            ({ state } = updateSubitizing(state, { type: 'PeekAgain' }));
            ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
            ({ state } = updateSubitizing(state, { type: 'PeekAgain' }));
            ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
          }

          let answer = round.targetCount;
          if (persona === 2) {
            answer = round.targetCount === 1 ? 2 : round.targetCount - 1;
          } else if (persona === 1 && round.band !== 'remediation' && state.roundIndex % 2 === 1) {
            answer = round.targetCount === 1 ? 2 : round.targetCount - 1;
          }

          if (
            isFillToTargetRound(round) &&
            round.givenPart !== undefined &&
            round.wholeCount !== undefined &&
            answer <= round.wholeCount - round.givenPart
          ) {
            for (let k = 0; k < answer; k += 1) {
              ({ state } = updateSubitizing(state, {
                type: 'ToggleWell',
                wellIndex: round.givenPart + k,
              }));
            }
            ({ state } = updateSubitizing(state, {
              type: 'CheckConstructive',
              nowMs: persona === 5 ? 5000 : 900,
            }));
          } else {
            ({ state } = updateSubitizing(state, {
              type: 'SubmitAnswer',
              answer,
              latencyMs: persona === 5 ? 5000 : 900,
            }));
          }

          expect(state.phase).toBe('feedback');
          ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
        }

        expect(state.rounds.length).toBeGreaterThanOrEqual(baseRoundCount);
        expect(state.rounds.length).toBeLessThanOrEqual(maxRoundCount);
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
    }
  });

  it('avoids false serial-counting remediation for accurate slow-motor learners across 100 seeds for all specs', async () => {
    for (const specId of ALL_SUBITIZING_SPEC_IDS) {
      const spec = (await loadSubitizingLessonSpec(specId))!;

      for (let seed = 1; seed <= 100; seed += 1) {
        let { state } = initSubitizing({ spec, seed });
        let guardSteps = 0;

        while (state.phase !== 'complete') {
          guardSteps += 1;
          if (guardSteps > 20) {
            throw new Error(`Unexpected step count on slow-motor ${specId} seed ${seed}`);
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
          if (isFillToTargetRound(round) && round.givenPart !== undefined) {
            for (let k = 0; k < round.targetCount; k += 1) {
              ({ state } = updateSubitizing(state, {
                type: 'ToggleWell',
                wellIndex: round.givenPart + k,
              }));
            }
            ({ state } = updateSubitizing(state, { type: 'CheckConstructive', nowMs: 6000 }));
          } else {
            ({ state } = updateSubitizing(state, {
              type: 'SubmitAnswer',
              answer: round.targetCount,
              latencyMs: 6000,
            }));
          }
          ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
        }

        expect(state.remediationCount).toBe(0);
        expect(state.rounds).toHaveLength(spec.rounds.length);
        expect(state.completionTier).toBe('strong');
        expect(state.attempts.every((a) => a.diagnosticCode === null)).toBe(true);
      }
    }
  });

  it('verifies ten-frame 6-10 repair counterexamples and uniform-color masking across 100 seeds', async () => {
    const spec = (await loadSubitizingLessonSpec('building-six-to-ten-ten-frame'))!;
    expect(spec).not.toBeNull();

    for (let seed = 1; seed <= 100; seed += 1) {
      const roundIdx = (seed - 1) % spec.rounds.length;
      const targetRound = spec.rounds[roundIdx]!;
      const singleSpec: SubitizingLessonSpec = {
        ...spec,
        teach: undefined,
        rounds: [targetRound],
      };

      let { state } = initSubitizing({ spec: singleSpec, seed });
      ({ state } = updateSubitizing(state, { type: 'StartFlash' }));

      if (targetRound.uniformStimulusColor) {
        const masked = getVisibleStimulus(state);
        expect(masked.kind).toBe('ten-frame');
        if (masked.kind === 'ten-frame') {
          expect(masked.cells.every((cell) => cell.group !== 'B')).toBe(true);
        }
      }

      ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
      const wrongAnswer = targetRound.targetCount === 10 ? 9 : targetRound.targetCount + 1;
      ({ state } = updateSubitizing(state, {
        type: 'SubmitAnswer',
        answer: wrongAnswer,
        latencyMs: 1100,
      }));

      expect(state.phase).toBe('feedback');
      expect(state.feedback?.correct).toBe(false);
      expect(state.feedback?.diagnosticCode).toBe('grouping-blindness');
      expect(state.feedback?.customSubtitle).toBe(targetRound.missFeedback);
      expect(state.remediationCount).toBe(1);

      const revealed = getVisibleStimulus(state);
      expect(revealed.kind).toBe('ten-frame');
      if (revealed.kind === 'ten-frame') {
        expect(revealed.cells.filter((cell) => cell.group === 'A')).toHaveLength(5);
        expect(revealed.cells.filter((cell) => cell.group === 'B')).toHaveLength(
          targetRound.targetCount - 5,
        );
      }

      const scaffold = state.rounds[1]!;
      expect(scaffold.layout).toBe('ten-frame');
      expect(scaffold.flashMs).toBe(1000);
      expect(scaffold.shape).toBe('cushion');
      expect(scaffold.uniformStimulusColor).toBeUndefined();
      expect(scaffold.parts).toEqual([5, targetRound.targetCount - 5]);
      expect(verifyStimulusGeometry(buildRoundStimulus(scaffold, seed * 17)).valid).toBe(true);
    }
  });
});
