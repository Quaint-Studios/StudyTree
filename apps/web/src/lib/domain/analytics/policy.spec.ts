import { describe, expect, it } from 'vitest';
import { isAnalyticsAllowed, isAnalyticsAllowedForPath } from '#lib/domain/analytics/policy.ts';

describe('child-directed Stage 1 analytics route policy', () => {
  it('blocks analytics on both the Subitizing overview and interactive practice routes', () => {
    expect(isAnalyticsAllowedForPath('/learn/math/subitizing')).toBe(false);
    expect(isAnalyticsAllowedForPath('/learn/math/subitizing/practice')).toBe(false);

    expect(isAnalyticsAllowed({ pathname: '/learn/math/subitizing', accountAllowed: true })).toBe(
      false,
    );
    expect(
      isAnalyticsAllowed({ pathname: '/learn/math/subitizing/practice', accountAllowed: true }),
    ).toBe(false);
  });

  it('blocks trailing-slash, case, query, hash, and percent-encoded variants of Subitizing routes', () => {
    const blockedVariants = [
      '/learn/math/subitizing/',
      '/learn/math/subitizing/practice/',
      '/learn/math/subitizing/practice?mode=steady#top',
      '/LEARN/MATH/SUBITIZING',
      '/LEARN/MATH/SUBITIZING/PRACTICE',
      '///learn///math///subitizing///practice///',
      '/learn/math/%73ubitizing',
      '/learn/math/%73ubitizing/practice',
      '/learn/math/subitizing/%70ractice',
      '/learn/math/subitizing%2fpractice',
      '/learn/math/subitizing%2Fpractice/',
    ];

    for (const pathname of blockedVariants) {
      expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(false);
    }
  });

  it('keeps general public subject discovery routes eligible for verified adult or guest sessions', () => {
    expect(isAnalyticsAllowedForPath('/learn')).toBe(true);
    expect(isAnalyticsAllowedForPath('/learn/math')).toBe(true);
    expect(isAnalyticsAllowedForPath('/learn/math/')).toBe(true);
    expect(isAnalyticsAllowed({ pathname: '/learn/math', accountAllowed: true })).toBe(true);
    expect(isAnalyticsAllowed({ pathname: '/learn/math', accountAllowed: false })).toBe(false);
  });
});
