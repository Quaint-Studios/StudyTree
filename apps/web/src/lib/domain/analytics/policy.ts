import type { AgeBand } from '#lib/domain/auth/roles.ts';
import {
  getMathCoursesByStage,
  STAGE_1_MATH_COURSE_SLUGS,
} from '#lib/domain/curriculum/math-courses.ts';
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

const STAGE_2_MATH_COURSE_SLUGS: readonly string[] = Object.freeze(
  getMathCoursesByStage(2).map((course) => course.slug),
);

const STAGE_3_MATH_COURSE_SLUGS: readonly string[] = Object.freeze(
  getMathCoursesByStage(3).map((course) => course.slug),
);

/**
 * Child- and youth-directed Stage 1, Stage 2, and Stage 3 course routes
 * (ages 2 to 14) where analytics must never load or fire, even for
 * unauthenticated guest sessions on shared family devices.
 */
export const CHILD_DIRECTED_ROUTE_PREFIXES: readonly string[] = Object.freeze([
  ...STAGE_1_MATH_COURSE_SLUGS.map((slug) => `/learn/math/${slug}`),
  ...STAGE_2_MATH_COURSE_SLUGS.map((slug) => `/learn/math/${slug}`),
  ...STAGE_3_MATH_COURSE_SLUGS.map((slug) => `/learn/math/${slug}`),
]);

/**
 * Private authenticated and administrative routes excluded from analytics.
 */
export const PRIVATE_ROUTE_PREFIXES: readonly string[] = [
  '/account',
  '/admin',
  '/family',
  '/feedback',
  '/learn/progress',
  '/logout',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
];

export interface AnalyticsRouteContext {
  readonly pathname: string;
  readonly accountAllowed: boolean;
}

export interface NormalizedSecurityPathname {
  readonly raw: string;
  readonly canonical: string;
  readonly safe: boolean;
}

const NORMALIZED_CHILD_DIRECTED_PREFIXES: readonly string[] = CHILD_DIRECTED_ROUTE_PREFIXES.map(
  (prefix) => normalizeRoutePath(prefix).toLowerCase(),
);

const NORMALIZED_PRIVATE_PREFIXES: readonly string[] = PRIVATE_ROUTE_PREFIXES.map((prefix) =>
  normalizeRoutePath(prefix).toLowerCase(),
);

// eslint-disable-next-line no-control-regex
const UNSAFE_PATH_CHAR_PATTERN = /[\u0000-\u001f\u007f\\]/;
const INVALID_PERCENT_ESCAPE_PATTERN = /%(?![0-9A-Fa-f]{2})/;
const MAX_DECODE_PASSES = 3;

function decodePercentRun(run: string): { readonly value: string; readonly valid: boolean } {
  try {
    return { value: decodeURIComponent(run), valid: true };
  } catch {
    return {
      value: run.replace(/%[0-7][0-9A-Fa-f]/g, (byte) =>
        String.fromCharCode(Number.parseInt(byte.slice(1), 16)),
      ),
      valid: false,
    };
  }
}

function resolveNormalizedSegments(pathname: string): string {
  const segments = pathname.replace(/\\/g, '/').split('/');
  const resolved: string[] = [];
  for (const rawSegment of segments) {
    const segment = rawSegment.trim();
    if (segment === '' || segment === '.') {
      continue;
    }
    if (segment === '..') {
      resolved.pop();
      continue;
    }
    resolved.push(segment.toLowerCase());
  }
  return `/${resolved.join('/')}`;
}

/**
 * Normalizes a URL pathname with multi-pass percent-decoding and dot-segment resolution
 * so route security guards and analytics policies evaluate identical canonical paths.
 */
export function normalizeSecurityPathname(pathname: string): NormalizedSecurityPathname | null {
  if (typeof pathname !== 'string') {
    return null;
  }

  const withoutQuery = pathname.split(/[?#]/, 1)[0] ?? '';
  let safe = !UNSAFE_PATH_CHAR_PATTERN.test(withoutQuery);
  const raw = resolveNormalizedSegments(withoutQuery);

  let decoded = withoutQuery;
  for (let pass = 0; pass < MAX_DECODE_PASSES; pass += 1) {
    if (!decoded.includes('%')) {
      break;
    }
    if (INVALID_PERCENT_ESCAPE_PATTERN.test(decoded)) {
      safe = false;
    }
    const next = decoded.replace(/(?:%[0-9A-Fa-f]{2})+/g, (run) => {
      const result = decodePercentRun(run);
      if (!result.valid) {
        safe = false;
      }
      return result.value;
    });
    if (UNSAFE_PATH_CHAR_PATTERN.test(next)) {
      safe = false;
    }
    if (next === decoded) {
      break;
    }
    decoded = next;
  }

  if (decoded.includes('%') && INVALID_PERCENT_ESCAPE_PATTERN.test(decoded)) {
    safe = false;
  }

  const canonical = resolveNormalizedSegments(decoded);
  return { raw, canonical, safe };
}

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

/**
 * Returns true when a pathname is blocked from analytics because it targets a
 * Stage 1, Stage 2, or Stage 3 child- or youth-directed course (ages 2 to 14,
 * or any subpath beneath it), any interactive /practice route under /learn/,
 * or a malformed/unsafe pathname (fail closed).
 */
export function isChildDirectedAnalyticsBlockedPath(pathname: string): boolean {
  const normalized = normalizeSecurityPathname(pathname);
  if (!normalized || !normalized.safe) {
    return true;
  }

  return (
    matchesAnyPrefix(normalized.raw, NORMALIZED_CHILD_DIRECTED_PREFIXES) ||
    matchesAnyPrefix(normalized.canonical, NORMALIZED_CHILD_DIRECTED_PREFIXES) ||
    matchesLearnPracticePath(normalized.raw) ||
    matchesLearnPracticePath(normalized.canonical)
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
 * Fails closed on Stage 1, Stage 2, and Stage 3 child- and youth-directed
 * courses (ages 2 to 14), interactive practice routes, private routes,
 * malformed encodings, backslashes, and control characters.
 */
export function isAnalyticsAllowedForPath(pathname: string): boolean {
  const normalized = normalizeSecurityPathname(pathname);
  if (!normalized || !normalized.safe) {
    return false;
  }

  if (isChildDirectedAnalyticsBlockedPath(pathname)) {
    return false;
  }

  return !(
    matchesAnyPrefix(normalized.raw, NORMALIZED_PRIVATE_PREFIXES) ||
    matchesAnyPrefix(normalized.canonical, NORMALIZED_PRIVATE_PREFIXES)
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
