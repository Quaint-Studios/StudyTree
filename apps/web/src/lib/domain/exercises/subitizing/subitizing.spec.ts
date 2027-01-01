import { describe, expect, it } from 'vitest';
import {
  buildRemediationRound,
  buildRoundStimulus,
  buildTeachStimulus,
  canRetryOnMiss,
  classifyAttempt,
  computeCompletionTier,
  generateStimulus,
  getActiveTeachSpec,
  getCurrentRound,
  getVisibleStimulus,
  initSubitizing,
  isBuildOtherWayRound,
  isConstructiveRound,
  isFillToTargetRound,
  isSteadyTaskRound,
  isSubitizingSpecId,
  isVisualMatchRound,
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

  if (current.phase === 'teach') {
    if (current.teachStep === 1) {
      ({ state: current } = updateSubitizing(current, { type: 'AdvanceTeach' }));
    }
    ({ state: current } = updateSubitizing(current, { type: 'StartPractice' }));
  }

  if (current.phase === 'ready') {
    ({ state: current } = updateSubitizing(current, { type: 'StartFlash' }));
  }

  if (current.phase === 'flashing') {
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
  it('validates the canonical CC BY-SA 4.0 9-round lesson spec with declarative teach and round-trip idempotence', () => {
    expect(SUBITIZING_DEFAULT_SPEC.id).toBe('math-s1-01-subitizing');
    expect(SUBITIZING_DEFAULT_SPEC.license).toBe('CC-BY-SA-4.0');
    expect(SUBITIZING_DEFAULT_SPEC.reviewStatus).toBe('in-review');
    expect(SUBITIZING_DEFAULT_SPEC.manipulativePreset).toBe('F3');
    expect(SUBITIZING_DEFAULT_SPEC.transferPreset).toBe('F5');
    expect(SUBITIZING_DEFAULT_SPEC.maxRemediationRounds).toBe(2);
    expect(SUBITIZING_DEFAULT_SPEC.teach).toEqual({
      id: 'teach-l1-five-frame',
      badge: 'See it first',
      layout: 'five-frame',
      targetCount: 5,
      parts: [3, 2],
      shape: 'cushion',
      step1Caption: 'First, 3 green counters.',
      caption: 'Spot small groups at a glance. Look: 3 and 2 make 5.',
      step1ButtonLabel: 'Show Next',
      ctaLabel: 'Start Practice',
    });
    expect(SUBITIZING_DEFAULT_SPEC.rounds).toHaveLength(9);
    expect(SUBITIZING_DEFAULT_SPEC.rounds.map((r) => r.flashMs)).toEqual([
      1400, 1200, 1000, 950, 1100, 1050, 850, 750, 650,
    ]);
    expect(SUBITIZING_DEFAULT_SPEC.rounds[5]).toEqual({
      id: 'r6-ten-frame-5-1',
      layout: 'ten-frame',
      targetCount: 6,
      parts: [5, 1],
      maxKeys: 10,
      shape: 'cushion',
      flashMs: 1050,
      band: 'conceptual',
    });
    expect(SUBITIZING_DEFAULT_SPEC.rounds[8].shape).toBe('hex');
    expect(SUBITIZING_DEFAULT_SPEC.rounds[8].band).toBe('transfer');
    expect(parseSubitizingLessonSpec(SUBITIZING_DEFAULT_SPEC)).toEqual(SUBITIZING_DEFAULT_SPEC);

    const specWithoutTeach: Record<string, unknown> = { ...SUBITIZING_DEFAULT_SPEC };
    delete specWithoutTeach.teach;
    const parsedWithoutTeach = parseSubitizingLessonSpec(specWithoutTeach);
    expect(parsedWithoutTeach.teach).toBeUndefined();
    expect(parsedWithoutTeach).toEqual(specWithoutTeach);
  });

  it('rejects malformed, unknown-key, and prototype-polluted teach specs', () => {
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, teach: new Date() }),
    ).toThrow(/teach must be an object/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: { ...SUBITIZING_DEFAULT_SPEC.teach!, extra: true },
      }),
    ).toThrow(/unknown key/i);

    const teachJson = JSON.stringify(SUBITIZING_DEFAULT_SPEC.teach).slice(1);
    const pollutedTeach = JSON.parse(`{"__proto__":{"polluted":true},${teachJson}`);
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, teach: pollutedTeach }),
    ).toThrow(/forbidden key "__proto__"/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: { ...SUBITIZING_DEFAULT_SPEC.teach!, layout: 'invalid-layout' },
      }),
    ).toThrow(/teach\.layout/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: { ...SUBITIZING_DEFAULT_SPEC.teach!, shape: 'triangle' },
      }),
    ).toThrow(/teach\.shape/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: { ...SUBITIZING_DEFAULT_SPEC.teach!, targetCount: 6, parts: [3, 3] },
      }),
    ).toThrow(/teach\.targetCount/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: { ...SUBITIZING_DEFAULT_SPEC.teach!, parts: [2, 2] },
      }),
    ).toThrow(/teach\.parts/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: { ...SUBITIZING_DEFAULT_SPEC.teach!, caption: 'Line\nBreak' },
      }),
    ).toThrow(/control characters/i);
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
    expect(isSubitizingSpecId('seeing-five-as-parts')).toBe(true);
    expect(isSubitizingSpecId('building-six-to-ten-ten-frame')).toBe(true);
    expect(isSubitizingSpecId('parts-that-make-the-same-whole')).toBe(true);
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

    const seeingFive = await loadSubitizingLessonSpec('seeing-five-as-parts');
    expect(seeingFive).not.toBeNull();
    expect(seeingFive?.id).toBe('math-s1-01-u2-seeing-five-as-parts');
    expect(seeingFive?.slug).toBe('seeing-five-as-parts');
    expect(seeingFive?.prerequisites).toEqual(['math-s1-01-subitizing']);
    expect(seeingFive?.teach).toEqual({
      id: 'teach-u2-l1-five-parts',
      badge: 'See it first',
      layout: 'five-frame',
      targetCount: 5,
      parts: [3, 2],
      shape: 'cushion',
      step1Caption: 'First, 3 green counters.',
      caption: "3 and 2 fill the whole row. That's 5!",
      step1ButtonLabel: 'Show Next',
      ctaLabel: 'Start Practice',
    });
    expect(seeingFive?.rounds).toHaveLength(8);
    expect(seeingFive?.rounds.map((r) => r.flashMs)).toEqual([
      1100, 1100, 0, 0, 850, 850, 800, 800,
    ]);
    expect(seeingFive?.rounds[2]).toMatchObject({
      id: 'u2l1-r3-fill-to-5-from-3',
      taskMode: 'fill-to-target',
      wholeCount: 5,
      givenPart: 3,
      targetCount: 2,
      parts: [3, 2],
      prompt: 'How many more to fill 5?',
    });
    expect(seeingFive?.rounds[3]).toMatchObject({
      id: 'u2l1-r4-fill-to-5-from-2',
      taskMode: 'fill-to-target',
      wholeCount: 5,
      givenPart: 2,
      targetCount: 3,
      parts: [2, 3],
      prompt: 'How many more to fill 5?',
    });
    expect(seeingFive?.rounds[4]).toMatchObject({
      id: 'u2l1-r5-five-frame-3-1',
      layout: 'five-frame',
      targetCount: 4,
      parts: [3, 1],
      emptyWellOutline: true,
    });
    expect(seeingFive?.rounds[5]?.uniformStimulusColor).toBe(true);
    expect(seeingFive?.rounds[6]).toMatchObject({
      id: 'u2l1-r7-clusters-2-3',
      layout: 'grouped-clusters',
      targetCount: 5,
      parts: [2, 3],
    });
    expect(seeingFive?.rounds[7]).toMatchObject({
      id: 'u2l1-r8-hex-five-frame-2-2',
      layout: 'five-frame',
      targetCount: 4,
      parts: [2, 2],
      shape: 'hex',
      emptyWellOutline: true,
    });
    expect(seeingFive?.completion?.strongBody).toBe('You spotted the parts that fill 5 with ease.');
    expect(parseSubitizingLessonSpec(seeingFive)).toEqual(seeingFive);
    expect(await loadSubitizingLessonSpec('seeing-five-as-parts')).toBe(seeingFive);
    expect(await loadSubitizingLessonSpec('math-s1-01-u2-seeing-five-as-parts')).toBe(seeingFive);

    const sixToTen = await loadSubitizingLessonSpec('building-six-to-ten-ten-frame');
    expect(sixToTen).not.toBeNull();
    expect(sixToTen?.id).toBe('math-s1-01-u2-building-six-to-ten-ten-frame');
    expect(sixToTen?.slug).toBe('building-six-to-ten-ten-frame');
    expect(sixToTen?.title).toBe('Building 6 to 10 on a Ten-Frame');
    expect(sixToTen?.meta).toBe('Stage 1 | Unit 2 | Lesson 2');
    expect(sixToTen?.prerequisites).toEqual(['math-s1-01-u2-seeing-five-as-parts']);
    expect(sixToTen?.teach).toEqual({
      id: 'teach-u2-l2-ten-frame-anchor',
      badge: 'See it first',
      layout: 'ten-frame',
      targetCount: 6,
      parts: [5, 1],
      shape: 'cushion',
      step1Caption: 'First, a full top row of 5.',
      caption: 'A full top row is 5. One more on the bottom makes 6!',
      step1ButtonLabel: 'Show Next',
      ctaLabel: 'Start Practice',
    });
    expect(sixToTen?.rounds).toHaveLength(8);
    expect(sixToTen?.rounds.map((r) => r.targetCount)).toEqual([6, 7, 8, 9, 10, 6, 9, 8]);
    expect(sixToTen?.rounds.map((r) => r.flashMs)).toEqual([
      1000, 1000, 1000, 1000, 950, 750, 750, 750,
    ]);
    expect(sixToTen?.rounds.every((r) => r.layout === 'ten-frame')).toBe(true);
    expect(sixToTen?.rounds.every((r) => r.taskMode === 'keypad')).toBe(true);
    expect(sixToTen?.rounds.every((r) => r.maxKeys === 10)).toBe(true);
    expect(sixToTen?.rounds.map((r) => Boolean(r.emptyWellOutline))).toEqual([
      false,
      false,
      true,
      true,
      false,
      false,
      true,
      true,
    ]);
    expect(sixToTen?.rounds[5]?.uniformStimulusColor).toBe(true);
    expect(sixToTen?.rounds[6]?.uniformStimulusColor).toBe(true);
    expect(sixToTen?.rounds[7]?.shape).toBe('hex');
    expect(sixToTen?.completion?.strongBody).toBe(
      'You used the top row of 5 to spot numbers up to 10.',
    );
    expect(parseSubitizingLessonSpec(sixToTen)).toEqual(sixToTen);
    expect(await loadSubitizingLessonSpec('building-six-to-ten-ten-frame')).toBe(sixToTen);
    expect(await loadSubitizingLessonSpec('math-s1-01-u2-building-six-to-ten-ten-frame')).toBe(
      sixToTen,
    );

    const sameWhole = await loadSubitizingLessonSpec('parts-that-make-the-same-whole');
    expect(sameWhole).not.toBeNull();
    expect(sameWhole?.id).toBe('math-s1-01-u4-parts-that-make-the-same-whole');
    expect(sameWhole?.slug).toBe('parts-that-make-the-same-whole');
    expect(sameWhole?.lessonNumber).toBe(1);
    expect(sameWhole?.title).toBe('Parts That Make the Same Whole');
    expect(sameWhole?.meta).toBe('Stage 1 | Unit 4 | Lesson 1');
    expect(sameWhole?.prerequisites).toEqual(['math-s1-01-u2-building-six-to-ten-ten-frame']);
    expect(sameWhole?.teach).toEqual({
      id: 'teach-u4-l1-twin-trays',
      badge: 'See it first',
      layout: 'twin-frame',
      targetCount: 4,
      referenceParts: [2, 2],
      parts: [3, 1],
      shape: 'cushion',
      step1Caption: 'First, 2 and 2 make 4.',
      caption: 'Different parts, same total: 2 and 2 is 4, and 3 and 1 is 4.',
      step1ButtonLabel: 'Show Next',
      ctaLabel: 'Start Practice',
    });
    expect(sameWhole?.rounds).toHaveLength(8);
    expect(sameWhole?.rounds.map((r) => r.taskMode)).toEqual([
      'visual-match',
      'visual-match',
      'build-other-way',
      'build-other-way',
      'build-other-way',
      'keypad',
      'keypad',
      'keypad',
    ]);
    expect(sameWhole?.rounds.map((r) => r.flashMs)).toEqual([0, 0, 0, 0, 0, 850, 850, 800]);
    expect(sameWhole?.rounds[7]?.layout).toBe('grouped-clusters');
    expect(sameWhole?.rounds[7]?.shape).toBe('hex');
    expect(sameWhole?.completion?.strongBody).toBe(
      'You spotted different parts that make the same whole.',
    );
    expect(parseSubitizingLessonSpec(sameWhole)).toEqual(sameWhole);
    expect(await loadSubitizingLessonSpec('parts-that-make-the-same-whole')).toBe(sameWhole);
    expect(await loadSubitizingLessonSpec('math-s1-01-u4-parts-that-make-the-same-whole')).toBe(
      sameWhole,
    );
  });

  it('rejects malformed fill-to-target, uniformStimulusColor, and completion copy fields', () => {
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        completion: { strongBody: 'Good', extra: 'nope' },
      }),
    ).toThrow(/unknown key/i);

    const pollutedCompletion = JSON.parse('{"__proto__":{"polluted":true},"strongBody":"Good"}');
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        completion: pollutedCompletion,
      }),
    ).toThrow(/forbidden key "__proto__"/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'bad-mode',
            layout: 'five-frame',
            targetCount: 5,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
            taskMode: 'drag-drop',
          },
        ],
      }),
    ).toThrow(/taskMode is unsupported/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'keypad-whole',
            layout: 'five-frame',
            targetCount: 5,
            wholeCount: 5,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/wholeCount is only supported on fill-to-target/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'fill-scatter',
            layout: 'irregular-scatter',
            targetCount: 2,
            wholeCount: 5,
            givenPart: 3,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
            taskMode: 'fill-to-target',
          },
        ],
      }),
    ).toThrow(/five-frame or ten-frame/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'fill-nonzero-flash',
            layout: 'five-frame',
            targetCount: 2,
            wholeCount: 5,
            givenPart: 3,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
            taskMode: 'fill-to-target',
          },
        ],
      }),
    ).toThrow(/flashMs must be 0/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'fill-sum-mismatch',
            layout: 'five-frame',
            targetCount: 3,
            wholeCount: 5,
            givenPart: 3,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
            taskMode: 'fill-to-target',
          },
        ],
      }),
    ).toThrow(/must equal wholeCount/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'fill-parts-order',
            layout: 'five-frame',
            targetCount: 2,
            wholeCount: 5,
            givenPart: 3,
            parts: [2, 3],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
            taskMode: 'fill-to-target',
          },
        ],
      }),
    ).toThrow(/parts must equal \[givenPart, targetCount\]/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'bad-uniform',
            layout: 'five-frame',
            targetCount: 5,
            parts: [3, 2],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
            uniformStimulusColor: 'yes',
          },
        ],
      }),
    ).toThrow(/uniformStimulusColor must be a boolean/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'bad-outline-type',
            layout: 'ten-frame',
            targetCount: 9,
            parts: [5, 4],
            maxKeys: 10,
            shape: 'cushion',
            flashMs: 1000,
            band: 'conceptual',
            emptyWellOutline: 'true',
          },
        ],
      }),
    ).toThrow(/emptyWellOutline must be a boolean/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'bad-outline-layout',
            layout: 'irregular-scatter',
            targetCount: 4,
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 1000,
            band: 'perceptual',
            emptyWellOutline: true,
          },
        ],
      }),
    ).toThrow(/emptyWellOutline is only supported on five-frame or ten-frame/i);

    // Rejects malformed twin-frame teach and visual-match / build-other-way round invariants.
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: {
          ...SUBITIZING_DEFAULT_SPEC.teach!,
          layout: 'twin-frame',
          targetCount: 4,
          parts: [3, 1],
        },
      }),
    ).toThrow(/teach\.referenceParts is required for twin-frame/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: {
          ...SUBITIZING_DEFAULT_SPEC.teach!,
          referenceParts: [4, 1],
        },
      }),
    ).toThrow(/teach\.referenceParts is only supported for twin-frame/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teach: {
          ...SUBITIZING_DEFAULT_SPEC.teach!,
          layout: 'twin-frame',
          targetCount: 4,
          referenceParts: [3, 2],
          parts: [3, 1],
        },
      }),
    ).toThrow(/teach\.referenceParts sum/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'twin-keypad',
            layout: 'twin-frame',
            taskMode: 'keypad',
            targetCount: 5,
            parts: [4, 1],
            referenceParts: [3, 2],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/twin-frame requires visual-match or build-other-way/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'match-wrong-layout',
            layout: 'five-frame',
            taskMode: 'visual-match',
            targetCount: 5,
            wholeCount: 5,
            referenceParts: [3, 2],
            parts: [4, 1],
            distractorParts: [3, 1],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/layout must be twin-frame for visual-match/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'match-nonzero-flash',
            layout: 'twin-frame',
            taskMode: 'visual-match',
            targetCount: 5,
            wholeCount: 5,
            referenceParts: [3, 2],
            parts: [4, 1],
            distractorParts: [3, 1],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/flashMs must be 0/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'build-nonzero-flash',
            layout: 'twin-frame',
            taskMode: 'build-other-way',
            targetCount: 1,
            wholeCount: 4,
            givenPart: 3,
            referenceParts: [2, 2],
            parts: [3, 1],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/flashMs must be 0/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'match-equal-distractor',
            layout: 'twin-frame',
            taskMode: 'visual-match',
            targetCount: 5,
            wholeCount: 5,
            referenceParts: [3, 2],
            parts: [4, 1],
            distractorParts: [2, 3],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/distractorParts sum .* must not equal wholeCount/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'match-overflow-distractor',
            layout: 'twin-frame',
            taskMode: 'visual-match',
            targetCount: 4,
            wholeCount: 4,
            referenceParts: [2, 2],
            parts: [3, 1],
            distractorParts: [4, 2],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/distractorParts sum .* exceeds frame capacity/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'match-bad-ref-sum',
            layout: 'twin-frame',
            taskMode: 'visual-match',
            targetCount: 5,
            wholeCount: 5,
            referenceParts: [2, 2],
            parts: [4, 1],
            distractorParts: [3, 1],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/referenceParts sum/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'match-with-given',
            layout: 'twin-frame',
            taskMode: 'visual-match',
            targetCount: 5,
            wholeCount: 5,
            givenPart: 4,
            referenceParts: [3, 2],
            parts: [4, 1],
            distractorParts: [3, 1],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/givenPart is only supported/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'build-sum-mismatch',
            layout: 'twin-frame',
            taskMode: 'build-other-way',
            targetCount: 2,
            wholeCount: 4,
            givenPart: 3,
            referenceParts: [2, 2],
            parts: [3, 1],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/must equal wholeCount/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'build-with-distractor',
            layout: 'twin-frame',
            taskMode: 'build-other-way',
            targetCount: 1,
            wholeCount: 4,
            givenPart: 3,
            referenceParts: [2, 2],
            parts: [3, 1],
            distractorParts: [3, 2],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 0,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/distractorParts is only supported on visual-match/i);

    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        rounds: [
          {
            id: 'keypad-with-ref',
            layout: 'five-frame',
            targetCount: 5,
            parts: [3, 2],
            referenceParts: [4, 1],
            maxKeys: 5,
            shape: 'cushion',
            flashMs: 850,
            band: 'conceptual',
          },
        ],
      }),
    ).toThrow(/referenceParts is only supported on twin-frame/i);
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
    const hexTransferFour = SUBITIZING_DEFAULT_SPEC.rounds[8];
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
    const tenFrameSix = SUBITIZING_DEFAULT_SPEC.rounds[5];
    const tenFrameEight = SUBITIZING_DEFAULT_SPEC.rounds[7];
    expect(
      classifyAttempt({
        round: tenFrameSix,
        answeredCount: 5,
        peekCount: 0,
        latencyMs: 1400,
        usedSteadyMode: false,
        priorAttempts: [],
      }),
    ).toBe('grouping-blindness');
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

    const remSix = buildRemediationRound('grouping-blindness', tenFrameSix, 2, tightTiming);
    expect(remSix.layout).toBe('ten-frame');
    expect(remSix.parts).toEqual([5, 1]);
    expect(remSix.maxKeys).toBe(10);
    expect(remSix.flashMs).toBe(800);
    expect(verifyStimulusGeometry(generateStimulus(remSix, 10)).valid).toBe(true);

    const remEight = buildRemediationRound('grouping-blindness', tenFrameEight, 3, tightTiming);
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

  it('runs declarative teach, auto-flashes after StartPractice and AdvanceRound, auto-skips on Restart, and supports OpenTeach', () => {
    const teachSpec = SUBITIZING_DEFAULT_SPEC.teach!;
    const step1Stimulus = buildTeachStimulus(teachSpec, 1);
    const step2Stimulus = buildTeachStimulus(teachSpec, 2);
    expect(step1Stimulus.kind).toBe('five-frame');
    expect(step1Stimulus.targetCount).toBe(3);
    expect(step1Stimulus.parts).toBeNull();
    expect(verifyStimulusGeometry(step1Stimulus).valid).toBe(true);
    expect(step2Stimulus.kind).toBe('five-frame');
    expect(step2Stimulus.targetCount).toBe(5);
    expect(step2Stimulus.parts).toEqual([3, 2]);
    expect(verifyStimulusGeometry(step2Stimulus).valid).toBe(true);

    // Session 1 with declarative teach opens in teach step 1.
    let { state } = initSubitizing({ seed: 42 });
    expect(state.phase).toBe('teach');
    expect(state.teachStep).toBe(1);

    // AdvanceTeach reveals step 2 and is idempotent; StepBackTeach returns to step 1 and is a no-op on step 1.
    expect(updateSubitizing(state, { type: 'StepBackTeach' }).state).toBe(state);
    const stepped = updateSubitizing(state, { type: 'AdvanceTeach' });
    expect(stepped.state.phase).toBe('teach');
    expect(stepped.state.teachStep).toBe(2);
    expect(stepped.effects).toEqual([]);
    expect(updateSubitizing(stepped.state, { type: 'AdvanceTeach' }).state).toBe(stepped.state);

    const steppedBack = updateSubitizing(stepped.state, { type: 'StepBackTeach' });
    expect(steppedBack.state.phase).toBe('teach');
    expect(steppedBack.state.teachStep).toBe(1);
    expect(steppedBack.effects).toEqual([]);
    expect(updateSubitizing(steppedBack.state, { type: 'StepBackTeach' }).state).toBe(
      steppedBack.state,
    );

    // SkipTeach on step 1 exits identically to StartPractice in Flash mode.
    const skippedFlash = updateSubitizing(steppedBack.state, { type: 'SkipTeach' });
    const startedFromStep1 = updateSubitizing(steppedBack.state, { type: 'StartPractice' });
    expect(skippedFlash).toEqual(startedFromStep1);
    expect(skippedFlash.state.phase).toBe('flashing');
    expect(skippedFlash.state.hasStartedPractice).toBe(true);
    expect(skippedFlash.effects).toEqual([
      { type: 'ScheduleFlashTimer', durationMs: SUBITIZING_DEFAULT_SPEC.rounds[0].flashMs },
    ]);

    // StartPractice auto-flashes Round 1 directly in Flash mode without an intermediate ready veil.
    const started = updateSubitizing(stepped.state, { type: 'StartPractice' });
    expect(started.state.phase).toBe('flashing');
    expect(started.state.roundIndex).toBe(0);
    expect(started.effects).toEqual([
      { type: 'ScheduleFlashTimer', durationMs: SUBITIZING_DEFAULT_SPEC.rounds[0].flashMs },
    ]);

    // OpenTeach mid-flash cancels the active flash timer without resetting round progress.
    const reopenedMidFlash = updateSubitizing(started.state, { type: 'OpenTeach' });
    expect(reopenedMidFlash.state.phase).toBe('teach');
    expect(reopenedMidFlash.state.teachStep).toBe(1);
    expect(reopenedMidFlash.state.roundIndex).toBe(0);
    expect(reopenedMidFlash.effects).toEqual([{ type: 'CancelFlashTimer' }]);

    // Toggling Steady mode during teach shows step 2 statically while remaining in teach.
    const steadyInTeach = updateSubitizing(reopenedMidFlash.state, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'manual',
    });
    expect(steadyInTeach.state.phase).toBe('teach');
    expect(steadyInTeach.state.steadyMode).toBe(true);
    expect(steadyInTeach.state.teachStep).toBe(2);

    // Toggling back to Flash during teach keeps teach active cleanly.
    const flashInTeach = updateSubitizing(steadyInTeach.state, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    });
    expect(flashInTeach.state.phase).toBe('teach');
    expect(flashInTeach.state.steadyMode).toBe(false);

    // Leaving teach in Flash mode auto-flashes, and AdvanceRound auto-flashes Round 2.
    ({ state } = updateSubitizing(flashInTeach.state, { type: 'StartPractice' }));
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    ({ state } = updateSubitizing(state, {
      type: 'SubmitAnswer',
      answer: getCurrentRound(state).targetCount,
      latencyMs: 900,
    }));
    expect(state.phase).toBe('feedback');

    // OpenTeach from feedback returns cleanly to feedback without resetting attempts.
    const reopenedFromFeedback = updateSubitizing(state, { type: 'OpenTeach' });
    expect(reopenedFromFeedback.state.phase).toBe('teach');
    expect(reopenedFromFeedback.state.attempts).toHaveLength(1);
    const returnedToFeedback = updateSubitizing(reopenedFromFeedback.state, {
      type: 'StartPractice',
    });
    expect(returnedToFeedback.state.phase).toBe('feedback');
    expect(returnedToFeedback.state.attempts).toHaveLength(1);
    expect(returnedToFeedback.effects).toEqual([]);

    // AdvanceRound transitions directly to flashing for Round 2 in Flash mode.
    const nextRoundRes = updateSubitizing(returnedToFeedback.state, { type: 'AdvanceRound' });
    expect(nextRoundRes.state.roundIndex).toBe(1);
    expect(nextRoundRes.state.phase).toBe('flashing');
    expect(nextRoundRes.effects).toEqual([
      { type: 'ScheduleFlashTimer', durationMs: SUBITIZING_DEFAULT_SPEC.rounds[1].flashMs },
    ]);

    // Specs without teach skip teach on session 1 and start cold Round 1 in ready.
    const noTeachRaw: Record<string, unknown> = { ...SUBITIZING_DEFAULT_SPEC };
    delete noTeachRaw.teach;
    const noTeachSpec = parseSubitizingLessonSpec(noTeachRaw);
    const coldNoTeach = initSubitizing({ spec: noTeachSpec, seed: 42 });
    expect(coldNoTeach.state.phase).toBe('ready');
    expect(updateSubitizing(coldNoTeach.state, { type: 'OpenTeach' }).state).toBe(
      coldNoTeach.state,
    );

    // Reduced-motion initial load opens teach directly at static step 2; StepBackTeach and SkipTeach work cleanly.
    const reducedTeach = initSubitizing({ seed: 42, prefersReducedMotion: true });
    expect(reducedTeach.state.phase).toBe('teach');
    expect(reducedTeach.state.teachStep).toBe(2);
    const reducedBack = updateSubitizing(reducedTeach.state, { type: 'StepBackTeach' });
    expect(reducedBack.state.phase).toBe('teach');
    expect(reducedBack.state.teachStep).toBe(1);
    const reducedSkip = updateSubitizing(reducedBack.state, { type: 'SkipTeach' });
    expect(reducedSkip.state.phase).toBe('awaiting-answer');
    expect(reducedSkip.effects).toEqual([]);
    const reducedStart = updateSubitizing(reducedTeach.state, { type: 'StartPractice' });
    expect(reducedStart.state.phase).toBe('awaiting-answer');
    expect(reducedStart.effects).toEqual([]);

    // Late reduced-motion detection while in teach updates teachStep to 2 and origin to reduced-motion.
    const lateReduced = updateSubitizing(initSubitizing({ seed: 42 }).state, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'reduced-motion',
    });
    expect(lateReduced.state.phase).toBe('teach');
    expect(lateReduced.state.teachStep).toBe(2);
    expect(lateReduced.state.prefersReducedMotion).toBe(true);
    expect(lateReduced.state.steadyOrigin).toBe('reduced-motion');
  });

  it('completes Strong 9-round sessions with zero PII keys and cycles star pool across restarts', () => {
    let { state } = initSubitizing({ seed: 77 });
    expect(state.phase).toBe('teach');
    expect(state.teachStep).toBe(1);
    expect(state.rounds).toHaveLength(9);

    const seenPoolIndices: number[] = [];

    for (let run = 0; run < 6; run += 1) {
      if (run === 0) {
        expect(state.phase).toBe('teach');
      } else {
        // Repeat runs auto-skip teach and start cold Round 1 veiled in ready.
        expect(state.phase).toBe('ready');
      }

      let lastEffects = [] as ReturnType<typeof updateSubitizing>['effects'];
      for (let i = 0; i < 9; i += 1) {
        const target = getCurrentRound(state).targetCount;
        const submitRes = playCurrentRound(state, target, { latencyMs: 1000 });
        state = submitRes.state;
        expect(state.phase).toBe('feedback');
        expect(state.feedback?.correct).toBe(true);
        expect(submitRes.effects).toEqual([
          { type: 'TriggerBurstVfx', answer: target, triggerCount: i + 1 },
        ]);

        ({ state, effects: lastEffects } = updateSubitizing(state, { type: 'AdvanceRound' }));
        if (i < 8) {
          expect(state.phase).toBe('flashing');
          expect(lastEffects).toEqual([
            {
              type: 'ScheduleFlashTimer',
              durationMs: SUBITIZING_DEFAULT_SPEC.rounds[i + 1].flashMs,
            },
          ]);
        }
      }

      expect(state.phase).toBe('complete');
      expect(state.completionTier).toBe('strong');
      expect(state.correctCount).toBe(9);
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

      // OpenTeach is ignored on the completion screen.
      expect(updateSubitizing(state, { type: 'OpenTeach' }).state).toBe(state);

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

    // Invalid actions in teach phase return exact same state with no effects.
    const teachInit = initSubitizing({ seed: 11 }).state;
    expect(teachInit.phase).toBe('teach');
    for (const invalidTeachMsg of [
      { type: 'StepBackTeach' as const },
      { type: 'StartFlash' as const },
      { type: 'FlashElapsed' as const },
      { type: 'PeekAgain' as const },
      { type: 'SubmitAnswer' as const, answer: 2 },
      { type: 'AdvanceRound' as const },
      { type: 'OpenTeach' as const },
    ]) {
      const res = updateSubitizing(teachInit, invalidTeachMsg);
      expect(res.state).toBe(teachInit);
      expect(res.effects).toEqual([]);
    }

    // Session 2 starts cold Round 1 in ready phase; invalid actions return exact same state.
    let { state } = initSubitizing({ seed: 11, sessionNumber: 2 });
    expect(state.phase).toBe('ready');
    for (const invalidMsg of [
      { type: 'AdvanceTeach' as const },
      { type: 'StepBackTeach' as const },
      { type: 'SkipTeach' as const },
      { type: 'StartPractice' as const },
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
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[8]), seed: 1 }).state,
      4,
    );
    expect(transferHit.state.feedback?.hintKind).toBe('layout-confirm');

    // miss-reveal on perceptual miss without parts (Attempt 1 retries without spoiling; Attempt 2 reveals)
    const missRevealAttempt1 = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[0]), seed: 1 }).state,
      3,
    );
    expect(missRevealAttempt1.state.feedback?.isRetry).toBe(true);
    expect(missRevealAttempt1.state.feedback?.hintKind).toBe('retry-flash');
    expect(getVisibleStimulus(missRevealAttempt1.state)).toBeNull();
    const missRevealRetry = updateSubitizing(missRevealAttempt1.state, { type: 'RetryRound' });
    expect(missRevealRetry.state.phase).toBe('flashing');
    expect(missRevealRetry.state.roundAttempt).toBe(2);
    const missReveal = playCurrentRound(missRevealRetry.state, 3);
    expect(missReveal.state.feedback?.isRetry).toBe(false);
    expect(missReveal.state.feedback?.hintKind).toBe('miss-reveal');

    // miss-single-part when learner picks one of the two color counts (3 on 3+2=5)
    const missSinglePartAttempt1 = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[4]), seed: 1 }).state,
      3,
    );
    expect(missSinglePartAttempt1.state.feedback?.isRetry).toBe(true);
    expect(missSinglePartAttempt1.state.feedback?.hintKind).toBe('retry-flash');
    expect(missSinglePartAttempt1.state.feedback?.parts).toBeNull();
    expect(getVisibleStimulus(missSinglePartAttempt1.state)).toBeNull();
    const missSinglePartRetry = updateSubitizing(missSinglePartAttempt1.state, {
      type: 'RetryRound',
    });
    const missSinglePart = playCurrentRound(missSinglePartRetry.state, 3);
    expect(missSinglePart.state.feedback?.isRetry).toBe(false);
    expect(missSinglePart.state.feedback?.hintKind).toBe('miss-single-part');

    // miss-parts when learner picks a non-part wrong count (4 on 3+2=5)
    const missPartsAttempt1 = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[4]), seed: 1 }).state,
      4,
    );
    const missPartsRetry = updateSubitizing(missPartsAttempt1.state, { type: 'RetryRound' });
    const missParts = playCurrentRound(missPartsRetry.state, 4);
    expect(missParts.state.feedback?.isRetry).toBe(false);
    expect(missParts.state.feedback?.hintKind).toBe('miss-parts');

    // step-down on serial-counting-regression when target actually shrinks (3 -> 2)
    const stepDown = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[1]), seed: 1 }).state,
      3,
      { peeks: 2, latencyMs: 1200 },
    );
    expect(stepDown.state.feedback?.hintKind).toBe('step-down');
    expect(stepDown.state.remediationCount).toBe(1);
    expect(stepDown.state.rounds[1]?.targetCount).toBe(2);

    // tidy-retry on serial-counting-regression at minimum quantity (2 -> 2) without claiming a smaller group
    const tidyRetry = playCurrentRound(
      initSubitizing({ spec: singleRoundSpec(SUBITIZING_DEFAULT_SPEC.rounds[0]), seed: 1 }).state,
      2,
      { peeks: 2, latencyMs: 1200 },
    );
    expect(tidyRetry.state.feedback?.hintKind).toBe('tidy-retry');
    expect(tidyRetry.state.remediationCount).toBe(1);
    expect(tidyRetry.state.rounds[1]?.targetCount).toBe(2);
    expect(tidyRetry.state.rounds[1]?.layout).toBe('canonical-dice');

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
    expect(state.feedback?.isRetry).toBe(true);
    ({ state } = updateSubitizing(state, { type: 'RetryRound' }));
    ({ state } = playCurrentRound(state, 1));
    expect(state.feedback?.isRetry).toBe(false);
    const done = updateSubitizing(state, { type: 'AdvanceRound' });
    expect(done.state.phase).toBe('complete');
    expect(done.state.completionTier).toBe('growing');
    expect(done.state.attempts).toHaveLength(2);
    expect(done.effects).toEqual([]);
  });

  it('caps remediation rounds at 2 and supports Tricky -> TrySteady -> Graduate', () => {
    let { state } = initSubitizing({ seed: 2026 });

    let lastEffects = [] as ReturnType<typeof updateSubitizing>['effects'];
    while (state.phase !== 'complete') {
      const target = getCurrentRound(state).targetCount;
      const wrong = target === 1 ? 2 : 1;
      ({ state } = playCurrentRound(state, wrong, { latencyMs: 1200 }));
      if (state.feedback?.isRetry) {
        ({ state } = updateSubitizing(state, { type: 'RetryRound' }));
        ({ state } = playCurrentRound(state, wrong, { latencyMs: 1200 }));
      }
      ({ state, effects: lastEffects } = updateSubitizing(state, { type: 'AdvanceRound' }));
    }

    expect(state.rounds.length).toBeLessThanOrEqual(11);
    expect(state.attempts).toHaveLength(state.rounds.length);
    expect(state.remediationCount).toBe(2);
    expect(state.completionTier).toBe('tricky');
    expect(state.correctCount).toBe(0);
    expect(lastEffects).toEqual([]);

    // Learner chooses Try Steady View (scaffold origin), auto-skipping teach on repeat run.
    const steadyRes = updateSubitizing(state, { type: 'TrySteadyAndRestart' });
    state = steadyRes.state;
    expect(state.steadyMode).toBe(true);
    expect(state.steadyOrigin).toBe('scaffold');
    expect(state.phase).toBe('awaiting-answer');
    expect(steadyRes.effects).toEqual([
      { type: 'CancelFlashTimer' },
      { type: 'HighlightSteadyControl' },
    ]);

    // Succeeding across all 9 rounds in scaffold Steady view earns graduate invite to Quick Flash.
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
    ({ state } = updateSubitizing(state, { type: 'StartPractice' }));
    expect(state.phase).toBe('flashing');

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

  it('supports steady fill-to-target well placement, clearing, constructive checks, and uniformStimulusColor reveal', async () => {
    const spec = (await loadSubitizingLessonSpec('seeing-five-as-parts'))!;
    expect(spec).not.toBeNull();

    let { state } = initSubitizing({ spec, seed: 17 });
    expect(state.phase).toBe('teach');
    expect(state.placedWellIndices).toEqual([]);

    // Complete R1 and R2 (flash keypad rounds).
    ({ state } = playCurrentRound(state, 5));
    expect(state.feedback?.customSubtitle).toBe('3 and 2 make 5.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.phase).toBe('flashing');

    ({ state } = playCurrentRound(state, 5));
    expect(state.feedback?.customSubtitle).toBe('4 and 1 make 5.');

    // Advancing into R3 (fill-to-target) enters awaiting-answer directly even in Flash mode (no veil, no timer).
    const toR3 = updateSubitizing(state, { type: 'AdvanceRound' });
    state = toR3.state;
    expect(state.roundIndex).toBe(2);
    expect(isFillToTargetRound(getCurrentRound(state))).toBe(true);
    expect(state.steadyMode).toBe(false);
    expect(state.phase).toBe('awaiting-answer');
    expect(state.placedWellIndices).toEqual([]);
    expect(toR3.effects).toEqual([]);
    expect(verifyStimulusGeometry(state.stimulus).valid).toBe(true);

    // StartFlash, PeekAgain, and CheckConstructive with zero placed wells are no-ops.
    expect(updateSubitizing(state, { type: 'StartFlash' }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'PeekAgain' }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'CheckConstructive', nowMs: 1200 }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'ClearPlaced' }).state).toBe(state);

    // Locked given-part wells (0..2) and out-of-range/non-integer wells are ignored.
    for (const invalidWell of [-1, 0, 1, 2, 5, 9, 3.5, Number.NaN]) {
      expect(updateSubitizing(state, { type: 'ToggleWell', wellIndex: invalidWell }).state).toBe(
        state,
      );
    }

    // Visible stimulus during awaiting-answer starts with 3 Group A counters and 2 empty wells.
    const initialVisibleR3 = getVisibleStimulus(state);
    expect(initialVisibleR3?.kind).toBe('five-frame');
    if (initialVisibleR3?.kind === 'five-frame') {
      expect(initialVisibleR3.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', null, null]);
    }

    // Toggling wells 4 then 3 sorts placedWellIndices ascending and updates visible stimulus.
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 4 }));
    expect(state.placedWellIndices).toEqual([4]);
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }));
    expect(state.placedWellIndices).toEqual([3, 4]);

    const filledVisibleR3 = getVisibleStimulus(state);
    if (filledVisibleR3?.kind === 'five-frame') {
      expect(filledVisibleR3.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'B', 'B']);
    }

    // Toggling an occupied well removes it; ClearPlaced empties all placed wells.
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }));
    expect(state.placedWellIndices).toEqual([4]);
    ({ state } = updateSubitizing(state, { type: 'ClearPlaced' }));
    expect(state.placedWellIndices).toEqual([]);

    // Toggling Steady -> Flash on a fill-to-target round never resets to ready veil.
    ({ state } = updateSubitizing(state, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'manual',
    }));
    ({ state } = updateSubitizing(state, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    }));
    expect(state.phase).toBe('awaiting-answer');

    // Placing 1 counter on R3 (needs 2) enters non-spoiling Attempt-1 retry first, preserving placed counters.
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }));
    const attemptsBeforeR3Miss = state.attempts.length;
    const missR3Attempt1 = updateSubitizing(state, { type: 'CheckConstructive', nowMs: 6000 });
    state = missR3Attempt1.state;
    expect(state.phase).toBe('feedback');
    expect(state.roundAttempt).toBe(1);
    expect(state.feedback?.correct).toBe(false);
    expect(state.feedback?.isRetry).toBe(true);
    expect(state.feedback?.hintKind).toBe('retry-constructive');
    expect(state.feedback?.parts).toBeNull();
    expect(state.feedback?.customTitle).toBeUndefined();
    expect(state.feedback?.customSubtitle).toBeUndefined();
    expect(state.feedback?.diagnosticCode).toBeNull();
    expect(state.attempts).toHaveLength(attemptsBeforeR3Miss);
    expect(missR3Attempt1.effects).toEqual([]);
    expect(state.remediationCount).toBe(0);

    // Attempt-1 retry keeps the learner's 1 placed blue counter without revealing the canonical 3+2 proof.
    const retryVisibleR3 = getVisibleStimulus(state);
    expect(retryVisibleR3).not.toBeNull();
    if (retryVisibleR3 && retryVisibleR3.kind === 'five-frame') {
      expect(retryVisibleR3.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'B', null]);
      expect(retryVisibleR3.parts).toBeNull();
    }

    // AdvanceRound is blocked during Attempt-1 retry; RetryRound advances to Attempt 2 and keeps placed wells.
    expect(updateSubitizing(state, { type: 'AdvanceRound' }).state).toBe(state);
    const retryR3 = updateSubitizing(state, { type: 'RetryRound' });
    state = retryR3.state;
    expect(state.phase).toBe('awaiting-answer');
    expect(state.roundAttempt).toBe(2);
    expect(state.placedWellIndices).toEqual([3]);
    expect(state.feedback).toBeNull();
    expect(retryR3.effects).toEqual([]);

    // Missing again on Attempt 2 records the constructive miss with tailored repair copy and reveals 3+2 proof.
    const missR3 = updateSubitizing(state, { type: 'CheckConstructive', nowMs: 6000 });
    state = missR3.state;
    expect(state.phase).toBe('feedback');
    expect(state.feedback?.correct).toBe(false);
    expect(state.feedback?.isRetry).toBe(false);
    expect(state.feedback?.pickedAnswer).toBe(1);
    expect(state.feedback?.expectedAnswer).toBe(2);
    expect(state.feedback?.diagnosticCode).toBeNull();
    expect(state.feedback?.customTitle).toBe('You needed 2 more.');
    expect(state.feedback?.customSubtitle).toBe(
      '3 are already in the tray. 2 more fill all 5 spots.',
    );
    expect(state.attempts).toHaveLength(attemptsBeforeR3Miss + 1);
    expect(missR3.effects).toEqual([]);
    expect(state.remediationCount).toBe(0);

    // Final feedback reveals full canonical 3 green + 2 blue proof.
    const feedbackVisibleR3 = getVisibleStimulus(state);
    expect(feedbackVisibleR3).not.toBeNull();
    if (feedbackVisibleR3 && feedbackVisibleR3.kind === 'five-frame') {
      expect(feedbackVisibleR3.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'B', 'B']);
      expect(feedbackVisibleR3.parts).toEqual([3, 2]);
    }

    // Advance into R4 (fill-to-5 from 2): placedWellIndices resets to [] and enters awaiting-answer directly.
    const toR4 = updateSubitizing(state, { type: 'AdvanceRound' });
    state = toR4.state;
    expect(state.roundIndex).toBe(3);
    expect(state.phase).toBe('awaiting-answer');
    expect(state.placedWellIndices).toEqual([]);
    expect(toR4.effects).toEqual([]);

    // Wells 0 and 1 are locked on R4 (givenPart = 2); wells 2, 3, and 4 are unlocked.
    expect(updateSubitizing(state, { type: 'ToggleWell', wellIndex: 1 }).state).toBe(state);
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 2 }));
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }));
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 4 }));
    const hitR4 = updateSubitizing(state, { type: 'CheckConstructive', nowMs: 1100 });
    state = hitR4.state;
    expect(state.phase).toBe('feedback');
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.customSubtitle).toBe('2 and 3 fill all 5 spots.');
    expect(hitR4.effects).toEqual([
      { type: 'TriggerBurstVfx', answer: 3, triggerCount: state.vfxTriggerCount },
    ]);

    // Advance through R5 (contrast 4-spot check) to R6 (uniformStimulusColor: true, single-color full 5-frame).
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.phase).toBe('flashing');
    ({ state } = playCurrentRound(state, 4));
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.customSubtitle).toBe('3 and 1 make 4, with 1 spot open.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.roundIndex).toBe(5);
    expect(getCurrentRound(state).uniformStimulusColor).toBe(true);

    // During flashing, awaiting-answer, and feedback, all 5 counters stay Group A.
    const uniformFlashing = getVisibleStimulus(state);
    expect(uniformFlashing?.kind).toBe('five-frame');
    if (uniformFlashing?.kind === 'five-frame') {
      expect(uniformFlashing.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'A', 'A']);
    }
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    const uniformAwaiting = getVisibleStimulus(state);
    if (uniformAwaiting?.kind === 'five-frame') {
      expect(uniformAwaiting.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'A', 'A']);
    }

    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 5, latencyMs: 850 }));
    const revealedR6 = getVisibleStimulus(state);
    if (revealedR6?.kind === 'five-frame') {
      expect(revealedR6.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'A', 'A']);
      expect(revealedR6.parts).toBeNull();
    }

    // Verify uniformStimulusColor masks Group B during flash/ask and reveals parts on feedback when parts exist.
    const maskedSplitSpec = parseSubitizingLessonSpec({
      ...spec,
      id: 'math-s1-01-test-uniform-split',
      teach: undefined,
      rounds: [
        {
          id: 'r1-ten-frame-6-uniform',
          layout: 'ten-frame',
          targetCount: 6,
          parts: [5, 1],
          maxKeys: 10,
          shape: 'cushion',
          flashMs: 850,
          band: 'transfer',
          uniformStimulusColor: true,
        },
      ],
    });
    let maskedState = initSubitizing({ spec: maskedSplitSpec, seed: 5 }).state;
    ({ state: maskedState } = updateSubitizing(maskedState, { type: 'StartFlash' }));
    const maskedFlash = getVisibleStimulus(maskedState);
    if (maskedFlash?.kind === 'ten-frame') {
      expect(maskedFlash.cells.slice(0, 6).map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        'A',
        'A',
      ]);
    }
    ({ state: maskedState } = updateSubitizing(maskedState, { type: 'FlashElapsed' }));
    ({ state: maskedState } = updateSubitizing(maskedState, {
      type: 'SubmitAnswer',
      answer: 6,
      latencyMs: 600,
    }));
    const maskedReveal = getVisibleStimulus(maskedState);
    if (maskedReveal?.kind === 'ten-frame') {
      expect(maskedReveal.cells.slice(0, 6).map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        'A',
        'B',
      ]);
    }

    // Verify buildRoundStimulus produces geometrically valid stimuli for all rounds.
    for (const round of spec.rounds) {
      expect(verifyStimulusGeometry(buildRoundStimulus(round, 13)).valid).toBe(true);
    }
  });

  it('runs ten-frame 6-10 progression, empty-well repair copy, uniform-color reveal, hex 8, and grouping-blindness scaffolding', async () => {
    const spec = (await loadSubitizingLessonSpec('building-six-to-ten-ten-frame'))!;
    expect(spec).not.toBeNull();

    // Teach step 1 shows full top row of 5; step 2 reveals [5, 1] = 6 on ten-frame.
    const teachStep1 = buildTeachStimulus(spec.teach!, 1);
    const teachStep2 = buildTeachStimulus(spec.teach!, 2);
    expect(teachStep1.kind).toBe('ten-frame');
    if (teachStep1.kind === 'ten-frame') {
      expect(teachStep1.cells.map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        'A',
        null,
        null,
        null,
        null,
        null,
      ]);
    }
    expect(teachStep2.kind).toBe('ten-frame');
    if (teachStep2.kind === 'ten-frame') {
      expect(teachStep2.parts).toEqual([5, 1]);
      expect(teachStep2.cells.map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        'A',
        'B',
        null,
        null,
        null,
        null,
      ]);
    }

    // Play a clean session verifying verbatim positive feedback, keypad 10, uniform-color masking, and hex 8.
    let { state } = initSubitizing({ spec, seed: 29 });
    expect(state.phase).toBe('teach');

    // R1 (6)
    ({ state } = playCurrentRound(state, 6));
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.customSubtitle).toBe('5 and 1 make 6.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // R2 (7)
    ({ state } = playCurrentRound(state, 7));
    expect(state.feedback?.customSubtitle).toBe('5 and 2 make 7.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // R3 (8)
    expect(getCurrentRound(state).emptyWellOutline).toBe(true);
    ({ state } = playCurrentRound(state, 8));
    expect(state.feedback?.customSubtitle).toBe('5 and 3 make 8.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // R4 (9)
    expect(getCurrentRound(state).emptyWellOutline).toBe(true);
    ({ state } = playCurrentRound(state, 9));
    expect(state.feedback?.customSubtitle).toBe('5 and 4 make 9. Just 1 away from 10.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // R5 (10, parts [5, 5])
    expect(getCurrentRound(state).parts).toEqual([5, 5]);
    expect(state.stimulus.kind).toBe('ten-frame');
    if (state.stimulus.kind === 'ten-frame') {
      expect(state.stimulus.cells.map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        'A',
        'B',
        'B',
        'B',
        'B',
        'B',
      ]);
    }
    ({ state } = playCurrentRound(state, 10));
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.customSubtitle).toBe('5 and 5 make 10. Both rows are full!');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // R6 (uniform 6): Group B masked to Group A during flashing and awaiting-answer, revealed [5, 1] on feedback.
    expect(state.phase).toBe('flashing');
    const r6Flash = getVisibleStimulus(state);
    if (r6Flash?.kind === 'ten-frame') {
      expect(r6Flash.cells.slice(0, 6).map((c) => c.group)).toEqual(['A', 'A', 'A', 'A', 'A', 'A']);
    }
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    const r6Ask = getVisibleStimulus(state);
    if (r6Ask?.kind === 'ten-frame') {
      expect(r6Ask.cells.slice(0, 6).map((c) => c.group)).toEqual(['A', 'A', 'A', 'A', 'A', 'A']);
    }
    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 6, latencyMs: 800 }));
    const r6Feedback = getVisibleStimulus(state);
    if (r6Feedback?.kind === 'ten-frame') {
      expect(r6Feedback.cells.slice(0, 6).map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        'A',
        'B',
      ]);
    }
    expect(state.feedback?.customSubtitle).toBe('5 and 1 make 6.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // R7 (uniform 9): Group B masked during flash/ask, revealed [5, 4] on feedback.
    const r7Flash = getVisibleStimulus(state);
    if (r7Flash?.kind === 'ten-frame') {
      expect(r7Flash.cells.slice(0, 9).every((c) => c.group === 'A')).toBe(true);
      expect(r7Flash.cells[9]?.group).toBeNull();
    }
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 9, latencyMs: 850 }));
    const r7Feedback = getVisibleStimulus(state);
    if (r7Feedback?.kind === 'ten-frame') {
      expect(r7Feedback.cells.map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        'A',
        'B',
        'B',
        'B',
        'B',
        null,
      ]);
    }
    expect(state.feedback?.customSubtitle).toBe('5 and 4 make 9. Just 1 away from 10.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // R8 (hex 8): verifies shape: 'hex', parts [5, 3], emptyWellOutline, and transfer feedback.
    expect(getCurrentRound(state).shape).toBe('hex');
    expect(state.stimulus.kind).toBe('ten-frame');
    if (state.stimulus.kind === 'ten-frame') {
      expect(state.stimulus.shape).toBe('hex');
      expect(state.stimulus.parts).toEqual([5, 3]);
    }
    ({ state } = playCurrentRound(state, 8));
    expect(state.feedback?.customSubtitle).toBe('Different layout, still 8.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.phase).toBe('complete');
    expect(state.completionTier).toBe('strong');

    // Verify grouping-blindness misses on 9 and 10 retry cleanly on Attempt 1, then queue 1000ms scaffolds on Attempt 2.
    const nineAndTenSpec: SubitizingLessonSpec = {
      ...spec,
      teach: undefined,
      rounds: [spec.rounds[3]!, spec.rounds[4]!],
    };
    let repairState = initSubitizing({ spec: nineAndTenSpec, seed: 31 }).state;
    ({ state: repairState } = playCurrentRound(repairState, 8));
    expect(repairState.feedback?.isRetry).toBe(true);
    expect(repairState.feedback?.diagnosticCode).toBe('grouping-blindness');
    expect(getVisibleStimulus(repairState)).toBeNull();
    expect(repairState.remediationCount).toBe(0);
    ({ state: repairState } = updateSubitizing(repairState, { type: 'RetryRound' }));
    ({ state: repairState } = playCurrentRound(repairState, 8));
    expect(repairState.feedback?.correct).toBe(false);
    expect(repairState.feedback?.isRetry).toBe(false);
    expect(repairState.feedback?.diagnosticCode).toBe('grouping-blindness');
    expect(repairState.feedback?.customSubtitle).toBe(
      "5 on top and 4 on bottom leaves 1 empty spot. That's 9.",
    );
    expect(repairState.remediationCount).toBe(1);
    const queuedNineScaffold = repairState.rounds[1];
    expect(queuedNineScaffold).toMatchObject({
      layout: 'ten-frame',
      targetCount: 9,
      parts: [5, 4],
      maxKeys: 10,
      shape: 'cushion',
      flashMs: 1000,
      band: 'remediation',
      remediationFor: 'grouping-blindness',
      emptyWellOutline: true,
    });
    expect(queuedNineScaffold?.uniformStimulusColor).toBeUndefined();

    ({ state: repairState } = updateSubitizing(repairState, { type: 'AdvanceRound' }));
    ({ state: repairState } = playCurrentRound(repairState, 9));
    ({ state: repairState } = updateSubitizing(repairState, { type: 'AdvanceRound' }));

    // Miss on 10 retries on Attempt 1, then triggers verbatim full-frame repair copy and queues [5, 5] scaffold on Attempt 2.
    ({ state: repairState } = playCurrentRound(repairState, 9));
    expect(repairState.feedback?.isRetry).toBe(true);
    ({ state: repairState } = updateSubitizing(repairState, { type: 'RetryRound' }));
    ({ state: repairState } = playCurrentRound(repairState, 9));
    expect(repairState.feedback?.isRetry).toBe(false);
    expect(repairState.feedback?.diagnosticCode).toBe('grouping-blindness');
    expect(repairState.feedback?.customSubtitle).toBe('Both rows are full: 5 and 5 make 10.');
    expect(repairState.remediationCount).toBe(2);
    expect(repairState.rounds[3]).toMatchObject({
      layout: 'ten-frame',
      targetCount: 10,
      parts: [5, 5],
      maxKeys: 10,
      shape: 'cushion',
      flashMs: 1000,
      band: 'remediation',
      remediationFor: 'grouping-blindness',
    });
  });

  it('runs twin-frame teach, visual-match, build-other-way (5-frame & 10-frame), and transfer grouping scaffolds', async () => {
    const spec = (await loadSubitizingLessonSpec('parts-that-make-the-same-whole'))!;
    expect(spec).not.toBeNull();

    // Teach Step 1 shows left reference tray (2+2) with target tray hidden; Step 2 reveals right tray (3+1) with lit equals.
    const teachStep1 = buildTeachStimulus(spec.teach!, 1);
    const teachStep2 = buildTeachStimulus(spec.teach!, 2);
    expect(teachStep1.kind).toBe('twin-frame');
    expect(verifyStimulusGeometry(teachStep1).valid).toBe(true);
    if (teachStep1.kind === 'twin-frame') {
      expect(teachStep1.wholeCount).toBe(4);
      expect(teachStep1.referenceParts).toEqual([2, 2]);
      expect(teachStep1.targetParts).toEqual([3, 1]);
      expect(teachStep1.referenceFrame.kind).toBe('five-frame');
      expect(teachStep1.targetFrame.kind).toBe('five-frame');
      expect(teachStep1.showTargetTray).toBe(false);
      expect(teachStep1.equalsLit).toBe(false);
    }
    expect(teachStep2.kind).toBe('twin-frame');
    expect(verifyStimulusGeometry(teachStep2).valid).toBe(true);
    if (teachStep2.kind === 'twin-frame') {
      expect(teachStep2.showTargetTray).toBe(true);
      expect(teachStep2.equalsLit).toBe(true);
    }

    // Session 1 opens in teach; StartPractice enters R1 (visual-match) directly in awaiting-answer with zero flash timer.
    let { state } = initSubitizing({ spec, seed: 42 });
    expect(state.phase).toBe('teach');
    expect(state.selectedChoiceId).toBeNull();
    ({ state } = updateSubitizing(state, { type: 'AdvanceTeach' }));
    const startR1 = updateSubitizing(state, { type: 'StartPractice' });
    state = startR1.state;
    expect(state.phase).toBe('awaiting-answer');
    expect(startR1.effects).toEqual([]);
    expect(isVisualMatchRound(getCurrentRound(state))).toBe(true);
    expect(isSteadyTaskRound(getCurrentRound(state))).toBe(true);
    expect(isConstructiveRound(getCurrentRound(state))).toBe(false);

    // During R1 awaiting-answer, target comparison tray stays hidden and two valid match choices are exposed.
    const r1Visible = getVisibleStimulus(state);
    expect(r1Visible?.kind).toBe('twin-frame');
    if (r1Visible?.kind === 'twin-frame') {
      expect(r1Visible.showTargetTray).toBe(false);
      expect(r1Visible.equalsLit).toBe(false);
      expect(r1Visible.matchChoices).toHaveLength(2);
      expect(
        r1Visible.matchChoices?.some((c) => c.id === 'match' && c.isMatch && c.total === 5),
      ).toBe(true);
      expect(
        r1Visible.matchChoices?.some((c) => c.id === 'distractor' && !c.isMatch && c.total === 4),
      ).toBe(true);
    }

    // Keypad SubmitAnswer, ToggleWell, StartFlash, PeekAgain, and invalid choiceId are no-ops on visual-match.
    expect(updateSubitizing(state, { type: 'SubmitAnswer', answer: 5 }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'StartFlash' }).state).toBe(state);
    expect(updateSubitizing(state, { type: 'PeekAgain' }).state).toBe(state);
    expect(
      updateSubitizing(state, {
        type: 'SelectMatchChoice',
        choiceId: 'invalid' as 'match',
        latencyMs: 900,
      }).state,
    ).toBe(state);

    // Selecting distractor on 2-choice R1 skips retry and goes straight to twin-tray proof.
    const r1Miss = updateSubitizing(state, {
      type: 'SelectMatchChoice',
      choiceId: 'distractor',
      latencyMs: 1300,
    });
    state = r1Miss.state;
    expect(state.phase).toBe('feedback');
    expect(state.selectedChoiceId).toBe('distractor');
    expect(state.feedback?.correct).toBe(false);
    expect(state.feedback?.isRetry).toBe(false);
    expect(state.feedback?.pickedAnswer).toBe(4);
    expect(state.feedback?.expectedAnswer).toBe(5);
    expect(state.feedback?.selectedChoiceId).toBe('distractor');
    expect(state.feedback?.customTitle).toBe('That tray made 4.');
    expect(state.feedback?.customSubtitle).toBe(
      'Both trays make 5: 3 and 2 is 5, and 4 and 1 is 5.',
    );
    expect(state.feedback?.diagnosticCode).toBeNull();
    expect(state.remediationCount).toBe(0);
    expect(r1Miss.effects).toEqual([]);

    const r1FeedbackStim = getVisibleStimulus(state);
    expect(r1FeedbackStim?.kind).toBe('twin-frame');
    if (r1FeedbackStim?.kind === 'twin-frame') {
      expect(r1FeedbackStim.showTargetTray).toBe(true);
      expect(r1FeedbackStim.equalsLit).toBe(true);
    }

    // Advance to R2 (visual-match 4): selecting match succeeds with TriggerBurstVfx and lit twin trays.
    const toR2 = updateSubitizing(state, { type: 'AdvanceRound' });
    state = toR2.state;
    expect(state.phase).toBe('awaiting-answer');
    expect(state.selectedChoiceId).toBeNull();
    expect(toR2.effects).toEqual([]);
    const r2Hit = updateSubitizing(state, {
      type: 'SelectMatchChoice',
      choiceId: 'match',
      latencyMs: 950,
    });
    state = r2Hit.state;
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.pickedAnswer).toBe(4);
    expect(state.feedback?.expectedAnswer).toBe(4);
    expect(state.feedback?.selectedChoiceId).toBe('match');
    expect(state.feedback?.customSubtitle).toBe('2 and 2 is 4, and 3 and 1 is 4.');
    expect(r2Hit.effects).toEqual([
      { type: 'TriggerBurstVfx', answer: 4, triggerCount: state.vfxTriggerCount },
    ]);

    // Advance to R3 (build-other-way 4, givenPart 3 on five-frame).
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.phase).toBe('awaiting-answer');
    expect(isBuildOtherWayRound(getCurrentRound(state))).toBe(true);
    expect(isConstructiveRound(getCurrentRound(state))).toBe(true);

    // Locked wells 0..2 and out-of-range wells are ignored; unlocked wells 3 and 4 toggle cleanly.
    for (const badWell of [-1, 0, 1, 2, 5, 3.5, Number.NaN]) {
      expect(updateSubitizing(state, { type: 'ToggleWell', wellIndex: badWell }).state).toBe(state);
    }
    const r3BeforePlace = getVisibleStimulus(state);
    if (r3BeforePlace?.kind === 'twin-frame') {
      expect(r3BeforePlace.showTargetTray).toBe(true);
      expect(r3BeforePlace.equalsLit).toBe(false);
      expect(r3BeforePlace.targetFrame.cells.map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        null,
        null,
      ]);
    }

    // Placing 1 blue counter lights equalsLit; placing a 2nd turns equalsLit off and triggers Attempt-1 retry then Attempt-2 proof.
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }));
    const r3Matched = getVisibleStimulus(state);
    if (r3Matched?.kind === 'twin-frame') {
      expect(r3Matched.equalsLit).toBe(true);
      expect(r3Matched.targetFrame.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'B', null]);
    }
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 4 }));
    const r3Over = getVisibleStimulus(state);
    if (r3Over?.kind === 'twin-frame') {
      expect(r3Over.equalsLit).toBe(false);
    }
    const r3MissAttempt1 = updateSubitizing(state, { type: 'CheckConstructive', latencyMs: 1600 });
    state = r3MissAttempt1.state;
    expect(state.phase).toBe('feedback');
    expect(state.feedback?.isRetry).toBe(true);
    expect(state.feedback?.hintKind).toBe('retry-constructive');
    const r3RetryStim = getVisibleStimulus(state);
    if (r3RetryStim?.kind === 'twin-frame') {
      expect(r3RetryStim.equalsLit).toBe(false);
      expect(r3RetryStim.targetFrame.parts).toBeNull();
      expect(r3RetryStim.targetFrame.cells.map((c) => c.group)).toEqual(['A', 'A', 'A', 'B', 'B']);
    }

    ({ state } = updateSubitizing(state, { type: 'RetryRound' }));
    expect(state.phase).toBe('awaiting-answer');
    expect(state.roundAttempt).toBe(2);
    expect(state.placedWellIndices).toEqual([3, 4]);

    const r3Miss = updateSubitizing(state, { type: 'CheckConstructive', latencyMs: 1600 });
    state = r3Miss.state;
    expect(state.phase).toBe('feedback');
    expect(state.feedback?.correct).toBe(false);
    expect(state.feedback?.isRetry).toBe(false);
    expect(state.feedback?.pickedAnswer).toBe(2);
    expect(state.feedback?.expectedAnswer).toBe(1);
    expect(state.feedback?.customTitle).toBe('You needed 1 blue.');
    expect(state.feedback?.customSubtitle).toBe(
      '3 green and 1 blue make 4, the same total as 2 and 2.',
    );
    expect(state.feedback?.diagnosticCode).toBeNull();
    // Final feedback settles canonical [3, 1] proof with equalsLit: true.
    const r3FeedbackStim = getVisibleStimulus(state);
    if (r3FeedbackStim?.kind === 'twin-frame') {
      expect(r3FeedbackStim.equalsLit).toBe(true);
      expect(r3FeedbackStim.targetFrame.parts).toEqual([3, 1]);
      expect(r3FeedbackStim.targetFrame.cells.map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'B',
        null,
      ]);
    }

    // Advance to R4 (build-other-way 5, ref 4+1, givenPart 2 on five-frame).
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.phase).toBe('awaiting-answer');
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 2 }));
    ({ state } = updateSubitizing(state, { type: 'ClearPlaced' }));
    expect(state.placedWellIndices).toEqual([]);
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 2 }));
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }));
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 4 }));
    ({ state } = updateSubitizing(state, { type: 'CheckConstructive', latencyMs: 1100 }));
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.customSubtitle).toBe('4 and 1 is 5, and 2 and 3 is 5.');

    // Advance to R5 (build-other-way 6, givenPart 3 on ten-frame for both trays).
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.phase).toBe('awaiting-answer');
    const r5Start = getVisibleStimulus(state);
    expect(r5Start?.kind).toBe('twin-frame');
    if (r5Start?.kind === 'twin-frame') {
      expect(r5Start.referenceFrame.kind).toBe('ten-frame');
      expect(r5Start.targetFrame.kind).toBe('ten-frame');
      expect(r5Start.referenceFrame.parts).toEqual([4, 2]);
      expect(r5Start.referenceFrame.cells.map((c) => c.group)).toEqual([
        'A',
        'A',
        'A',
        'A',
        null,
        'B',
        'B',
        null,
        null,
        null,
      ]);
      expect(r5Start.referenceFrame.cells.filter((c) => c.group === 'A')).toHaveLength(4);
      expect(r5Start.referenceFrame.cells.filter((c) => c.group === 'B')).toHaveLength(2);
      expect(r5Start.equalsLit).toBe(false);
    }
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 3 }));
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 4 }));
    ({ state } = updateSubitizing(state, { type: 'ToggleWell', wellIndex: 5 }));
    const r5Matched = getVisibleStimulus(state);
    if (r5Matched?.kind === 'twin-frame') {
      expect(r5Matched.equalsLit).toBe(true);
      expect(r5Matched.targetFrame.cells.filter((c) => c.group === 'A')).toHaveLength(3);
      expect(r5Matched.targetFrame.cells.filter((c) => c.group === 'B')).toHaveLength(3);
    }
    ({ state } = updateSubitizing(state, { type: 'CheckConstructive', latencyMs: 1200 }));
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.customSubtitle).toBe('4 and 2 is 6, and 3 and 3 is 6.');

    // Advancing from R5 (steady build-other-way) into R6 (flash keypad ten-frame [3, 3]) auto-flashes.
    const toR6 = updateSubitizing(state, { type: 'AdvanceRound' });
    state = toR6.state;
    expect(state.phase).toBe('flashing');
    expect(toR6.effects).toEqual([{ type: 'ScheduleFlashTimer', durationMs: 850 }]);

    // Missing R6 on Attempt 1 retries veiled; missing again on Attempt 2 queues a 1000ms [3, 3] scaffold.
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 3, latencyMs: 900 }));
    expect(state.feedback?.isRetry).toBe(true);
    expect(getVisibleStimulus(state)).toBeNull();
    ({ state } = updateSubitizing(state, { type: 'RetryRound' }));
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 3, latencyMs: 900 }));
    expect(state.feedback?.correct).toBe(false);
    expect(state.feedback?.isRetry).toBe(false);
    expect(state.feedback?.diagnosticCode).toBe('grouping-blindness');
    expect(state.feedback?.hintKind).toBe('miss-single-part');
    expect(state.feedback?.customSubtitle).toBeUndefined();
    expect(state.remediationCount).toBe(1);
    expect(state.rounds[state.roundIndex + 1]).toMatchObject({
      layout: 'ten-frame',
      targetCount: 6,
      parts: [3, 3],
      maxKeys: 10,
      shape: 'cushion',
      flashMs: 1000,
      band: 'remediation',
      remediationFor: 'grouping-blindness',
    });

    // Pass the queued R6 scaffold, then verify R7 ([4, 3]) and R8 (hex clusters [4, 1]).
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    ({ state } = playCurrentRound(state, 6));
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    ({ state } = playCurrentRound(state, 7));
    expect(state.feedback?.customSubtitle).toBe('4 and 3 make 7.');
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    // Miss R8 (hex grouped-clusters [4, 1]) on Attempt 1 (retry) then Attempt 2 -> grouping-blindness scaffold preserves [4, 1].
    expect(getCurrentRound(state).layout).toBe('grouped-clusters');
    expect(getCurrentRound(state).shape).toBe('hex');
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 4, latencyMs: 850 }));
    expect(state.feedback?.isRetry).toBe(true);
    ({ state } = updateSubitizing(state, { type: 'RetryRound' }));
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 4, latencyMs: 850 }));
    expect(state.feedback?.correct).toBe(false);
    expect(state.feedback?.isRetry).toBe(false);
    expect(state.feedback?.diagnosticCode).toBe('grouping-blindness');
    expect(state.feedback?.hintKind).toBe('miss-single-part');
    expect(state.feedback?.customSubtitle).toBeUndefined();
    expect(state.remediationCount).toBe(2);
    expect(state.rounds[state.roundIndex + 1]).toMatchObject({
      layout: 'five-frame',
      targetCount: 5,
      parts: [4, 1],
      maxKeys: 5,
      shape: 'cushion',
      flashMs: 1000,
      band: 'remediation',
      remediationFor: 'grouping-blindness',
    });
  });

  it('enforces non-spoiling Attempt-1 Try Again, attempt accounting, diagnostics, and roundAttempt resets', async () => {
    // Flash keypad: Attempt-1 miss veils stimulus, RetryRound re-flashes, Attempt-2 solve does not double-count attempts.
    const twoFlashSpec: SubitizingLessonSpec = {
      ...SUBITIZING_DEFAULT_SPEC,
      maxRemediationRounds: 2,
      rounds: [SUBITIZING_DEFAULT_SPEC.rounds[1]!, SUBITIZING_DEFAULT_SPEC.rounds[4]!],
    };
    let { state } = initSubitizing({ spec: twoFlashSpec, seed: 10 });
    expect(state.roundAttempt).toBe(1);
    expect(updateSubitizing(state, { type: 'RetryRound' }).state).toBe(state);

    ({ state } = playCurrentRound(state, 2, { latencyMs: 5000 }));
    expect(state.phase).toBe('feedback');
    expect(state.roundAttempt).toBe(1);
    expect(state.feedback?.isRetry).toBe(true);
    expect(state.feedback?.hintKind).toBe('retry-flash');
    expect(state.feedback?.parts).toBeNull();
    expect(state.feedback?.diagnosticCode).toBe('serial-counting-regression');
    expect(getVisibleStimulus(state)).toBeNull();
    expect(state.attempts).toHaveLength(0);
    expect(state.correctCount).toBe(0);
    expect(state.remediationCount).toBe(0);
    expect(updateSubitizing(state, { type: 'AdvanceRound' }).state).toBe(state);

    // RetryRound on a Flash serial-counting miss re-flashes and surfaces the Steady nudge.
    const flashRetry = updateSubitizing(state, { type: 'RetryRound' });
    state = flashRetry.state;
    expect(state.roundAttempt).toBe(2);
    expect(state.phase).toBe('flashing');
    expect(state.feedback).toBeNull();
    expect(state.showSteadyNudge).toBe(true);
    expect(flashRetry.effects).toEqual([
      { type: 'ScheduleFlashTimer', durationMs: twoFlashSpec.rounds[0]!.flashMs },
    ]);
    expect(updateSubitizing(state, { type: 'RetryRound' }).state).toBe(state);

    // Solving cleanly on Attempt 2 records exactly 1 correct attempt without punishment.
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    const attempt2Solve = updateSubitizing(state, {
      type: 'SubmitAnswer',
      answer: 3,
      latencyMs: 900,
    });
    state = attempt2Solve.state;
    expect(state.phase).toBe('feedback');
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.isRetry).toBe(false);
    expect(state.attempts).toHaveLength(1);
    expect(state.attempts[0]?.correct).toBe(true);
    expect(state.correctCount).toBe(1);
    expect(state.remediationCount).toBe(0);
    expect(attempt2Solve.effects).toEqual([
      { type: 'TriggerBurstVfx', answer: 3, triggerCount: 1 },
    ]);
    expect(updateSubitizing(state, { type: 'RetryRound' }).state).toBe(state);

    // AdvanceRound resets roundAttempt to 1.
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(state.roundIndex).toBe(1);
    expect(state.roundAttempt).toBe(1);

    // Mid-retry Flash <-> Steady toggle updates visibility and hintKind cleanly without leaking.
    ({ state } = updateSubitizing(state, { type: 'FlashElapsed' }));
    ({ state } = updateSubitizing(state, { type: 'SubmitAnswer', answer: 3, latencyMs: 1100 }));
    expect(state.feedback?.isRetry).toBe(true);
    expect(state.feedback?.hintKind).toBe('retry-flash');
    expect(getVisibleStimulus(state)).toBeNull();

    ({ state } = updateSubitizing(state, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'manual',
    }));
    expect(state.feedback?.isRetry).toBe(true);
    expect(state.feedback?.hintKind).toBe('retry-steady');
    const steadyRetryVis = getVisibleStimulus(state);
    expect(steadyRetryVis).not.toBeNull();
    expect(steadyRetryVis?.parts).toBeNull();

    ({ state } = updateSubitizing(state, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    }));
    expect(state.feedback?.hintKind).toBe('retry-flash');
    expect(getVisibleStimulus(state)).toBeNull();

    // Steady keypad with uniformStimulusColor keeps single-color Group A on Attempt-1 retry and skips flashing on RetryRound.
    const u2l2Spec = (await loadSubitizingLessonSpec('building-six-to-ten-ten-frame'))!;
    const uniformRound = u2l2Spec.rounds[5]!;
    let steadyUniform = initSubitizing({
      spec: { ...u2l2Spec, teach: undefined, rounds: [uniformRound] },
      seed: 12,
      initialSteadyMode: true,
      initialSteadyOrigin: 'manual',
    }).state;
    expect(canRetryOnMiss(steadyUniform, uniformRound)).toBe(true);
    ({ state: steadyUniform } = updateSubitizing(steadyUniform, {
      type: 'SubmitAnswer',
      answer: 5,
      latencyMs: 1000,
    }));
    expect(steadyUniform.feedback?.isRetry).toBe(true);
    expect(steadyUniform.feedback?.hintKind).toBe('retry-steady');
    const uniformRetryVis = getVisibleStimulus(steadyUniform);
    expect(uniformRetryVis?.kind).toBe('ten-frame');
    if (uniformRetryVis?.kind === 'ten-frame') {
      expect(uniformRetryVis.parts).toBeNull();
      expect(uniformRetryVis.cells.every((cell) => cell.group !== 'B')).toBe(true);
    }
    const steadyRetryRes = updateSubitizing(steadyUniform, { type: 'RetryRound' });
    expect(steadyRetryRes.state.phase).toBe('awaiting-answer');
    expect(steadyRetryRes.state.roundAttempt).toBe(2);
    expect(steadyRetryRes.effects).toEqual([]);

    // Preserves Attempt-1 diagnostic when Attempt 2 misses quickly without its own diagnostic trigger.
    const boundarySpec: SubitizingLessonSpec = {
      ...SUBITIZING_DEFAULT_SPEC,
      teach: undefined,
      rounds: [SUBITIZING_DEFAULT_SPEC.rounds[2]!],
    };
    let boundaryState = initSubitizing({ spec: boundarySpec, seed: 4 }).state;
    ({ state: boundaryState } = playCurrentRound(boundaryState, 3, { latencyMs: 1100 }));
    expect(boundaryState.feedback?.isRetry).toBe(true);
    expect(boundaryState.feedback?.diagnosticCode).toBe('off-by-one-boundary-slip');
    ({ state: boundaryState } = updateSubitizing(boundaryState, { type: 'RetryRound' }));
    ({ state: boundaryState } = playCurrentRound(boundaryState, 1, { latencyMs: 900 }));
    expect(boundaryState.feedback?.isRetry).toBe(false);
    expect(boundaryState.feedback?.diagnosticCode).toBe('off-by-one-boundary-slip');
    expect(boundaryState.attempts).toHaveLength(1);
    expect(boundaryState.remediationCount).toBe(1);

    // Constructive Attempt-1 miss -> RetryRound -> learner adjusts blue counters -> Attempt-2 solve completes cleanly.
    const u2l1Spec = (await loadSubitizingLessonSpec('seeing-five-as-parts'))!;
    const fillSpec: SubitizingLessonSpec = {
      ...u2l1Spec,
      teach: undefined,
      rounds: [u2l1Spec.rounds[2]!],
    };
    let fillState = initSubitizing({ spec: fillSpec, seed: 9 }).state;
    ({ state: fillState } = updateSubitizing(fillState, { type: 'ToggleWell', wellIndex: 3 }));
    ({ state: fillState } = updateSubitizing(fillState, { type: 'CheckConstructive', nowMs: 900 }));
    expect(fillState.feedback?.isRetry).toBe(true);
    expect(fillState.attempts).toHaveLength(0);
    ({ state: fillState } = updateSubitizing(fillState, { type: 'RetryRound' }));
    expect(fillState.phase).toBe('awaiting-answer');
    expect(fillState.roundAttempt).toBe(2);
    expect(fillState.placedWellIndices).toEqual([3]);
    ({ state: fillState } = updateSubitizing(fillState, { type: 'ToggleWell', wellIndex: 4 }));
    ({ state: fillState } = updateSubitizing(fillState, { type: 'CheckConstructive', nowMs: 800 }));
    expect(fillState.feedback?.correct).toBe(true);
    expect(fillState.feedback?.isRetry).toBe(false);
    expect(fillState.attempts).toHaveLength(1);
    expect(fillState.correctCount).toBe(1);
    ({ state: fillState } = updateSubitizing(fillState, { type: 'AdvanceRound' }));
    expect(fillState.phase).toBe('complete');
    expect(fillState.completionTier).toBe('strong');

    // Mid-round OpenTeach -> AdvanceTeach / StepBackTeach -> StartPractice / SkipTeach preserves roundAttempt and firstAttemptDiagnostic.
    let resetState = initSubitizing({ spec: twoFlashSpec, seed: 3 }).state;
    ({ state: resetState } = playCurrentRound(resetState, 2, { latencyMs: 5000 }));
    ({ state: resetState } = updateSubitizing(resetState, { type: 'RetryRound' }));
    ({ state: resetState } = updateSubitizing(resetState, { type: 'FlashElapsed' }));
    expect(resetState.roundAttempt).toBe(2);
    expect(resetState.firstAttemptDiagnostic).toBe('serial-counting-regression');

    const reopenedTeach = updateSubitizing(resetState, { type: 'OpenTeach' }).state;
    const advancedTeach = updateSubitizing(reopenedTeach, { type: 'AdvanceTeach' }).state;
    expect(advancedTeach.roundAttempt).toBe(2);
    expect(advancedTeach.firstAttemptDiagnostic).toBe('serial-counting-regression');
    const backedTeach = updateSubitizing(advancedTeach, { type: 'StepBackTeach' }).state;
    expect(backedTeach.teachStep).toBe(1);
    expect(backedTeach.roundAttempt).toBe(2);
    const resumedViaSkip = updateSubitizing(backedTeach, { type: 'SkipTeach' }).state;
    expect(resumedViaSkip.roundAttempt).toBe(2);
    expect(resumedViaSkip.firstAttemptDiagnostic).toBe('serial-counting-regression');
    const startedPractice = updateSubitizing(advancedTeach, { type: 'StartPractice' }).state;
    expect(startedPractice.roundAttempt).toBe(2);
    expect(startedPractice.firstAttemptDiagnostic).toBe('serial-counting-regression');

    // Restart, TrySteadyAndRestart, and GraduateToFlashAndRestart reset roundAttempt to 1.
    expect(updateSubitizing(resetState, { type: 'Restart' }).state.roundAttempt).toBe(1);
    const steadyRestart = updateSubitizing(resetState, { type: 'TrySteadyAndRestart' }).state;
    expect(steadyRestart.roundAttempt).toBe(1);
    const gradFlash = updateSubitizing(steadyRestart, { type: 'GraduateToFlashAndRestart' }).state;
    expect(gradFlash.roundAttempt).toBe(1);

    // Mid-round OpenTeach -> SkipTeach / StartPractice preserves placedWellIndices, roundAttempt, firstAttemptDiagnostic, and selectedChoiceId.
    const fillWithTeachSpec: SubitizingLessonSpec = {
      ...u2l1Spec,
      rounds: [u2l1Spec.rounds[2]!],
    };
    let midConstructive = initSubitizing({ spec: fillWithTeachSpec, seed: 14 }).state;
    ({ state: midConstructive } = updateSubitizing(midConstructive, { type: 'SkipTeach' }));
    expect(midConstructive.phase).toBe('awaiting-answer');
    expect(midConstructive.placedWellIndices).toEqual([]);
    ({ state: midConstructive } = updateSubitizing(midConstructive, {
      type: 'ToggleWell',
      wellIndex: 3,
    }));
    ({ state: midConstructive } = updateSubitizing(midConstructive, {
      type: 'CheckConstructive',
      nowMs: 1100,
    }));
    ({ state: midConstructive } = updateSubitizing(midConstructive, { type: 'RetryRound' }));
    expect(midConstructive.roundAttempt).toBe(2);
    expect(midConstructive.placedWellIndices).toEqual([3]);

    const midTeach = updateSubitizing(midConstructive, { type: 'OpenTeach' }).state;
    expect(midTeach.phase).toBe('teach');
    const midTeachStep2 = updateSubitizing(midTeach, { type: 'AdvanceTeach' }).state;
    const midTeachBack = updateSubitizing(midTeachStep2, { type: 'StepBackTeach' }).state;

    const resumedSkip = updateSubitizing(midTeachBack, { type: 'SkipTeach' }).state;
    expect(resumedSkip.phase).toBe('awaiting-answer');
    expect(resumedSkip.placedWellIndices).toEqual([3]);
    expect(resumedSkip.roundAttempt).toBe(2);
    expect(resumedSkip.firstAttemptDiagnostic).toBe(midConstructive.firstAttemptDiagnostic);

    const resumedStart = updateSubitizing(midTeachStep2, { type: 'StartPractice' }).state;
    expect(resumedStart.phase).toBe('awaiting-answer');
    expect(resumedStart.placedWellIndices).toEqual([3]);
    expect(resumedStart.roundAttempt).toBe(2);
    expect(resumedStart.firstAttemptDiagnostic).toBe(midConstructive.firstAttemptDiagnostic);

    // Mid-round selectedChoiceId is also preserved across OpenTeach -> SkipTeach / StartPractice,
    // while initial first-visit entry resets all transient fields to defaults.
    const midWithSelected: SubitizingState = {
      ...midTeach,
      selectedChoiceId: 'match',
      firstAttemptDiagnostic: 'grouping-blindness',
    };
    const resumedSelected = updateSubitizing(midWithSelected, { type: 'SkipTeach' }).state;
    expect(resumedSelected.selectedChoiceId).toBe('match');
    expect(resumedSelected.firstAttemptDiagnostic).toBe('grouping-blindness');
    expect(resumedSelected.placedWellIndices).toEqual([3]);
    expect(resumedSelected.roundAttempt).toBe(2);

    const initialDirtyTeach: SubitizingState = {
      ...initSubitizing({ spec: fillWithTeachSpec, seed: 14 }).state,
      hasStartedPractice: false,
      roundAttempt: 2,
      firstAttemptDiagnostic: 'grouping-blindness',
      placedWellIndices: [3],
      selectedChoiceId: 'match',
    };
    const cleanFirstEntry = updateSubitizing(initialDirtyTeach, { type: 'SkipTeach' }).state;
    expect(cleanFirstEntry.phase).toBe('awaiting-answer');
    expect(cleanFirstEntry.hasStartedPractice).toBe(true);
    expect(cleanFirstEntry.roundAttempt).toBe(1);
    expect(cleanFirstEntry.firstAttemptDiagnostic).toBeNull();
    expect(cleanFirstEntry.placedWellIndices).toEqual([]);
    expect(cleanFirstEntry.selectedChoiceId).toBeNull();

    // Redundant SetSteadyMode(true) during Steady retry is a strict referential no-op.
    const steadyNoopManual = updateSubitizing(steadyUniform, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'manual',
    });
    expect(steadyNoopManual.state).toBe(steadyUniform);
    expect(steadyNoopManual.effects).toEqual([]);
    const steadyNoopScaffold = updateSubitizing(steadyUniform, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'scaffold',
    });
    expect(steadyNoopScaffold.state).toBe(steadyUniform);
    expect(steadyNoopScaffold.effects).toEqual([]);

    // Toggling Flash/Steady inside OpenTeach opened over retry feedback keeps hintKind aligned on return.
    let teachOverRetry = initSubitizing({ spec: twoFlashSpec, seed: 18 }).state;
    ({ state: teachOverRetry } = playCurrentRound(teachOverRetry, 1, { latencyMs: 1100 }));
    expect(teachOverRetry.feedback?.hintKind).toBe('retry-flash');
    ({ state: teachOverRetry } = updateSubitizing(teachOverRetry, { type: 'OpenTeach' }));
    ({ state: teachOverRetry } = updateSubitizing(teachOverRetry, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'manual',
    }));
    ({ state: teachOverRetry } = updateSubitizing(teachOverRetry, { type: 'StartPractice' }));
    expect(teachOverRetry.phase).toBe('feedback');
    expect(teachOverRetry.feedback?.hintKind).toBe('retry-steady');
    expect(getVisibleStimulus(teachOverRetry)).not.toBeNull();

    ({ state: teachOverRetry } = updateSubitizing(teachOverRetry, { type: 'OpenTeach' }));
    ({ state: teachOverRetry } = updateSubitizing(teachOverRetry, {
      type: 'SetSteadyMode',
      enabled: false,
      origin: 'manual',
    }));
    ({ state: teachOverRetry } = updateSubitizing(teachOverRetry, { type: 'StartPractice' }));
    expect(teachOverRetry.phase).toBe('feedback');
    expect(teachOverRetry.feedback?.hintKind).toBe('retry-flash');
    expect(getVisibleStimulus(teachOverRetry)).toBeNull();

    // Accepting the Steady nudge after an Attempt-1 Flash serial-counting miss never leaks serial-counting into Steady Attempt 2.
    let steadyAcceptState = initSubitizing({ spec: twoFlashSpec, seed: 22 }).state;
    ({ state: steadyAcceptState } = playCurrentRound(steadyAcceptState, 1, { latencyMs: 5000 }));
    expect(steadyAcceptState.feedback?.isRetry).toBe(true);
    expect(steadyAcceptState.feedback?.diagnosticCode).toBe('serial-counting-regression');
    ({ state: steadyAcceptState } = updateSubitizing(steadyAcceptState, { type: 'RetryRound' }));
    expect(steadyAcceptState.showSteadyNudge).toBe(true);
    ({ state: steadyAcceptState } = updateSubitizing(steadyAcceptState, {
      type: 'SetSteadyMode',
      enabled: true,
      origin: 'scaffold',
    }));
    expect(steadyAcceptState.phase).toBe('awaiting-answer');
    ({ state: steadyAcceptState } = updateSubitizing(steadyAcceptState, {
      type: 'SubmitAnswer',
      answer: 1,
      latencyMs: 2000,
    }));
    expect(steadyAcceptState.feedback?.isRetry).toBe(false);
    expect(steadyAcceptState.feedback?.diagnosticCode).toBeNull();
    expect(steadyAcceptState.attempts).toHaveLength(1);
    expect(steadyAcceptState.attempts[0]?.usedSteadyMode).toBe(true);
    expect(steadyAcceptState.attempts[0]?.diagnosticCode).toBeNull();
    expect(steadyAcceptState.remediationCount).toBe(0);
  });

  it('prevents duplicate back-to-back remediation rounds and selects layout-matched teachVariants cleanly', () => {
    // Missing R3 (4 dice) off-by-one skips inserting a duplicate 4-scatter before base R4 (4 scatter).
    let { state } = initSubitizing({ spec: SUBITIZING_DEFAULT_SPEC, seed: 31 });
    ({ state } = playCurrentRound(state, 2));
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    ({ state } = playCurrentRound(state, 3));
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));

    expect(getCurrentRound(state).id).toBe('r3-dice-4');
    ({ state } = playCurrentRound(state, 3, { latencyMs: 900 }));
    expect(state.feedback?.isRetry).toBe(true);
    ({ state } = updateSubitizing(state, { type: 'RetryRound' }));
    ({ state } = playCurrentRound(state, 3, { latencyMs: 900 }));
    expect(state.feedback?.isRetry).toBe(false);
    expect(state.feedback?.diagnosticCode).toBe('off-by-one-boundary-slip');
    expect(state.remediationCount).toBe(0);
    expect(state.rounds).toHaveLength(9);

    // Advance to R6 (ten-frame 6) and confirm See Example resolves the non-colliding 5+2=7 ten-frame variant.
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    ({ state } = playCurrentRound(state, 4));
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    ({ state } = playCurrentRound(state, 5));
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(getCurrentRound(state).layout).toBe('ten-frame');
    expect(getActiveTeachSpec(state)?.id).toBe('teach-l1-ten-frame-alt-7');
    expect(getActiveTeachSpec(state)?.targetCount).toBe(7);
    expect(getActiveTeachSpec(state)?.ctaLabel).toBe('Back to Practice');

    ({ state } = updateSubitizing(state, { type: 'OpenTeach' }));
    expect(state.phase).toBe('teach');
    expect(getVisibleStimulus(state)?.kind).toBe('ten-frame');
    ({ state } = updateSubitizing(state, { type: 'AdvanceTeach' }));
    expect(getVisibleStimulus(state)?.targetCount).toBe(7);

    // On R7 (ten-frame 7), See Example resolves the primary 5+1=6 ten-frame variant with Back to Practice CTA.
    ({ state } = updateSubitizing(state, { type: 'StartPractice' }));
    ({ state } = playCurrentRound(state, 6));
    ({ state } = updateSubitizing(state, { type: 'AdvanceRound' }));
    expect(getCurrentRound(state).targetCount).toBe(7);
    expect(getActiveTeachSpec(state)?.id).toBe('teach-l1-ten-frame');
    expect(getActiveTeachSpec(state)?.targetCount).toBe(6);
    expect(getActiveTeachSpec(state)?.ctaLabel).toBe('Back to Practice');

    // Schema validator rejects empty, duplicate-id, and duplicate-layout teachVariants.
    expect(() =>
      parseSubitizingLessonSpec({ ...SUBITIZING_DEFAULT_SPEC, teachVariants: [] }),
    ).toThrow(/non-empty array/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teachVariants: [SUBITIZING_DEFAULT_SPEC.teach!],
      }),
    ).toThrow(/duplicate teach variant id/i);
    expect(() =>
      parseSubitizingLessonSpec({
        ...SUBITIZING_DEFAULT_SPEC,
        teachVariants: [
          SUBITIZING_DEFAULT_SPEC.teachVariants![0],
          { ...SUBITIZING_DEFAULT_SPEC.teachVariants![0], id: 'teach-l1-ten-frame-dup' },
        ],
      }),
    ).toThrow(/duplicate teach variant layout/i);
  });

  it('resolves non-colliding mid-round teach pairs across L1 to L4, emits single-part and empty-spot diagnostics, and uses horizontal tidy-2 dice', async () => {
    // Tidy canonical-dice 2 uses a clean horizontal pair centered vertically.
    const tidyTwo = generateStimulus(
      {
        id: 'tidy-2',
        layout: 'canonical-dice',
        targetCount: 2,
        maxKeys: 5,
        shape: 'cushion',
        flashMs: 1000,
        band: 'remediation',
      },
      1,
    );
    expect(tidyTwo.kind).toBe('dots');
    if (tidyTwo.kind === 'dots') {
      expect(tidyTwo.tokens.map((t) => ({ x: t.x, y: t.y }))).toEqual([
        { x: 122, y: 100 },
        { x: 198, y: 100 },
      ]);
    }
    expect(verifyStimulusGeometry(tidyTwo).valid).toBe(true);

    // L2 mid-round See Example switches to 3+1=4 on keypad 5 rounds and 1+4=5 on fill rounds.
    const l2Spec = (await loadSubitizingLessonSpec('seeing-five-as-parts'))!;
    let l2State = initSubitizing({ spec: l2Spec, seed: 5 }).state;
    expect(getActiveTeachSpec(l2State)?.targetCount).toBe(5);
    expect(getActiveTeachSpec(l2State)?.ctaLabel).toBe('Start Practice');

    ({ state: l2State } = updateSubitizing(l2State, { type: 'AdvanceTeach' }));
    ({ state: l2State } = updateSubitizing(l2State, { type: 'StartPractice' }));
    ({ state: l2State } = updateSubitizing(l2State, { type: 'OpenTeach' }));
    expect(getActiveTeachSpec(l2State)?.targetCount).toBe(4);
    expect(getActiveTeachSpec(l2State)?.parts).toEqual([3, 1]);
    expect(getActiveTeachSpec(l2State)?.ctaLabel).toBe('Back to Practice');

    // Fill round R3 (3+2) switches to 1+4=5 so it never matches 3+2 or 2+3.
    const l2FillTeach = getActiveTeachSpec({ ...l2State, roundIndex: 2, phase: 'teach' });
    expect(l2FillTeach?.targetCount).toBe(5);
    expect(l2FillTeach?.parts).toEqual([1, 4]);
    expect(l2FillTeach?.step1Caption).toBe('First, 1 green counter.');
    expect(l2FillTeach?.caption).toBe("1 and 4 fill the whole row. That's 5!");

    // Contrast round R5 (targetCount 4) keeps primary 3+2=5 example with Back to Practice CTA.
    const l2ContrastTeach = getActiveTeachSpec({ ...l2State, roundIndex: 4, phase: 'teach' });
    expect(l2ContrastTeach?.targetCount).toBe(5);
    expect(l2ContrastTeach?.parts).toEqual([3, 2]);
    expect(l2ContrastTeach?.ctaLabel).toBe('Back to Practice');

    // L2 R4 fill-to-target miss with 2 placed (matches parts[0] = 2) keeps custom missFeedback instead of miss-single-part.
    const l2FillR4Spec: SubitizingLessonSpec = {
      ...l2Spec,
      teach: undefined,
      rounds: [l2Spec.rounds[3]!],
    };
    let fillR4 = initSubitizing({ spec: l2FillR4Spec, seed: 3 }).state;
    ({ state: fillR4 } = updateSubitizing(fillR4, { type: 'ToggleWell', wellIndex: 2 }));
    ({ state: fillR4 } = updateSubitizing(fillR4, { type: 'ToggleWell', wellIndex: 3 }));
    ({ state: fillR4 } = updateSubitizing(fillR4, { type: 'CheckConstructive', nowMs: 900 }));
    expect(fillR4.feedback?.isRetry).toBe(true);
    ({ state: fillR4 } = updateSubitizing(fillR4, { type: 'RetryRound' }));
    ({ state: fillR4 } = updateSubitizing(fillR4, { type: 'CheckConstructive', nowMs: 900 }));
    expect(fillR4.feedback?.hintKind).toBe('miss-parts');
    expect(fillR4.feedback?.customSubtitle).toBe(
      '2 are already in the tray. 3 more fill all 5 spots.',
    );

    // L3 R1 single-part miss (picking 5 on 5+1=6) emits miss-single-part with customSubtitle undefined.
    const l3Spec = (await loadSubitizingLessonSpec('building-six-to-ten-ten-frame'))!;
    let l3R1 = initSubitizing({
      spec: { ...l3Spec, teach: undefined, rounds: [l3Spec.rounds[0]!] },
      seed: 3,
      initialSteadyMode: true,
    }).state;
    ({ state: l3R1 } = updateSubitizing(l3R1, { type: 'SubmitAnswer', answer: 5, latencyMs: 800 }));
    ({ state: l3R1 } = updateSubitizing(l3R1, { type: 'RetryRound' }));
    ({ state: l3R1 } = updateSubitizing(l3R1, { type: 'SubmitAnswer', answer: 5, latencyMs: 800 }));
    expect(l3R1.feedback?.hintKind).toBe('miss-single-part');
    expect(l3R1.feedback?.customSubtitle).toBeUndefined();

    // L3 R3 empty-spot miss (picking 2 on 8 with 2 empty spots) and L3 R4 (picking 1 on 9) emit miss-empty-spots.
    for (const [roundIdx, emptyPick] of [
      [2, 2],
      [3, 1],
      [6, 1],
      [7, 2],
    ] as const) {
      let emptyState = initSubitizing({
        spec: { ...l3Spec, teach: undefined, rounds: [l3Spec.rounds[roundIdx]!] },
        seed: 7,
        initialSteadyMode: true,
      }).state;
      ({ state: emptyState } = updateSubitizing(emptyState, {
        type: 'SubmitAnswer',
        answer: emptyPick,
        latencyMs: 900,
      }));
      ({ state: emptyState } = updateSubitizing(emptyState, { type: 'RetryRound' }));
      ({ state: emptyState } = updateSubitizing(emptyState, {
        type: 'SubmitAnswer',
        answer: emptyPick,
        latencyMs: 900,
      }));
      expect(emptyState.feedback?.hintKind).toBe('miss-empty-spots');
      expect(emptyState.feedback?.customSubtitle).toBeUndefined();
    }

    // L4 mid-round See Example switches to 3+2 = 4+1 (5) on total-4 rounds and keeps 2+2 = 3+1 (4) on total-5 rounds.
    const l4Spec = (await loadSubitizingLessonSpec('parts-that-make-the-same-whole'))!;
    let l4State = initSubitizing({ spec: l4Spec, seed: 5 }).state;
    ({ state: l4State } = updateSubitizing(l4State, { type: 'AdvanceTeach' }));
    ({ state: l4State } = updateSubitizing(l4State, { type: 'StartPractice' }));
    const l4R1Teach = getActiveTeachSpec({ ...l4State, roundIndex: 0, phase: 'teach' });
    expect(l4R1Teach?.targetCount).toBe(4);
    expect(l4R1Teach?.ctaLabel).toBe('Back to Practice');

    for (const rIdx of [1, 2] as const) {
      const l4AltTeach = getActiveTeachSpec({ ...l4State, roundIndex: rIdx, phase: 'teach' });
      expect(l4AltTeach?.targetCount).toBe(5);
      expect(l4AltTeach?.referenceParts).toEqual([3, 2]);
      expect(l4AltTeach?.parts).toEqual([4, 1]);
      expect(l4AltTeach?.ctaLabel).toBe('Back to Practice');
    }
  });
});
