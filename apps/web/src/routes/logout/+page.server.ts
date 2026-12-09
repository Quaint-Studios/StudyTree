import { redirect } from '@sveltejs/kit';
import { auth } from '#lib/server/auth/index.ts';
import type { Actions, PageServerLoad } from './$types';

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
  return async ({ request }: { request: Request }) => {
    try {
      await deps.signOut(request.headers);
    } catch {
      // Ignore sign-out errors when session is already expired or missing.
    }
    redirect(303, '/');
  };
}

export const actions: Actions = {
  default: _createLogoutAction(),
};
