import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { resolvePostAuthRoute } from '#lib/domain/auth/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import { recordUserSignIn } from '#lib/server/auth/activity.ts';
import { parseSignupForm } from '#lib/server/auth/form-validation.ts';
import { CURRENT_TERMS_VERSION, upsertUserProfileOnSignup } from '#lib/server/auth/profile.ts';
import { eraseUserAccount, grantRole } from '#lib/server/auth/roles.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  extractClientRateLimitSubject,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

const SESSION_COOKIE_NAMES = [
  'better-auth.session_token',
  '__Secure-better-auth.session_token',
] as const;

export interface SignupDeps {
  readonly controlDb: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly tenantRouter?: TenantDbRouter;
  readonly upsertUserProfile?: typeof upsertUserProfileOnSignup;
  readonly signUpEmail: (input: {
    name: string;
    email: string;
    password: string;
    headers: Headers;
  }) => Promise<{ user: { id: string } }>;
  readonly sendVerificationEmail?: (input: { email: string; headers: Headers }) => Promise<unknown>;
}

const defaultSignupDeps: SignupDeps = {
  controlDb,
  signUpEmail: async ({ name, email, password, headers }) => {
    const response = await auth.api.signUpEmail({
      body: { name, email, password },
      headers,
    });
    return { user: { id: response.user.id } };
  },
};

function isExpectedAuthClientError(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const candidate = err as { readonly statusCode?: unknown; readonly status?: unknown };
  const numericStatus =
    typeof candidate.statusCode === 'number'
      ? candidate.statusCode
      : typeof candidate.status === 'number'
        ? candidate.status
        : null;
  return numericStatus !== null && numericStatus >= 400 && numericStatus < 500;
}

export function _createSignupLoad() {
  return ({ locals, url }: { locals: App.Locals; url: URL }) => {
    const redirectTo = resolvePostAuthRoute(url.searchParams.get('redirectTo'), '/learn');
    if (locals.user && locals.session) {
      redirect(303, redirectTo);
    }
    return { redirectTo };
  };
}

export function _createSignupAction(deps: SignupDeps = defaultSignupDeps) {
  return async ({
    request,
    cookies,
    setHeaders,
    getClientAddress,
  }: {
    request: Request;
    cookies?: Partial<Pick<Cookies, 'delete'>>;
    setHeaders?: (headers: Record<string, string>) => void;
    getClientAddress?: () => string;
  }) => {
    const formData = await request.formData();
    const parsed = parseSignupForm(formData);

    if (!parsed.ok) {
      return fail(parsed.status, {
        errors: parsed.errors,
        formError: parsed.formError,
        values: parsed.values,
      });
    }

    const {
      displayName,
      email,
      password,
      ageBand,
      guardianConfirmed,
      termsAccepted,
      optInRoles,
      redirectTo,
    } = parsed.data;

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const clientIp = extractClientRateLimitSubject(request, getClientAddress);
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.signup,
          subject: clientIp,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[Signup]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many signup attempts. Please wait a while and try again.',
      );
      const emptyErrors: Record<string, string> = {};
      return fail(rateLimitError.status, {
        errors: emptyErrors,
        formError: rateLimitError.message,
        values: {
          displayName,
          email,
          ageBand,
          guardianConfirmed,
          termsAccepted,
          parent: optInRoles.includes('parent'),
          instructor: optInRoles.includes('instructor'),
          redirectTo,
        },
      });
    }

    let userId: string;
    try {
      const created = await deps.signUpEmail({
        name: displayName,
        email,
        password,
        headers: request.headers,
      });
      userId = created.user.id;
    } catch (err) {
      if (!isExpectedAuthClientError(err)) {
        console.warn('[Signup] Unexpected sign-up error:', sanitizeErrorForLog(err));
      }
      const emptyErrors: Record<string, string> = {};
      return fail(400, {
        errors: emptyErrors,
        formError:
          "We couldn't create an account with those details. Please check your info or sign in.",
        values: {
          displayName,
          email,
          ageBand,
          guardianConfirmed,
          termsAccepted,
          parent: optInRoles.includes('parent'),
          instructor: optInRoles.includes('instructor'),
          redirectTo,
        },
      });
    }

    const persistUserProfile = deps.upsertUserProfile ?? upsertUserProfileOnSignup;
    try {
      await persistUserProfile(deps.controlDb, {
        userId,
        ageBand,
        learnLayout: 'default',
        termsAcceptedAt: now,
        termsVersion: CURRENT_TERMS_VERSION,
        now,
      });
    } catch (err) {
      console.error(
        '[Signup] Failed saving Control DB user profile; rolling back account:',
        sanitizeErrorForLog(err),
      );
      try {
        await eraseUserAccount(deps.controlDb, { dropTenantForUser: async () => false }, userId);
      } catch (rollbackErr) {
        console.error(
          '[Signup] Failed rolling back account after profile write error:',
          sanitizeErrorForLog(rollbackErr),
        );
      }
      if (cookies?.delete) {
        for (const cookieName of SESSION_COOKIE_NAMES) {
          cookies.delete(cookieName, { path: '/' });
        }
      }
      const emptyErrors: Record<string, string> = {};
      return fail(503, {
        errors: emptyErrors,
        formError: 'We could not finish creating your account right now. Please try again shortly.',
        values: {
          displayName,
          email,
          ageBand,
          guardianConfirmed,
          termsAccepted,
          parent: optInRoles.includes('parent'),
          instructor: optInRoles.includes('instructor'),
          redirectTo,
        },
      });
    }

    await grantRole(deps.controlDb, {
      targetUserId: userId,
      role: 'learner',
      actorUserId: null,
      actorLabel: 'Account signup',
    });

    if (ageBand === '18_plus') {
      for (const optInRole of optInRoles) {
        await grantRole(deps.controlDb, {
          targetUserId: userId,
          role: optInRole,
          actorUserId: userId,
          actorLabel: 'Self-service',
        });
      }
    }

    try {
      await recordUserSignIn(deps.controlDb, userId);
    } catch (err) {
      console.warn('[Signup] Failed recording sign-in activity:', sanitizeErrorForLog(err));
    }

    if (deps.sendVerificationEmail) {
      try {
        await deps.sendVerificationEmail({ email, headers: request.headers });
      } catch (err) {
        console.warn('[Signup] Failed sending verification email:', sanitizeErrorForLog(err));
      }
    }

    redirect(303, redirectTo);
  };
}

export const load: PageServerLoad = _createSignupLoad();

export const actions: Actions = {
  default: _createSignupAction(),
};
