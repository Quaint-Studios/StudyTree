import { describe, expect, it } from 'vitest';
import {
  CHILD_DIRECTED_ROUTE_PREFIXES,
  isAnalyticsAllowed,
  isAnalyticsAllowedForPath,
  isChildDirectedAnalyticsBlockedPath,
} from '#lib/domain/analytics/policy.ts';
import {
  getMathCoursesByStage,
  STAGE_1_MATH_COURSE_SLUGS,
} from '#lib/domain/curriculum/math-courses.ts';

const STAGE_2_EXPECTED_SLUGS = [
  'number-sense-place-value',
  'arithmetic',
  'fractions-decimals-percentages',
  'order-of-operations',
  'elementary-measurement',
  'elementary-geometry',
  'elementary-data-graphing',
] as const;

const STAGE_3_EXPECTED_SLUGS = [
  'integers-rational-numbers',
  'ratios-rates-proportions',
  'pre-algebra-expressions',
  'linear-equations-inequalities',
  'coordinate-geometry',
  'basic-probability-statistics',
] as const;

describe('child- and youth-directed Stage 1, Stage 2, Stage 3, and practice analytics route policy', () => {
  it('derives blocked prefixes from all 6 Stage 1, 7 Stage 2, and 6 Stage 3 math courses and blocks every course and nested route', () => {
    const stage2Slugs = getMathCoursesByStage(2).map((course) => course.slug);
    const stage3Slugs = getMathCoursesByStage(3).map((course) => course.slug);
    expect(STAGE_1_MATH_COURSE_SLUGS).toHaveLength(6);
    expect(stage2Slugs).toEqual([...STAGE_2_EXPECTED_SLUGS]);
    expect(stage3Slugs).toEqual([...STAGE_3_EXPECTED_SLUGS]);
    expect(CHILD_DIRECTED_ROUTE_PREFIXES).toEqual([
      ...STAGE_1_MATH_COURSE_SLUGS.map((slug) => `/learn/math/${slug}`),
      ...STAGE_2_EXPECTED_SLUGS.map((slug) => `/learn/math/${slug}`),
      ...STAGE_3_EXPECTED_SLUGS.map((slug) => `/learn/math/${slug}`),
    ]);

    for (const slug of [
      ...STAGE_1_MATH_COURSE_SLUGS,
      ...STAGE_2_EXPECTED_SLUGS,
      ...STAGE_3_EXPECTED_SLUGS,
    ]) {
      const variants = [
        `/learn/math/${slug}`,
        `/learn/math/${slug}/`,
        `/learn/math/${slug}/intro-lesson`,
        `/learn/math/${slug}/intro-lesson/practice`,
        `/LEARN/MATH/${slug.toUpperCase()}/`,
        `/learn/math/${slug}/flash-and-five-frames?mode=steady#top`,
      ];

      for (const pathname of variants) {
        expect(isChildDirectedAnalyticsBlockedPath(pathname), pathname).toBe(true);
        expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(false);
        expect(isAnalyticsAllowed({ pathname, accountAllowed: true }), pathname).toBe(false);
      }
    }
  });

  it('blocks trailing-slash, case, query, hash, and percent-encoded variants of Subitizing 4-level routes', () => {
    const blockedVariants = [
      '/learn/math/subitizing',
      '/learn/math/subitizing/',
      '/learn/math/subitizing/practice',
      '/learn/math/subitizing/practice/',
      '/learn/math/subitizing/flash-and-five-frames',
      '/learn/math/subitizing/flash-and-five-frames/',
      '/learn/math/subitizing/flash-and-five-frames/practice',
      '/learn/math/subitizing/flash-and-five-frames/practice/',
      '/learn/math/subitizing/flash-and-five-frames/practice?mode=steady#top',
      '/LEARN/MATH/SUBITIZING',
      '/LEARN/MATH/SUBITIZING/FLASH-AND-FIVE-FRAMES/PRACTICE',
      '///learn///math///subitizing///practice///',
      '/learn/math/%73ubitizing',
      '/learn/math/%73ubitizing/flash-and-five-frames',
      '/learn/math/subitizing/%70ractice',
      '/learn/math/subitizing%2fpractice',
      '/learn/math/subitizing%2Fpractice/',
      '/learn/math/fractions-decimals-percentages',
      '/learn/math/fractions-decimals-percentages/',
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/',
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice/',
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice?from=learn',
      '/LEARN/MATH/FRACTIONS-DECIMALS-PERCENTAGES/MORE-CUTS-MAKE-SMALLER-PIECES/PRACTICE',
      '/learn/math/%66ractions-decimals-percentages/more-cuts-make-smaller-pieces',
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/',
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice/',
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice?from=learn',
      '/LEARN/MATH/FRACTIONS-DECIMALS-PERCENTAGES/FRACTIONS-ON-THE-NUMBER-LINE/PRACTICE',
      '/learn/math/%66ractions-decimals-percentages/fractions-on-the-number-line',
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts/',
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice/',
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice?from=learn',
      '/LEARN/MATH/FRACTIONS-DECIMALS-PERCENTAGES/SAME-SIZE-DIFFERENT-CUTS/PRACTICE',
      '/learn/math/%66ractions-decimals-percentages/same-size-different-cuts',
      '/learn/math/fractions-decimals-percentages/benchmark-comparing',
      '/learn/math/fractions-decimals-percentages/benchmark-comparing/',
      '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
      '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice/',
      '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice?from=learn',
      '/LEARN/MATH/FRACTIONS-DECIMALS-PERCENTAGES/BENCHMARK-COMPARING/PRACTICE',
      '/learn/math/%66ractions-decimals-percentages/benchmark-comparing',
      '/learn/math/pre-algebra-expressions',
      '/learn/math/pre-algebra-expressions/',
      '/learn/math/pre-algebra-expressions/balance-and-equality',
      '/learn/math/pre-algebra-expressions/balance-and-equality/practice',
      '/LEARN/MATH/PRE-ALGEBRA-EXPRESSIONS/BALANCE-AND-EQUALITY',
      '/learn/math/%70re-algebra-expressions/balance-and-equality',
      '/learn/math/ratios-rates-proportions',
      '/learn/math/%72atios-rates-proportions',
      '/learn/math/algebra-i/../pre-algebra-expressions',
    ];

    for (const pathname of blockedVariants) {
      expect(isChildDirectedAnalyticsBlockedPath(pathname), pathname).toBe(true);
      expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(false);
    }
  });

  it('blocks all interactive /practice routes under /learn/ across every stage and subject', () => {
    const blockedPracticePaths = [
      '/learn/math/algebra-i/factoring-quadratics/practice',
      '/learn/math/algebra-i/factoring-quadratics/practice/',
      '/learn/math/algebra-i/factoring-quadratics/PRACTICE?round=2#focus',
      '/learn/math/measure-theory/sigma-algebras/practice',
      '/learn/math/algebra-i/factoring-quadratics/%70ractice',
      '/learn/math/algebra-i/factoring-quadratics%2fpractice',
      '/learn/math/algebra-i/factoring-quadratics/practice/step-1',
    ];

    for (const pathname of blockedPracticePaths) {
      expect(isChildDirectedAnalyticsBlockedPath(pathname), pathname).toBe(true);
      expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(false);
      expect(isAnalyticsAllowed({ pathname, accountAllowed: true }), pathname).toBe(false);
    }
  });

  it('blocks analytics on private feedback, progress API, and dot-segment/multi-encoded private routes', () => {
    const blockedPrivatePaths = [
      '/feedback',
      '/feedback/',
      '/feedback/unsubscribe',
      '/feedback/unsubscribe?token=abc123',
      '/FEEDBACK',
      '/FEEDBACK/UNSUBSCRIBE',
      '/%66eedback',
      '/feedback/%75nsubscribe',
      '/learn/progress',
      '/learn/progress/',
      '/learn/progress/claim',
      '/%256cearn/progress',
      '/%2e/account',
      '/%2561ccount',
      '/learn/../account',
      '/learn/%2e%2e/feedback',
      '/learn/math/algebra-i/../subitizing',
      '/learn/math/%2573ubitizing',
      '/learn/math/subitizing/./practice',
    ];

    for (const pathname of blockedPrivatePaths) {
      expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(false);
      expect(isAnalyticsAllowed({ pathname, accountAllowed: true }), pathname).toBe(false);
    }
  });

  it('keeps general public discovery, /try, /login, /signup, and Stage 4 to 6 overview pages eligible when not child-locked', () => {
    const allowedPaths = [
      '/learn',
      '/learn/math',
      '/learn/math/',
      '/learn/math/algebra-i',
      '/learn/math/euclidean-geometry',
      '/learn/math/algebra-i/factoring-quadratics',
      '/learn/math/algebra-i/practice-guide',
      '/learn/math/integral-calculus',
      '/learn/math/linear-algebra',
      '/learn/math/measure-theory',
      '/login',
      '/signup',
      '/try',
    ];

    for (const pathname of allowedPaths) {
      expect(isChildDirectedAnalyticsBlockedPath(pathname), pathname).toBe(false);
      expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(true);
      expect(isAnalyticsAllowed({ pathname, accountAllowed: true }), pathname).toBe(true);
      expect(isAnalyticsAllowed({ pathname, accountAllowed: false }), pathname).toBe(false);
    }
  });

  it('fails closed on malformed encodings, control characters, and non-string paths', () => {
    const hostilePaths: unknown[] = [
      '/%E0%A4%A',
      '/learn/math/%ZZ',
      '/learn/math/algebra-i\\practice',
      '/learn/math/algebra-i\u0000',
      null,
      undefined,
      123,
    ];

    for (const pathname of hostilePaths) {
      expect(isChildDirectedAnalyticsBlockedPath(pathname as string)).toBe(true);
      expect(isAnalyticsAllowedForPath(pathname as string)).toBe(false);
    }
  });
});
