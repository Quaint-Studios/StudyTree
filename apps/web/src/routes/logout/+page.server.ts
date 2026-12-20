import { redirect, type Cookies } from '@sveltejs/kit';
import { auth } from '#lib/server/auth/index.ts';
import { clearActiveProfileCookie } from '#lib/server/family/guard.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import type { Actions, PageServerLoad } from './$types';

export const _SESSION_COOKIE_NAMES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
] as const;

export interface LogoutDeps {
  readonly signOut: (headers: Headers) => Promise<unknown>;
}

const defaultLogoutDeps: LogoutDeps = {
  signOut: (headers) => auth.api.signOut({ headers }),
};

/**
 * Logout is strictly POST-only. GET requests redirect without mutating session state.
 */
export const load: PageServerLoad = () => {
  redirect(303, '/');
};

export function _createLogoutAction(deps: LogoutDeps = defaultLogoutDeps) {
  return async ({
    request,
    cookies,
  }: {
    request: Request;
    cookies?: Partial<Pick<Cookies, 'delete'>>;
  }) => {
    try {
      await deps.signOut(request.headers);
    } catch (err) {
      console.warn(
        '[Logout] Sign-out request failed; clearing session cookies locally:',
        sanitizeErrorForLog(err),
      );
    }
    for (const cookieName of _SESSION_COOKIE_NAMES) {
      cookies?.delete?.(cookieName, { path: '/' });
    }
    clearActiveProfileCookie(cookies);
    redirect(303, '/');
  };
}

export const actions: Actions = {
  default: _createLogoutAction(),
};
