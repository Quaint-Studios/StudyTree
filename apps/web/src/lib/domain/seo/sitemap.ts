export interface SitemapRoute {
  readonly path: string;
  readonly lastmod?: string;
  readonly changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  readonly priority?: string;
}

/**
 * Canonical public content routes advertised to search engines via /sitemap.xml.
 * Private routes (/admin, /account, /logout) and auth forms (/login, /signup) are
 * intentionally excluded (fail-closed opt-in allowlist).
 */
export const PUBLIC_SITEMAP_ROUTES: readonly SitemapRoute[] = [
  { path: '/', lastmod: '2026-12-18', changefreq: 'weekly', priority: '1.0' },
  { path: '/learn', lastmod: '2026-12-18', changefreq: 'weekly', priority: '0.9' },
  { path: '/learn/math', lastmod: '2026-12-18', changefreq: 'weekly', priority: '0.85' },
  { path: '/learn/math/subitizing', lastmod: '2026-12-18', changefreq: 'weekly', priority: '0.8' },
  {
    path: '/learn/math/subitizing/flash-and-five-frames',
    lastmod: '2026-12-18',
    changefreq: 'weekly',
    priority: '0.8',
  },
  { path: '/press', lastmod: '2026-12-16', changefreq: 'monthly', priority: '0.7' },
  { path: '/privacy', lastmod: '2026-12-18', changefreq: 'monthly', priority: '0.5' },
  { path: '/terms', lastmod: '2026-12-18', changefreq: 'monthly', priority: '0.5' },
];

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
  routes: readonly SitemapRoute[] = PUBLIC_SITEMAP_ROUTES,
): string {
  const origin = normalizeOrigin(rawOrigin);
  const seen = new Set<string>();
  const urlBlocks: string[] = [];

  for (const route of routes) {
    const normalizedPath = normalizeRoutePath(route.path);
    if (seen.has(normalizedPath)) continue;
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
