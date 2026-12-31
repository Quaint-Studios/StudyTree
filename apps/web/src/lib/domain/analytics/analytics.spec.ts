import { describe, expect, it } from 'vitest';
import type { AgeBand } from '#lib/domain/auth/roles.ts';
import { isValidAnalyticsLessonSlug } from '#lib/domain/analytics/events.ts';
import {
  CHILD_DIRECTED_ROUTE_PREFIXES,
  PLAUSIBLE_GOAL_NAMES,
  PLAUSIBLE_SCRIPT_SRC,
  PRIVATE_ROUTE_PREFIXES,
  isAnalyticsAllowed,
  isAnalyticsAllowedByAccount,
  isAnalyticsAllowedForPath,
  isAnalyticsEventName,
  resolveSignupRoleGroup,
  sanitizePageviewUrl,
  validateAnalyticsEvent,
  type AnalyticsEventName,
} from '#lib/domain/analytics/index.ts';

const PROTOTYPE_KEYS = ['__proto__', 'constructor', 'prototype', 'toString', 'valueOf'];

describe('analytics policy constants and account eligibility', () => {
  it('exposes the self-hosted Plausible endpoint and blocked route prefixes', () => {
    expect(PLAUSIBLE_SCRIPT_SRC).toBe(
      'https://plausible.quaintstudios.com/js/pa-OaHEC4li7oRM-aDd6MdEP.js',
    );
    expect(CHILD_DIRECTED_ROUTE_PREFIXES).toEqual([
      '/learn/math/subitizing',
      '/learn/math/counting-cardinality',
      '/learn/math/pattern-recognition',
      '/learn/math/spatial-sense',
      '/learn/math/shape-identification',
      '/learn/math/comparative-measurement',
      '/learn/math/number-sense-place-value',
      '/learn/math/arithmetic',
      '/learn/math/fractions-decimals-percentages',
      '/learn/math/order-of-operations',
      '/learn/math/elementary-measurement',
      '/learn/math/elementary-geometry',
      '/learn/math/elementary-data-graphing',
      '/learn/math/integers-rational-numbers',
      '/learn/math/ratios-rates-proportions',
      '/learn/math/pre-algebra-expressions',
      '/learn/math/linear-equations-inequalities',
      '/learn/math/coordinate-geometry',
      '/learn/math/basic-probability-statistics',
    ]);
    expect(PRIVATE_ROUTE_PREFIXES).toEqual([
      '/account',
      '/admin',
      '/family',
      '/feedback',
      '/learn/progress',
      '/logout',
      '/verify-email',
      '/forgot-password',
      '/reset-password',
    ]);
  });

  it('allows guests and verified adult accounts while failing closed for minors and missing profiles', () => {
    expect(isAnalyticsAllowedByAccount(null, false)).toBe(true);
    expect(isAnalyticsAllowedByAccount(undefined, false)).toBe(true);
    expect(isAnalyticsAllowedByAccount('18_plus', false)).toBe(true);
    expect(isAnalyticsAllowedByAccount('18_plus', true)).toBe(true);

    expect(isAnalyticsAllowedByAccount('13_to_17', true)).toBe(false);
    expect(isAnalyticsAllowedByAccount('under_13', true)).toBe(false);
    expect(isAnalyticsAllowedByAccount('13_to_17', false)).toBe(false);
    expect(isAnalyticsAllowedByAccount('under_13', false)).toBe(false);

    expect(isAnalyticsAllowedByAccount(null, true)).toBe(false);
    expect(isAnalyticsAllowedByAccount(undefined, true)).toBe(false);

    for (const invalidBand of [...PROTOTYPE_KEYS, 'adult', '18+', '']) {
      expect(isAnalyticsAllowedByAccount(invalidBand as AgeBand, true)).toBe(false);
    }
  });
});

