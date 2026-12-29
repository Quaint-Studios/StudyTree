import { normalizeOrigin, normalizeRoutePath } from '#lib/domain/seo/sitemap.ts';

export const SITE_NAME = 'StudyTree';
export const SITE_ORIGIN = 'https://studytree.org';
export const ASSETS_ORIGIN = 'https://assets.studytree.org';

export type RobotsDirective =
  | 'index, follow'
  | 'noindex, follow'
  | 'noindex, nofollow'
  | 'noindex, nofollow, noarchive, nosnippet';
export type OgType = 'website' | 'article';
export type TwitterCard = 'summary_large_image' | 'summary';

export interface HreflangAlternate {
  readonly lang: string;
  readonly href: string;
}

export interface OgImageSpec {
  readonly url: string;
  readonly width?: number;
  readonly height?: number;
  readonly alt?: string;
}

export interface ResolvedOgImage {
  readonly url: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
}

export interface SeoMetaInput {
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly origin?: string;
  readonly robots?: RobotsDirective;
  readonly ogType?: OgType;
  readonly ogLocale?: string;
  readonly ogTitle?: string;
  readonly ogDescription?: string;
  readonly image?: OgImageSpec;
  readonly imageAlt?: string;
  readonly twitterCard?: TwitterCard;
  readonly alternates?: readonly HreflangAlternate[];
}

export interface ResolvedSeoMeta {
  readonly siteName: string;
  readonly title: string;
  readonly description: string;
  readonly path: string;
  readonly canonicalUrl: string;
  readonly robots: RobotsDirective;
  readonly ogType: OgType;
  readonly ogLocale: string;
  readonly ogUrl: string;
  readonly ogTitle: string;
  readonly ogDescription: string;
  readonly imageUrl: string;
  readonly imageWidth: number;
  readonly imageHeight: number;
  readonly imageAlt: string;
  readonly twitterCard: TwitterCard;
  readonly alternates: readonly HreflangAlternate[];
}

export const OG_IMAGES = {
  general: {
    url: `${ASSETS_ORIGIN}/social/og-general.png`,
    width: 1200,
    height: 630,
    alt: 'StudyTree: free, open-source interactive lessons from early childhood to graduate level.',
  },
  subitizing: {
    url: `${ASSETS_ORIGIN}/social/og-subitizing.png`,
    width: 1200,
    height: 630,
    alt: 'StudyTree Subitizing interactive lesson with dot patterns, five-frames, and ten-frames.',
  },
  fractions: {
    url: `${ASSETS_ORIGIN}/social/og-fractions.png`,
    width: 1200,
    height: 630,
    alt: 'StudyTree Stage 2 Fractions interactive lessons with fraction bars, bare number lines, and visual equivalence proofs.',
  },
  press: {
    url: `${ASSETS_ORIGIN}/social/og-press.png`,
    width: 1200,
    height: 630,
    alt: 'StudyTree Press and Media Kit with official brand marks, screenshots, and project facts.',
  },
} as const satisfies Record<'general' | 'subitizing' | 'fractions' | 'press', ResolvedOgImage>;

export type OgImageKey = keyof typeof OG_IMAGES;

/**
 * Resolves an OpenGraph image key against OG_IMAGES with prototype-safe lookup.
 * Falls back to OG_IMAGES.general when omitted or unrecognized at runtime.
 */
export function resolveOgImageByKey(key?: OgImageKey): ResolvedOgImage {
  if (typeof key === 'string' && Object.hasOwn(OG_IMAGES, key)) {
    return OG_IMAGES[key];
  }
  return OG_IMAGES.general;
}

const ALLOWED_IMAGE_HOSTS = new Set<string>(['assets.studytree.org', 'studytree.org']);
const ALLOWED_ALTERNATE_HOSTS = new Set<string>(['studytree.org']);
const ALLOWED_ROBOTS = new Set<RobotsDirective>([
  'index, follow',
  'noindex, follow',
  'noindex, nofollow',
  'noindex, nofollow, noarchive, nosnippet',
]);
const ALLOWED_OG_TYPES = new Set<OgType>(['website', 'article']);
const ALLOWED_TWITTER_CARDS = new Set<TwitterCard>(['summary_large_image', 'summary']);
const HREFLANG_PATTERN = /^(?:x-default|[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*)$/i;
const OG_LOCALE_PATTERN = /^[A-Za-z]{2,3}(?:_[A-Za-z]{2,4})?$/;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function stripControlChars(value: string): string {
  let out = '';
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      out += ' ';
    } else {
      out += value[i];
    }
  }
  return out;
}

function sanitizeText(value: string | undefined): string {
  if (typeof value !== 'string') return '';
  return stripControlChars(value).replace(/\s+/g, ' ').trim();
}

function sanitizePositiveInt(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    return fallback;
  }
  return value;
}

