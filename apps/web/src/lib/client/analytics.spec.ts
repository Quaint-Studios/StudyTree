import { describe, expect, it, vi } from 'vitest';
import {
  StudyTreeAnalytics,
  type AnalyticsWindow,
  type PlausibleFn,
  type PlausibleInitOptions,
  type PlausibleOptions,
} from './analytics.ts';
import { PLAUSIBLE_EVENT_ENDPOINT, type AnalyticsEventName } from '#lib/domain/analytics/index.ts';

function createMockWindow(options?: {
  readonly origin?: string;
  readonly pathname?: string;
  readonly plausible?: PlausibleFn;
}): AnalyticsWindow {
  const win = {
    location: {
      origin: options?.origin ?? 'https://studytree.org',
      pathname: options?.pathname ?? '/',
    },
  } as unknown as AnalyticsWindow;

  if (options?.plausible) {
    win.plausible = options.plausible;
  }
  return win;
}

function createPlausibleSpy() {
  const initSpy = vi.fn<(opts?: PlausibleInitOptions) => void>();
  const callSpy = vi.fn<(event: string, options?: PlausibleOptions) => void>();
  const plausible: PlausibleFn = Object.assign(
    (event: string, options?: PlausibleOptions) => {
      callSpy(event, options);
    },
    {
      init: initSpy,
    },
  );

  return { plausible, callSpy, initSpy };
}

