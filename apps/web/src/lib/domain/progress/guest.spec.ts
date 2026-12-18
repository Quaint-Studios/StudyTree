import { describe, expect, it } from 'vitest';
import {
  GUEST_PROGRESS_SCHEMA_VERSION,
  GUEST_PROGRESS_STORAGE_KEY,
  MAX_GUEST_PROGRESS_ENTRIES,
  MAX_GUEST_SESSIONS_PER_ENTRY,
  buildGuestProgressExportPayload,
  mergeGuestLessonCompletion,
  parseClaimGuestProgressPayload,
  parseGuestProgressStore,
  toGuestProgressSummaryMap,
  type GuestProgressStore,
} from '#lib/domain/progress/guest.ts';

describe('guest progress domain constants and store parsing', () => {
  it('defines canonical storage key, version, and bounded caps', () => {
    expect(GUEST_PROGRESS_STORAGE_KEY).toBe('st_guest_progress');
    expect(GUEST_PROGRESS_SCHEMA_VERSION).toBe(1);
    expect(MAX_GUEST_PROGRESS_ENTRIES).toBe(20);
    expect(MAX_GUEST_SESSIONS_PER_ENTRY).toBe(100);
  });

  it('parses valid canonical and legacy stores, clamps bestTier and sessions, and deduplicates monotonically', () => {
    const parsed = parseGuestProgressStore({
      version: 1,
      autoSave: true,
      entries: [
        {
          lessonId: 'subitizing',
          bestTier: 'struggle',
          lastTier: 'developing',
          lastMode: 'steady',
          sessionsCompleted: 2,
        },
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'tricky',
          lastMode: 'flash',
          sessionsCompleted: 150,
        },
      ],
    });

    expect(parsed).toEqual({
      version: 1,
      autoSave: true,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'tricky',
          lastMode: 'flash',
          sessionsCompleted: MAX_GUEST_SESSIONS_PER_ENTRY,
        },
      ],
    });

    const emptyAutoSave = parseGuestProgressStore({
      version: 1,
      autoSave: true,
      entries: [],
    });
    expect(emptyAutoSave).toEqual({ version: 1, autoSave: true, entries: [] });

    const nullProtoStore = Object.assign(Object.create(null) as Record<string, unknown>, {
      version: 1,
      autoSave: false,
      entries: [
        Object.assign(Object.create(null) as Record<string, unknown>, {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'tricky',
          lastTier: 'graduate',
          lastMode: 'flash',
          sessionsCompleted: 3.9,
        }),
      ],
    });
    expect(parseGuestProgressStore(nullProtoStore)).toEqual({
      version: 1,
      autoSave: false,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'graduate',
          lastTier: 'graduate',
          lastMode: 'flash',
          sessionsCompleted: 3,
        },
      ],
    });
  });

  it('rejects malformed, prototype-polluted, extra-key, or out-of-range stores', () => {
    const invalidStores: unknown[] = [
      null,
      undefined,
      'string',
      123,
      [],
      new Date(),
      { version: 2, autoSave: false, entries: [] },
      { version: 1, autoSave: 'yes', entries: [] },
      { version: 1, autoSave: false, entries: 'none' },
      { version: 1, autoSave: false, entries: [], userId: 'usr_123' },
      { version: 1, autoSave: false, entries: [], deviceId: 'dev_123' },
      { version: 1, autoSave: false, entries: [], updatedAt: '2026-12-18T00:00:00Z' },
      JSON.parse('{"version":1,"autoSave":false,"entries":[],"__proto__":{"polluted":true}}'),
      JSON.parse('{"version":1,"autoSave":false,"entries":[],"constructor":{"polluted":true}}'),
      {
        version: 1,
        autoSave: false,
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
            timestamp: 123456,
          },
        ],
      },
      {
        version: 1,
        autoSave: false,
        entries: [
          JSON.parse(
            '{"lessonId":"math-s1-01-subitizing","bestTier":"strong","lastTier":"strong","lastMode":"flash","sessionsCompleted":1,"__proto__":{"x":1}}',
          ),
        ],
      },
      {
        version: 1,
        autoSave: false,
        entries: [
          {
            lessonId: 'math-s1-02-counting-one-to-one',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
          },
        ],
      },
      {
        version: 1,
        autoSave: false,
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 0,
          },
        ],
      },
      {
        version: 1,
        autoSave: false,
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: Number.NaN,
          },
        ],
      },
    ];

    for (const raw of invalidStores) {
      expect(parseGuestProgressStore(raw)).toBeNull();
    }

    const withSymbol: Record<PropertyKey, unknown> = {
      version: 1,
      autoSave: false,
      entries: [],
      [Symbol('extra')]: true,
    };
    expect(parseGuestProgressStore(withSymbol)).toBeNull();
    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
  });
});

