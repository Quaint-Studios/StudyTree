import { describe, expect, it, vi } from 'vitest';
import {
  StudyTreeAnalytics,
  type AnalyticsWindow,
  type PlausibleFn,
  type PlausibleInitOptions,
  type PlausibleOptions,
} from './analytics.ts';
import type { AnalyticsEventName } from '#lib/domain/analytics/index.ts';

function createMockWindow(options?: {
  readonly origin?: string;
  readonly plausible?: PlausibleFn;
}): AnalyticsWindow {
  const win = {
    location: { origin: options?.origin ?? 'https://studytree.org' },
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
    expect(win.plausible?.o).toEqual({ autoCapturePageviews: false });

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
    expect(initSpy).toHaveBeenCalledWith({ autoCapturePageviews: false });
    expect(callSpy).toHaveBeenCalledTimes(2);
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
      expect(win.plausible).toBeUndefined();
    }
  });

  it('stays a strict no-op on child-directed and private routes even when accountAllowed is true', () => {
    const blockedRoutes = [
      '/learn/math/subitizing',
      '/learn/math/subitizing/round-1',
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
      expect(client.trackPageview(pathname)).toBe(false);
      expect(client.track('Hero Preview Started', { subject: 'math' })).toBe(false);
      expect(win.plausible).toBeUndefined();
    }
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

    expect(callSpy).toHaveBeenCalledTimes(6);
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
