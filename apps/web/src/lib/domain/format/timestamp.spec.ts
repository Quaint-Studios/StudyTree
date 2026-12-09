import { describe, expect, it } from 'vitest';
import { formatUtcTimestamp } from './timestamp.ts';

describe('formatUtcTimestamp', () => {
  it('formats Date, ISO string, and epoch milliseconds identically in UTC', () => {
    const iso = '2026-12-01T09:05:42.000Z';
    const date = new Date(iso);
    const ms = date.getTime();

    expect(formatUtcTimestamp(date)).toBe('2026-12-01 09:05 UTC');
    expect(formatUtcTimestamp(iso)).toBe('2026-12-01 09:05 UTC');
    expect(formatUtcTimestamp(ms)).toBe('2026-12-01 09:05 UTC');
  });

  it('normalizes timezone-offset ISO strings into UTC', () => {
    expect(formatUtcTimestamp('2026-12-06T09:22:00-05:00')).toBe('2026-12-06 14:22 UTC');
  });

  it('returns an empty string for invalid inputs without throwing', () => {
    expect(formatUtcTimestamp('not-a-timestamp')).toBe('');
    expect(formatUtcTimestamp(Number.NaN)).toBe('');
    expect(formatUtcTimestamp(new Date('invalid'))).toBe('');
  });
});
