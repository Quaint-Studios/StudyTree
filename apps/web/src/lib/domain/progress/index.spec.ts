import { describe, expect, it } from 'vitest';
import { READY_MATH_LESSONS } from '#lib/domain/curriculum/ready-lessons.ts';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  LEGACY_COMPLETION_TIER_MAP,
  LEGACY_LESSON_ID_MAP,
  LESSON_COMPLETION_TIERS,
  LESSON_PRACTICE_MODES,
  LESSON_PROGRESS_STATUSES,
  deriveProgressStatus,
  getLessonIdAliases,
  getTrackableLessonIds,
  isLessonCompletionTier,
  isLessonPracticeMode,
  isLessonProgressStatus,
  isTrackableLessonId,
  normalizeCompletionTier,
  normalizeLessonId,
  parseRecordLessonCompletionPayload,
  pickHigherTier,
  rankCompletionTier,
  resolveStoredLessonId,
  type LessonCompletionTier,
} from '#lib/domain/progress/index.ts';
import {
  SUBITIZING_DEFAULT_SPEC,
  type CompletionTier,
} from '#lib/domain/exercises/subitizing/index.ts';

describe('progress domain helpers and trackable lesson allowlist', () => {
  it('defines canonical profile id, warm completion tiers, enum guards, and strict tier ranking', () => {
    expect(DEFAULT_PROGRESS_PROFILE_ID).toBe('self');
    expect(LESSON_PROGRESS_STATUSES).toEqual(['completed', 'mastered']);
    expect(LESSON_PRACTICE_MODES).toEqual(['flash', 'steady', 'standard', 'guided']);
    expect(LESSON_COMPLETION_TIERS).toEqual(['tricky', 'growing', 'strong', 'graduate']);

    expect(isLessonProgressStatus('completed')).toBe(true);
    expect(isLessonProgressStatus('mastered')).toBe(true);
    expect(isLessonProgressStatus('ready')).toBe(false);
    expect(isLessonProgressStatus(null)).toBe(false);

    expect(isLessonPracticeMode('flash')).toBe(true);
    expect(isLessonPracticeMode('steady')).toBe(true);
    expect(isLessonPracticeMode('standard')).toBe(true);
    expect(isLessonPracticeMode('guided')).toBe(true);
    expect(isLessonPracticeMode('timed')).toBe(false);
    expect(isLessonPracticeMode(42)).toBe(false);

    expect(isLessonCompletionTier('tricky')).toBe(true);
    expect(isLessonCompletionTier('growing')).toBe(true);
    expect(isLessonCompletionTier('strong')).toBe(true);
    expect(isLessonCompletionTier('graduate')).toBe(true);
    expect(isLessonCompletionTier('struggle')).toBe(false);
    expect(isLessonCompletionTier('developing')).toBe(false);
    expect(isLessonCompletionTier(undefined)).toBe(false);

    expect(rankCompletionTier('tricky')).toBe(1);
    expect(rankCompletionTier('growing')).toBe(2);
    expect(rankCompletionTier('strong')).toBe(3);
    expect(rankCompletionTier('graduate')).toBe(4);
  });

  it('picks the higher tier monotonically and derives mastered status only for strong or graduate', () => {
    const tiers: readonly LessonCompletionTier[] = ['tricky', 'growing', 'strong', 'graduate'];

    for (let i = 0; i < tiers.length; i += 1) {
      for (let j = 0; j < tiers.length; j += 1) {
        const expected = tiers[Math.max(i, j)];
        expect(pickHigherTier(tiers[i], tiers[j])).toBe(expected);
      }
    }

    expect(deriveProgressStatus('tricky')).toBe('completed');
    expect(deriveProgressStatus('growing')).toBe('completed');
    expect(deriveProgressStatus('strong')).toBe('mastered');
    expect(deriveProgressStatus('graduate')).toBe('mastered');
  });

  it('allows only canonical ready curriculum lessons and rejects legacy, upcoming, or malformed lesson IDs', () => {
    expect(getTrackableLessonIds()).toEqual(READY_MATH_LESSONS.map((lesson) => lesson.id));
    expect(getTrackableLessonIds()).toEqual([
      'math-s1-01-subitizing',
      'math-s1-01-u2-seeing-five-as-parts',
      'math-s1-01-u2-building-six-to-ten-ten-frame',
      'math-s1-01-u4-parts-that-make-the-same-whole',
      'math-s2-09-u1-more-cuts-make-smaller-pieces',
      'math-s2-09-u1-fractions-on-the-number-line',
      'math-s2-09-u2-same-size-different-cuts',
      'math-s2-09-u2-benchmark-comparing',
      'math-s3-16-u1-variables-and-structure',
      'math-s3-16-u4-like-terms-and-distributing',
      'math-s3-16-u5-equations-as-balanced-scales',
      'math-s3-16-u5-two-step-equations-undoing',
    ]);
    expect(isTrackableLessonId('math-s1-01-subitizing')).toBe(true);
    expect(isTrackableLessonId('math-s1-01-u2-seeing-five-as-parts')).toBe(true);
    expect(isTrackableLessonId('math-s1-01-u2-building-six-to-ten-ten-frame')).toBe(true);
    expect(isTrackableLessonId('math-s1-01-u4-parts-that-make-the-same-whole')).toBe(true);
    expect(isTrackableLessonId('math-s2-09-u1-more-cuts-make-smaller-pieces')).toBe(true);
    expect(isTrackableLessonId('math-s2-09-u1-fractions-on-the-number-line')).toBe(true);
    expect(isTrackableLessonId('math-s2-09-u2-same-size-different-cuts')).toBe(true);
    expect(isTrackableLessonId('math-s2-09-u2-benchmark-comparing')).toBe(true);
    expect(isTrackableLessonId('math-s3-16-u1-variables-and-structure')).toBe(true);
    expect(isTrackableLessonId('math-s3-16-u4-like-terms-and-distributing')).toBe(true);
    expect(isTrackableLessonId('math-s3-16-u5-equations-as-balanced-scales')).toBe(true);
    expect(isTrackableLessonId('math-s3-16-u5-two-step-equations-undoing')).toBe(true);
    expect(isTrackableLessonId(SUBITIZING_DEFAULT_SPEC.id)).toBe(true);

    for (const badId of [
      'subitizing',
      'counting-one-to-one',
      'math-s1-02-counting-one-to-one',
      'comparing-quantities',
      'math-s1-03-comparing-quantities',
      '../admin',
      'math-s1-01-subitizing ',
      'MATH-S1-01-SUBITIZING',
      '',
      '__proto__',
      'constructor',
      'toString',
      null,
      123,
    ]) {
      expect(isTrackableLessonId(badId)).toBe(false);
    }
  });

  it('normalizes legacy lesson IDs and completion tiers safely without matching prototype keys', () => {
    expect(LEGACY_LESSON_ID_MAP).toEqual({ subitizing: 'math-s1-01-subitizing' });
    expect(LEGACY_COMPLETION_TIER_MAP).toEqual({
      struggle: 'tricky',
      developing: 'growing',
    });

    expect(normalizeLessonId('math-s1-01-subitizing')).toBe('math-s1-01-subitizing');
    expect(normalizeLessonId('subitizing')).toBe('math-s1-01-subitizing');
    expect(resolveStoredLessonId('subitizing')).toBe('math-s1-01-subitizing');
    expect(resolveStoredLessonId('math-s1-01-subitizing')).toBe('math-s1-01-subitizing');
    expect(resolveStoredLessonId('toString')).toBe('toString');

    expect(getLessonIdAliases('math-s1-01-subitizing')).toEqual([
      'math-s1-01-subitizing',
      'subitizing',
    ]);
    expect(getLessonIdAliases('subitizing')).toEqual(['math-s1-01-subitizing', 'subitizing']);
    expect(getLessonIdAliases('math-s1-02-counting-one-to-one')).toEqual([
      'math-s1-02-counting-one-to-one',
    ]);
    expect(getLessonIdAliases('toString')).toEqual(['toString']);

    expect(normalizeCompletionTier('tricky')).toBe('tricky');
    expect(normalizeCompletionTier('growing')).toBe('growing');
    expect(normalizeCompletionTier('strong')).toBe('strong');
    expect(normalizeCompletionTier('graduate')).toBe('graduate');
    expect(normalizeCompletionTier('struggle')).toBe('tricky');
    expect(normalizeCompletionTier('developing')).toBe('growing');

    for (const hostile of [
      'toString',
      'constructor',
      'valueOf',
      'hasOwnProperty',
      '__proto__',
      'prototype',
      'counting-one-to-one',
      'math-s1-02-counting-one-to-one',
      '',
      null,
      undefined,
      42,
    ]) {
      expect(normalizeLessonId(hostile)).toBeNull();
      expect(normalizeCompletionTier(hostile)).toBeNull();
    }
  });
});

