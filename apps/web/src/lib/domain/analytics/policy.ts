import type { AgeBand } from '#lib/domain/auth/roles.ts';
import { normalizeOrigin, normalizeRoutePath } from '#lib/domain/seo/sitemap.ts';

/**
 * Self-hosted Plausible Community Edition script endpoint for StudyTree.
 */
export const PLAUSIBLE_SCRIPT_SRC =
  'https://plausible.quaintstudios.com/js/pa-OaHEC4li7oRM-aDd6MdEP.js';

/**
 * Child-directed Stage 1 lesson routes where analytics must never load or fire,
 * even for unauthenticated guest sessions on shared family devices.
 */
export const CHILD_DIRECTED_ROUTE_PREFIXES: readonly string[] = ['/learn/math/subitizing'];

/**
 * Private authenticated and administrative routes excluded from analytics.
 */
export const PRIVATE_ROUTE_PREFIXES: readonly string[] = [
  '/account',
  '/admin',
  '/family',
  '/feedback',
  '/logout',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
];

export interface AnalyticsRouteContext {
  readonly pathname: string;
  readonly accountAllowed: boolean;
}

const BLOCKED_ROUTE_PREFIXES: readonly string[] = [
  ...CHILD_DIRECTED_ROUTE_PREFIXES,
  ...PRIVATE_ROUTE_PREFIXES,
].map((prefix) => normalizeRoutePath(prefix).toLowerCase());

// eslint-disable-next-line no-control-regex
const UNSAFE_PATH_CHAR_PATTERN = /[\u0000-\u001f\u007f\\]/;

function matchesBlockedPrefix(normalizedLowerPath: string): boolean {
  for (const prefix of BLOCKED_ROUTE_PREFIXES) {
    if (normalizedLowerPath === prefix || normalizedLowerPath.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return false;
}

/**
 * Determines whether an account or guest session may load anonymous analytics.
 * Guests on general pages are allowed. Signed-in accounts require verified
 * adult status ('18_plus') and fail closed for minors or missing profiles.
 */
export function isAnalyticsAllowedByAccount(
  ageBand: AgeBand | null | undefined,
  isAuthenticated: boolean,
): boolean {
  if (ageBand === 'under_13' || ageBand === '13_to_17') {
    return false;
  }
  if (!isAuthenticated) {
    return true;
  }
  return ageBand === '18_plus';
}

/**
 * Determines whether a route pathname is eligible for anonymous analytics.
 * Fails closed on child-directed lessons, private routes, malformed encodings,
 * backslashes, and control characters.
 */
export function isAnalyticsAllowedForPath(pathname: string): boolean {
  if (typeof pathname !== 'string' || UNSAFE_PATH_CHAR_PATTERN.test(pathname)) {
    return false;
  }

  const normalizedRaw = normalizeRoutePath(pathname).toLowerCase();
  if (matchesBlockedPrefix(normalizedRaw)) {
    return false;
  }

  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    return false;
  }

  if (UNSAFE_PATH_CHAR_PATTERN.test(decodedPathname)) {
    return false;
  }

  const normalizedDecoded = normalizeRoutePath(decodedPathname).toLowerCase();
  return !matchesBlockedPrefix(normalizedDecoded);
}

/**
 * Evaluates both account eligibility and route eligibility for analytics.
 */
export function isAnalyticsAllowed(context: AnalyticsRouteContext): boolean {
  return context.accountAllowed && isAnalyticsAllowedForPath(context.pathname);
}

/**
 * Builds a clean absolute URL with query parameters and hash fragments stripped
 * so redirect targets or form parameters never leak into analytics pageviews.
 */
export function sanitizePageviewUrl(origin: string, pathname: string): string {
  const cleanOrigin = normalizeOrigin(origin);
  const cleanPath = normalizeRoutePath(pathname);
  return cleanPath === '/' ? `${cleanOrigin}/` : `${cleanOrigin}${cleanPath}`;
}
