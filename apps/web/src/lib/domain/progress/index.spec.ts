import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  LESSON_COMPLETION_TIERS,
  LESSON_PRACTICE_MODES,
  LESSON_PROGRESS_STATUSES,
  deriveProgressStatus,
  getTrackableLessonIds,
  isLessonCompletionTier,
  isLessonPracticeMode,
  isLessonProgressStatus,
  isTrackableLessonId,
  parseRecordLessonCompletionPayload,
  pickHigherTier,
  rankCompletionTier,
  type LessonCompletionTier,
} from '#lib/domain/progress/index.ts';
import {
  SUBITIZING_DEFAULT_SPEC,
  type CompletionTier,
} from '#lib/domain/exercises/subitizing/index.ts';

describe('progress domain helpers and trackable lesson allowlist', () => {
  it('defines canonical profile id, enum guards, and strict tier ranking', () => {
    expect(DEFAULT_PROGRESS_PROFILE_ID).toBe('self');
    expect(LESSON_PROGRESS_STATUSES).toEqual(['completed', 'mastered']);
    expect(LESSON_PRACTICE_MODES).toEqual(['flash', 'steady']);
    expect(LESSON_COMPLETION_TIERS).toEqual(['struggle', 'developing', 'strong', 'graduate']);

    expect(isLessonProgressStatus('completed')).toBe(true);
    expect(isLessonProgressStatus('mastered')).toBe(true);
    expect(isLessonProgressStatus('ready')).toBe(false);
    expect(isLessonProgressStatus(null)).toBe(false);

    expect(isLessonPracticeMode('flash')).toBe(true);
    expect(isLessonPracticeMode('steady')).toBe(true);
    expect(isLessonPracticeMode('timed')).toBe(false);
    expect(isLessonPracticeMode(42)).toBe(false);

    expect(isLessonCompletionTier('struggle')).toBe(true);
    expect(isLessonCompletionTier('developing')).toBe(true);
    expect(isLessonCompletionTier('strong')).toBe(true);
    expect(isLessonCompletionTier('graduate')).toBe(true);
    expect(isLessonCompletionTier('tricky')).toBe(false);
    expect(isLessonCompletionTier('growing')).toBe(false);
    expect(isLessonCompletionTier(undefined)).toBe(false);

    expect(rankCompletionTier('struggle')).toBe(1);
    expect(rankCompletionTier('developing')).toBe(2);
    expect(rankCompletionTier('strong')).toBe(3);
    expect(rankCompletionTier('graduate')).toBe(4);
  });

  it('picks the higher tier monotonically and derives mastered status only for strong or graduate', () => {
    const tiers: readonly LessonCompletionTier[] = ['struggle', 'developing', 'strong', 'graduate'];

    for (let i = 0; i < tiers.length; i += 1) {
      for (let j = 0; j < tiers.length; j += 1) {
        const expected = tiers[Math.max(i, j)];
        expect(pickHigherTier(tiers[i], tiers[j])).toBe(expected);
      }
    }

    expect(deriveProgressStatus('struggle')).toBe('completed');
    expect(deriveProgressStatus('developing')).toBe('completed');
    expect(deriveProgressStatus('strong')).toBe('mastered');
    expect(deriveProgressStatus('graduate')).toBe('mastered');
  });

  it('allows only ready curriculum lessons and rejects upcoming or malformed lesson IDs', () => {
    expect(getTrackableLessonIds()).toEqual(['subitizing']);
    expect(isTrackableLessonId('subitizing')).toBe(true);

    for (const badId of [
      'counting-one-to-one',
      'comparing-quantities',
      'math-s1-01-subitizing',
      '../admin',
      'subitizing ',
      'SUBITIZING',
      '',
      '__proto__',
      null,
      123,
    ]) {
      expect(isTrackableLessonId(badId)).toBe(false);
    }
  });
});

describe('parseRecordLessonCompletionPayload strict validation and prototype-pollution guards', () => {
  it('accepts all valid tier and practice-mode combinations including Subitizing client contract mappings', () => {
    const subitizingTierMap: Readonly<Record<CompletionTier, LessonCompletionTier>> = {
      tricky: 'struggle',
      growing: 'developing',
      strong: 'strong',
      graduate: 'graduate',
    };

    const resolvedLessonId = isTrackableLessonId(SUBITIZING_DEFAULT_SPEC.id)
      ? SUBITIZING_DEFAULT_SPEC.id
      : SUBITIZING_DEFAULT_SPEC.slug;
    expect(resolvedLessonId).toBe('subitizing');

    for (const completionTier of Object.values(subitizingTierMap)) {
      for (const practiceMode of LESSON_PRACTICE_MODES) {
        const parsed = parseRecordLessonCompletionPayload({
          lessonId: resolvedLessonId,
          completionTier,
          practiceMode,
        });
        expect(parsed).toEqual({
          ok: true,
          data: {
            lessonId: 'subitizing',
            completionTier,
            practiceMode,
          },
        });
      }
    }

    const nullProtoPayload = Object.assign(Object.create(null) as Record<string, unknown>, {
      lessonId: 'subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
    });
    expect(parseRecordLessonCompletionPayload(nullProtoPayload)).toEqual({
      ok: true,
      data: {
        lessonId: 'subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
    });
  });

  it('rejects non-plain-object payloads including arrays, null, primitives, and class instances', () => {
    const invalidRoots: unknown[] = [
      null,
      undefined,
      'subitizing',
      123,
      true,
      [],
      ['subitizing', 'strong', 'flash'],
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
        lessonId: 'subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        userId: 'usr_attacker',
      },
      {
        lessonId: 'subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        profileId: 'other-profile',
      },
      {
        lessonId: 'subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
        status: 'mastered',
      },
      {
        lessonId: 'subitizing',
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
      lessonId: 'subitizing',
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
      '{"lessonId":"subitizing","completionTier":"strong","practiceMode":"flash","__proto__":{"polluted":true}}',
    ) as unknown;
    expect(parseRecordLessonCompletionPayload(fromJsonProto)).toEqual({
      ok: false,
      error: 'Payload contains a forbidden property.',
    });
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();

    for (const forbiddenKey of ['__proto__', 'constructor', 'prototype']) {
      const obj: Record<string, unknown> = {
        lessonId: 'subitizing',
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

  it('rejects invalid or missing lessonId, completionTier, and practiceMode values', () => {
    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'counting-one-to-one',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
    ).toEqual({ ok: false, error: 'Invalid or unavailable lesson identifier.' });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: '../admin',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
    ).toEqual({ ok: false, error: 'Invalid or unavailable lesson identifier.' });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'subitizing',
        completionTier: 'tricky',
        practiceMode: 'flash',
      }),
    ).toEqual({ ok: false, error: 'Invalid completion tier.' });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'subitizing',
        completionTier: 'strong',
        practiceMode: 'rapid',
      }),
    ).toEqual({ ok: false, error: 'Invalid practice mode.' });

    expect(
      parseRecordLessonCompletionPayload({
        lessonId: 'subitizing',
        completionTier: 'strong',
      }),
    ).toEqual({ ok: false, error: 'Invalid practice mode.' });
  });
});
