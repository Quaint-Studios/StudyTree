import { sequence, type Handle } from '@sveltejs/kit/hooks';
import { building } from '$app/env';
import {
  isAnalyticsAllowedForPath,
  normalizeSecurityPathname,
} from '#lib/domain/analytics/policy.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  EMPTY_PARENTAL_CONSENT_SUMMARY,
  type FamilySettings,
  type ParentalConsentSummary,
} from '#lib/domain/family/index.ts';
import { auth } from '#lib/server/auth/index.ts';
import { getOrRepairUserProfile, type ControlUserProfile } from '#lib/server/auth/profile.ts';
import { getUserRoles } from '#lib/server/auth/roles.ts';
import { controlDb } from '#lib/server/db/control/client.ts';
import { createRequestTenantDbCache, tenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { SELF_ACTIVE_LEARNER_CONTEXT } from '#lib/server/family/guard.ts';
import {
  ACTIVE_PROFILE_COOKIE,
  resolveActiveLearnerContext,
  type ResolveActiveLearnerContextResult,
} from '#lib/server/family/session.ts';
import { getFamilySettings, getParentalConsent } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { NON_HTML_CSP_HEADER_VALUE } from '#lib/server/security/csp.ts';
import { svelteKitHandler } from 'better-auth/svelte-kit';
import { getTextDirection } from '#lib/paraglide/runtime.js';
import { paraglideMiddleware } from '#lib/paraglide/server.js';

/**
 * Returns true when an incoming HTTP request targets Better Auth's public API
 * namespace. All authentication flows execute in-process via SvelteKit server
 * actions rather than direct HTTP calls to /api/auth.
 */
export function isBlockedAuthApiRequest(pathname: string, method = ''): boolean {
  void method;
  const normalized = normalizeSecurityPathname(pathname);
  if (!normalized) {
    return true;
  }
  return normalized.canonical === '/api/auth' || normalized.canonical.startsWith('/api/auth/');
}

const BASELINE_SECURITY_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ['X-Content-Type-Options', 'nosniff'],
  ['X-Frame-Options', 'DENY'],
  ['Permissions-Policy', 'camera=(), microphone=(), geolocation=()'],
];

const SAME_ORIGIN_REFERRER_ROUTE_PREFIXES: readonly string[] = [
  '/login',
  '/signup',
  '/try',
  '/learn/progress',
  '/learn/math/placement',
];

const HSTS_HEADER_VALUE = 'max-age=31536000; includeSubDomains';
const PREVIEW_ROBOTS_HEADER_VALUE = 'noindex, nofollow';

/**
 * Returns true when an incoming request targets a non-production preview or
 * staging host (such as beta.studytree.org, *.beta.studytree.org, or
 * *.workers.dev) that should never be indexed alongside studytree.org.
 */
export function isNonProductionPreviewHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, '');
  if (!normalized) {
    return false;
  }
  return (
    normalized === 'beta.studytree.org' ||
    normalized.endsWith('.beta.studytree.org') ||
    normalized.endsWith('.workers.dev')
  );
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHAR_PATTERN = /[\u0000-\u001f\u007f]/;
// eslint-disable-next-line no-control-regex
const UNSAFE_REDIRECT_PATH_PATTERN = /[\u0000-\u001f\u007f\\]/;
const INVALID_REDIRECT_PERCENT_PATTERN = /%(?![0-9A-Fa-f]{2})/;
const BASE_LOCALE_SEGMENT_PATTERN = /^\/en(?:\/|$)/i;
const MAX_REDIRECT_DECODE_PASSES = 3;

function hasUnsafeRedirectEncoding(pathname: string): boolean {
  let current = pathname;
  for (let pass = 0; pass < MAX_REDIRECT_DECODE_PASSES; pass += 1) {
    if (!current.includes('%')) {
      return false;
    }
    if (INVALID_REDIRECT_PERCENT_PATTERN.test(current)) {
      return true;
    }
    let next: string;
    try {
      next = decodeURIComponent(current);
    } catch {
      return true;
    }
    if (UNSAFE_REDIRECT_PATH_PATTERN.test(next) || next.startsWith('//')) {
      return true;
    }
    if (next === current) {
      return false;
    }
    current = next;
  }
  return current.includes('%') && INVALID_REDIRECT_PERCENT_PATTERN.test(current);
}