describe('analytics route eligibility and URL sanitization', () => {
  it('allows general public routes and non-matching sibling prefixes', () => {
    const allowedPaths = [
      '/',
      '/learn',
      '/learn/',
      '/learn/math',
      '/press',
      '/login',
      '/signup',
      '/learn?subject=math#overview',
      '/administrator',
      '/accounts',
      '/logout-help',
      '/learn/math/subitizing-overview',
    ];

    for (const pathname of allowedPaths) {
      expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(true);
    }
  });

  it('blocks child- and youth-directed Stage 1, Stage 2, and Stage 3 lessons and private routes across case, subpath, query, and encoded variants', () => {
    const blockedPaths = [
      '/learn/math/subitizing',
      '/learn/math/subitizing/',
      '/learn/math/subitizing/step-1',
      '/LEARN/MATH/SUBITIZING',
      '/Learn/Math/Subitizing/Practice?mode=demo#top',
      '///learn///math///subitizing///',
      '/learn/math/%73ubitizing',
      '/learn/math/subitizing%2fstep-2',
      '/learn/math/number-sense-place-value',
      '/learn/math/arithmetic',
      '/learn/math/arithmetic/addition-facts',
      '/learn/math/fractions-decimals-percentages',
      '/learn/math/order-of-operations',
      '/learn/math/elementary-measurement',
      '/learn/math/elementary-geometry',
      '/learn/math/elementary-data-graphing',
      '/LEARN/MATH/ARITHMETIC/',
      '/learn/math/%61rithmetic',
      '/learn/math/integers-rational-numbers',
      '/learn/math/ratios-rates-proportions',
      '/learn/math/pre-algebra-expressions',
      '/learn/math/pre-algebra-expressions/balance-scale',
      '/learn/math/linear-equations-inequalities',
      '/learn/math/coordinate-geometry',
      '/learn/math/basic-probability-statistics',
      '/LEARN/MATH/PRE-ALGEBRA-EXPRESSIONS/',
      '/learn/math/%70re-algebra-expressions',
      '/account',
      '/account/',
      '/account/profile',
      '/family',
      '/family/',
      '/family/consent',
      '/family/consent?token=abc',
      '/FAMILY/CONSENT',
      '/ACCOUNT/SETTINGS',
      '/admin',
      '/admin/',
      '/admin/roles',
      '/admin/audit?page=2',
      '/%61dmin',
      '/logout',
      '/logout/',
      '/LOGOUT?next=/',
      '/verify-email',
      '/verify-email/',
      '/verify-email?token=secret-token',
      '/VERIFY-EMAIL',
      '/%76erify-email',
      '/forgot-password',
      '/forgot-password/',
      '/FORGOT-PASSWORD',
      '/reset-password',
      '/reset-password/',
      '/reset-password?token=secret-token',
      '/RESET-PASSWORD',
      '/%72eset-password',
    ];

    for (const pathname of blockedPaths) {
      expect(isAnalyticsAllowedForPath(pathname), pathname).toBe(false);
    }
  });

  it('fails closed on malformed encodings, backslashes, control characters, and non-string paths', () => {
    const hostilePaths: unknown[] = [
      '/%E0%A4%A',
      '/learn/%ZZ',
      '\\admin',
      '/learn\\math\\subitizing',
      '/learn%5cadmin',
      '/learn\u0000',
      '/learn\r\nSet-Cookie: a=1',
      '/learn\u007f',
      null,
      undefined,
      42,
      {},
    ];

    for (const pathname of hostilePaths) {
      expect(isAnalyticsAllowedForPath(pathname as string)).toBe(false);
    }
  });

  it('combines account eligibility and route eligibility via isAnalyticsAllowed', () => {
    expect(isAnalyticsAllowed({ pathname: '/', accountAllowed: true })).toBe(true);
    expect(isAnalyticsAllowed({ pathname: '/learn', accountAllowed: true })).toBe(true);
    expect(isAnalyticsAllowed({ pathname: '/', accountAllowed: false })).toBe(false);
    expect(isAnalyticsAllowed({ pathname: '/learn/math/subitizing', accountAllowed: true })).toBe(
      false,
    );
    expect(isAnalyticsAllowed({ pathname: '/learn/math/arithmetic', accountAllowed: true })).toBe(
      false,
    );
    expect(
      isAnalyticsAllowed({ pathname: '/learn/math/pre-algebra-expressions', accountAllowed: true }),
    ).toBe(false);
    expect(
      isAnalyticsAllowed({
        pathname: '/learn/math/ratios-rates-proportions',
        accountAllowed: true,
      }),
    ).toBe(false);
    expect(isAnalyticsAllowed({ pathname: '/learn/math/algebra-i', accountAllowed: true })).toBe(
      true,
    );
    expect(isAnalyticsAllowed({ pathname: '/account', accountAllowed: true })).toBe(false);
    expect(isAnalyticsAllowed({ pathname: '/admin/roles', accountAllowed: true })).toBe(false);
    expect(isAnalyticsAllowed({ pathname: '/verify-email', accountAllowed: true })).toBe(false);
    expect(isAnalyticsAllowed({ pathname: '/forgot-password', accountAllowed: true })).toBe(false);
    expect(isAnalyticsAllowed({ pathname: '/reset-password', accountAllowed: true })).toBe(false);
  });

  it('strips query parameters and hash fragments from sanitized pageview URLs', () => {
    expect(sanitizePageviewUrl('https://studytree.org', '/')).toBe('https://studytree.org/');
    expect(sanitizePageviewUrl('https://studytree.org/', '/?utm_source=github#hero')).toBe(
      'https://studytree.org/',
    );
    expect(sanitizePageviewUrl('https://studytree.org', '/learn?foo=bar#baz')).toBe(
      'https://studytree.org/learn',
    );
    expect(
      sanitizePageviewUrl('https://studytree.org', '/login?redirectTo=%2Fadmin%2Froles#form'),
    ).toBe('https://studytree.org/login');
    expect(sanitizePageviewUrl('https://studytree.org/ignored?a=1', '/press/?v=2#media')).toBe(
      'https://studytree.org/press',
    );
    expect(sanitizePageviewUrl('javascript:alert(1)', '/learn')).toBe(
      'https://studytree.org/learn',
    );
  });
});

