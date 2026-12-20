import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { hasRole, isAgeBand, normalizeRoles, type AgeBand } from '#lib/domain/auth/index.ts';
import type { ParentalConsentSummary } from '#lib/domain/family/index.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import { getOrRepairUserProfile } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
} from '#lib/server/db/tenant/router.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  clearActiveProfileCookie,
  resolveSessionFamilyState,
} from '#lib/server/family/guard.ts';
import type { ExistingTenantRouter } from '#lib/server/family/session.ts';
import { confirmParentalConsentByToken, getParentalConsent } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

const MAX_CONSENT_TOKEN_LENGTH = 256;
const ADULT_PARENT_REQUIRED_MESSAGE =
  'Adult parent access is required to confirm parental consent.';

const FAMILY_CONSENT_ROUTE_PATH = '/family/consent';
export const _FAMILY_CONSENT_TOKEN_COOKIE = 'st_family_consent_token';
const TOKEN_COOKIE_MAX_AGE_SECONDS = 600;

const SENSITIVE_RESPONSE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'same-origin',
};

type OptionalConsentCookies = Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'set' | 'delete'>>;

function buildConsentTokenCookieOptions(url: URL) {
  return {
    path: FAMILY_CONSENT_ROUTE_PATH,
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: url.protocol === 'https:',
    maxAge: TOKEN_COOKIE_MAX_AGE_SECONDS,
  };
}

export interface FamilyConsentDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: ExistingTenantRouter;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
}

export interface FamilyConsentPageData {
  readonly hasToken: boolean;
  readonly token: string;
  readonly consentStatus: ParentalConsentSummary['status'];
}

const defaultFamilyConsentDeps: FamilyConsentDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
};

async function openExistingTenantDb(
  router: ExistingTenantRouter,
  userId: string,
): Promise<TenantDb | null> {
  if ('getExistingTenantDb' in router && typeof router.getExistingTenantDb === 'function') {
    return router.getExistingTenantDb(userId);
  }
  if ('getTenantDb' in router && typeof router.getTenantDb === 'function') {
    return router.getTenantDb(userId);
  }
  return null;
}

function parseConsentToken(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_CONSENT_TOKEN_LENGTH) {
    return '';
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return '';
    }
  }
  return trimmed;
}

async function isAdultParent(
  deps: FamilyConsentDeps,
  locals: GuardEvent['locals'],
  requestTenantRouter: ExistingTenantRouter,
  userId: string,
  roles: readonly string[],
): Promise<boolean> {
  const normalizedRoles = normalizeRoles(roles);
  if (!hasRole(normalizedRoles, 'parent')) {
    return false;
  }

  const canUseLocalsProfile =
    deps.controlDb === controlDb &&
    deps.tenantRouter === tenantDbRouter &&
    deps.secret === undefined &&
    typeof locals.getUserProfile === 'function';

  let ageBand: AgeBand | null = null;
  try {
    const profile = canUseLocalsProfile
      ? await locals.getUserProfile!(userId)
      : await getOrRepairUserProfile(
          deps.controlDb,
          { getExistingTenantDb: (uid) => openExistingTenantDb(requestTenantRouter, uid) },
          userId,
        );
    if (profile && isAgeBand(profile.ageBand)) {
      ageBand = profile.ageBand;
    }
  } catch (err) {
    console.warn(
      '[FamilyConsent] Failed loading user profile for adult parent check:',
      sanitizeErrorForLog(err),
    );
  }

  return ageBand === '18_plus';
}

