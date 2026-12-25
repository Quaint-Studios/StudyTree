import { describe, expect, it } from 'vitest';
import {
  buildRemediationRound,
  classifyAttempt,
  computeCompletionTier,
  generateStimulus,
  getCurrentRound,
  initSubitizing,
  isSubitizingSpecId,
  loadSubitizingLessonSpec,
  parseSubitizingLessonSpec,
  sanitizeLatencyMs,
  SUBITIZING_DEFAULT_SPEC,
  updateSubitizing,
  verifyStimulusGeometry,
  type AttemptRecord,
  type SubitizingLessonSpec,
  type SubitizingRoundSpec,
  type SubitizingState,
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

function playCurrentRound(
  state: SubitizingState,
  answer: number,
  options: { readonly peeks?: number; readonly latencyMs?: number } = {},
) {
  let current = state;

  if (current.phase === 'ready') {
    ({ state: current } = updateSubitizing(current, { type: 'StartFlash' }));
    ({ state: current } = updateSubitizing(current, { type: 'FlashElapsed' }));
  }

  for (let p = 0; p < (options.peeks ?? 0); p += 1) {
    ({ state: current } = updateSubitizing(current, { type: 'PeekAgain' }));
    ({ state: current } = updateSubitizing(current, { type: 'FlashElapsed' }));
  }

  return updateSubitizing(current, {
    type: 'SubmitAnswer',
    answer,
    latencyMs: options.latencyMs ?? 1200,
  });
}

function makeAttempt(overrides: Partial<AttemptRecord> = {}): AttemptRecord {
  return {
    roundId: 'r3-dice-4',
    layout: 'canonical-dice',
    band: 'perceptual',
    targetCount: 4,
    answeredCount: 4,
    correct: true,
    peekCount: 0,
    latencyMs: 900,
    usedSteadyMode: false,
    diagnosticCode: null,
    ...overrides,
  };
}

describe('Subitizing lesson.json schema validation', () => {
  it('validates the canonical CC BY-SA 4.0 8-round lesson spec with round-trip idempotence', () => {
    expect(SUBITIZING_DEFAULT_SPEC.id).toBe('math-s1-01-subitizing');
    expect(SUBITIZING_DEFAULT_SPEC.license).toBe('CC-BY-SA-4.0');
    expect(SUBITIZING_DEFAULT_SPEC.reviewStatus).toBe('in-review');
    expect(SUBITIZING_DEFAULT_SPEC.manipulativePreset).toBe('F3');
    expect(SUBITIZING_DEFAULT_SPEC.transferPreset).toBe('F5');
    expect(SUBITIZING_DEFAULT_SPEC.maxRemediationRounds).toBe(2);
    expect(SUBITIZING_DEFAULT_SPEC.rounds).toHaveLength(8);
    expect(SUBITIZING_DEFAULT_SPEC.rounds[7].shape).toBe('hex');
    expect(SUBITIZING_DEFAULT_SPEC.rounds[7].band).toBe('transfer');
    expect(parseSubitizingLessonSpec(SUBITIZING_DEFAULT_SPEC)).toEqual(SUBITIZING_DEFAULT_SPEC);
  });

  it('rejects non-plain objects, unknown keys, and prototype-pollution keys', () => {
    for (const badRoot of [null, undefined, [], 'spec', 42, new Date(), new Map(), /abc/]) {
      expect(() => parseSubitizingLessonSpec(badRoot)).toThrow(/root must be an object/i);
    }

    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, timing: new Date() }),
    ).toThrow(/timing must be an object/i);
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, provenance: new Map() }),
    ).toThrow(/provenance must be an object/i);
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, rounds: [new Date()] }),
    ).toThrow(/rounds\[0\] must be an object/i);

    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, unexpectedField: true }),
    ).toThrow(/unknown key/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        timing: { ...SUBITIZING_DEFAULT_SPEC.timing, extraMs: 100 },
      }),
    ).toThrow(/unknown key/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        provenance: { ...SUBITIZING_DEFAULT_SPEC.provenance, extra: 'x' },
      }),
    ).toThrow(/unknown key/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [{ ...SUBITIZING_DEFAULT_SPEC.rounds[0], extra: 1 }],
      }),
    ).toThrow(/unknown key/i);

    const pollutedRoot = JSON.parse(
      `{"__proto__":{"polluted":true},${JSON.stringify(SUBITIZING_DEFAULT_SPEC).slice(1)}`,
    );
    expect(() => parseSubitizingLessonSpec(pollutedRoot)).toThrow(/forbidden key "__proto__"/i);

    const roundJson = JSON.stringify(SUBITIZING_DEFAULT_SPEC.rounds[0]).slice(1);
    const pollutedRound = JSON.parse(`{"constructor":{"polluted":true},${roundJson}`);
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, rounds: [pollutedRound] }),
    ).toThrow(/forbidden key "constructor"/i);

    const protoKeyTiming = Object.create(null) as Record<string, unknown>;
    Object.assign(protoKeyTiming, SUBITIZING_DEFAULT_SPEC.timing);
    protoKeyTiming.prototype = {};
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, timing: protoKeyTiming }),
    ).toThrow(/forbidden key "prototype"/i);
  });

  it('rejects hostile reviewUrls, path traversal, control chars, duplicates, and self-prereqs', () => {
    for (const badUrl of [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'http://github.com/Quaint-Studios/StudyTree',
      'not-a-url',
      ' https://example.com/review ',
      'https://example.com/review\u0000',
      'https://user:pass@github.com/Quaint-Studios/StudyTree',
      'https://user@github.com/Quaint-Studios/StudyTree',
      'https://:pass@github.com/Quaint-Studios/StudyTree',
    ]) {
      expect(() =>
        parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, reviewUrl: badUrl }),
      ).toThrow(/reviewUrl/i);
    }

    for (const badPath of [
      '../secret.md',
      '/etc/passwd',
      'curriculum\\stage-1\\README.md',
      'C:/secret.md',
      'curriculum//README.md',
      'curriculum/./README.md',
    ]) {
      expect(() =>
        parseSubitizingLessonSpec({
          ...SUBITIZING_DEFAULT_SPEC,
          provenance: { ...SUBITIZING_DEFAULT_SPEC.provenance, rationalePath: badPath },
        }),
      ).toThrow(/rationalePath/i);
    }

    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, id: 'math-s1\u0000evil' }),
    ).toThrow(/control characters/i);
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, title: 'Subitizing\nInjected' }),
    ).toThrow(/control characters/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [SUBITIZING_DEFAULT_SPEC.rounds[0], SUBITIZING_DEFAULT_SPEC.rounds[0]],
      }),
    ).toThrow(/duplicate round id/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        prerequisites: [SUBITIZING_DEFAULT_SPEC.id],
      }),
    ).toThrow(/self-reference/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        prerequisites: ['math-s0-01', 'math-s0-01'],
      }),
    ).toThrow(/duplicate prerequisite/i);
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, prerequisites: ['   '] }),
    ).toThrow(/prerequisites\[0\]/i);
  });

  it('rejects invalid timing bounds, parts, cluster limits, and static remediation rounds', () => {
    expect(() => parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, license: 'MIT' })).toThrow(
      /CC-BY-SA-4.0/,
    );
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        timing: { ...SUBITIZING_DEFAULT_SPEC.timing, minFlashMs: 1200, maxFlashMs: 800 },
      }),
    ).toThrow(/minFlashMs exceeds/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        timing: { ...SUBITIZING_DEFAULT_SPEC.timing, warmupMs: 2500, maxFlashMs: 2000 },
      }),
    ).toThrow(/timing\.warmupMs/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [{ ...SUBITIZING_DEFAULT_SPEC.rounds[0], flashMs: 200 }],
      }),
    ).toThrow(/rounds\[0\]\.flashMs/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [{ ...SUBITIZING_DEFAULT_SPEC.rounds[0], flashMs: 2500 }],
      }),
    ).toThrow(/rounds\[0\]\.flashMs/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [{ ...SUBITIZING_DEFAULT_SPEC.rounds[0], band: 'remediation' }],
      }),
    ).toThrow(/band is unsupported/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'five-overflow',
            layout: 'five-frame',
            targetCount: 6,
            maxKeys: 10,
            shape: 'cushion',
            flashMs: 800,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/targetCount/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'bad-keys',
            layout: 'ten-frame',
            targetCount: 8,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 800,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/exceeds maxKeys/i);

    for (const badParts of [
      [0, 5],
      [-1, 6],
      [2.5, 2.5],
      [2, 2],
      [2, 2, 1],
    ]) {
      expect(() =>
        parseSubitizingLessonSpec({
          ...SUBITIZING_DEFAULT_SPEC,
          rounds: [
            {
              id: 'bad-parts',
              layout: 'five-frame',
              targetCount: 5,
              parts: badParts,
              maxKeys: 5,
              shape: 'cushion',
              flashMs: 800,
              band: 'conceptual',
            },
          ],
        }),
      ).toThrow(/parts/i);
    }

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'cluster-one',
            layout: 'grouped-clusters',
            targetCount: 1,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/targetCount/i);

    for (const asymmetric of [
      [7, 1],
      [1, 7],
      [8, 2],
      [9, 1],
    ]) {
      expect(() =>
        parseSubitizingLessonSpec({
          ...SUBITIZING_DEFAULT_SPEC,
          rounds: [
            {
              id: 'cluster-asym',
              layout: 'grouped-clusters',
              targetCount: asymmetric[0] + asymmetric[1],
              parts: asymmetric,
              maxKeys: 10,
              shape: 'cushion',
              flashMs: 850,
              band: 'conceptual',
            },
          ],
        }),
      ).toThrow(/parts/i);
    }
  });

  it('lazy-loads allowlisted specs and fails closed on invalid or prototype keys', async () => {
    expect(isSubitizingSpecId('flash-and-five-frames')).toBe(true);
    for (const invalidId of [
      undefined,
      '',
      ' ',
      ' flash-and-five-frames ',
      'unknown',
      '../lesson.json',
      '__proto__',
      'constructor',
      'prototype',
      'toString',
      'valueOf',
    ]) {
      expect(isSubitizingSpecId(invalidId), String(invalidId)).toBe(false);
      expect(await loadSubitizingLessonSpec(invalidId), String(invalidId)).toBeNull();
    }

    const loaded = await loadSubitizingLessonSpec('flash-and-five-frames');
    expect(loaded).not.toBeNull();
    expect(loaded).toEqual(SUBITIZING_DEFAULT_SPEC);

    const cached = await loadSubitizingLessonSpec('flash-and-five-frames');
    expect(cached).toBe(loaded);
  });
});

