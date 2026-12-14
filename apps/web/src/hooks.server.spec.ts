import { describe, expect, it, vi } from 'vitest';
import type { Handle } from '@sveltejs/kit/hooks';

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

import { applyBaselineSecurityHeaders, handle, isBlockedAuthApiRequest } from './hooks.server.ts';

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
      expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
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
    expect(securedHttps.headers.get('strict-transport-security')).toBe(
      'max-age=31536000; includeSubDomains',
    );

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
});
