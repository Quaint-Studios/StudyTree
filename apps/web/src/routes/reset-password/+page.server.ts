import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { auth } from '#lib/server/auth/index.ts';
import { parseAuthActionToken, parseResetPasswordForm } from '#lib/server/auth/form-validation.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  extractClientRateLimitSubject,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

const INVALID_RESET_LINK_MESSAGE =
  'This password reset link is invalid or has expired. Request a new link below.';

const RESET_PASSWORD_ROUTE_PATH = '/reset-password';
export const _RESET_PASSWORD_TOKEN_COOKIE = 'st_reset_password_token';
const TOKEN_COOKIE_MAX_AGE_SECONDS = 600;

const SENSITIVE_RESPONSE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'same-origin',
};

type OptionalTokenCookies = Partial<Pick<Cookies, 'get' | 'set' | 'delete'>>;

function buildTokenCookieOptions(url: URL) {
  return {
    path: RESET_PASSWORD_ROUTE_PATH,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: url.protocol === 'https:',
    maxAge: TOKEN_COOKIE_MAX_AGE_SECONDS,
  };
}

export interface ResetPasswordDeps {
  readonly controlDb?: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly resetPassword: (input: {
    token: string;
    newPassword: string;
    headers: Headers;
  }) => Promise<unknown>;
}

const defaultResetPasswordDeps: ResetPasswordDeps = {
  controlDb,
  resetPassword: ({ token, newPassword, headers }) =>
    auth.api.resetPassword({
      body: { token, newPassword },
      headers,
    }),
};

export interface ResetPasswordPageData {
  readonly hasToken: boolean;
  readonly token: string;
}

export function _createResetPasswordLoad() {
  return ({
    url,
    cookies,
    setHeaders,
  }: {
    url: URL;
    cookies?: OptionalTokenCookies;
    setHeaders: (headers: Record<string, string>) => void;
  }): ResetPasswordPageData => {
    setHeaders(SENSITIVE_RESPONSE_HEADERS);

    if (url.searchParams.has('token')) {
      const queryToken = parseAuthActionToken(url.searchParams.get('token'));
      if (queryToken) {
        cookies?.set?.(_RESET_PASSWORD_TOKEN_COOKIE, queryToken, buildTokenCookieOptions(url));
      } else {
        cookies?.delete?.(_RESET_PASSWORD_TOKEN_COOKIE, { path: RESET_PASSWORD_ROUTE_PATH });
      }
      redirect(303, RESET_PASSWORD_ROUTE_PATH);
    }

    const rawCookieToken = cookies?.get?.(_RESET_PASSWORD_TOKEN_COOKIE);
    const cookieToken = parseAuthActionToken(rawCookieToken);
    if (rawCookieToken !== undefined && !cookieToken) {
      cookies?.delete?.(_RESET_PASSWORD_TOKEN_COOKIE, { path: RESET_PASSWORD_ROUTE_PATH });
    }

    return {
      hasToken: Boolean(cookieToken),
      token: '',
    };
  };
}

export function _createResetPasswordAction(deps: ResetPasswordDeps = defaultResetPasswordDeps) {
  return async ({
    request,
    cookies,
    setHeaders,
    getClientAddress,
  }: {
    request: Request;
    cookies?: OptionalTokenCookies;
    setHeaders?: (headers: Record<string, string>) => void;
    getClientAddress?: () => string;
  }) => {
    setHeaders?.(SENSITIVE_RESPONSE_HEADERS);

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const clientIp = extractClientRateLimitSubject(request, getClientAddress);
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.resetPassword,
          subject: clientIp,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[ResetPassword]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many password reset attempts. Please wait a few minutes and try again.',
      );
      const emptyErrors: Record<string, string> = {};
      return fail(rateLimitError.status, {
        formError: rateLimitError.message,
        errors: emptyErrors,
      });
    }

    const formData = await request.formData();
    const formToken = parseAuthActionToken(formData.get('token'));
    const cookieToken = parseAuthActionToken(cookies?.get?.(_RESET_PASSWORD_TOKEN_COOKIE));
    if (!formToken && cookieToken) {
      formData.set('token', cookieToken);
    }
    const parsed = parseResetPasswordForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        formError: parsed.formError,
        errors: parsed.errors,
      });
    }

    try {
      await deps.resetPassword({
        token: parsed.data.token,
        newPassword: parsed.data.password,
        headers: request.headers,
      });
    } catch {
      const emptyErrors: Record<string, string> = {};
      return fail(400, {
        formError: INVALID_RESET_LINK_MESSAGE,
        errors: emptyErrors,
      });
    }

    cookies?.delete?.(_RESET_PASSWORD_TOKEN_COOKIE, { path: RESET_PASSWORD_ROUTE_PATH });
    redirect(303, '/login?passwordReset=1');
  };
}

export const load: PageServerLoad = _createResetPasswordLoad();

export const actions: Actions = {
  default: _createResetPasswordAction(),
};
