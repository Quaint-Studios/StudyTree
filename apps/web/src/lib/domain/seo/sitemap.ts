import {
  getMathCourseBySlug,
  getMathCourseHref,
  getMathLessonHref,
} from '#lib/domain/curriculum/math-courses.ts';
import {
  LIVE_MATH_SEO_ENTRIES,
  hasBespokeMathCourseManifest,
  isMathCourseIndexable,
} from '#lib/domain/curriculum/math-manifests.ts';
import {
  INDEXABLE_MATH_SYLLABUS_META,
  hasMathCourseSyllabus,
} from '#lib/domain/curriculum/syllabi/index.ts';

export interface SitemapRoute {
  readonly path: string;
  readonly lastmod?: string;
  readonly changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  readonly priority?: string;
}

/**
 * Core static public routes advertised to search engines via /sitemap.xml.
 * Private routes (/admin, /account, /family, /feedback, /logout), auth forms
 * (/login, /signup), and unlisted research routes (/try) are excluded by construction.
 */
export const CORE_PUBLIC_SITEMAP_ROUTES: readonly SitemapRoute[] = [
  { path: '/', lastmod: '2026-12-20', changefreq: 'weekly', priority: '1.0' },
  { path: '/learn', lastmod: '2026-12-20', changefreq: 'weekly', priority: '0.9' },
  { path: '/learn/math', lastmod: '2026-12-20', changefreq: 'weekly', priority: '0.85' },
  { path: '/press', lastmod: '2026-12-16', changefreq: 'monthly', priority: '0.7' },
  { path: '/privacy', lastmod: '2026-12-20', changefreq: 'monthly', priority: '0.5' },
  { path: '/terms', lastmod: '2026-12-20', changefreq: 'monthly', priority: '0.5' },
];

const FORBIDDEN_SITEMAP_PREFIXES: readonly string[] = [
  '/try',
  '/login',
  '/signup',
  '/logout',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/account',
  '/admin',
  '/family',
  '/feedback',
  '/api',
  '/learn/progress',
];

function matchesPathPrefix(normalizedLowerPath: string, prefix: string): boolean {
  return normalizedLowerPath === prefix || normalizedLowerPath.startsWith(`${prefix}/`);
}

function isForbiddenSitemapPath(normalizedPath: string): boolean {
  const lower = normalizedPath.toLowerCase();

  for (const prefix of FORBIDDEN_SITEMAP_PREFIXES) {
    if (matchesPathPrefix(lower, prefix)) {
      return true;
    }
  }

  if (lower.endsWith('/practice') || lower.includes('/practice/')) {
    return true;
  }

  if (lower.startsWith('/learn/math/')) {
    const segments = lower.slice('/learn/math/'.length).split('/').filter(Boolean);
    const courseSlug = segments[0];
    if (!courseSlug || !isMathCourseIndexable(courseSlug)) {
      return true;
    }
    if (segments.length > 2) {
      return true;
    }
    if (segments.length === 2 && !hasBespokeMathCourseManifest(courseSlug)) {
      return true;
    }
  }

  return false;
}

/**
 * Derives indexable Mathematics course, ready lesson, and authored Open Syllabus
 * routes synchronously from the lightweight curriculum SEO registries.
 */
export function buildCurriculumSitemapRoutes(): readonly SitemapRoute[] {
  const routes: SitemapRoute[] = [];
  const liveCourseSlugs = new Set<string>();

  for (const entry of LIVE_MATH_SEO_ENTRIES) {
    if (!getMathCourseBySlug(entry.courseSlug) || !hasBespokeMathCourseManifest(entry.courseSlug)) {
      continue;
    }

    liveCourseSlugs.add(entry.courseSlug);
    const coursePath = normalizeRoutePath(getMathCourseHref(entry.courseSlug));
    if (!isForbiddenSitemapPath(coursePath)) {
      routes.push({
        path: coursePath,
        lastmod: entry.updatedAt,
        changefreq: 'weekly',
        priority: '0.8',
      });
    }

    for (const lesson of entry.readyLessons) {
      const lessonPath = normalizeRoutePath(getMathLessonHref(entry.courseSlug, lesson.lessonSlug));
      if (!isForbiddenSitemapPath(lessonPath)) {
        routes.push({
          path: lessonPath,
          lastmod: lesson.updatedAt,
          changefreq: 'weekly',
          priority: '0.8',
        });
      }
    }
  }

  for (const meta of INDEXABLE_MATH_SYLLABUS_META) {
    if (liveCourseSlugs.has(meta.courseSlug)) {
      continue;
    }
    if (!getMathCourseBySlug(meta.courseSlug) || !hasMathCourseSyllabus(meta.courseSlug)) {
      continue;
    }

    const syllabusPath = normalizeRoutePath(getMathCourseHref(meta.courseSlug));
    if (!isForbiddenSitemapPath(syllabusPath)) {
      routes.push({
        path: syllabusPath,
        lastmod: meta.updatedAt,
        changefreq: 'monthly',
        priority: '0.6',
      });
    }
  }

  return routes;
}

/**
 * Assembles the canonical deduplicated list of indexable public routes for /sitemap.xml
 * with fail-closed filtering against private, auth, practice, and unauthored routes.
 */