/**
 * Resolves a canonical root-relative redirect target for base-locale /en and
 * /en/* URLs while rejecting open-redirect, backslash, control-character, and
 * encoded protocol-relative payloads. Returns null when no redirect applies.
 */
export function resolveBaseLocaleRedirectLocation(url: URL): string | null {
  const pathname = url.pathname;
  if (typeof pathname !== 'string' || !BASE_LOCALE_SEGMENT_PATTERN.test(pathname)) {
    return null;
  }

  const remainder = pathname.slice(3);
  if (UNSAFE_REDIRECT_PATH_PATTERN.test(remainder)) {
    return null;
  }

  const canonicalPathname = remainder.length === 0 ? '/' : remainder.replace(/^\/+/, '/');
  if (
    canonicalPathname !== '/' &&
    (!canonicalPathname.startsWith('/') ||
      canonicalPathname.startsWith('//') ||
      canonicalPathname.startsWith('/\\'))
  ) {
    return null;
  }

  if (hasUnsafeRedirectEncoding(canonicalPathname)) {
    return null;
  }

  const search = typeof url.search === 'string' ? url.search : '';
  if (search.length > 0 && (!search.startsWith('?') || CONTROL_CHAR_PATTERN.test(search))) {
    return null;
  }

  const location = `${canonicalPathname}${search}`;
  try {
    const parsed = new URL(location, 'https://studytree.org');
    if (parsed.origin !== 'https://studytree.org') {
      return null;
    }
  } catch {
    return null;
  }

  return location;
}

function isHtmlResponse(response: Response): boolean {
  const contentType = response.headers.get('content-type');
  if (!contentType) {
    return false;
  }
  const mediaType = contentType.split(';', 1)[0]?.trim().toLowerCase() ?? '';
  return mediaType === 'text/html' || mediaType === 'application/xhtml+xml';
}

/**
 * Selects the Referrer-Policy value for a route. Public adult pages preserve
 * origin-only referrers (strict-origin-when-cross-origin), while child-directed,
 * practice, auth, unlisted, and private routes emit same-origin so third-party
 * origins never receive a Referer while same-origin HTML POST forms preserve
 * Origin for SvelteKit CSRF verification.
 */
export function resolveReferrerPolicy(
  pathname: string,
): 'same-origin' | 'strict-origin-when-cross-origin' {
  if (isBlockedAuthApiRequest(pathname) || !isAnalyticsAllowedForPath(pathname)) {
    return 'same-origin';
  }

  const normalized = normalizeSecurityPathname(pathname);
  if (!normalized || !normalized.safe) {
    return 'same-origin';
  }

  for (const prefix of SAME_ORIGIN_REFERRER_ROUTE_PREFIXES) {
    if (
      normalized.canonical === prefix ||
      normalized.canonical.startsWith(`${prefix}/`) ||
      normalized.raw === prefix ||
      normalized.raw.startsWith(`${prefix}/`)
    ) {
      return 'same-origin';
    }
  }

  return 'strict-origin-when-cross-origin';
}

/**
 * Applies baseline HTTP security headers without overwriting stricter route-specific headers.
 * Clones the response cleanly when the incoming Headers instance is immutable.
 */