describe('parseClaimGuestProgressPayload strict API validation', () => {
  it('validates self and child profile targets, normalizes legacy values, and merges duplicate lessons', () => {
    const selfClaim = parseClaimGuestProgressPayload({
      targetProfileId: 'self',
      entries: [
        {
          lessonId: 'subitizing',
          bestTier: 'developing',
          lastTier: 'struggle',
          lastMode: 'steady',
          sessionsCompleted: 2,
        },
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'growing',
          lastMode: 'flash',
          sessionsCompleted: 3,
        },
      ],
    });

    expect(selfClaim).toEqual({
      ok: true,
      data: {
        targetProfileId: 'self',
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'growing',
            lastMode: 'flash',
            sessionsCompleted: 5,
          },
        ],
      },
    });

    const childClaim = parseClaimGuestProgressPayload({
      targetProfileId: 'chd_0123456789abcdef0123456789abcdef',
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'tricky',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ],
    });
    expect(childClaim).toEqual({
      ok: true,
      data: {
        targetProfileId: 'chd_0123456789abcdef0123456789abcdef',
        entries: [
          {
            lessonId: 'math-s1-01-subitizing',
            bestTier: 'strong',
            lastTier: 'strong',
            lastMode: 'flash',
            sessionsCompleted: 1,
          },
        ],
      },
    });
  });

  it('rejects empty/oversized arrays, invalid profile IDs, fractional/out-of-range sessions, extra keys, and prototype pollution', () => {
    const validEntry = {
      lessonId: 'math-s1-01-subitizing',
      bestTier: 'strong',
      lastTier: 'strong',
      lastMode: 'flash',
      sessionsCompleted: 1,
    };

    const tooManyEntries = Array.from({ length: MAX_GUEST_PROGRESS_ENTRIES + 1 }, () => validEntry);

    const invalidPayloads: unknown[] = [
      null,
      [],
      'claim',
      { targetProfileId: '', entries: [validEntry] },
      { targetProfileId: '../self', entries: [validEntry] },
      { targetProfileId: 'self ', entries: [validEntry] },
      { targetProfileId: 'a'.repeat(65), entries: [validEntry] },
      { targetProfileId: '__proto__', entries: [validEntry] },
      { targetProfileId: 'constructor', entries: [validEntry] },
      { targetProfileId: 'prototype', entries: [validEntry] },
      { targetProfileId: 'self', entries: [] },
      { targetProfileId: 'self', entries: tooManyEntries },
      { targetProfileId: 'self', entries: [validEntry], userId: 'usr_attacker' },
      { targetProfileId: 'self', entries: [validEntry], autoSave: true },
      JSON.parse(
        `{"targetProfileId":"self","entries":[${JSON.stringify(validEntry)}],"__proto__":{"polluted":true}}`,
      ),
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, sessionsCompleted: 0 }],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, sessionsCompleted: -2 }],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, sessionsCompleted: 1.5 }],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, sessionsCompleted: MAX_GUEST_SESSIONS_PER_ENTRY + 1 }],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, extraField: 'nope' }],
      },
      {
        targetProfileId: 'self',
        entries: [
          JSON.parse(
            '{"lessonId":"math-s1-01-subitizing","bestTier":"strong","lastTier":"strong","lastMode":"flash","sessionsCompleted":1,"constructor":{"polluted":true}}',
          ),
        ],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, lessonId: 'unknown-lesson' }],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, bestTier: 'legendary' }],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, lastTier: 'legendary' }],
      },
      {
        targetProfileId: 'self',
        entries: [{ ...validEntry, lastMode: 'timed' }],
      },
    ];

    for (const payload of invalidPayloads) {
      const result = parseClaimGuestProgressPayload(payload);
      expect(result.ok).toBe(false);
    }

    expect(({} as { polluted?: unknown }).polluted).toBeUndefined();
  });
});

