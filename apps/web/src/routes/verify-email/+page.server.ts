import { fail } from '@sveltejs/kit';
import { auth } from '#lib/server/auth/index.ts';
import { parseAuthActionToken } from '#lib/server/auth/form-validation.ts';
import type { Actions, PageServerLoad } from './$types';

const INVALID_VERIFICATION_LINK_MESSAGE =
  'This verification link is invalid or has expired. Sign in and request a new link from your account page.';

const SENSITIVE_RESPONSE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'no-referrer',
};

export interface VerifyEmailDeps {
  readonly verifyEmail: (input: { token: string; headers: Headers }) => Promise<unknown>;
}

const defaultVerifyEmailDeps: VerifyEmailDeps = {
  verifyEmail: ({ token, headers }) =>
    auth.api.verifyEmail({
      query: { token },
      headers,
    }),
};

export interface VerifyEmailPageData {
  readonly hasToken: boolean;
  readonly token: string;
  readonly alreadyVerified: boolean;
}

export function _createVerifyEmailLoad() {
  return ({
    locals,
    url,
    setHeaders,
  }: {
    locals: App.Locals;
    url: URL;
    setHeaders: (headers: Record<string, string>) => void;
  }): VerifyEmailPageData => {
    setHeaders(SENSITIVE_RESPONSE_HEADERS);
    const token = parseAuthActionToken(url.searchParams.get('token')) ?? '';
    return {
      hasToken: token.length > 0,
      token,
      alreadyVerified: Boolean(locals.user?.emailVerified),
    };
  };
}

export function _createVerifyEmailAction(deps: VerifyEmailDeps = defaultVerifyEmailDeps) {
  return async ({
    request,
    setHeaders,
  }: {
    request: Request;
    setHeaders?: (headers: Record<string, string>) => void;
  }) => {
    setHeaders?.(SENSITIVE_RESPONSE_HEADERS);
    const formData = await request.formData();
    const token = parseAuthActionToken(formData.get('token'));

    if (!token) {
      return fail(400, {
        verifyError: INVALID_VERIFICATION_LINK_MESSAGE,
      });
    }

    try {
      await deps.verifyEmail({ token, headers: request.headers });
    } catch {
      return fail(400, {
        verifyError: INVALID_VERIFICATION_LINK_MESSAGE,
      });
    }

    return {
      verified: true,
    };
  };
}

export const load: PageServerLoad = _createVerifyEmailLoad();

export const actions: Actions = {
  default: _createVerifyEmailAction(),
};