describe('analytics signup role group and custom event allowlist', () => {
  it('maps adult signup role flags to coarse anonymous role groups', () => {
    expect(resolveSignupRoleGroup({ parent: false, instructor: false })).toBe('learner');
    expect(resolveSignupRoleGroup({ parent: true, instructor: false })).toBe('parent');
    expect(resolveSignupRoleGroup({ parent: false, instructor: true })).toBe('instructor');
    expect(resolveSignupRoleGroup({ parent: true, instructor: true })).toBe('parent_instructor');
  });

  it('accepts every allowlisted event name and valid property combination', () => {
    expect(PLAUSIBLE_GOAL_NAMES).toHaveLength(12);

    const validCases: ReadonlyArray<
      readonly [AnalyticsEventName, Readonly<Record<string, string>>]
    > = [
      ['Hero Preview Started', { subject: 'math' }],
      ['Hero Preview Completed', { subject: 'math' }],
      ['Hero CTA Click', { target: 'start_learning' }],
      ['Hero CTA Click', { target: 'browse_subjects' }],
      ['Hero CTA Click', { target: 'open_full_lesson' }],
      ['Lesson Launched', { lesson: 'subitizing', source: 'landing' }],
      ['Lesson Launched', { lesson: 'subitizing', source: 'learn_banner' }],
      ['Lesson Launched', { lesson: 'subitizing', source: 'learn_track' }],
      ['Lesson Launched', { lesson: 'counting-cardinality', source: 'learn_track' }],
      ['Lesson Launched', { lesson: 'algebra-i', source: 'learn_banner' }],
      ['Lesson Launched', { lesson: 'flash-and-five-frames', source: 'landing' }],
      ['Lesson Launched', { lesson: 'a'.repeat(64), source: 'learn_track' }],
      ['Math Catalog Clicked', { source: 'stage_tile', stage: '1' }],
      ['Math Catalog Clicked', { source: 'stage_tile', stage: '2' }],
      ['Math Catalog Clicked', { source: 'stage_tile', stage: '3' }],
      ['Math Catalog Clicked', { source: 'stage_tile', stage: '4' }],
      ['Math Catalog Clicked', { source: 'stage_tile', stage: '5' }],
      ['Math Catalog Clicked', { source: 'stage_tile', stage: '6' }],
      ['Math Catalog Clicked', { source: 'catalog_cta', stage: 'all' }],
      ['Math Catalog Clicked', { source: 'track_header', stage: 'all' }],
      ['Math Catalog Clicked', { source: 'track_footer', stage: 'all' }],
      ['Math Catalog Clicked', { source: 'subject_card', stage: 'all' }],
      ['Learn Layout Changed', { layout: 'default' }],
      ['Learn Layout Changed', { layout: 'compact' }],
      ['Learn Layout Changed', { layout: 'browse' }],
      ['Theme Changed', { theme: 'light' }],
      ['Theme Changed', { theme: 'dark' }],
      ['Theme Changed', { theme: 'system' }],
      ['Press Kit Downloaded', { asset: 'master_zip' }],
      ['Press Kit Downloaded', { asset: 'wordmark_svg' }],
      ['Press Kit Downloaded', { asset: 'wordmark_png' }],
      ['Press Kit Downloaded', { asset: 'og_card' }],
      ['Press Kit Downloaded', { asset: 'still' }],
      ['Press Kit Downloaded', { asset: 'video' }],
      ['Press Kit Downloaded', { asset: 'icon_pack' }],
      ['Press Copy Action', { item: 'boilerplate_short' }],
      ['Press Copy Action', { item: 'boilerplate_long' }],
      ['Press Copy Action', { item: 'color_swatch' }],
      ['Press Copy Action', { item: 'alt_text' }],
      ['Outbound Link Click', { target: 'github_repo' }],
      ['Outbound Link Click', { target: 'curriculum_review' }],
      ['Outbound Link Click', { target: 'quaint_studios' }],
      ['Signup Completed', { role_group: 'learner' }],
      ['Signup Completed', { role_group: 'parent' }],
      ['Signup Completed', { role_group: 'instructor' }],
      ['Signup Completed', { role_group: 'parent_instructor' }],
      ['Easter Egg Triggered', { variant: 'senior' }],
      ['Easter Egg Triggered', { variant: 'reset' }],
    ];

    const coveredGoals = new Set<AnalyticsEventName>();
    for (const [name, props] of validCases) {
      coveredGoals.add(name);
      expect(isAnalyticsEventName(name)).toBe(true);

      const validated = validateAnalyticsEvent(name, props);
      expect(validated).toEqual(props);
      expect(validated).not.toBe(props);
      expect(Object.isFrozen(validated)).toBe(true);
    }

    expect(coveredGoals.size).toBe(PLAUSIBLE_GOAL_NAMES.length);

    const nullProtoProps = Object.assign(Object.create(null) as Record<string, string>, {
      subject: 'math',
    });
    expect(validateAnalyticsEvent('Hero Preview Started', nullProtoProps)).toEqual({
      subject: 'math',
    });
  });

  it('rejects unknown event names, extra or PII keys, missing props, and invalid values', () => {
    for (const badName of [...PROTOTYPE_KEYS, 'Pageview', 'Login Failed', '', null, 123, {}]) {
      expect(isAnalyticsEventName(badName)).toBe(false);
      expect(validateAnalyticsEvent(badName, { subject: 'math' })).toBeNull();
    }

    expect(
      validateAnalyticsEvent('Signup Completed', {
        role_group: 'parent',
        email: 'parent@example.com',
      }),
    ).toBeNull();
    expect(
      validateAnalyticsEvent('Signup Completed', {
        role_group: 'parent',
        ageBand: '18_plus',
      }),
    ).toBeNull();
    expect(
      validateAnalyticsEvent('Hero Preview Completed', {
        subject: 'math',
        userId: 'usr_123',
      }),
    ).toBeNull();
    expect(
      validateAnalyticsEvent('Hero Preview Completed', {
        subject: 'math',
        score: '5',
      }),
    ).toBeNull();

    expect(validateAnalyticsEvent('Lesson Launched', { lesson: 'subitizing' })).toBeNull();
    expect(validateAnalyticsEvent('Lesson Launched', { source: 'landing' })).toBeNull();
    expect(validateAnalyticsEvent('Theme Changed', {})).toBeNull();

    expect(validateAnalyticsEvent('Theme Changed', { theme: 'sepia' })).toBeNull();
    expect(validateAnalyticsEvent('Theme Changed', { theme: 'DARK' })).toBeNull();
    expect(validateAnalyticsEvent('Theme Changed', { theme: 1 })).toBeNull();
    expect(validateAnalyticsEvent('Press Kit Downloaded', { asset: 'secret_pdf' })).toBeNull();
    expect(
      validateAnalyticsEvent('Outbound Link Click', { target: 'https://evil.test' }),
    ).toBeNull();
    expect(validateAnalyticsEvent('Signup Completed', { role_group: 'admin' })).toBeNull();
    expect(validateAnalyticsEvent('Easter Egg Triggered', { variant: 'konami' })).toBeNull();

    expect(validateAnalyticsEvent('Math Catalog Clicked', { source: 'stage_tile' })).toBeNull();
    expect(validateAnalyticsEvent('Math Catalog Clicked', { stage: '1' })).toBeNull();
    expect(
      validateAnalyticsEvent('Math Catalog Clicked', {
        source: 'stage_tile',
        stage: '4',
        course: 'algebra-i',
      }),
    ).toBeNull();
    expect(
      validateAnalyticsEvent('Math Catalog Clicked', {
        source: 'catalog_cta',
        stage: 'all',
        email: 'parent@example.com',
      }),
    ).toBeNull();
    for (const badSource of ['popular_chip', 'navbar', 'STAGE_TILE', '__proto__', '', 1]) {
      expect(
        validateAnalyticsEvent('Math Catalog Clicked', { source: badSource, stage: '1' }),
        String(badSource),
      ).toBeNull();
    }
    for (const badStage of [
      '0',
      '7',
      '01',
      '1.0',
      ' 1 ',
      'subitizing',
      'algebra-i',
      'ALL',
      '__proto__',
      1,
    ]) {
      expect(
        validateAnalyticsEvent('Math Catalog Clicked', { source: 'stage_tile', stage: badStage }),
        String(badStage),
      ).toBeNull();
    }

    const invalidLessonSlugs: unknown[] = [
      '',
      ' ',
      'Subitizing',
      'subitizing lesson',
      'user@example.com',
      'alice.smith',
      'algebra_i',
      'algebra--i',
      '-algebra',
      'algebra-',
      '../subitizing',
      'subitizing/practice',
      'a'.repeat(65),
      '__proto__',
      'constructor',
      'prototype',
      'toString',
      null,
      42,
    ];

    for (const badSlug of invalidLessonSlugs) {
      expect(isValidAnalyticsLessonSlug(badSlug), String(badSlug)).toBe(false);
      expect(
        validateAnalyticsEvent('Lesson Launched', { lesson: badSlug, source: 'learn_track' }),
        String(badSlug),
      ).toBeNull();
    }
  });

  it('rejects non-plain objects, symbol keys, and prototype-pollution payloads', () => {
    const nonPlainPayloads: unknown[] = [
      null,
      undefined,
      'math',
      42,
      ['math'],
      new Date(),
      new Map([['subject', 'math']]),
    ];

    for (const payload of nonPlainPayloads) {
      expect(validateAnalyticsEvent('Hero Preview Started', payload)).toBeNull();
    }

    const withSymbolKey = { subject: 'math', [Symbol('pii')]: 'hidden' };
    expect(validateAnalyticsEvent('Hero Preview Started', withSymbolKey)).toBeNull();

    const parsedProtoPayload = JSON.parse(
      '{"subject":"math","__proto__":{"polluted":true}}',
    ) as unknown;
    expect(validateAnalyticsEvent('Hero Preview Started', parsedProtoPayload)).toBeNull();

    const parsedConstructorPayload = JSON.parse(
      '{"subject":"math","constructor":{"prototype":{"polluted":true}}}',
    ) as unknown;
    expect(validateAnalyticsEvent('Hero Preview Started', parsedConstructorPayload)).toBeNull();
  });
});