describe('Subitizing misconception diagnostics', () => {
  it('enforces serial-counting thresholds on n = 2..4 in Flash mode only', () => {
    const scatterThree = SUBITIZING_DEFAULT_SPEC.rounds[1];
    expect(
      classifyAttempt({
        round: scatterThree,
        answeredCount: 3,
        peekCount: 1,
        latencyMs: 4499,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBeNull();

    expect(
      classifyAttempt({
        round: scatterThree,
        answeredCount: 3,
        peekCount: 2,
        latencyMs: 1200,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBe('serial-counting-regression');

    // Zero-peek correct post-flash responses never trigger serial-counting remediation.
    expect(
      classifyAttempt({
        round: scatterThree,
        answeredCount: 3,
        peekCount: 0,
        latencyMs: 8000,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBeNull();

    // High latency paired with a peek or an incorrect answer still classifies as serial counting.
    expect(
      classifyAttempt({
        round: scatterThree,
        answeredCount: 3,
        peekCount: 1,
        latencyMs: 4500,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBe('serial-counting-regression');

    expect(
      classifyAttempt({
        round: scatterThree,
        answeredCount: 2,
        peekCount: 0,
        latencyMs: 4500,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBe('serial-counting-regression');

    // Never classify Steady view accommodation or n = 1 / n >= 5 correct sets as serial counting.
    expect(
      classifyAttempt({
        round: scatterThree,
        answeredCount: 3,
        peekCount: 3,
        latencyMs: 8000,
        usedSteadyMode: true,
        priorAttempts: [],
      }),
    ).toBeNull();

    const scatterOne: SubitizingRoundSpec = {
      ...scatterThree,
      id: 'scatter-1',
      targetCount: 1,
    };
    expect(
      classifyAttempt({
        round: scatterOne,
        answeredCount: 1,
        peekCount: 4,
        latencyMs: 9000,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBeNull();

    const fiveFrame = SUBITIZING_DEFAULT_SPEC.rounds[4];
    expect(
      classifyAttempt({
        round: fiveFrame,
        answeredCount: 5,
        peekCount: 3,
        latencyMs: 9000,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBeNull();
  });

  it('resolves diagnostic precedence and avoids canonical-rigidity false positives', () => {
    const scatterFour = SUBITIZING_DEFAULT_SPEC.rounds[3];
    const diceFourSuccess = makeAttempt({
      roundId: 'r3-dice-4',
      layout: 'canonical-dice',
      targetCount: 4,
      answeredCount: 4,
      correct: true,
    });

    // Serial counting takes precedence over canonical rigidity on high peeks/latency.
    expect(
      classifyAttempt({
        round: scatterFour,
        answeredCount: 3,
        peekCount: 2,
        latencyMs: 1100,
        usedSteadyMode: false,
        priorAttempts: [diceFourSuccess],
      }),
    ).toBe('serial-counting-regression');

    // Canonical rigidity takes precedence over off-by-one slip when dice 4 succeeded.
    expect(
      classifyAttempt({
        round: scatterFour,
        answeredCount: 3,
        peekCount: 0,
        latencyMs: 1100,
        usedSteadyMode: false,
        priorAttempts: [diceFourSuccess],
      }),
    ).toBe('canonical-rigidity');

    // Canonical rigidity also triggers for n = 3 when dice 3 succeeded and scatter 3 misses.
    const scatterThree = SUBITIZING_DEFAULT_SPEC.rounds[1];
    expect(
      classifyAttempt({
        round: scatterThree,
        answeredCount: 2,
        peekCount: 0,
        latencyMs: 1100,
        usedSteadyMode: true,
        priorAttempts: [
          makeAttempt({
            roundId: 'dice-3',
            layout: 'canonical-dice',
            targetCount: 3,
            answeredCount: 3,
            correct: true,
          }),
        ],
      }),
    ).toBe('canonical-rigidity');

    // Missing late hex transfer after passing scatter 4 must not report canonical rigidity.
    const hexTransferFour = SUBITIZING_DEFAULT_SPEC.rounds[7];
    const scatterFourSuccess = makeAttempt({
      roundId: 'r4-scatter-4',
      layout: 'irregular-scatter',
      targetCount: 4,
      answeredCount: 4,
      correct: true,
    });
    expect(
      classifyAttempt({
        round: hexTransferFour,
        answeredCount: 3,
        peekCount: 0,
        latencyMs: 1100,
        usedSteadyMode: false,
        priorAttempts: [diceFourSuccess, scatterFourSuccess],
      }),
    ).toBe('off-by-one-boundary-slip');
  });

  it('classifies grouping-blindness, suppresses repeat boundary slips, and clamps remediation', () => {
    const fiveFrame = SUBITIZING_DEFAULT_SPEC.rounds[4];
    const tenFrameEight = SUBITIZING_DEFAULT_SPEC.rounds[6];
    expect(
      classifyAttempt({
        round: tenFrameEight,
        answeredCount: 6,
        peekCount: 0,
        latencyMs: 1500,
        usedSteadyMode: true,
        priorAttempts: [],
      }),
    ).toBe('grouping-blindness');

    const diceFour = SUBITIZING_DEFAULT_SPEC.rounds[2];
    expect(
      classifyAttempt({
        round: diceFour,
        answeredCount: 5,
        peekCount: 0,
        latencyMs: 1200,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBe('off-by-one-boundary-slip');

    // Off-by-two miss on n = 4 is not a boundary slip.
    expect(
      classifyAttempt({
        round: diceFour,
        answeredCount: 2,
        peekCount: 0,
        latencyMs: 1200,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBeNull();

    // Second miss on n = 4 suppresses repeat off-by-one-boundary-slip classification.
    expect(
      classifyAttempt({
        round: diceFour,
        answeredCount: 3,
        peekCount: 0,
        latencyMs: 1200,
        usedSteadyMode: false,
        priorAttempts: [
          makeAttempt({
            roundId: 'r3-dice-4',
            targetCount: 4,
            answeredCount: 5,
            correct: false,
          }),
        ],
      }),
    ).toBeNull();

    const tightTiming = { minFlashMs: 500, maxFlashMs: 800 };
    const remFive = buildRemediationRound('grouping-blindness', fiveFrame, 1, tightTiming);
    expect(remFive.layout).toBe('five-frame');
    expect(remFive.parts).toEqual([3, 2]);
    expect(remFive.maxKeys).toBe(5);
    expect(remFive.flashMs).toBe(800);
    expect(verifyStimulusGeometry(generateStimulus(remFive, 7)).valid).toBe(true);

    const remEight = buildRemediationRound('grouping-blindness', tenFrameEight, 2, tightTiming);
    expect(remEight.layout).toBe('ten-frame');
    expect(remEight.parts).toEqual([5, 3]);
    expect(remEight.maxKeys).toBe(10);
    expect(verifyStimulusGeometry(generateStimulus(remEight, 8)).valid).toBe(true);

    const remRigidLarge = buildRemediationRound(
      'canonical-rigidity',
      tenFrameEight,
      3,
      tightTiming,
    );
    expect(remRigidLarge.targetCount).toBe(8);
    expect(remRigidLarge.maxKeys).toBe(10);
    expect(remRigidLarge.flashMs).toBe(800);
    expect(verifyStimulusGeometry(generateStimulus(remRigidLarge, 9)).valid).toBe(true);
  });
});

describe('Subitizing MVU engine transitions, safety guards, and completion tiers', () => {
  it('evaluates computeCompletionTier exact boundary ratios and non-finite inputs cleanly', () => {
    expect(
      computeCompletionTier({
        correctCount: 0,
        totalAttempts: 0,
        steadyMode: false,
        steadyOrigin: 'none',
      }),
    ).toBe('tricky');
    expect(
      computeCompletionTier({
        correctCount: Number.NaN,
        totalAttempts: 8,
        steadyMode: false,
        steadyOrigin: 'none',
      }),
    ).toBe('tricky');
    expect(
      computeCompletionTier({
        correctCount: 3,
        totalAttempts: 8,
        steadyMode: false,
        steadyOrigin: 'none',
      }),
    ).toBe('tricky');
    expect(
      computeCompletionTier({
        correctCount: 2,
        totalAttempts: 5,
        steadyMode: false,
        steadyOrigin: 'none',
      }),
    ).toBe('growing');
    expect(
      computeCompletionTier({
        correctCount: 4,
        totalAttempts: 10,
        steadyMode: true,
        steadyOrigin: 'scaffold',
      }),
    ).toBe('growing');
    expect(
      computeCompletionTier({
        correctCount: 7,
        totalAttempts: 9,
        steadyMode: true,
        steadyOrigin: 'scaffold',
      }),
    ).toBe('growing');
    expect(
      computeCompletionTier({
        correctCount: 4,
        totalAttempts: 5,
        steadyMode: false,
        steadyOrigin: 'none',
      }),
    ).toBe('strong');
    expect(
      computeCompletionTier({
        correctCount: 8,
        totalAttempts: 10,
        steadyMode: true,
        steadyOrigin: 'scaffold',
      }),
    ).toBe('graduate');
    expect(
      computeCompletionTier({
        correctCount: 8,
        totalAttempts: 10,
        steadyMode: true,
        steadyOrigin: 'manual',
      }),
    ).toBe('strong');
    expect(
      computeCompletionTier({
        correctCount: 8,
        totalAttempts: 10,
        steadyMode: true,
        steadyOrigin: 'reduced-motion',
      }),
    ).toBe('strong');
  });

  it('completes Strong sessions with zero PII keys and cycles star pool across restarts', () => {
    let { state } = initSubitizing({ seed: 77 });
    expect(state.phase).toBe('ready');
    expect(state.rounds).toHaveLength(8);

    const seenPoolIndices: number[] = [];

    for (let run = 0; run < 6; run += 1) {
      let lastEffects = [] as ReturnType<typeof updateSubitizing>['effects'];
      for (let i = 0; i < 8; i += 1) {
        const target = getCurrentRound(state).targetCount;
        const submitRes = playCurrentRound(state, target, { latencyMs: 1000 });
        state = submitRes.state;
        expect(state.phase).toBe('feedback');
        expect(state.feedback?.correct).toBe(true);
        expect(submitRes.effects).toEqual([
          { type: 'TriggerBurstVfx', answer: target, triggerCount: i + 1 },
        ]);

        ({ state, effects: lastEffects } = updateSubitizing(state, { type: 'AdvanceRound' }));
      }

      expect(state.phase).toBe('complete');
      expect(state.completionTier).toBe('strong');
      expect(state.correctCount).toBe(8);
      expect(lastEffects).toHaveLength(1);
      expect(lastEffects[0].type).toBe('TriggerCompletionStars');
      if (lastEffects[0].type === 'TriggerCompletionStars') {
        seenPoolIndices.push(lastEffects[0].poolIndex);
      }

      for (const attempt of state.attempts) {
        for (const key of Object.keys(attempt)) {
          expect(ALLOWED_ATTEMPT_KEYS.has(key as keyof AttemptRecord)).toBe(true);
        }
      }

      const restarted = updateSubitizing(state, { type: 'Restart' });
      expect(restarted.effects).toEqual([{ type: 'CancelFlashTimer' }]);
      state = restarted.state;
    }

    // Six consecutive Strong completions cycle across all 6 precomputed star patterns.
    expect(new Set(seenPoolIndices).size).toBe(6);
  });

  it('ignores malformed answers, invalid phase actions, empty specs, and bad latencies', () => {
    const emptySpec = { ...SUBITIZING_DEFAULT_SPEC, rounds: [] };
    expect(() => initSubitizing({ spec: emptySpec })).toThrow(/at least one round/i);

    expect(sanitizeLatencyMs(Number.NaN)).toBe(0);
    expect(sanitizeLatencyMs(-500)).toBe(0);
    expect(sanitizeLatencyMs(Number.POSITIVE_INFINITY)).toBe(0);
    expect(sanitizeLatencyMs(9_999_999)).toBe(600_000);

    let { state } = initSubitizing({ seed: 11 });
    // Invalid actions in ready phase return exact same state with no effects.
    for (const invalidMsg of [
      { type: 'FlashElapsed' as const },
      { type: 'PeekAgain' as const },
      { type: 'SubmitAnswer' as const, answer: 2 },
      { type: 'AdvanceRound' as const },
      { type: 'DismissSteadyNudge' as const },
    ]) {
      const res = updateSubitizing(state, invalidMsg);
      expect(res.state).toBe(state);
      expect(res.effects).toEqual([]);
    }

    ({ state } = updateSubitizing(state, { type: 'StartFlash' }));
    expect(state.phase).toBe('flashing');
    expect(updateSubitizing(state, { type: 'StartFlash' }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'PeekAgain' }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'SubmitAnswer', answer: 2 }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'AdvanceRound' }).state).toBe(state);

    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    expect(updateSubitizing(state, { type: 'StartFlash' }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'FlashElapsed' }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'AdvanceRound' }).state).toBe(state);

    // Out-of-bounds and non-integer answers are safely ignored.
    for (const bad of [0, -1, 6, 99, 1.5, Number.NaN]) {
      const res = updateSubitizing(state, { type: 'SubmitAnswer', answer: bad });
      expect(res.state).toBe(state);
      expect(res.effects).toEqual([]);
    }

    // Valid answer with NaN latency succeeds cleanly and records 0 ms.
    const okRes = updateSubitizing(state, {
      type: 'SubmitAnswer',
      answer: getCurrentRound(state).targetCount,
      latencyMs: Number.NaN,
    });
    expect(okRes.state.phase).toBe('feedback');
    expect(okRes.state.attempts[0].latencyMs).toBe(0);

    // Invalid actions in feedback phase are ignored.
    expect(updateSubitizing(okRes.state, { type: 'StartFlash' }).state).toBe(okRes.state);
    expect(updateSubitizing(okRes.state, { type: 'PeekAgain' }).state).toBe(okRes.state);
    expect(updateSubitizing(okRes.state, { type: 'SubmitAnswer', answer: 2 }).state).toBe(
      okRes.state,
    );
  });

  it('emits all 6 feedback hint kinds and enforces zero stars on growing/tricky tiers', () => {
    const singleRoundSpec = (round: SubitizingRoundSpec): SubitizingLessonSpec => ({
      ...SUBITIZING_DEFAULT_SPEC,
      rounds: [round],
    });

    // small-confirm on perceptual scatter without parts
    const smallHit = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[0]), seed: 1 }).state,
      2,
    );
    expect(smallHit.state.feedback?.hintKind).toBe('small-confirm');

    // parts-confirm on conceptual frame with parts
    const partsHit = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[4]), seed: 1 }).state,
      5,
    );
    expect(partsHit.state.feedback?.hintKind).toBe('parts-confirm');

    // layout-confirm on transfer round
    const transferHit = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[7]), seed: 1 }).state,
      4,
    );
    expect(transferHit.state.feedback?.hintKind).toBe('layout-confirm');

    // miss-reveal on perceptual miss without parts
    const missReveal = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[0]), seed: 1 }).state,
      3,
    );
    expect(missReveal.state.feedback?.hintKind).toBe('miss-reveal');

    // miss-parts on conceptual miss with parts
    const missParts = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[4]), seed: 1 }).state,
      3,
    );
    expect(missParts.state.feedback?.hintKind).toBe('miss-parts');

    // step-down on serial-counting-regression with queued remediation
    const stepDown = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[1]), seed: 1 }).state,
      3,
      { peeks: 2, latencyMs: 1200 },
    );
    expect(stepDown.state.feedback?.hintKind).toBe('step-down');
    expect(stepDown.state.remediationCount).toBe(1);

    // Growing completion (50% accuracy) emits zero TriggerCompletionStars effects.
    const twoRoundSpec: SubitizingLessonSpec = {
      ...SUBITIZING_DEFAULT_SPEC,
      maxRemediationRounds: 0,
      rounds: [SUBITIZING_DEFAULT_SPEC.rounds[0], SUBITIZING_DEFAULT_SPEC.rounds[1]],
    };
    let { state } = initSubitizing({ spec: twoRoundSpec, seed: 3 });
    ({ state } = playCurrentRound(state, 2));
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    ({ state } = playCurrentRound(state, 1));
    const done = updateSubitizing(state, { type: 'AdvanceRound' });
    expect(done.state.phase).toBe('complete');
    expect(done.state.completionTier).toBe('growing');
    expect(done.effects).toEqual([]);
  });

  it('caps remediation rounds at 2 and supports Tricky -> TrySteady -> Graduate', () => {
    let { state } = initSubitizing({ seed: 2026 });

    let lastEffects = [] as ReturnType<typeof updateSubitizing>['effects'];
    while (state.phase !== 'complete') {
      const target = getCurrentRound(state).targetCount;
      const wrong = target === 1 ? 2 : 1;
      ({ state } = playCurrentRound(state, wrong, { latencyMs: 1200 }));
      ({ state, effects: lastEffects } = updateSubitizing(state, { type: 'AdvanceRound' }));
    }

    expect(state.rounds.length).toBeLessThanOrEqual(10);
    expect(state.remediationCount).toBe(2);
    expect(state.completionTier).toBe('tricky');
    expect(state.correctCount).toBe(0);
    expect(lastEffects).toEqual([]);

    // Learner chooses Try Steady View (scaffold origin).
    const steadyRes = updateSubitizing(state, { type: 'TrySteadyAndRestart' });
    state = steadyRes.state;
    expect(state.steadyMode).toBe(true);
    expect(state.steadyOrigin).toBe('scaffold');
    expect(state.phase).toBe('awaiting-answer');
    expect(steadyRes.effects).toEqual([
      { type: 'CancelFlashTimer' },
      { type: 'HighlightSteadyControl' },
    ]);

    // Succeeding across all 8 rounds in scaffold Steady view earns graduate invite to Quick Flash.
    while (state.phase !== 'complete') {
      const target = getCurrentRound(state).targetCount;
      ({ state } = playCurrentRound(state, target, { latencyMs: 2500 }));
      ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    }
    expect(state.completionTier).toBe('graduate');

    const flashRes = updateSubitizing(state, { type: 'GraduateToFlashAndRestart' });
    expect(flashRes.state.steadyMode).toBe(false);
    expect(flashRes.state.steadyOrigin).toBe('none');
    expect(flashRes.state.phase).toBe('ready');
    expect(flashRes.effects).toEqual([
      { type: 'CancelFlashTimer' },
      { type: 'HighlightSteadyControl' },
    ]);
  });

  it('preserves reduced-motion and manual Steady origins across all restart and mode guards', () => {
    // Coerces invalid scaffold origin when prefersReducedMotion is active.
    const coerced = initSubitizing({
      seed: 4,
      prefersReducedMotion: true,
      initialSteadyMode: true,
      initialSteadyOrigin: 'scaffold',
    });
    expect(coerced.state.steadyMode).toBe(true);
    expect(coerced.state.steadyOrigin).toBe('reduced-motion');

    // Reduced-motion user finishes in strong (never graduate) and ignores GraduateToFlashAndRestart.
    let { state: reduced } = initSubitizing({ seed: 5, prefersReducedMotion: true });
    expect(reduced.steadyMode).toBe(true);
    expect(reduced.steadyOrigin).toBe('reduced-motion');
    while (reduced.phase !== 'complete') {
      ({ state: reduced } = playCurrentRound(reduced, getCurrentRound(reduced).targetCount));
      ({ state: reduced } = updateSubitizing(reduced, { type: 'AdvanceRound' }));
    }
    expect(reduced.completionTier).toBe('strong');
    const blockedReducedGrad = updateSubitizing(reduced, { type: 'GraduateToFlashAndRestart' });
    expect(blockedReducedGrad.state).toBe(reduced);
    expect(blockedReducedGrad.effects).toEqual([]);

    const reducedTrySteady = updateSubitizing(reduced, { type: 'TrySteadyAndRestart' });
    expect(reducedTrySteady.state.steadyOrigin).toBe('reduced-motion');
    expect(reducedTrySteady.effects).toEqual([{ type: 'CancelFlashTimer' }]);

    // Manual Steady user cannot be downgraded to scaffold or graduated to Flash.
    let { state: manual } = initSubitizing({ seed: 6 });
    ({ state: manual } = updateSubitizing(manual, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'manual',
    }));
    const scaffoldOverwriteAttempt = updateSubitizing(manual, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'scaffold',
    });
    expect(scaffoldOverwriteAttempt.state).toBe(manual);
    expect(scaffoldOverwriteAttempt.effects).toEqual([]);

    const manualTrySteady = updateSubitizing(manual, { type: 'TrySteadyAndRestart' });
    expect(manualTrySteady.state.steadyOrigin).toBe('manual');
    expect(manualTrySteady.effects).toEqual([{ type: 'CancelFlashTimer' }]);

    while (manual.phase !== 'complete') {
      ({ state: manual } = playCurrentRound(manual, getCurrentRound(manual).targetCount));
      ({ state: manual } = updateSubitizing(manual, { type: 'AdvanceRound' }));
    }
    expect(manual.completionTier).toBe('strong');
    expect(updateSubitizing(manual, { type: 'GraduateToFlashAndRestart' }).state).toBe(manual);
  });

  it('handles mid-flash Steady toggle, Flash no-ops, tier sync, and one-time nudge dismissal', () => {
    let { state } = initSubitizing({ seed: 99 });
    ({ state } = updateSubitizing(state, { type: 'StartFlash' }));

    // Clicking Flash while already in Flash mode mid-flash is a pure no-op.
    const noopWhileFlashing = updateSubitizing(state, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    });
    expect(noopWhileFlashing.state).toBe(state);
    expect(noopWhileFlashing.effects).toEqual([]);

    // Enabling Steady mid-flash cancels the flash timer and advances directly to awaiting-answer.
    const steadyMidFlash = updateSubitizing(state, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'scaffold',
    });
    expect(steadyMidFlash.state.phase).toBe('awaiting-answer');
    expect(steadyMidFlash.effects).toEqual([
      { type: 'CancelFlashTimer' },
      { type: 'HighlightSteadyControl' },
    ]);

    // Switching back from Steady to Flash returns to ready.
    const backToFlash = updateSubitizing(steadyMidFlash.state, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    });
    expect(backToFlash.state.steadyMode).toBe(false);
    expect(backToFlash.state.phase).toBe('ready');

    // Flash no-op click during awaiting-answer must NOT reset phase back to ready.
    state = backToFlash.state;
    ({ state } = updateSubitizing(state, { type: 'StartFlash' }));
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    const noopAwaiting = updateSubitizing(state, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    });
    expect(noopAwaiting.state).toBe(state);

    // Steady nudge surfaces at peek 2, clears on dismiss, and stays dismissed on peek 3.
    ({ state } = updateSubitizing(state, { type: 'PeekAgain' }));
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    expect(state.peekCount).toBe(1);
    expect(state.showSteadyNudge).toBe(false);

    ({ state } = updateSubitizing(state, { type: 'PeekAgain' }));
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    expect(state.peekCount).toBe(2);
    expect(state.showSteadyNudge).toBe(true);

    ({ state } = updateSubitizing(state, { type: 'DismissSteadyNudge' }));
    expect(state.showSteadyNudge).toBe(false);

    ({ state } = updateSubitizing(state, { type: 'PeekAgain' }));
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    expect(state.peekCount).toBe(3);
    expect(state.showSteadyNudge).toBe(false);

    // Toggling Steady off on a graduate completion screen recomputes completionTier to strong.
    let { state: gradState } = initSubitizing({
      seed: 12,
      initialSteadyMode: true,
      initialSteadyOrigin: 'scaffold',
    });
    while (gradState.phase !== 'complete') {
      ({ state: gradState } = playCurrentRound(gradState, getCurrentRound(gradState).targetCount));
      ({ state: gradState } = updateSubitizing(gradState, { type: 'AdvanceRound' }));
    }
    expect(gradState.completionTier).toBe('graduate');
    const toggledOff = updateSubitizing(gradState, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    });
    expect(toggledOff.state.steadyMode).toBe(false);
    expect(toggledOff.state.completionTier).toBe('strong');
  });
});
