import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Handle } from '@sveltejs/kit/hooks';
import type { Session, User } from 'better-auth';
import { DEFAULT_FAMILY_SETTINGS } from '#lib/domain/family/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import * as profileModule from '#lib/server/auth/profile.ts';
import * as rolesModule from '#lib/server/auth/roles.ts';
import { tenantDbRouter, type TenantDb } from '#lib/server/db/tenant/router.ts';
import * as familySessionModule from '#lib/server/family/session.ts';
import * as familyStoreModule from '#lib/server/family/store.ts';

vi.mock('@sveltejs/kit/hooks', () => ({
  sequence:
    (...handlers: Handle[]): Handle =>
    ({ event, resolve }) => {
      const dispatch = (index: number, currentEvent: typeof event): ReturnType<Handle> => {
        const handler = handlers[index];
        if (!handler) {
          return resolve(currentEvent);
        }
        return handler({
          event: currentEvent,
          resolve: async (nextEvent) => dispatch(index + 1, nextEvent),
        });
      };
      return dispatch(0, event);
    },
}));

import {
  applyBaselineSecurityHeaders,
  handle,
  isBlockedAuthApiRequest,
  isNonProductionPreviewHost,
  resolveBaseLocaleRedirectLocation,
  resolveReferrerPolicy,
} from './hooks.server.ts';

describe('resolveBaseLocaleRedirectLocation and /en 308 canonical redirects', () => {
  it('resolves canonical root-relative locations for /en and /en/* while preserving query strings', () => {
    const cases: readonly [string, string][] = [
      ['https://studytree.org/en', '/'],
      ['https://studytree.org/en/', '/'],
      ['https://studytree.org/EN', '/'],
      ['https://studytree.org/En/', '/'],
      ['https://studytree.org/en/learn/math?stage=4', '/learn/math?stage=4'],
      ['https://studytree.org/EN/privacy', '/privacy'],
      [
        'https://studytree.org/en/learn/math/subitizing?mode=steady',
        '/learn/math/subitizing?mode=steady',
      ],
    ];

    for (const [rawUrl, expected] of cases) {
      expect(resolveBaseLocaleRedirectLocation(new URL(rawUrl)), rawUrl).toBe(expected);
    }
  });

  it('ignores non-locale sibling paths starting with /en', () => {
    for (const rawUrl of [
      'https://studytree.org/',
      'https://studytree.org/english',
      'https://studytree.org/english/reading',
      'https://studytree.org/enroll',
      'https://studytree.org/en-us/learn',
      'https://studytree.org/learn/math',
    ]) {
      expect(resolveBaseLocaleRedirectLocation(new URL(rawUrl)), rawUrl).toBeNull();
    }
  });

  it('prevents open redirects on repeated slashes, backslashes, and encoded slash/backslash payloads', () => {
    const collapsedSameOriginCases: readonly [string, string][] = [
      ['https://studytree.org/en//evil.example', '/evil.example'],
      ['https://studytree.org/en///evil.example', '/evil.example'],
      ['https://studytree.org/en//evil.example/path?ref=1', '/evil.example/path?ref=1'],
      ['https://studytree.org/en/\\evil.example', '/evil.example'],
    ];

    for (const [rawUrl, expected] of collapsedSameOriginCases) {
      const location = resolveBaseLocaleRedirectLocation(new URL(rawUrl));
      expect(location, rawUrl).toBe(expected);
      expect(location?.startsWith('//')).toBe(false);
      expect(new URL(location!, 'https://studytree.org').origin).toBe('https://studytree.org');
    }

    const rejectedUrlCases = [
      new URL('https://studytree.org/en/%2f%2fevil.example'),
      new URL('https://studytree.org/en/%2fevil.example'),
      new URL('https://studytree.org/en/%252f%252fevil.example'),
      new URL('https://studytree.org/en/%5cevil.example'),
      new URL('https://studytree.org/en/%255cevil.example'),
      new URL('https://studytree.org/en/%E0%A4%A'),
      { pathname: '/en/\\evil.example', search: '' } as unknown as URL,
      { pathname: '/en/path\r\nX-Injected: 1', search: '' } as unknown as URL,
    ];

    for (const candidate of rejectedUrlCases) {
      expect(resolveBaseLocaleRedirectLocation(candidate), candidate.pathname).toBeNull();
    }
  });

  it('returns HTTP 308 with baseline security headers and route-appropriate Referrer-Policy from handle', async () => {
    const cases: readonly {
      readonly url: string;
      readonly expectedLocation: string;
      readonly expectedReferrerPolicy: 'same-origin' | 'strict-origin-when-cross-origin';
    }[] = [
      {
        url: 'https://studytree.org/en',
        expectedLocation: '/',
        expectedReferrerPolicy: 'strict-origin-when-cross-origin',
      },
      {
        url: 'https://studytree.org/en/learn/math?stage=4',
        expectedLocation: '/learn/math?stage=4',
        expectedReferrerPolicy: 'strict-origin-when-cross-origin',
      },
      {
        url: 'https://studytree.org/EN/privacy',
        expectedLocation: '/privacy',
        expectedReferrerPolicy: 'strict-origin-when-cross-origin',
      },
      {
        url: 'https://studytree.org/en/learn/math/subitizing',
        expectedLocation: '/learn/math/subitizing',
        expectedReferrerPolicy: 'same-origin',
      },
      {
        url: 'https://studytree.org/en/learn/math/arithmetic',
        expectedLocation: '/learn/math/arithmetic',
        expectedReferrerPolicy: 'same-origin',
      },
      {
        url: 'https://studytree.org/en/learn/math/pre-algebra-expressions',
        expectedLocation: '/learn/math/pre-algebra-expressions',
        expectedReferrerPolicy: 'same-origin',
      },
    ];

    for (const testCase of cases) {
      const request = new Request(testCase.url, { method: 'GET' });
      const resolve = vi.fn(async () => new Response('should-not-resolve', { status: 200 }));
      const event = {
        request,
        url: new URL(request.url),
        locals: { roles: [] },
      } as unknown as Parameters<typeof handle>[0]['event'];

      const response = await handle({ event, resolve });

      expect(response.status, testCase.url).toBe(308);
      expect(response.headers.get('location'), testCase.url).toBe(testCase.expectedLocation);
      expect(response.headers.get('x-content-type-options'), testCase.url).toBe('nosniff');
      expect(response.headers.get('x-frame-options'), testCase.url).toBe('DENY');
      expect(response.headers.get('referrer-policy'), testCase.url).toBe(
        testCase.expectedReferrerPolicy,
      );
      expect(response.headers.get('strict-transport-security'), testCase.url).toBe(
        'max-age=31536000; includeSubDomains',
      );
      expect(resolve).not.toHaveBeenCalled();
    }
  });
});