describe('mergeGuestLessonCompletion, export payload, and summary map', () => {
  it('merges completions monotonically without downgrading bestTier and respects autoSave option', () => {
    const first = mergeGuestLessonCompletion(
      null,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'strong',
        practiceMode: 'flash',
      },
      { autoSave: false },
    );
    expect(first).toEqual({
      version: 1,
      autoSave: false,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: 1,
        },
      ],
    });

    const second = mergeGuestLessonCompletion(first, {
      lessonId: 'subitizing',
      completionTier: 'tricky',
      practiceMode: 'steady',
    });
    expect(second).toEqual({
      version: 1,
      autoSave: false,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'tricky',
          lastMode: 'steady',
          sessionsCompleted: 2,
        },
      ],
    });

    const third = mergeGuestLessonCompletion(
      second,
      {
        lessonId: 'math-s1-01-subitizing',
        completionTier: 'graduate',
        practiceMode: 'steady',
      },
      { autoSave: true },
    );
    expect(third).toEqual({
      version: 1,
      autoSave: true,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'graduate',
          lastTier: 'graduate',
          lastMode: 'steady',
          sessionsCompleted: 3,
        },
      ],
    });

    const cappedInput: GuestProgressStore = {
      version: 1,
      autoSave: true,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          sessionsCompleted: MAX_GUEST_SESSIONS_PER_ENTRY,
        },
      ],
    };
    const capped = mergeGuestLessonCompletion(cappedInput, {
      lessonId: 'math-s1-01-subitizing',
      completionTier: 'strong',
      practiceMode: 'flash',
    });
    expect(capped.entries[0]?.sessionsCompleted).toBe(MAX_GUEST_SESSIONS_PER_ENTRY);

    expect(() =>
      mergeGuestLessonCompletion(null, {
        lessonId: 'upcoming-lesson',
        completionTier: 'strong',
        practiceMode: 'flash',
      }),
    ).toThrow('Invalid or unavailable lesson identifier.');
  });

  it('builds non-identifying JSON export payloads and prototype-safe summary maps', () => {
    const store: GuestProgressStore = {
      version: 1,
      autoSave: true,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'growing',
          lastMode: 'steady',
          sessionsCompleted: 4,
        },
      ],
    };

    const exported = buildGuestProgressExportPayload(store);
    expect(exported).toEqual({
      format: 'studytree-guest-progress',
      version: 1,
      entries: [
        {
          lessonId: 'math-s1-01-subitizing',
          bestTier: 'strong',
          lastTier: 'growing',
          lastMode: 'steady',
          sessionsCompleted: 4,
        },
      ],
    });
    expect(Object.keys(exported)).toEqual(['format', 'version', 'entries']);

    const summaryMap = toGuestProgressSummaryMap(store);
    expect(Object.getPrototypeOf(summaryMap)).toBeNull();
    expect(Object.hasOwn(summaryMap, 'math-s1-01-subitizing')).toBe(true);
    expect(summaryMap['math-s1-01-subitizing']).toEqual({
      profileId: 'self',
      lessonId: 'math-s1-01-subitizing',
      status: 'mastered',
      sessionsCompleted: 4,
      bestTier: 'strong',
      lastTier: 'growing',
      lastMode: 'steady',
      lastCompletedAt: '',
      updatedAt: '',
    });

    const emptyMap = toGuestProgressSummaryMap(null);
    expect(Object.getPrototypeOf(emptyMap)).toBeNull();
    expect(Object.keys(emptyMap)).toEqual([]);
  });
});