describe('parseRecordLessonCompletionPayload strict validation and prototype-pollution guards', () => {
  it('accepts canonical Subitizing tiers directly and normalizes legacy IDs and tiers', () => {
    const canonicalTiers: readonly CompletionTier[] = ['tricky', 'growing', 'strong', 'graduate'];

    for (const completionTier of canonicalTiers) {
      for (const practiceMode of LESSON_PRACTICE_MODES) {
        const parsed = parseRecordLessonCompletionPayload({
          lessonId: SUBITIZING_DEFAULT_SPEC.id,
          completionTier,
          practiceMode,
        });
        expect(parsed).toEqual({
          ok: true,
          data: {
            lessonId: 'math-s1-01-subitizing',
            completionTier,
            practiceMode,
          },
        });
      }
    }

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'subitizing',
        completionTier: 'struggle',
        practiceMode: 'steady',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'tricky',
        practiceMode: 'steady',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'subitizing',
        completionTier: 'developing',
        practiceMode: 'flash',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'growing',
        practiceMode: 'flash',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
        completionTier: 'strong',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
        completionTier: 'strong',
        practiceMode: 'standard',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s2-09-u1-fractions-on-the-number-line',
        completionTier: 'growing',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s2-09-u1-fractions-on-the-number-line',
        completionTier: 'growing',
        practiceMode: 'standard',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s2-09-u2-same-size-different-cuts',
        completionTier: 'strong',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s2-09-u2-same-size-different-cuts',
        completionTier: 'strong',
        practiceMode: 'standard',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s2-09-u2-benchmark-comparing',
        completionTier: 'strong',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s2-09-u2-benchmark-comparing',
        completionTier: 'strong',
        practiceMode: 'standard',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s3-16-u1-variables-and-structure',
        completionTier: 'strong',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s3-16-u1-variables-and-structure',
        completionTier: 'strong',
        practiceMode: 'standard',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s3-16-u4-like-terms-and-distributing',
        completionTier: 'strong',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s3-16-u4-like-terms-and-distributing',
        completionTier: 'strong',
        practiceMode: 'standard',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s3-16-u5-equations-as-balanced-scales',
        completionTier: 'strong',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s3-16-u5-equations-as-balanced-scales',
        completionTier: 'strong',
        practiceMode: 'standard',
      },
    });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s3-16-u5-two-step-equations-undoing',
        completionTier: 'strong',
        practiceMode: 'standard',
      }),
    ).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s3-16-u5-two-step-equations-undoing',
        completionTier: 'strong',
        practiceMode: 'standard',
      },
    });

    const nullProtoPayload = Object.assign(Object.create(null) as Record<string, unknown>, {
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
    });
    expect(parseRecordLessonCompletionPayload(nullProtoPayload)).toEqual({
      ok: true,
      data: {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
    });
  });

  it('rejects non-plain-object payloads including arrays, null, primitives, and class instances', () => {
    const invalidRoots: unknown[] = [
      null,
      undefined,
      'math-s1-01-subitizing',
      123,
      true,
      [],
      ['math-s1-01-subitizing', 'strong', 'flash'],
      new Date(),
      new Map(),
    ];

    for (const raw of invalidRoots) {
      const result = parseRecordLessonCompletionPayload(raw);
      expect(result.ok).toBe(false);
    }
  });

  it('rejects unknown keys including client-supplied userId, profileId, status, and symbols', () => {
    const unknownKeyPayloads: Record<string, unknown>[] = [
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        userId: 'usr_attacker',
      },
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        profileId: 'other-profile',
      },
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        status: 'mastered',
      },
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        sessionsCompleted: 999,
      },
    ];

    for (const payload of unknownKeyPayloads) {
      const result = parseRecordLessonCompletionPayload(payload);
      expect(result).toEqual({ ok: false, error: 'Payload contains an unsupported property.' });
    }

    const withSymbol: Record<PropertyKey, unknown> = {
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
      [Symbol('extra')]: true,
    };
    expect(parseRecordLessonCompletionPayload(withSymbol)).toEqual({
      ok: false,
      error: 'Payload contains an unsupported property.',
    });
  });

  it('rejects prototype-pollution keys from JSON.parse and explicit own properties', () => {
    const fromJsonProto = JSON.parse(
      '{"lessonId":"math-s1-01-subitizing","completionTier":"strong","practiceMode":"flash","__proto__":{"polluted":true}}',
    ) as unknown;
    expect(parseRecordLessonCompletionPayload(fromJsonProto)).toEqual({
      ok: false,
      error: 'Payload contains a forbidden property.',
    });
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();

    for (const forbiddenKey of ['__proto__', 'constructor', 'prototype']) {
      const obj: Record<string, unknown> = {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      };
      Object.defineProperty(obj, forbiddenKey, {
        value: { polluted: true },
        enumerable: true,
        configurable: true,
      });
      expect(parseRecordLessonCompletionPayload(obj)).toEqual({
        ok: false,
        error: 'Payload contains a forbidden property.',
      });
    }
  });

  it('rejects invalid, upcoming, prototype-named, or missing lessonId, completionTier, and practiceMode values', () => {
    for (const badLessonId of [
      'counting-one-to-one',
      'math-s1-02-counting-one-to-one',
      '../admin',
      'toString',
      'constructor',
      '__proto__',
    ]) {
      expect(
        parseRecordLessonCompletionPayload({
          lessonId: badLessonId,
          completionTier: 'strong',
          practiceMode: 'flash',
        }),
      ).toEqual({ ok: false, error: 'Invalid or unavailable lesson identifier.' });
    }

    for (const badTier of ['expert', 'toString', 'constructor', '__proto__']) {
      expect(
        parseRecordLessonCompletionPayload({
          lessonId: 'math-s1-01-subitizing',
          completionTier: badTier,
          practiceMode: 'flash',
        }),
      ).toEqual({ ok: false, error: 'Invalid completion tier.' });
    }

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'rapid',
      }),
    ).toEqual({ ok: false, error: 'Invalid practice mode.' });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
      }),
    ).toEqual({ ok: false, error: 'Invalid practice mode.' });
  });
});