export function getPublicSitemapRoutes(): readonly SitemapRoute[] {
  const combined = [...CORE_PUBLIC_SITEMAP_ROUTES, ...buildCurriculumSitemapRoutes()];
  const seen = new Set<string>();
  const filtered: SitemapRoute[] = [];

  for (const route of combined) {
    const normalizedPath = normalizeRoutePath(route.path);
    if (seen.has(normalizedPath) || isForbiddenSitemapPath(normalizedPath)) {
      continue;
    }
    seen.add(normalizedPath);
    filtered.push({
      ...route,
      path: normalizedPath,
    });
  }

  return filtered;
}

/**
 * Canonical public content routes advertised to search engines via /sitemap.xml.
 * Derived from CORE_PUBLIC_SITEMAP_ROUTES and manifest-backed curriculum registries.
 */
export const PUBLIC_SITEMAP_ROUTES: readonly SitemapRoute[] = getPublicSitemapRoutes();

/**
 * Public unauthenticated auth routes included by the screenshot CLI alongside
 * sitemap routes, without polluting search engine indexing.
 */
export const PUBLIC_AUTH_SCREENSHOT_ROUTES: readonly string[] = ['/login', '/signup'];

export const DEFAULT_PUBLIC_ORIGIN = 'https://studytree.org';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function normalizeOrigin(
  rawOrigin: string | undefined,
  fallback: string = DEFAULT_PUBLIC_ORIGIN,
): string {
  const candidate = (rawOrigin ?? '').trim();
  for (const input of [candidate, fallback.trim(), DEFAULT_PUBLIC_ORIGIN]) {
    if (!input) continue;
    try {
      const parsed = new URL(input);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return parsed.origin;
      }
    } catch {
      // Fall through to next candidate.
    }
  }
  return DEFAULT_PUBLIC_ORIGIN;
}

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function normalizeLastmod(rawDate: string | undefined): string | null {
  if (typeof rawDate !== 'string') return null;
  const trimmed = rawDate.trim();
  const match = ISO_DATE_PATTERN.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

export function normalizeRoutePath(rawPath: string): string {
  const withoutHash = rawPath.split('#', 1)[0] ?? '';
  const withoutQuery = withoutHash.split('?', 1)[0] ?? '';
  const trimmed = withoutQuery.trim();
  if (!trimmed || trimmed === '/') return '/';
  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const collapsed = withLeadingSlash.replace(/\/{2,}/g, '/');
  return collapsed.length > 1 && collapsed.endsWith('/') ? collapsed.slice(0, -1) : collapsed;
}

export function buildSitemapXml(
  rawOrigin: string | undefined,
  routes: readonly SitemapRoute[] = getPublicSitemapRoutes(),
): string {
  const origin = normalizeOrigin(rawOrigin);
  const seen = new Set<string>();
  const urlBlocks: string[] = [];

  for (const route of routes) {
    const normalizedPath = normalizeRoutePath(route.path);
    if (seen.has(normalizedPath) || isForbiddenSitemapPath(normalizedPath)) continue;
    seen.add(normalizedPath);

    const loc = normalizedPath === '/' ? `${origin}/` : `${origin}${normalizedPath}`;
    const lines = ['  <url>', `    <loc>${escapeXml(loc)}</loc>`];
    const lastmod = normalizeLastmod(route.lastmod);
    if (lastmod) {
      lines.push(`    <lastmod>${escapeXml(lastmod)}</lastmod>`);
    }
    if (route.changefreq) {
      lines.push(`    <changefreq>${escapeXml(route.changefreq)}</changefreq>`);
    }
    if (route.priority) {
      lines.push(`    <priority>${escapeXml(route.priority)}</priority>`);
    }
    lines.push('  </url>');
    urlBlocks.push(lines.join('\n'));
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urlBlocks,
    '</urlset>',
    '',
  ].join('\n');
}

function unescapeXml(value: string): string {
  return value
    .replaceAll('&apos;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&gt;', '>')
    .replaceAll('&lt;', '<')
    .replaceAll('&amp;', '&');
}

/**
 * Extracts unique normalized route pathnames from a sitemap.xml payload.
 * When expectedOrigin is provided, URLs from other origins are ignored.
 */
export function parseSitemapPaths(xml: string, expectedOrigin?: string): string[] {
  const normalizedExpected = expectedOrigin ? normalizeOrigin(expectedOrigin) : undefined;
  const locPattern = /<loc>\s*([^<]+?)\s*<\/loc>/gi;
  const paths: string[] = [];
  const seen = new Set<string>();

  for (const match of xml.matchAll(locPattern)) {
    const rawLoc = unescapeXml(match[1] ?? '').trim();
    if (!rawLoc) continue;
    try {
      const parsed = new URL(rawLoc);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') continue;
      if (normalizedExpected && parsed.origin !== normalizedExpected) continue;
      const pathname = normalizeRoutePath(parsed.pathname);
      if (!seen.has(pathname)) {
        seen.add(pathname);
        paths.push(pathname);
      }
    } catch {
      // Ignore malformed <loc> entries cleanly.
    }
  }

  return paths;
}
