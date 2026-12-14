import { fail } from '@sveltejs/kit';
import { auth } from '#lib/server/auth/index.ts';
import { parseForgotPasswordForm } from '#lib/server/auth/form-validation.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import type { Actions, PageServerLoad } from './$types';

export const _FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If an account exists for that email, we sent a password reset link.';

const SENSITIVE_RESPONSE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
};

export interface ForgotPasswordDeps {
  readonly requestPasswordReset: (input: { email: string; headers: Headers }) => Promise<unknown>;
}

const defaultForgotPasswordDeps: ForgotPasswordDeps = {
  requestPasswordReset: ({ email, headers }) =>
    auth.api.requestPasswordReset({
      body: { email },
      headers,
    }),
};

export function _createForgotPasswordLoad() {
  return ({ setHeaders }: { setHeaders: (headers: Record<string, string>) => void }) => {
    setHeaders(SENSITIVE_RESPONSE_HEADERS);
    return {};
  };
}

export function _createForgotPasswordAction(deps: ForgotPasswordDeps = defaultForgotPasswordDeps) {
  return async ({
    request,
    setHeaders,
  }: {
    request: Request;
    setHeaders?: (headers: Record<string, string>) => void;
  }) => {
    setHeaders?.(SENSITIVE_RESPONSE_HEADERS);
    const formData = await request.formData();
    const parsed = parseForgotPasswordForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        emailError: parsed.emailError,
        email: parsed.email,
      });
    }

    try {
      await deps.requestPasswordReset({
        email: parsed.data.email,
        headers: request.headers,
      });
    } catch (err) {
      console.warn('[ForgotPassword] Password reset request failed:', sanitizeErrorForLog(err));
    }

    return {
      submitted: true,
      message: _FORGOT_PASSWORD_GENERIC_MESSAGE,
    };
  };
}

export const load: PageServerLoad = _createForgotPasswordLoad();

export const actions: Actions = {
  default: _createForgotPasswordAction(),
};