export function applyBaselineSecurityHeaders(
  response: Response,
  protocol: string,
  pathname = '/',
  hostname = '',
): Response {
  const additions: Array<readonly [string, string]> = [];

  for (const [name, value] of BASELINE_SECURITY_HEADERS) {
    if (!response.headers.has(name)) {
      additions.push([name, value]);
    }
  }

  if (!response.headers.has('Content-Security-Policy') && !isHtmlResponse(response)) {
    additions.push(['Content-Security-Policy', NON_HTML_CSP_HEADER_VALUE]);
  }

  if (!response.headers.has('Referrer-Policy')) {
    additions.push(['Referrer-Policy', resolveReferrerPolicy(pathname)]);
  }

  if (!response.headers.has('X-Robots-Tag') && isNonProductionPreviewHost(hostname)) {
    additions.push(['X-Robots-Tag', PREVIEW_ROBOTS_HEADER_VALUE]);
  }

  if (protocol.toLowerCase() === 'https:' && !response.headers.has('Strict-Transport-Security')) {
    additions.push(['Strict-Transport-Security', HSTS_HEADER_VALUE]);
  }

  if (additions.length === 0) {
    return response;
  }

  try {
    for (const [name, value] of additions) {
      response.headers.set(name, value);
    }
    return response;
  } catch {
    const headers = new Headers(response.headers);
    for (const [name, value] of additions) {
      headers.set(name, value);
    }
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  }
}

const handleBaseLocaleRedirect: Handle = ({ event, resolve }) => {
  const location = resolveBaseLocaleRedirectLocation(event.url);
  if (location !== null) {
    const canonicalPathname = location.split('?', 1)[0] || '/';
    return applyBaselineSecurityHeaders(
      new Response(null, {
        status: 308,
        headers: {
          Location: location,
        },
      }),
      event.url.protocol,
      canonicalPathname,
      event.url.hostname,
    );
  }
  return resolve(event);
};

const handleParaglide: Handle = ({ event, resolve }) =>
  paraglideMiddleware(event.request, ({ request, locale }) =>
    resolve(
      { ...event, request },
      {
        transformPageChunk: ({ html }) =>
          html
            .replace('%paraglide.lang%', locale)
            .replace('%paraglide.dir%', getTextDirection(locale)),
      },
    ),
  );

function memoizeInFlight<T>(
  cache: Map<string, Promise<T>>,
  key: string,
  factory: () => Promise<T>,
): Promise<T> {
  const cached = cache.get(key);
  if (cached) {
    return cached;
  }

  let rawPromise: Promise<T>;
  try {
    rawPromise = factory();
  } catch (error) {
    return Promise.reject(error);
  }

  const pending = rawPromise.catch((error: unknown) => {
    if (cache.get(key) === pending) {
      cache.delete(key);
    }
    throw error;
  });

  cache.set(key, pending);
  return pending;
}

