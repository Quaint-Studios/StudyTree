import type { AgeBand } from '#lib/domain/auth/roles.ts';
import { STAGE_1_MATH_COURSE_SLUGS } from '#lib/domain/curriculum/math-courses.ts';
import { normalizeOrigin, normalizeRoutePath } from '#lib/domain/seo/sitemap.ts';

/**
 * Self-hosted Plausible Community Edition script endpoint for StudyTree.
 */
export const PLAUSIBLE_SCRIPT_SRC =
  'https://plausible.quaintstudios.com/js/pa-OaHEC4li7oRM-aDd6MdEP.js';

/**
 * Explicit Plausible event ingestion endpoint matching CSP connect-src.
 */
export const PLAUSIBLE_EVENT_ENDPOINT = 'https://plausible.quaintstudios.com/api/event';

/**
 * Child-directed Stage 1 course routes where analytics must never load or fire,
 * even for unauthenticated guest sessions on shared family devices.
 */
export const CHILD_DIRECTED_ROUTE_PREFIXES: readonly string[] = Object.freeze(
  STAGE_1_MATH_COURSE_SLUGS.map((slug) => `/learn/math/${slug}`),
);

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

const NORMALIZED_CHILD_DIRECTED_PREFIXES: readonly string[] = CHILD_DIRECTED_ROUTE_PREFIXES.map(
  (prefix) => normalizeRoutePath(prefix).toLowerCase(),
);

const NORMALIZED_PRIVATE_PREFIXES: readonly string[] = PRIVATE_ROUTE_PREFIXES.map((prefix) =>
  normalizeRoutePath(prefix).toLowerCase(),
);

// eslint-disable-next-line no-control-regex
const UNSAFE_PATH_CHAR_PATTERN = /[\u0000-\u001f\u007f\\]/;

function matchesAnyPrefix(normalizedLowerPath: string, prefixes: readonly string[]): boolean {
  for (const prefix of prefixes) {
    if (normalizedLowerPath === prefix || normalizedLowerPath.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return false;
}

function matchesLearnPracticePath(normalizedLowerPath: string): boolean {
  if (!normalizedLowerPath.startsWith('/learn/')) {
    return false;
  }
  return normalizedLowerPath.endsWith('/practice') || normalizedLowerPath.includes('/practice/');
}

function parseNormalizedPathVariants(
  pathname: string,
): { readonly raw: string; readonly decoded: string } | null {
  if (typeof pathname !== 'string' || UNSAFE_PATH_CHAR_PATTERN.test(pathname)) {
    return null;
  }

  const raw = normalizeRoutePath(pathname).toLowerCase();

  let decodedPathname: string;
  try {
    decodedPathname = decodeURIComponent(pathname);
  } catch {
    return null;
  }

  if (UNSAFE_PATH_CHAR_PATTERN.test(decodedPathname)) {
    return null;
  }

  const decoded = normalizeRoutePath(decodedPathname).toLowerCase();
  return { raw, decoded };
}

/**
 * Returns true when a pathname is blocked from analytics because it targets a
 * Stage 1 child-directed course (or any subpath beneath it), any interactive
 * /practice route under /learn/, or a malformed/unsafe pathname (fail closed).
 */
export function isChildDirectedAnalyticsBlockedPath(pathname: string): boolean {
  const variants = parseNormalizedPathVariants(pathname);
  if (!variants) {
    return true;
  }

  return (
    matchesAnyPrefix(variants.raw, NORMALIZED_CHILD_DIRECTED_PREFIXES) ||
    matchesAnyPrefix(variants.decoded, NORMALIZED_CHILD_DIRECTED_PREFIXES) ||
    matchesLearnPracticePath(variants.raw) ||
    matchesLearnPracticePath(variants.decoded)
  );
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
 * Fails closed on Stage 1 child-directed courses, interactive practice routes,
 * private routes, malformed encodings, backslashes, and control characters.
 */
export function isAnalyticsAllowedForPath(pathname: string): boolean {
  const variants = parseNormalizedPathVariants(pathname);
  if (!variants) {
    return false;
  }

  if (isChildDirectedAnalyticsBlockedPath(pathname)) {
    return false;
  }

  return !(
    matchesAnyPrefix(variants.raw, NORMALIZED_PRIVATE_PREFIXES) ||
    matchesAnyPrefix(variants.decoded, NORMALIZED_PRIVATE_PREFIXES)
  );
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
