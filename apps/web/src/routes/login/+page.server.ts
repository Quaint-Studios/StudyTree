import { fail, redirect } from '@sveltejs/kit';
import { resolvePostAuthRoute } from '#lib/domain/auth/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import { parseLoginForm } from '#lib/server/auth/form-validation.ts';
import type { Actions, PageServerLoad } from './$types';

export interface LoginDeps {
  readonly signInEmail: (input: {
    email: string;
    password: string;
    headers: Headers;
  }) => Promise<unknown>;
}

const defaultLoginDeps: LoginDeps = {
  signInEmail: async ({ email, password, headers }) =>
    auth.api.signInEmail({
      body: { email, password },
      headers,
    }),
};

export function _createLoginLoad() {
  return ({ locals, url }: { locals: App.Locals; url: URL }) => {
    const redirectTo = resolvePostAuthRoute(url.searchParams.get('redirectTo'), '/learn');
    if (locals.user && locals.session) {
      redirect(303, redirectTo);
    }
    return { redirectTo };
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

    try {
      await deps.signInEmail({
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

    redirect(303, redirectTo);
  };
}

export const load: PageServerLoad = _createLoginLoad();

export const actions: Actions = {
  default: _createLoginAction(),
};
