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
import {
  PRESS_BRAND_MARKS,
  PRESS_CHANNEL_BANNERS,
  PRESS_OG_CARDS,
  PRESS_SCREENSHOTS,
  PRESS_VIDEO_LOOPS,
  getSafeAssetUrl,
} from '#lib/domain/press/press-kit-data.ts';

export interface SitemapImageEntry {
  readonly loc: string;
  readonly title?: string;
  readonly caption?: string;
}

export interface SitemapVideoEntry {
  readonly thumbnailLoc: string;
  readonly title: string;
  readonly description: string;
  readonly contentLoc: string;
  readonly durationSeconds?: number;
  readonly publicationDate?: string;
}

export interface SitemapRoute {
  readonly path: string;
  readonly lastmod?: string;
  readonly changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  readonly priority?: string;
  readonly images?: readonly SitemapImageEntry[];
  readonly videos?: readonly SitemapVideoEntry[];
}

const SITEMAP_NS = 'http://www.sitemaps.org/schemas/sitemap/0.9';
const SITEMAP_IMAGE_NS = 'http://www.google.com/schemas/sitemap-image/1.1';
const SITEMAP_VIDEO_NS = 'http://www.google.com/schemas/sitemap-video/1.1';
const GENERAL_OG_IMAGE_URL = getSafeAssetUrl('social/og-general.png');
const SUBITIZING_OG_IMAGE_URL = getSafeAssetUrl('social/og-subitizing.png');
const FRACTIONS_OG_IMAGE_URL = getSafeAssetUrl('social/og-fractions.png');
const PRESS_VIDEO_PUBLICATION_DATE = '2026-12-21';
const DURATION_SECONDS_PATTERN = /^(\d+)s$/i;
const ALLOWED_MEDIA_HOSTS = new Set<string>(['assets.studytree.org', 'studytree.org']);

function parseDurationLabelSeconds(label: string): number | undefined {
  const match = DURATION_SECONDS_PATTERN.exec(label.trim());
  if (!match) return undefined;
  const seconds = Number(match[1]);
  return Number.isInteger(seconds) && seconds > 0 ? seconds : undefined;
}

const PRESS_KIT_SITEMAP_IMAGES: readonly SitemapImageEntry[] = PRESS_BRAND_MARKS.map((mark) => ({
  loc: mark.pngUrl,
}));

const PRESS_SOCIAL_SITEMAP_IMAGES: readonly SitemapImageEntry[] = [
  ...PRESS_OG_CARDS.map((card) => ({ loc: card.pngUrl })),
  ...PRESS_CHANNEL_BANNERS.flatMap((banner) => [{ loc: banner.lightUrl }, { loc: banner.darkUrl }]),
];

const PRESS_MEDIA_SITEMAP_IMAGES: readonly SitemapImageEntry[] = PRESS_SCREENSHOTS.map((shot) => ({
  loc: shot.url,
}));

const PRESS_MEDIA_SITEMAP_VIDEOS: readonly SitemapVideoEntry[] = PRESS_VIDEO_LOOPS.map((loop) => ({
  thumbnailLoc: loop.posterUrl,
  title: loop.title,
  description: loop.altText,
  contentLoc: loop.url,
  durationSeconds: parseDurationLabelSeconds(loop.durationLabel),
  publicationDate: PRESS_VIDEO_PUBLICATION_DATE,
}));

const LIVE_MATH_COURSE_SITEMAP_IMAGES: Readonly<Record<string, readonly SitemapImageEntry[]>> = {
  subitizing: [{ loc: SUBITIZING_OG_IMAGE_URL }],
  'fractions-decimals-percentages': [{ loc: FRACTIONS_OG_IMAGE_URL }],
};

/**
 * Core static public routes advertised to search engines via /sitemap.xml.
 * Private routes (/admin, /account, /family, /feedback, /logout), auth forms
 * (/login, /signup), and unlisted research routes (/try) are excluded by construction.
 */