const handleBetterAuth: Handle = async ({ event, resolve }) => {
  if (isBlockedAuthApiRequest(event.url.pathname, event.request.method)) {
    return applyBaselineSecurityHeaders(
      Response.json(
        { error: 'Forbidden' },
        {
          status: 403,
          headers: {
            'Cache-Control': 'no-store',
          },
        },
      ),
      event.url.protocol,
      event.url.pathname,
      event.url.hostname,
    );
  }

  event.locals.roles = [];
  const tenantDbCache = createRequestTenantDbCache(tenantDbRouter);
  const userProfileCache = new Map<string, Promise<ControlUserProfile | null>>();
  const parentalConsentCache = new Map<string, Promise<ParentalConsentSummary>>();
  const activeLearnerCache = new Map<string, Promise<ResolveActiveLearnerContextResult>>();
  const familySettingsCache = new Map<string, Promise<FamilySettings>>();

  event.locals.getExistingTenantDb = tenantDbCache.getExistingTenantDb;
  event.locals.getOrProvisionTenantDb = tenantDbCache.getOrProvisionTenantDb;
  event.locals.getTenantDb = tenantDbCache.getTenantDb;
  event.locals.evictTenantDb = tenantDbCache.evict;

  event.locals.getUserProfile = (userId?: string): Promise<ControlUserProfile | null> => {
    const targetUserId = userId ?? event.locals.user?.id;
    if (!targetUserId) {
      return Promise.resolve(null);
    }
    return memoizeInFlight(userProfileCache, targetUserId, () =>
      getOrRepairUserProfile(controlDb, tenantDbCache, targetUserId),
    );
  };

  event.locals.evictUserProfile = (userId?: string): void => {
    const targetUserId = userId ?? event.locals.user?.id;
    if (targetUserId) {
      userProfileCache.delete(targetUserId);
    } else {
      userProfileCache.clear();
    }
  };

  event.locals.getParentalConsent = (userId?: string): Promise<ParentalConsentSummary> => {
    const targetUserId = userId ?? event.locals.user?.id;
    if (!targetUserId) {
      return Promise.resolve({ ...EMPTY_PARENTAL_CONSENT_SUMMARY });
    }
    return memoizeInFlight(parentalConsentCache, targetUserId, () =>
      getParentalConsent(controlDb, targetUserId),
    );
  };

  event.locals.getActiveLearnerContext = (): Promise<ResolveActiveLearnerContextResult> => {
    const userId = event.locals.user?.id;
    const sessionId = event.locals.session?.id;
    const cookieValue = event.cookies?.get(ACTIVE_PROFILE_COOKIE);
    if (!userId || !sessionId || !cookieValue) {
      return Promise.resolve({
        context: SELF_ACTIVE_LEARNER_CONTEXT,
        shouldClearCookie: false,
      });
    }

    const cacheKey = `${userId}\0${sessionId}\0${cookieValue}`;
    return memoizeInFlight(activeLearnerCache, cacheKey, () =>
      resolveActiveLearnerContext(
        {
          controlDb,
          tenantRouter: tenantDbCache,
        },
        {
          userId,
          sessionId,
          cookieValue,
          roles: event.locals.roles,
        },
      ),
    );
  };

  event.locals.getFamilySettings = (userId?: string): Promise<FamilySettings> => {
    const targetUserId = userId ?? event.locals.user?.id;
    if (!targetUserId) {
      return Promise.resolve({ ...DEFAULT_FAMILY_SETTINGS });
    }
    return memoizeInFlight(familySettingsCache, targetUserId, async () => {
      const tenantDb = await tenantDbCache.getExistingTenantDb(targetUserId);
      if (!tenantDb) {
        return { ...DEFAULT_FAMILY_SETTINGS };
      }
      return getFamilySettings(tenantDb, targetUserId);
    });
  };

  event.locals.invalidateFamilyRequestCache = (): void => {
    parentalConsentCache.clear();
    activeLearnerCache.clear();
    familySettingsCache.clear();
    tenantDbCache.clearNegativeEntries();
  };

  try {
    try {
      const session = await auth.api.getSession({ headers: event.request.headers });

      if (session) {
        event.locals.session = session.session;
        event.locals.user = session.user;
        event.locals.roles = await getUserRoles(controlDb, session.user.id);
      }
    } catch (error) {
      event.locals.roles = [];
      console.warn(
        '[Better Auth] Database appears offline. Serving page without an active session.',
        sanitizeErrorForLog(error),
      );
    }

    const response = await svelteKitHandler({ event, resolve, auth, building });
    return applyBaselineSecurityHeaders(
      response,
      event.url.protocol,
      event.url.pathname,
      event.url.hostname,
    );
  } finally {
    tenantDbCache.clear();
    userProfileCache.clear();
    parentalConsentCache.clear();
    activeLearnerCache.clear();
    familySettingsCache.clear();
    event.locals.getExistingTenantDb = undefined;
    event.locals.getOrProvisionTenantDb = undefined;
    event.locals.getTenantDb = undefined;
    event.locals.evictTenantDb = undefined;
    event.locals.getUserProfile = undefined;
    event.locals.evictUserProfile = undefined;
    event.locals.getParentalConsent = undefined;
    event.locals.getActiveLearnerContext = undefined;
    event.locals.getFamilySettings = undefined;
    event.locals.invalidateFamilyRequestCache = undefined;
  }
};

export const handle: Handle = sequence(handleBaseLocaleRedirect, handleParaglide, handleBetterAuth);