describe('isBlockedAuthApiRequest path and method lockdown', () => {
  it('blocks direct HTTP mutations, reads, case variants, slashes, traversal, and percent-encoding on /api/auth', () => {
    const blockedCases: readonly [string, string][] = [
      ['/api/auth', 'GET'],
      ['/api/auth', 'POST'],
      ['/api/auth/', 'POST'],
      ['/api/auth/sign-up/email', 'POST'],
      ['/api/auth/sign-up/email/', 'POST'],
      ['/API/AUTH/SIGN-UP/EMAIL', 'POST'],
      ['/api/auth//sign-up/email', 'POST'],
      ['/api/auth/%73ign-up/email', 'POST'],
      ['/api/auth/foo/../sign-up/email', 'POST'],
      ['/foo/../api/auth/sign-up/email', 'POST'],
      ['/api/auth/update-user', 'POST'],
      ['/api/auth/session', 'PUT'],
      ['/api/auth/user', 'PATCH'],
      ['/api/auth/session', 'DELETE'],
      ['/api/auth/get-session', 'GET'],
      ['/api/auth/list-sessions', 'GET'],
      ['/api/auth/list-accounts', 'GET'],
      ['/api/auth/account-info', 'GET'],
      ['/api/auth/callback/google', 'GET'],
      ['/api/auth/reset-password/opaque-token', 'GET'],
      ['/api/auth/ok', 'GET'],
      ['/api/auth/error', 'GET'],
      ['/api/auth/get-session', 'HEAD'],
      ['/api/auth/sign-up/email', 'OPTIONS'],
      ['/api\\auth\\sign-up/email', 'POST'],
      ['/%61pi/auth/sign-up/email', 'POST'],
      ['/%2561pi/auth/sign-up/email', 'POST'],
      ['/api/auth%2Fsign-up%2Femail', 'POST'],
      ['/api/auth/sign-up/email?redirectTo=/learn#top', 'POST'],
    ];

    for (const [pathname, method] of blockedCases) {
      expect(isBlockedAuthApiRequest(pathname, method), `${method} ${pathname}`).toBe(true);
    }
  });

  it('never throws or fails open on malformed or mixed percent-encoding sequences', () => {
    expect(isBlockedAuthApiRequest('/api/auth/sign-up/email%E0%A4%A', 'POST')).toBe(true);
    expect(isBlockedAuthApiRequest('/%61pi/auth/sign-up/email%E0%A4%A', 'POST')).toBe(true);
    expect(isBlockedAuthApiRequest('/%61pi%2Fauth/sign-up%E0%A4%A', 'POST')).toBe(true);
    expect(isBlockedAuthApiRequest('/%61%E0%A4%Api/auth/update-user', 'POST')).toBe(false);
    expect(isBlockedAuthApiRequest('/%E0%A4%A', 'GET')).toBe(false);
    expect(isBlockedAuthApiRequest('/learn/%E0%A4%A', 'GET')).toBe(false);
  });

  it('allows normal application routes and sibling /api paths outside /api/auth', () => {
    const allowedCases: readonly [string, string][] = [
      ['/', 'GET'],
      ['/signup', 'POST'],
      ['/login', 'POST'],
      ['/logout', 'POST'],
      ['/account', 'POST'],
      ['/learn', 'GET'],
      ['/learn/math/subitizing', 'GET'],
      ['/api/authentication', 'POST'],
      ['/api/auth2/status', 'GET'],
      ['/api/health', 'GET'],
    ];

    for (const [pathname, method] of allowedCases) {
      expect(isBlockedAuthApiRequest(pathname, method), `${method} ${pathname}`).toBe(false);
    }
  });

  it('returns 403 JSON with Cache-Control no-store from the SvelteKit handle hook for blocked /api/auth requests', async () => {
    const blockedRequests = [
      new Request('https://studytree.org/api/auth/sign-up/email', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'Bypass Kid',
          email: 'bypass@example.com',
          password: 'password-1234',
        }),
      }),
      new Request('https://studytree.org/api/auth/get-session', {
        method: 'GET',
      }),
      new Request('https://studytree.org/%61pi/auth/update-user%E0%A4%A', {
        method: 'POST',
      }),
    ];

    for (const request of blockedRequests) {
      const resolve = vi.fn(async () => new Response('should-not-resolve', { status: 200 }));
      const event = {
        request,
        url: new URL(request.url),
        locals: { roles: [] },
      } as unknown as Parameters<typeof handle>[0]['event'];

      const response = await handle({ event, resolve });

      expect(response.status).toBe(403);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
      expect(response.headers.get('x-frame-options')).toBe('DENY');
      expect(response.headers.get('permissions-policy')).toBe(
        'camera=(), microphone=(), geolocation=()',
      );
      expect(response.headers.get('referrer-policy')).toBe('same-origin');
      expect(response.headers.get('content-security-policy')).toBe(
        "default-src 'none'; frame-ancestors 'none'",
      );
      expect(response.headers.get('strict-transport-security')).toBe(
        'max-age=31536000; includeSubDomains',
      );
      expect(await response.json()).toEqual({ error: 'Forbidden' });
      expect(resolve).not.toHaveBeenCalled();
    }
  });
});