export const CORE_PUBLIC_SITEMAP_ROUTES: readonly SitemapRoute[] = [
  {
    path: '/',
    lastmod: '2026-12-20',
    changefreq: 'weekly',
    priority: '1.0',
    images: [{ loc: GENERAL_OG_IMAGE_URL }],
  },
  { path: '/learn', lastmod: '2026-12-20', changefreq: 'weekly', priority: '0.9' },
  { path: '/learn/math', lastmod: '2026-12-20', changefreq: 'weekly', priority: '0.85' },
  {
    path: '/press',
    lastmod: '2026-12-28',
    changefreq: 'monthly',
    priority: '0.7',
    images: PRESS_KIT_SITEMAP_IMAGES,
  },
  {
    path: '/press/media',
    lastmod: '2026-12-28',
    changefreq: 'monthly',
    priority: '0.7',
    images: PRESS_MEDIA_SITEMAP_IMAGES,
    videos: PRESS_MEDIA_SITEMAP_VIDEOS,
  },
  {
    path: '/press/social',
    lastmod: '2026-12-28',
    changefreq: 'monthly',
    priority: '0.7',
    images: PRESS_SOCIAL_SITEMAP_IMAGES,
  },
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
    const courseImages = Object.hasOwn(LIVE_MATH_COURSE_SITEMAP_IMAGES, entry.courseSlug)
      ? LIVE_MATH_COURSE_SITEMAP_IMAGES[entry.courseSlug]
      : undefined;
    const coursePath = normalizeRoutePath(getMathCourseHref(entry.courseSlug));
    if (!isForbiddenSitemapPath(coursePath)) {
      routes.push({
        path: coursePath,
        lastmod: entry.updatedAt,
        changefreq: 'weekly',
        priority: '0.8',
        ...(courseImages ? { images: courseImages } : {}),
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
          ...(courseImages ? { images: courseImages } : {}),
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

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function sanitizeXmlText(value: string | undefined): string {
  if (typeof value !== 'string') return '';
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      out += ' ';
    } else {
      out += value[i];
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function hasForbiddenMediaPath(pathname: string): boolean {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return true;
  }
  if (hasControlChars(decoded) || decoded.includes('\\') || decoded.includes('..')) {
    return true;
  }
  const normalizedLower = normalizeRoutePath(decoded).toLowerCase();
  if (normalizedLower === '/') {
    return true;
  }
  if (
    matchesPathPrefix(normalizedLower, '/try') ||
    normalizedLower.includes('/try/') ||
    normalizedLower.endsWith('/try')
  ) {
    return true;
  }
  if (
    matchesPathPrefix(normalizedLower, '/practice') ||
    normalizedLower.includes('/practice/') ||
    normalizedLower.endsWith('/practice')
  ) {
    return true;
  }
  return false;
}

/**
 * Validates sitemap image and video URLs fail-closed against allowlisted
 * StudyTree HTTPS hosts and rejects control characters, traversal, and
 * unlisted /try or /practice paths.
 */
function normalizeSitemapMediaUrl(rawUrl: string | undefined): string | null {
  if (typeof rawUrl !== 'string' || hasControlChars(rawUrl)) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.includes('\\') || trimmed.includes('..')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username !== '' || parsed.password !== '' || parsed.port !== '') return null;
    if (!ALLOWED_MEDIA_HOSTS.has(parsed.hostname.toLowerCase())) return null;
    if (hasForbiddenMediaPath(parsed.pathname)) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function buildSitemapXml(
  rawOrigin: string | undefined,
  routes: readonly SitemapRoute[] = getPublicSitemapRoutes(),
): string {
  const origin = normalizeOrigin(rawOrigin);
  const seen = new Set<string>();
  const urlBlocks: string[] = [];
  let hasAnyImage = false;
  let hasAnyVideo = false;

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

    if (route.images && route.images.length > 0) {
      const seenImages = new Set<string>();
      for (const image of route.images) {
        const mediaLoc = normalizeSitemapMediaUrl(image?.loc);
        if (!mediaLoc || seenImages.has(mediaLoc)) continue;
        seenImages.add(mediaLoc);
        hasAnyImage = true;
        lines.push(
          '    <image:image>',
          `      <image:loc>${escapeXml(mediaLoc)}</image:loc>`,
          '    </image:image>',
        );
      }
    }

    if (route.videos && route.videos.length > 0) {
      const seenVideos = new Set<string>();
      for (const video of route.videos) {
        const thumbnailLoc = normalizeSitemapMediaUrl(video?.thumbnailLoc);
        const contentLoc = normalizeSitemapMediaUrl(video?.contentLoc);
        const title = sanitizeXmlText(video?.title);
        const description = sanitizeXmlText(video?.description);
        if (!thumbnailLoc || !contentLoc || !title || !description || seenVideos.has(contentLoc)) {
          continue;
        }
        seenVideos.add(contentLoc);
        hasAnyVideo = true;
        lines.push(
          '    <video:video>',
          `      <video:thumbnail_loc>${escapeXml(thumbnailLoc)}</video:thumbnail_loc>`,
          `      <video:title>${escapeXml(title)}</video:title>`,
          `      <video:description>${escapeXml(description)}</video:description>`,
          `      <video:content_loc>${escapeXml(contentLoc)}</video:content_loc>`,
        );
        if (
          typeof video.durationSeconds === 'number' &&
          Number.isInteger(video.durationSeconds) &&
          video.durationSeconds > 0
        ) {
          lines.push(`      <video:duration>${String(video.durationSeconds)}</video:duration>`);
        }
        const publicationDate = normalizeLastmod(video.publicationDate);
        if (publicationDate) {
          lines.push(
            `      <video:publication_date>${escapeXml(publicationDate)}</video:publication_date>`,
          );
        }
        lines.push(
          '      <video:family_friendly>yes</video:family_friendly>',
          '    </video:video>',
        );
      }
    }

    lines.push('  </url>');
    urlBlocks.push(lines.join('\n'));
  }

  const urlsetAttrs = [`xmlns="${SITEMAP_NS}"`];
  if (hasAnyImage) {
    urlsetAttrs.push(`xmlns:image="${SITEMAP_IMAGE_NS}"`);
  }
  if (hasAnyVideo) {
    urlsetAttrs.push(`xmlns:video="${SITEMAP_VIDEO_NS}"`);
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset ${urlsetAttrs.join(' ')}>`,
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
