import { fail, redirect } from '@sveltejs/kit';
import { resolvePostAuthRoute } from '#lib/domain/auth/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import { recordUserSignIn } from '#lib/server/auth/activity.ts';
import { parseLoginForm } from '#lib/server/auth/form-validation.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import type { Actions, PageServerLoad } from './$types';

export interface LoginDeps {
  readonly controlDb?: ControlDb;
  readonly signInEmail: (input: {
    email: string;
    password: string;
    headers: Headers;
  }) => Promise<unknown>;
  readonly recordSignIn?: (userId: string) => Promise<void>;
}

const defaultLoginDeps: LoginDeps = {
  controlDb,
  signInEmail: async ({ email, password, headers }) =>
    auth.api.signInEmail({
      body: { email, password },
      headers,
    }),
};

function extractSignedInUserId(result: unknown): string | null {
  if (typeof result !== 'object' || result === null || !('user' in result)) {
    return null;
  }
  const candidate = (result as { user?: unknown }).user;
  if (typeof candidate !== 'object' || candidate === null || !('id' in candidate)) {
    return null;
  }
  const id = (candidate as { id?: unknown }).id;
  return typeof id === 'string' && id.trim().length > 0 ? id : null;
}

export interface LoginPageData {
  readonly redirectTo: string;
  readonly passwordReset?: boolean;
}

export function _createLoginLoad() {
  return ({ locals, url }: { locals: App.Locals; url: URL }): LoginPageData => {
    const redirectTo = resolvePostAuthRoute(url.searchParams.get('redirectTo'), '/learn');
    if (locals.user && locals.session) {
      redirect(303, redirectTo);
    }
    return {
      redirectTo,
      passwordReset: url.searchParams.get('passwordReset') === '1',
    };
  };
}

export function _createLoginAction(deps: LoginDeps = defaultLoginDeps) {
  return async ({ request }: { request: Request }) => {
    const formData = await request.formData();
    const parsed = parseLoginForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        formError: parsed.formError,
        values: parsed.values,
      });
    }

    const { email, password, redirectTo } = parsed.data;

    let signInResult: unknown;
    try {
      signInResult = await deps.signInEmail({
        email,
        password,
        headers: request.headers,
      });
    } catch {
      return fail(400, {
        formError: 'Invalid email or password. Please try again.',
        values: { email, redirectTo },
      });
    }

    const signedInUserId = extractSignedInUserId(signInResult);
    if (signedInUserId) {
      try {
        if (deps.recordSignIn) {
          await deps.recordSignIn(signedInUserId);
        } else if (deps.controlDb) {
          await recordUserSignIn(deps.controlDb, signedInUserId);
        }
      } catch (err) {
        console.warn('[Login] Failed recording sign-in activity:', sanitizeErrorForLog(err));
      }
    }

    redirect(303, redirectTo);
  };
}

export const load: PageServerLoad = _createLoginLoad();

export const actions: Actions = {
  default: _createLoginAction(),
};