function resolveAllowedHttpsUrl(
  rawUrl: string | undefined,
  allowedHosts: ReadonlySet<string>,
): URL | null {
  if (typeof rawUrl !== 'string' || hasControlChars(rawUrl)) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username !== '' || parsed.password !== '' || parsed.port !== '') return null;
    if (!allowedHosts.has(parsed.hostname.toLowerCase())) return null;
    return parsed;
  } catch {
    return null;
  }
}

function resolveOgImage(
  image: OgImageSpec | undefined,
  overrideAlt: string | undefined,
): ResolvedOgImage {
  const explicitAlt = sanitizeText(overrideAlt);
  const parsedUrl = resolveAllowedHttpsUrl(image?.url, ALLOWED_IMAGE_HOSTS);

  if (!parsedUrl) {
    return {
      url: OG_IMAGES.general.url,
      width: OG_IMAGES.general.width,
      height: OG_IMAGES.general.height,
      alt: explicitAlt || OG_IMAGES.general.alt,
    };
  }

  const specAlt = sanitizeText(image?.alt);
  return {
    url: parsedUrl.href,
    width: sanitizePositiveInt(image?.width, OG_IMAGES.general.width),
    height: sanitizePositiveInt(image?.height, OG_IMAGES.general.height),
    alt: explicitAlt || specAlt || OG_IMAGES.general.alt,
  };
}

function sanitizeAlternates(
  alternates: readonly HreflangAlternate[] | undefined,
): readonly HreflangAlternate[] {
  if (!Array.isArray(alternates) || alternates.length === 0) {
    return [];
  }

  const resolved: HreflangAlternate[] = [];
  const seenLangs = new Set<string>();

  for (const entry of alternates) {
    if (
      !entry ||
      typeof entry.lang !== 'string' ||
      typeof entry.href !== 'string' ||
      hasControlChars(entry.lang)
    ) {
      continue;
    }
    const lang = entry.lang.trim();
    if (!lang || !HREFLANG_PATTERN.test(lang)) {
      continue;
    }
    const langKey = lang.toLowerCase();
    if (seenLangs.has(langKey)) {
      continue;
    }
    const parsedHref = resolveAllowedHttpsUrl(entry.href, ALLOWED_ALTERNATE_HOSTS);
    if (!parsedHref) {
      continue;
    }
    const normalizedPath = normalizeRoutePath(parsedHref.pathname);
    const cleanHref =
      normalizedPath === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${normalizedPath}`;
    seenLangs.add(langKey);
    resolved.push({ lang, href: cleanHref });
  }

  return resolved;
}

function resolveOgLocale(rawLocale: string | undefined): string {
  if (typeof rawLocale !== 'string' || hasControlChars(rawLocale)) return 'en_US';
  const trimmed = rawLocale.trim();
  if (!trimmed || !OG_LOCALE_PATTERN.test(trimmed)) {
    return 'en_US';
  }
  return trimmed;
}

/**
 * Resolves and sanitizes route SEO metadata into normalized head values.
 * Strips query strings and fragments from canonical URLs, validates social
 * image URLs against allowlisted HTTPS hosts, and filters hreflang alternates.
 */
export function resolveSeoMeta(input: SeoMetaInput): ResolvedSeoMeta {
  const origin = normalizeOrigin(input.origin, SITE_ORIGIN);
  const rawPath = typeof input.path === 'string' ? stripControlChars(input.path) : '/';
  const normalizedPath = normalizeRoutePath(rawPath);
  const canonicalUrl = normalizedPath === '/' ? `${origin}/` : `${origin}${normalizedPath}`;

  const title = sanitizeText(input.title) || SITE_NAME;
  const description = sanitizeText(input.description);
  const ogTitle = sanitizeText(input.ogTitle) || title;
  const ogDescription = sanitizeText(input.ogDescription) || description;

  const robots: RobotsDirective =
    input.robots && ALLOWED_ROBOTS.has(input.robots) ? input.robots : 'index, follow';
  const ogType: OgType =
    input.ogType && ALLOWED_OG_TYPES.has(input.ogType) ? input.ogType : 'website';
  const twitterCard: TwitterCard =
    input.twitterCard && ALLOWED_TWITTER_CARDS.has(input.twitterCard)
      ? input.twitterCard
      : 'summary_large_image';
  const ogLocale = resolveOgLocale(input.ogLocale);
  const image = resolveOgImage(input.image, input.imageAlt);
  const alternates = sanitizeAlternates(input.alternates);

  return {
    siteName: SITE_NAME,
    title,
    description,
    path: normalizedPath,
    canonicalUrl,
    robots,
    ogType,
    ogLocale,
    ogUrl: canonicalUrl,
    ogTitle,
    ogDescription,
    imageUrl: image.url,
    imageWidth: image.width,
    imageHeight: image.height,
    imageAlt: image.alt,
    twitterCard,
    alternates,
  };
}