describe('StudyTreeAnalytics client facade', () => {
  it('initializes window.plausible stub queue and disables autoCapturePageviews idempotently', () => {
    const win = createMockWindow();
    const client = new StudyTreeAnalytics(() => win);
    client.configure({ pathname: '/', accountAllowed: true });

    client.initQueue();
    expect(typeof win.plausible).toBe('function');
    expect(win.plausible?.o).toMatchObject({
      endpoint: PLAUSIBLE_EVENT_ENDPOINT,
      autoCapturePageviews: false,
      outboundLinks: false,
      fileDownloads: false,
      formSubmissions: false,
    });
    expect(typeof win.plausible?.o?.transformRequest).toBe('function');

    const initSpy = vi.fn<(opts?: PlausibleInitOptions) => void>();
    if (win.plausible) {
      win.plausible.init = initSpy;
    }

    client.initQueue();
    expect(initSpy).not.toHaveBeenCalled();

    expect(client.trackPageview('/')).toBe(true);
    expect(win.plausible?.q).toEqual([['pageview', { url: 'https://studytree.org/' }]]);
  });

  it('calls plausible.init once on an existing plausible spy across repeated calls', () => {
    const { plausible, callSpy, initSpy } = createPlausibleSpy();
    const win = createMockWindow({ plausible });
    const client = new StudyTreeAnalytics(() => win);
    client.configure({ pathname: '/learn', accountAllowed: true });

    client.initQueue();
    client.initQueue();
    client.trackPageview('/learn');
    client.track('Theme Changed', { theme: 'dark' });

    expect(initSpy).toHaveBeenCalledTimes(1);
    expect(initSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: PLAUSIBLE_EVENT_ENDPOINT,
        autoCapturePageviews: false,
        outboundLinks: false,
        fileDownloads: false,
        formSubmissions: false,
        transformRequest: expect.any(Function),
      }),
    );
    expect(callSpy).toHaveBeenCalledTimes(2);
  });

  it('drops Plausible beacons via transformRequest on blocked routes or accounts and sanitizes URLs on allowed routes', () => {
    const { plausible, initSpy } = createPlausibleSpy();
    const win = createMockWindow({
      origin: 'https://studytree.org',
      pathname: '/learn',
      plausible,
    });
    const client = new StudyTreeAnalytics(() => win);
    client.configure({ pathname: '/learn', accountAllowed: true });
    client.initQueue();

    const initArgs = initSpy.mock.calls[0]?.[0];
    expect(typeof initArgs?.transformRequest).toBe('function');

    const sanitized = initArgs?.transformRequest?.({
      n: 'pageview',
      u: 'https://studytree.org/learn?token=secret#frag',
    });
    expect(sanitized).toEqual({
      n: 'pageview',
      u: 'https://studytree.org/learn',
      r: null,
    });

    // Same-origin referrers (especially token routes) are nulled out to prevent multi-hop leaks.
    for (const sameOriginRef of [
      'https://studytree.org/family/consent?token=SECRET_CONSENT_TOKEN',
      'https://studytree.org/reset-password?token=SECRET_RESET_TOKEN#top',
      'https://studytree.org/verify-email?token=SECRET_VERIFY_TOKEN',
      'https://studytree.org/feedback/unsubscribe?token=SECRET_UNSUB_TOKEN',
      'https://studytree.org/',
    ]) {
      expect(
        initArgs?.transformRequest?.({
          n: 'pageview',
          u: 'https://studytree.org/privacy',
          r: sameOriginRef,
        }),
        sameOriginRef,
      ).toEqual({
        n: 'pageview',
        u: 'https://studytree.org/learn',
        r: null,
      });
    }

    // External referrers with private/blocked paths or unsafe schemes are nulled out.
    for (const blockedExternalRef of [
      'https://other.example/account?session=1',
      'https://other.example/learn/math/subitizing?round=1',
      'https://other.example/reset-password?token=abc',
      'javascript:alert(1)',
      'https://user:pass@external.example/search?q=1',
      'not-a-valid-url',
    ]) {
      expect(
        initArgs?.transformRequest?.({
          n: 'pageview',
          u: 'https://studytree.org/learn',
          r: blockedExternalRef,
        }),
        blockedExternalRef,
      ).toEqual({
        n: 'pageview',
        u: 'https://studytree.org/learn',
        r: null,
      });
    }

    // Allowed external referrers have query strings and hash fragments stripped cleanly.
    expect(
      initArgs?.transformRequest?.({
        n: 'pageview',
        u: 'https://studytree.org/learn',
        r: 'https://search.example/results?q=subitizing&token=secret#section',
      }),
    ).toEqual({
      n: 'pageview',
      u: 'https://studytree.org/learn',
      r: 'https://search.example/results',
    });

    // SPA navigation onto a Stage 1, Stage 2, or Stage 3 child- or youth-directed route immediately drops queued/engagement beacons.
    (win.location as { pathname: string }).pathname = '/learn/math/subitizing';
    expect(
      initArgs?.transformRequest?.({
        n: 'engagement',
        u: 'https://studytree.org/learn/math/subitizing',
      }),
    ).toBeNull();

    (win.location as { pathname: string }).pathname = '/learn/math/fractions-decimals-percentages';
    expect(
      initArgs?.transformRequest?.({
        n: 'engagement',
        u: 'https://studytree.org/learn/math/fractions-decimals-percentages',
      }),
    ).toBeNull();

    (win.location as { pathname: string }).pathname = '/learn/math/pre-algebra-expressions';
    expect(
      initArgs?.transformRequest?.({
        n: 'engagement',
        u: 'https://studytree.org/learn/math/pre-algebra-expressions',
      }),
    ).toBeNull();

    client.configure({ pathname: '/learn/math/subitizing', accountAllowed: true });
    expect(
      win.__stPlausibleTransformRequest?.({
        n: 'engagement',
        u: 'https://studytree.org/learn/math/subitizing',
      }),
    ).toBeNull();

    client.configure({ pathname: '/learn/math/arithmetic', accountAllowed: true });
    expect(
      win.__stPlausibleTransformRequest?.({
        n: 'engagement',
        u: 'https://studytree.org/learn/math/arithmetic',
      }),
    ).toBeNull();

    // Switching to a disallowed account drops beacons even on public routes.
    (win.location as { pathname: string }).pathname = '/';
    client.configure({ pathname: '/', accountAllowed: false });
    expect(
      win.__stPlausibleTransformRequest?.({
        n: 'pageview',
        u: 'https://studytree.org/',
      }),
    ).toBeNull();
  });

  it('strips query strings and hash fragments before dispatching pageviews on public routes', () => {
    const { plausible, callSpy } = createPlausibleSpy();
    const win = createMockWindow({ origin: 'https://studytree.org', plausible });
    const client = new StudyTreeAnalytics(() => win);
    client.configure({ pathname: '/', accountAllowed: true });

    expect(client.trackPageview('/?redirectTo=%2Fadmin&token=abc#top')).toBe(true);
    expect(client.trackPageview('/learn?redirectTo=%2Fadmin&token=abc#tracks')).toBe(true);
    expect(client.trackPageview('/press?ref=media&token=xyz#downloads')).toBe(true);

    expect(callSpy).toHaveBeenNthCalledWith(1, 'pageview', {
      url: 'https://studytree.org/',
    });
    expect(callSpy).toHaveBeenNthCalledWith(2, 'pageview', {
      url: 'https://studytree.org/learn',
    });
    expect(callSpy).toHaveBeenNthCalledWith(3, 'pageview', {
      url: 'https://studytree.org/press',
    });
  });

  it('stays a strict no-op when accountAllowed is false on any route', () => {
    const routes = ['/', '/learn', '/press', '/login', '/signup'];

    for (const pathname of routes) {
      const win = createMockWindow();
      const client = new StudyTreeAnalytics(() => win);
      client.configure({ pathname, accountAllowed: false });

      client.initQueue();
      expect(client.trackPageview(pathname)).toBe(false);
      expect(client.track('Hero Preview Started', { subject: 'math' })).toBe(false);
      expect(client.track('Math Catalog Clicked', { source: 'stage_tile', stage: '4' })).toBe(
        false,
      );
      expect(win.plausible).toBeUndefined();
    }
  });

  it('stays a strict no-op on child-directed and private routes even when accountAllowed is true', () => {
    const blockedRoutes = [
      '/learn/math/subitizing',
      '/learn/math/subitizing/round-1',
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
      '/account',
      '/account/settings',
      '/admin',
      '/admin/audit',
      '/logout',
    ];

    for (const pathname of blockedRoutes) {
      const win = createMockWindow();
      const client = new StudyTreeAnalytics(() => win);
      client.configure({ pathname, accountAllowed: true });

      client.initQueue();
      expect(client.trackPageview(pathname), pathname).toBe(false);
      expect(client.track('Hero Preview Started', { subject: 'math' }), pathname).toBe(false);
      expect(
        client.track('Math Catalog Clicked', { source: 'catalog_cta', stage: 'all' }),
        pathname,
      ).toBe(false);
      expect(win.plausible, pathname).toBeUndefined();
    }

    // Stage 4 to 6 course overviews remain eligible for guests and verified adults.
    const { plausible, callSpy } = createPlausibleSpy();
    const adultWin = createMockWindow({ pathname: '/learn/math/algebra-i', plausible });
    const adultClient = new StudyTreeAnalytics(() => adultWin);
    adultClient.configure({ pathname: '/learn/math/algebra-i', accountAllowed: true });
    adultClient.initQueue();
    expect(adultClient.trackPageview('/learn/math/algebra-i')).toBe(true);
    expect(callSpy).toHaveBeenCalledWith('pageview', {
      url: 'https://studytree.org/learn/math/algebra-i',
    });
  });

  it('stays a strict no-op under SSR and before configure is called', () => {
    const ssrClient = new StudyTreeAnalytics(() => undefined);
    ssrClient.configure({ pathname: '/', accountAllowed: true });

    expect(() => ssrClient.initQueue()).not.toThrow();
    expect(ssrClient.trackPageview('/')).toBe(false);
    expect(ssrClient.track('Hero Preview Started', { subject: 'math' })).toBe(false);

    const unconfiguredWin = createMockWindow();
    const unconfiguredClient = new StudyTreeAnalytics(() => unconfiguredWin);
    expect(unconfiguredClient.trackPageview()).toBe(false);
    expect(unconfiguredClient.track('Hero Preview Started', { subject: 'math' })).toBe(false);
    expect(unconfiguredWin.plausible).toBeUndefined();
  });

  it('dispatches valid allowlisted events with exact sanitized properties', () => {
    const { plausible, callSpy } = createPlausibleSpy();
    const win = createMockWindow({ plausible });
    const client = new StudyTreeAnalytics(() => win);
    client.configure({ pathname: '/', accountAllowed: true });

    expect(client.track('Hero Preview Started', { subject: 'math' })).toBe(true);
    expect(client.track('Lesson Launched', { lesson: 'subitizing', source: 'landing' })).toBe(true);
    expect(client.track('Press Kit Downloaded', { asset: 'master_zip' })).toBe(true);
    expect(client.track('Signup Completed', { role_group: 'parent_instructor' })).toBe(true);
    expect(client.track('Easter Egg Triggered', { variant: 'senior' })).toBe(true);
    expect(client.track('Outbound Link Click', { target: 'github_repo' })).toBe(true);

    client.configure({ pathname: '/learn', accountAllowed: true });
    expect(client.track('Math Catalog Clicked', { source: 'stage_tile', stage: '4' })).toBe(true);
    expect(client.track('Math Catalog Clicked', { source: 'catalog_cta', stage: 'all' })).toBe(
      true,
    );

    expect(callSpy).toHaveBeenCalledTimes(8);
    expect(callSpy).toHaveBeenNthCalledWith(1, 'Hero Preview Started', {
      props: { subject: 'math' },
    });
    expect(callSpy).toHaveBeenNthCalledWith(2, 'Lesson Launched', {
      props: { lesson: 'subitizing', source: 'landing' },
    });
    expect(callSpy).toHaveBeenNthCalledWith(3, 'Press Kit Downloaded', {
      props: { asset: 'master_zip' },
    });
    expect(callSpy).toHaveBeenNthCalledWith(4, 'Signup Completed', {
      props: { role_group: 'parent_instructor' },
    });
    expect(callSpy).toHaveBeenNthCalledWith(5, 'Easter Egg Triggered', {
      props: { variant: 'senior' },
    });
    expect(callSpy).toHaveBeenNthCalledWith(6, 'Outbound Link Click', {
      props: { target: 'github_repo' },
    });
    expect(callSpy).toHaveBeenNthCalledWith(7, 'Math Catalog Clicked', {
      props: { source: 'stage_tile', stage: '4' },
    });
    expect(callSpy).toHaveBeenNthCalledWith(8, 'Math Catalog Clicked', {
      props: { source: 'catalog_cta', stage: 'all' },
    });
  });

  it('rejects unknown event names and payloads with extra PII or out-of-domain values', () => {
    const { plausible, callSpy } = createPlausibleSpy();
    const win = createMockWindow({ plausible });
    const client = new StudyTreeAnalytics(() => win);
    client.configure({ pathname: '/', accountAllowed: true });

    expect(client.track('Unknown Event' as AnalyticsEventName, { subject: 'math' } as never)).toBe(
      false,
    );
    expect(
      client.track('Hero Preview Started', {
        subject: 'math',
        email: 'adult@example.com',
      } as never),
    ).toBe(false);
    expect(
      client.track('Signup Completed', { role_group: 'learner', ageBand: '18_plus' } as never),
    ).toBe(false);
    expect(
      client.track('Lesson Launched', {
        lesson: 'subitizing',
        source: 'landing',
        userId: 'usr_123',
      } as never),
    ).toBe(false);
    expect(client.track('Theme Changed', { theme: 'solarized' } as never)).toBe(false);
    expect(
      client.track('Math Catalog Clicked', {
        source: 'popular_chip',
        stage: '4',
      } as never),
    ).toBe(false);
    expect(
      client.track('Math Catalog Clicked', {
        source: 'stage_tile',
        stage: '4',
        course: 'algebra-i',
      } as never),
    ).toBe(false);

    expect(callSpy).not.toHaveBeenCalled();
  });

  it('swallows runtime errors thrown by window.plausible or getWindow without throwing', () => {
    const throwingPlausible: PlausibleFn = () => {
      throw new Error('Blocked by content blocker');
    };
    throwingPlausible.init = () => {
      throw new Error('Init blocked');
    };
    const win = createMockWindow({ plausible: throwingPlausible });
    const client = new StudyTreeAnalytics(() => win);
    client.configure({ pathname: '/', accountAllowed: true });

    expect(() => client.initQueue()).not.toThrow();
    expect(() => client.trackPageview('/')).not.toThrow();
    expect(client.trackPageview('/')).toBe(false);
    expect(() => client.track('Hero Preview Started', { subject: 'math' })).not.toThrow();
    expect(client.track('Hero Preview Started', { subject: 'math' })).toBe(false);

    const brokenWindowClient = new StudyTreeAnalytics(() => {
      throw new Error('Window getter failed');
    });
    brokenWindowClient.configure({ pathname: '/', accountAllowed: true });
    expect(() => brokenWindowClient.initQueue()).not.toThrow();
    expect(brokenWindowClient.trackPageview('/')).toBe(false);
    expect(brokenWindowClient.track('Hero Preview Started', { subject: 'math' })).toBe(false);
  });
});