describe('applyBaselineSecurityHeaders global response hardening', () => {
  it('applies baseline headers and HSTS on https without overwriting stricter route headers', () => {
    const base = new Response('ok', { status: 200 });
    const securedHttps = applyBaselineSecurityHeaders(base, 'https:');

    expect(securedHttps.headers.get('x-content-type-options')).toBe('nosniff');
    expect(securedHttps.headers.get('x-frame-options')).toBe('DENY');
    expect(securedHttps.headers.get('permissions-policy')).toBe(
      'camera=(), microphone=(), geolocation=()',
    );
    expect(securedHttps.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(securedHttps.headers.get('content-security-policy')).toBe(
      "default-src 'none'; frame-ancestors 'none'",
    );
    expect(securedHttps.headers.get('strict-transport-security')).toBe(
      'max-age=31536000; includeSubDomains',
    );

    const htmlResponse = new Response('<!doctype html><html></html>', {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
    const securedHtml = applyBaselineSecurityHeaders(htmlResponse, 'https:', '/');
    expect(securedHtml.headers.get('content-security-policy')).toBeNull();

    const customCspJson = Response.json(
      { ok: true },
      { headers: { 'Content-Security-Policy': "default-src 'self'" } },
    );
    const preservedCustomCsp = applyBaselineSecurityHeaders(customCspJson, 'https:', '/api/status');
    expect(preservedCustomCsp.headers.get('content-security-policy')).toBe("default-src 'self'");

    const tokenRouteResponse = new Response('token-page', {
      status: 200,
      headers: {
        'Cache-Control': 'no-store',
        'Referrer-Policy': 'no-referrer',
      },
    });
    const preserved = applyBaselineSecurityHeaders(tokenRouteResponse, 'https:');
    expect(preserved.headers.get('referrer-policy')).toBe('no-referrer');
    expect(preserved.headers.get('cache-control')).toBe('no-store');
    expect(preserved.headers.get('x-content-type-options')).toBe('nosniff');
    expect(preserved.headers.get('x-frame-options')).toBe('DENY');
    expect(preserved.headers.get('strict-transport-security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
  });

  it('omits HSTS on non-HTTPS origins and clones responses with immutable headers safely', async () => {
    const httpResponse = applyBaselineSecurityHeaders(
      new Response('local', { status: 200 }),
      'http:',
    );
    expect(httpResponse.headers.get('x-content-type-options')).toBe('nosniff');
    expect(httpResponse.headers.get('x-frame-options')).toBe('DENY');
    expect(httpResponse.headers.get('permissions-policy')).toBe(
      'camera=(), microphone=(), geolocation=()',
    );
    expect(httpResponse.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(httpResponse.headers.get('strict-transport-security')).toBeNull();

    const immutableResponse = Response.redirect('https://studytree.org/learn', 303);
    const cloned = applyBaselineSecurityHeaders(immutableResponse, 'https:');
    expect(cloned.status).toBe(303);
    expect(cloned.headers.get('location')).toBe('https://studytree.org/learn');
    expect(cloned.headers.get('x-content-type-options')).toBe('nosniff');
    expect(cloned.headers.get('x-frame-options')).toBe('DENY');
    expect(cloned.headers.get('strict-transport-security')).toBe(
      'max-age=31536000; includeSubDomains',
    );
  });

  it('keeps strict-origin-when-cross-origin on public adult pages and tightens child, practice, auth, and private routes to same-origin', () => {
    for (const publicPath of [
      '/',
      '/learn',
      '/learn/math',
      '/learn/math/algebra-i',
      '/learn/math/euclidean-geometry',
      '/learn/math/linear-algebra',
      '/learn/math/measure-theory',
      '/press',
      '/privacy',
      '/terms',
    ]) {
      expect(resolveReferrerPolicy(publicPath), publicPath).toBe('strict-origin-when-cross-origin');
      const res = applyBaselineSecurityHeaders(new Response('ok'), 'https:', publicPath);
      expect(res.headers.get('referrer-policy'), publicPath).toBe(
        'strict-origin-when-cross-origin',
      );
    }

    for (const privateOrChildPath of [
      '/learn/math/subitizing',
      '/learn/math/subitizing/flash-and-five-frames',
      '/learn/math/subitizing/flash-and-five-frames/practice',
      '/learn/math/number-sense-place-value',
      '/learn/math/arithmetic',
      '/learn/math/arithmetic/addition-strategies',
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
      '/learn/math/algebra-i/unit-1/practice',
      '/learn/math/placement',
      '/learn/progress',
      '/learn/progress/claim',
      '/login',
      '/signup',
      '/try',
      '/%2e/try',
      '/%2574ry',
      '/account',
      '/%2e/account',
      '/%2561ccount',
      '/learn/../account',
      '/family',
      '/family/consent',
      '/feedback',
      '/admin',
      '/api/auth/get-session',
    ]) {
      expect(resolveReferrerPolicy(privateOrChildPath), privateOrChildPath).toBe('same-origin');
      const res = applyBaselineSecurityHeaders(new Response('ok'), 'https:', privateOrChildPath);
      expect(res.headers.get('referrer-policy'), privateOrChildPath).toBe('same-origin');
    }
  });
});

describe('hooks.server per-request tenant DB cache isolation and cleanup', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function makeHandleEvent(url = 'https://studytree.org/learn') {
    const request = new Request(url, { method: 'GET' });
    return {
      request,
      url: new URL(request.url),
      locals: { roles: [] } as App.Locals,
    } as unknown as Parameters<typeof handle>[0]['event'];
  }

  it('attaches fresh per-request getTenantDb and evictTenantDb isolated across concurrent and sequential requests', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);

    let callSeq = 0;
    const getTenantSpy = vi
      .spyOn(tenantDbRouter, 'getOrProvisionTenantDb')
      .mockImplementation(async (userId: string) => {
        callSeq += 1;
        return { userId, callSeq } as unknown as TenantDb;
      });

    let enteredCount = 0;
    let releaseAllRequests: (() => void) | undefined;
    const allEntered = new Promise<void>((resolve) => {
      releaseAllRequests = resolve;
    });
    let releaseBarrier: (() => void) | undefined;
    const barrier = new Promise<void>((resolve) => {
      releaseBarrier = resolve;
    });

    const markEntered = () => {
      enteredCount += 1;
      if (enteredCount === 3) {
        releaseAllRequests?.();
      }
    };

    const capturedGetFns: Array<App.Locals['getTenantDb']> = [];
    const capturedEvictFns: Array<App.Locals['evictTenantDb']> = [];
    const observedDbs: Record<string, TenantDb | undefined> = {};

    const eventA = makeHandleEvent('https://studytree.org/learn');
    const eventB = makeHandleEvent('https://studytree.org/account');
    const eventC = makeHandleEvent('https://studytree.org/family');

    const reqA = handle({
      event: eventA,
      resolve: async (currentEvent) => {
        capturedGetFns.push(currentEvent.locals.getTenantDb);
        capturedEvictFns.push(currentEvent.locals.evictTenantDb);
        const [first, concurrent] = await Promise.all([
          currentEvent.locals.getTenantDb!('usr_alpha'),
          currentEvent.locals.getTenantDb!('usr_alpha'),
        ]);
        const sequential = await currentEvent.locals.getTenantDb!('usr_alpha');
        expect(first).toBe(concurrent);
        expect(first).toBe(sequential);
        observedDbs.aBeforeEvict = first;

        markEntered();
        await barrier;

        currentEvent.locals.evictTenantDb!('usr_alpha');
        const afterEvict = await currentEvent.locals.getTenantDb!('usr_alpha');
        expect(afterEvict).not.toBe(first);
        observedDbs.aAfterEvict = afterEvict;
        return new Response('ok-a', { status: 200 });
      },
    });

    const reqB = handle({
      event: eventB,
      resolve: async (currentEvent) => {
        capturedGetFns.push(currentEvent.locals.getTenantDb);
        capturedEvictFns.push(currentEvent.locals.evictTenantDb);
        const first = await currentEvent.locals.getTenantDb!('usr_beta');
        observedDbs.bBeforeBarrier = first;

        markEntered();
        await barrier;

        const afterBarrier = await currentEvent.locals.getTenantDb!('usr_beta');
        expect(afterBarrier).toBe(first);
        return new Response('ok-b', { status: 200 });
      },
    });

    const reqC = handle({
      event: eventC,
      resolve: async (currentEvent) => {
        capturedGetFns.push(currentEvent.locals.getTenantDb);
        capturedEvictFns.push(currentEvent.locals.evictTenantDb);
        const first = await currentEvent.locals.getTenantDb!('usr_alpha');
        observedDbs.cAlpha = first;

        markEntered();
        await barrier;
        return new Response('ok-c', { status: 200 });
      },
    });

    await allEntered;
    releaseBarrier?.();
    const [resA, resB, resC] = await Promise.all([reqA, reqB, reqC]);

    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(resC.status).toBe(200);

    expect(new Set(capturedGetFns).size).toBe(3);
    expect(new Set(capturedEvictFns).size).toBe(3);
    expect(observedDbs.aBeforeEvict).not.toBe(observedDbs.bBeforeBarrier);
    expect(observedDbs.cAlpha).not.toBe(observedDbs.aBeforeEvict);
    expect(observedDbs.aAfterEvict).not.toBe(observedDbs.cAlpha);

    // Sequential follow-up request for usr_alpha receives a brand-new lookup.
    const eventD = makeHandleEvent('https://studytree.org/learn');
    let sequentialDb: TenantDb | undefined;
    const resD = await handle({
      event: eventD,
      resolve: async (currentEvent) => {
        sequentialDb = await currentEvent.locals.getTenantDb!('usr_alpha');
        return new Response('ok-d', { status: 200 });
      },
    });

    expect(resD.status).toBe(200);
    expect(sequentialDb).not.toBe(observedDbs.aAfterEvict);
    expect(sequentialDb).not.toBe(observedDbs.cAlpha);
    expect(getTenantSpy).toHaveBeenCalledTimes(5);
  });

  it('clears the per-request tenant DB cache in finally on both normal completion and thrown errors', async () => {
    vi.spyOn(auth.api, 'getSession').mockResolvedValue(null);

    let callSeq = 0;
    const getTenantSpy = vi
      .spyOn(tenantDbRouter, 'getOrProvisionTenantDb')
      .mockImplementation(async (userId: string) => {
        callSeq += 1;
        return { userId, callSeq } as unknown as TenantDb;
      });

    let leakedNormalGet: App.Locals['getTenantDb'];
    let normalDb: TenantDb | undefined;

    const normalResponse = await handle({
      event: makeHandleEvent('https://studytree.org/learn'),
      resolve: async (currentEvent) => {
        leakedNormalGet = currentEvent.locals.getTenantDb;
        normalDb = await currentEvent.locals.getTenantDb!('usr_normal');
        expect(await currentEvent.locals.getTenantDb!('usr_normal')).toBe(normalDb);
        return new Response('ok', { status: 200 });
      },
    });

    expect(normalResponse.status).toBe(200);
    expect(getTenantSpy).toHaveBeenCalledTimes(1);

    // Because finally cleared the cache, reusing the captured getter misses and re-queries.
    const afterNormalDb = await leakedNormalGet!('usr_normal');
    expect(afterNormalDb).not.toBe(normalDb);
    expect(getTenantSpy).toHaveBeenCalledTimes(2);

    let leakedThrowingGet: App.Locals['getTenantDb'];
    let throwingDb: TenantDb | undefined;

    await expect(
      handle({
        event: makeHandleEvent('https://studytree.org/learn'),
        resolve: async (currentEvent) => {
          leakedThrowingGet = currentEvent.locals.getTenantDb;
          throwingDb = await currentEvent.locals.getTenantDb!('usr_throw');
          throw new Error('Simulated route failure');
        },
      }),
    ).rejects.toThrow('Simulated route failure');

    expect(getTenantSpy).toHaveBeenCalledTimes(3);

    // Even after resolve threw, finally cleared the cache so no TenantDb handle is retained.
    const afterThrowDb = await leakedThrowingGet!('usr_throw');
    expect(afterThrowDb).not.toBe(throwingDb);
    expect(getTenantSpy).toHaveBeenCalledTimes(4);

    // Blocked /api/auth requests never attach tenant cache helpers or call the router.
    const blockedEvent = makeHandleEvent('https://studytree.org/api/auth/get-session');
    const blockedRes = await handle({
      event: blockedEvent,
      resolve: async () => new Response('blocked', { status: 200 }),
    });
    expect(blockedRes.status).toBe(403);
    expect(blockedEvent.locals.getExistingTenantDb).toBeUndefined();
    expect(blockedEvent.locals.getOrProvisionTenantDb).toBeUndefined();
    expect(blockedEvent.locals.getTenantDb).toBeUndefined();
    expect(blockedEvent.locals.evictTenantDb).toBeUndefined();
    expect(blockedEvent.locals.getUserProfile).toBeUndefined();
    expect(blockedEvent.locals.getParentalConsent).toBeUndefined();
    expect(blockedEvent.locals.getActiveLearnerContext).toBeUndefined();
    expect(blockedEvent.locals.getFamilySettings).toBeUndefined();
    expect(blockedEvent.locals.invalidateFamilyRequestCache).toBeUndefined();
    expect(getTenantSpy).toHaveBeenCalledTimes(4);
  });

  it('memoizes in-flight profile, consent, active learner, and family settings Promises, skips rejections, and honors invalidation and finally cleanup', async () => {
    const now = new Date('2026-12-20T12:00:00.000Z');
    const mockUser: User = {
      id: 'usr_memo_1',
      name: 'Memo Parent',
      email: 'memo@studytree.example',
      emailVerified: true,
      image: null,
      createdAt: now,
      updatedAt: now,
    };
    const mockSession: Session = {
      id: 'ses_memo_1',
      userId: mockUser.id,
      token: 'secret-token',
      expiresAt: new Date(now.getTime() + 3_600_000),
      createdAt: now,
      updatedAt: now,
      ipAddress: null,
      userAgent: null,
    };

    vi.spyOn(auth.api, 'getSession').mockResolvedValue({
      user: mockUser,
      session: mockSession,
    } as Awaited<ReturnType<typeof auth.api.getSession>>);
    vi.spyOn(rolesModule, 'getUserRoles').mockResolvedValue(['learner', 'parent']);

    let releaseProfileGate: (() => void) | undefined;
    const profileGate = new Promise<void>((resolve) => {
      releaseProfileGate = resolve;
    });
    let failProfileOnce = true;
    const profileSpy = vi
      .spyOn(profileModule, 'getOrRepairUserProfile')
      .mockImplementation(async (_db, _router, userId) => {
        if (failProfileOnce) {
          failProfileOnce = false;
          throw new Error('Transient profile outage');
        }
        await profileGate;
        return {
          userId,
          ageBand: '18_plus',
          learnLayout: 'compact',
          termsAcceptedAt: now,
          termsVersion: '2026-12-20',
          createdAt: now,
          updatedAt: now,
        };
      });

    let consentCalls = 0;
    let releaseConsentGate: (() => void) | undefined;
    const consentGate = new Promise<void>((resolve) => {
      releaseConsentGate = resolve;
    });
    const consentSpy = vi
      .spyOn(familyStoreModule, 'getParentalConsent')
      .mockImplementation(async () => {
        consentCalls += 1;
        if (consentCalls === 1) {
          await consentGate;
        }
        return {
          status: consentCalls >= 2 ? 'active' : 'pending',
          noticeVersion: '2026-04-v1',
          requestedAt: now.toISOString(),
          expiresAt: null,
          confirmedAt: consentCalls >= 2 ? now.toISOString() : null,
          followUpSentAt: null,
        };
      });

    const activeLearnerSpy = vi
      .spyOn(familySessionModule, 'resolveActiveLearnerContext')
      .mockImplementation(async () => ({
        context: {
          mode: 'child',
          profileId: 'chd_0123456789abcdef',
          child: {
            id: 'chd_0123456789abcdef',
            nickname: 'Sprout',
            avatarIcon: 'sprout',
            avatarColor: 'sage',
            ageBand: 'under_13',
            createdAt: now.toISOString(),
            updatedAt: now.toISOString(),
          },
        },
        shouldClearCookie: false,
      }));

    let existingCalls = 0;
    const mockTenantDb = { label: 'memo-tenant' } as unknown as TenantDb;
    const existingSpy = vi
      .spyOn(tenantDbRouter, 'getExistingTenantDb')
      .mockImplementation(async () => {
        existingCalls += 1;
        return existingCalls === 1 ? null : mockTenantDb;
      });
    const provisionSpy = vi.spyOn(tenantDbRouter, 'getOrProvisionTenantDb');

    const settingsSpy = vi
      .spyOn(familyStoreModule, 'getFamilySettings')
      .mockImplementation(async () => ({
        childExitLock: 'math_check',
        allowSiblingSwitch: true,
      }));

    const request = new Request('https://studytree.org/family', { method: 'GET' });
    const event = {
      request,
      url: new URL(request.url),
      cookies: {
        get: (name: string) =>
          name === familySessionModule.ACTIVE_PROFILE_COOKIE
            ? 'v1.chd_0123456789abcdef.sig'
            : undefined,
      },
      locals: { roles: [] } as App.Locals,
    } as unknown as Parameters<typeof handle>[0]['event'];

    let capturedGetConsent: App.Locals['getParentalConsent'];

    const res = await handle({
      event,
      resolve: async (currentEvent) => {
        capturedGetConsent = currentEvent.locals.getParentalConsent;

        // Rejected promise is never cached; concurrent retries share one in-flight call.
        await expect(currentEvent.locals.getUserProfile!()).rejects.toThrow(
          'Transient profile outage',
        );
        const p1 = currentEvent.locals.getUserProfile!();
        const p2 = currentEvent.locals.getUserProfile!();
        releaseProfileGate?.();
        const [prof1, prof2] = await Promise.all([p1, p2]);
        expect(prof1).toEqual(prof2);
        expect(prof1?.ageBand).toBe('18_plus');
        expect(profileSpy).toHaveBeenCalledTimes(2);

        // Concurrent getParentalConsent deduplicates to one call.
        const c1 = currentEvent.locals.getParentalConsent!();
        const c2 = currentEvent.locals.getParentalConsent!();
        releaseConsentGate?.();
        const [consent1, consent2] = await Promise.all([c1, c2]);
        expect(consent1).toBe(consent2);
        expect(consent1.status).toBe('pending');
        expect(consentSpy).toHaveBeenCalledTimes(1);

        // Concurrent getActiveLearnerContext deduplicates to one call.
        const [act1, act2] = await Promise.all([
          currentEvent.locals.getActiveLearnerContext!(),
          currentEvent.locals.getActiveLearnerContext!(),
        ]);
        expect(act1).toBe(act2);
        expect(activeLearnerSpy).toHaveBeenCalledTimes(1);

        // When getExistingTenantDb returns null, getFamilySettings returns defaults without provisioning.
        const [fs1, fs2] = await Promise.all([
          currentEvent.locals.getFamilySettings!(),
          currentEvent.locals.getFamilySettings!(),
        ]);
        expect(fs1).toEqual(DEFAULT_FAMILY_SETTINGS);
        expect(fs2).toEqual(DEFAULT_FAMILY_SETTINGS);
        expect(existingSpy).toHaveBeenCalledTimes(1);
        expect(provisionSpy).not.toHaveBeenCalled();
        expect(settingsSpy).not.toHaveBeenCalled();

        // invalidateFamilyRequestCache clears consent, active learner, settings, and negative tenant cache.
        currentEvent.locals.invalidateFamilyRequestCache!();

        const refreshedConsent = await currentEvent.locals.getParentalConsent!();
        expect(refreshedConsent.status).toBe('active');
        expect(consentSpy).toHaveBeenCalledTimes(2);

        await currentEvent.locals.getActiveLearnerContext!();
        expect(activeLearnerSpy).toHaveBeenCalledTimes(2);

        const refreshedSettings = await currentEvent.locals.getFamilySettings!();
        expect(refreshedSettings).toEqual({
          childExitLock: 'math_check',
          allowSiblingSwitch: true,
        });
        expect(existingSpy).toHaveBeenCalledTimes(2);
        expect(settingsSpy).toHaveBeenCalledTimes(1);
        expect(provisionSpy).not.toHaveBeenCalled();

        return new Response('ok', { status: 200 });
      },
    });

    expect(res.status).toBe(200);
    // finally block clears both the underlying Maps and event.locals references.
    expect(event.locals.getExistingTenantDb).toBeUndefined();
    expect(event.locals.getOrProvisionTenantDb).toBeUndefined();
    expect(event.locals.getTenantDb).toBeUndefined();
    expect(event.locals.getUserProfile).toBeUndefined();
    expect(event.locals.getParentalConsent).toBeUndefined();
    expect(event.locals.getActiveLearnerContext).toBeUndefined();
    expect(event.locals.getFamilySettings).toBeUndefined();
    expect(event.locals.invalidateFamilyRequestCache).toBeUndefined();

    // Even if a caller leaked a reference to getParentalConsent, the cache Map was cleared.
    await capturedGetConsent!(mockUser.id);
    expect(consentSpy).toHaveBeenCalledTimes(3);
  });
});

describe('isNonProductionPreviewHost and preview X-Robots-Tag header', () => {
  it('identifies beta.studytree.org, its subdomains, and workers.dev hosts as non-production', () => {
    for (const host of [
      'beta.studytree.org',
      'BETA.STUDYTREE.ORG.',
      'pr-42.beta.studytree.org',
      'web.studytree.workers.dev',
      'abc123-web.studytree.workers.dev',
    ]) {
      expect(isNonProductionPreviewHost(host), host).toBe(true);
    }

    for (const host of [
      '',
      'studytree.org',
      'www.studytree.org',
      'notbeta.studytree.org',
      'localhost',
      '127.0.0.1',
    ]) {
      expect(isNonProductionPreviewHost(host), host).toBe(false);
    }
  });

  it('adds X-Robots-Tag noindex, nofollow on preview hosts without overriding stricter headers', () => {
    const previewResponse = applyBaselineSecurityHeaders(
      new Response('<html>preview</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
      'https:',
      '/learn/math',
      'beta.studytree.org',
    );
    expect(previewResponse.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    const stricterResponse = applyBaselineSecurityHeaders(
      new Response('<html>unlisted</html>', {
        status: 200,
        headers: {
          'content-type': 'text/html',
          'x-robots-tag': 'noindex, nofollow, noarchive, nosnippet',
        },
      }),
      'https:',
      '/try',
      'pr-42.beta.studytree.org',
    );
    expect(stricterResponse.headers.get('x-robots-tag')).toBe(
      'noindex, nofollow, noarchive, nosnippet',
    );

    const productionResponse = applyBaselineSecurityHeaders(
      new Response('<html>prod</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      }),
      'https:',
      '/learn/math',
      'studytree.org',
    );
    expect(productionResponse.headers.get('x-robots-tag')).toBeNull();
  });
});
