import type { Cookies } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { _SESSION_COOKIE_NAMES, _createLogoutAction, load as logoutLoad } from './+page.server.ts';

function makeCookies(initial: Record<string, string> = {}) {
  const store = new Map<string, string>(Object.entries(initial));
  const deleteCalls: Array<{ name: string; opts: unknown }> = [];
  const cookies = {
    delete: (name: string, opts?: unknown) => {
      store.delete(name);
      deleteCalls.push({ name, opts });
    },
  } as unknown as Partial<Pick<Cookies, 'delete'>>;
  return { cookies, store, deleteCalls };
}

async function catchRedirect(fn: () => Promise<unknown> | unknown): Promise<{
  status?: number;
  location?: string;
}> {
  try {
    await fn();
    return {};
  } catch (thrown) {
    return thrown as { status?: number; location?: string };
  }
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('/logout route cookie clearing and fail-safe sign-out', () => {
  it('redirects GET /logout without mutating session state', async () => {
    const res = await catchRedirect(() => logoutLoad({} as never));
    expect(res).toEqual({ status: 303, location: '/' });
  });

  it('clears both session cookies and st_active_profile on normal POST logout', async () => {
    const signOut = vi.fn(async () => undefined);
    const action = _createLogoutAction({ signOut });
    const jar = makeCookies({
      'better-auth.session_token': 'tok_http',
      '__Secure-better-auth.session_token': 'tok_https',
      [ACTIVE_PROFILE_COOKIE]: 'child_cookie',
    });

    const res = await catchRedirect(() =>
      action({
        request: new Request('https://studytree.org/logout', { method: 'POST' }),
        cookies: jar.cookies,
      }),
    );

    expect(signOut).toHaveBeenCalledTimes(1);
    expect(res).toEqual({ status: 303, location: '/' });
    for (const name of _SESSION_COOKIE_NAMES) {
      expect(jar.store.has(name)).toBe(false);
    }
    expect(jar.store.has(ACTIVE_PROFILE_COOKIE)).toBe(false);
    expect(jar.deleteCalls).toEqual(
      expect.arrayContaining([
        { name: 'better-auth.session_token', opts: { path: '/' } },
        { name: '__Secure-better-auth.session_token', opts: { path: '/' } },
        { name: ACTIVE_PROFILE_COOKIE, opts: { path: '/' } },
      ]),
    );
  });

  it('clears both session cookies and st_active_profile with a sanitized warning when signOut throws', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const action = _createLogoutAction({
      signOut: async () => {
        const err = new Error('DB outage for victim@example.com secret-session-token-xyz');
        (err as Error & { code?: string }).code = 'SQLITE_BUSY';
        throw err;
      },
    });
    const jar = makeCookies({
      'better-auth.session_token': 'tok_http',
      '__Secure-better-auth.session_token': 'tok_https',
      [ACTIVE_PROFILE_COOKIE]: 'child_cookie',
    });

    const res = await catchRedirect(() =>
      action({
        request: new Request('https://studytree.org/logout', { method: 'POST' }),
        cookies: jar.cookies,
      }),
    );

    expect(res).toEqual({ status: 303, location: '/' });
    for (const name of _SESSION_COOKIE_NAMES) {
      expect(jar.store.has(name)).toBe(false);
    }
    expect(jar.store.has(ACTIVE_PROFILE_COOKIE)).toBe(false);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(warnSpy.mock.calls);
    expect(logged).toContain('SQLITE_BUSY');
    expect(logged).not.toContain('victim@example.com');
    expect(logged).not.toContain('secret-session-token-xyz');
  });
});