export function _createFamilyConsentLoad(deps: FamilyConsentDeps = defaultFamilyConsentDeps) {
  return async (
    event: GuardEvent & {
      readonly cookies?: OptionalConsentCookies;
      readonly setHeaders: (headers: Record<string, string>) => void;
    },
  ): Promise<FamilyConsentPageData> => {
    event.setHeaders(SENSITIVE_RESPONSE_HEADERS);

    // Scrub the emailed consent token from the URL before auth redirects so login
    // redirectTo parameters and Referer headers never carry the raw secret token.
    if (event.url.searchParams.has('token')) {
      const queryToken = parseConsentToken(event.url.searchParams.get('token'));
      if (queryToken.length > 0) {
        event.cookies?.set?.(
          _FAMILY_CONSENT_TOKEN_COOKIE,
          queryToken,
          buildConsentTokenCookieOptions(event.url),
        );
      } else {
        event.cookies?.delete?.(_FAMILY_CONSENT_TOKEN_COOKIE, { path: FAMILY_CONSENT_ROUTE_PATH });
      }
      redirect(303, FAMILY_CONSENT_ROUTE_PATH);
    }

    const { user, roles } = requireUser(event);
    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
    const requestDeps =
      requestTenantRouter === deps.tenantRouter
        ? deps
        : { ...deps, tenantRouter: requestTenantRouter };
    const canUseRequestLocalsCache =
      deps.controlDb === controlDb &&
      deps.tenantRouter === tenantDbRouter &&
      deps.secret === undefined;

    const familyState = await resolveSessionFamilyState(requestDeps, {
      locals: event.locals,
      cookies: event.cookies,
    });
    if (familyState.shouldClearCookie) {
      clearActiveProfileCookie(event.cookies);
    }
    if (familyState.isChildModeLocked) {
      event.cookies?.delete?.(_FAMILY_CONSENT_TOKEN_COOKIE, { path: FAMILY_CONSENT_ROUTE_PATH });
      redirect(303, '/learn');
    }

    if (!(await isAdultParent(deps, event.locals, requestTenantRouter, user.id, roles))) {
      event.cookies?.delete?.(_FAMILY_CONSENT_TOKEN_COOKIE, { path: FAMILY_CONSENT_ROUTE_PATH });
      redirect(303, '/account');
    }

    const rawCookieToken = event.cookies?.get(_FAMILY_CONSENT_TOKEN_COOKIE);
    const token = parseConsentToken(rawCookieToken);
    if (rawCookieToken !== undefined && token.length === 0) {
      event.cookies?.delete?.(_FAMILY_CONSENT_TOKEN_COOKIE, { path: FAMILY_CONSENT_ROUTE_PATH });
    }

    const consent =
      canUseRequestLocalsCache && typeof event.locals.getParentalConsent === 'function'
        ? await event.locals.getParentalConsent(user.id)
        : await getParentalConsent(deps.controlDb, user.id);
    if (consent.status === 'active') {
      event.cookies?.delete?.(_FAMILY_CONSENT_TOKEN_COOKIE, { path: FAMILY_CONSENT_ROUTE_PATH });
    }

    return {
      hasToken: token.length > 0,
      token: '',
      consentStatus: consent.status,
    };
  };
}

export function _createFamilyConsentAction(deps: FamilyConsentDeps = defaultFamilyConsentDeps) {
  return async (
    event: GuardEvent & {
      readonly request: Request;
      readonly cookies?: OptionalConsentCookies;
      readonly setHeaders?: (headers: Record<string, string>) => void;
    },
  ) => {
    event.setHeaders?.(SENSITIVE_RESPONSE_HEADERS);
    const { user, roles } = requireUser(event);
    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
    const requestDeps =
      requestTenantRouter === deps.tenantRouter
        ? deps
        : { ...deps, tenantRouter: requestTenantRouter };

    const familyState = await resolveSessionFamilyState(requestDeps, {
      locals: event.locals,
      cookies: event.cookies,
    });
    if (familyState.shouldClearCookie) {
      clearActiveProfileCookie(event.cookies);
    }
    if (familyState.isChildModeLocked) {
      return fail(403, {
        error: CHILD_MODE_LOCKED_MESSAGE,
      });
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.familyMutations,
          subject: user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[FamilyConsent]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many confirmation attempts. Please wait a few minutes and try again.',
      );
      return fail(rateLimitError.status, {
        error: rateLimitError.message,
      });
    }

    if (!(await isAdultParent(deps, event.locals, requestTenantRouter, user.id, roles))) {
      return fail(403, {
        error: ADULT_PARENT_REQUIRED_MESSAGE,
      });
    }

    const formData = await event.request.formData();
    const formToken = parseConsentToken(formData.get('token'));
    const cookieToken = parseConsentToken(event.cookies?.get(_FAMILY_CONSENT_TOKEN_COOKIE));
    const token = formToken.length > 0 ? formToken : cookieToken;
    const result = await confirmParentalConsentByToken(deps.controlDb, user.id, token, now);
    if (!result.ok) {
      return fail(400, {
        error: result.message,
      });
    }

    event.locals.invalidateFamilyRequestCache?.();
    event.cookies?.delete?.(_FAMILY_CONSENT_TOKEN_COOKIE, { path: FAMILY_CONSENT_ROUTE_PATH });
    redirect(303, '/family?consent=confirmed');
  };
}

export const load: PageServerLoad = _createFamilyConsentLoad();

export const actions: Actions = {
  default: _createFamilyConsentAction(),
};
