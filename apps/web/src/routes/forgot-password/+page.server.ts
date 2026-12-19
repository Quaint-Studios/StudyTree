import { fail } from '@sveltejs/kit';
import { auth } from '#lib/server/auth/index.ts';
import { parseForgotPasswordForm } from '#lib/server/auth/form-validation.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  RATE_LIMIT_UNAVAILABLE_MESSAGE,
  applyRetryAfterHeader,
  evaluateRateLimit,
  extractClientRateLimitSubject,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

export const _FORGOT_PASSWORD_GENERIC_MESSAGE =
  'If an account exists for that email, we sent a password reset link.';

const SENSITIVE_RESPONSE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'same-origin',
};

export interface ForgotPasswordDeps {
  readonly controlDb?: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly requestPasswordReset: (input: { email: string; headers: Headers }) => Promise<unknown>;
}

const defaultForgotPasswordDeps: ForgotPasswordDeps = {
  controlDb,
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
    getClientAddress,
  }: {
    request: Request;
    setHeaders?: (headers: Record<string, string>) => void;
    getClientAddress?: () => string;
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

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const clientIp = extractClientRateLimitSubject(request, getClientAddress);

    const ipRateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.forgotPasswordIp,
          subject: clientIp,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[ForgotPassword]' },
    );
    if (!ipRateLimit.allowed) {
      applyRetryAfterHeader(setHeaders, ipRateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        ipRateLimit,
        'Too many requests. Please wait a few minutes and try again.',
      );
      return fail(rateLimitError.status, {
        formError: rateLimitError.message,
        email: parsed.data.email,
      });
    }

    // Per-email cooldowns silently suppress sending while returning the identical
    // neutral response so attackers cannot enumerate accounts via per-email 429s.
    // A degraded rate-limit backend fails identically for all emails and returns 503.
    const emailRateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.forgotPasswordEmailBurst,
          subject: parsed.data.email,
          now,
        },
        {
          ...RATE_LIMIT_POLICIES.forgotPasswordEmailWindow,
          subject: parsed.data.email,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[ForgotPassword]' },
    );
    if (!emailRateLimit.allowed) {
      if (emailRateLimit.degraded === true) {
        applyRetryAfterHeader(setHeaders, emailRateLimit.retryAfterSeconds);
        return fail(503, {
          formError: RATE_LIMIT_UNAVAILABLE_MESSAGE,
          email: parsed.data.email,
        });
      }
      return {
        submitted: true,
        message: _FORGOT_PASSWORD_GENERIC_MESSAGE,
      };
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
