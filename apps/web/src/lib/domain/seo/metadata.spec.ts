import { describe, expect, it } from 'vitest';
import {
  ASSETS_ORIGIN,
  OG_IMAGES,
  SITE_NAME,
  SITE_ORIGIN,
  resolveOgImageByKey,
  resolveSeoMeta,
  type OgImageKey,
  type OgType,
  type RobotsDirective,
  type TwitterCard,
} from '#lib/domain/seo/metadata.ts';

describe('SEO metadata domain resolver', () => {
  it('resolves defaults cleanly for the landing route', () => {
    const meta = resolveSeoMeta({
      title: 'StudyTree - Free Interactive STEM, Languages, and Art',
      description:
        'Free, open-source interactive lessons from early childhood to graduate level, built around visual mastery and clear prerequisites.',
      path: '/',
    });

    expect(meta).toEqual({
      siteName: SITE_NAME,
      title: 'StudyTree - Free Interactive STEM, Languages, and Art',
      description:
        'Free, open-source interactive lessons from early childhood to graduate level, built around visual mastery and clear prerequisites.',
      path: '/',
      canonicalUrl: `${SITE_ORIGIN}/`,
      robots: 'index, follow',
      ogType: 'website',
      ogLocale: 'en_US',
      ogUrl: `${SITE_ORIGIN}/`,
      ogTitle: 'StudyTree - Free Interactive STEM, Languages, and Art',
      ogDescription:
        'Free, open-source interactive lessons from early childhood to graduate level, built around visual mastery and clear prerequisites.',
      imageUrl: OG_IMAGES.general.url,
      imageWidth: 1200,
      imageHeight: 630,
      imageAlt: OG_IMAGES.general.alt,
      twitterCard: 'summary_large_image',
      alternates: [],
    });
  });

  it('normalizes canonical URLs by stripping query params, hashes, and subpath trailing slashes', () => {
    const rootWithParams = resolveSeoMeta({
      title: 'Home',
      description: 'Landing page',
      path: '/?utm_source=social#hero',
    });
    expect(rootWithParams.canonicalUrl).toBe('https://studytree.org/');
    expect(rootWithParams.ogUrl).toBe('https://studytree.org/');

    const subpath = resolveSeoMeta({
      title: 'Subitizing | StudyTree',
      description: 'Subitizing exercise',
      path: '///learn/math/subitizing/?v=2#practice',
    });
    expect(subpath.path).toBe('/learn/math/subitizing');
    expect(subpath.canonicalUrl).toBe('https://studytree.org/learn/math/subitizing');

    const withUnsafeOrigin = resolveSeoMeta({
      title: 'Press | StudyTree',
      description: 'Press kit',
      path: 'press/',
      origin: 'javascript:alert(1)',
    });
    expect(withUnsafeOrigin.canonicalUrl).toBe('https://studytree.org/press');
  });

  it('supports allowlisted OG image presets, custom overrides, and explicit imageAlt', () => {
    const subitizingMeta = resolveSeoMeta({
      title: 'Subitizing (Stage 1 Math) | StudyTree',
      description: 'Practice recognizing small quantities.',
      path: '/learn/math/subitizing',
      image: OG_IMAGES.subitizing,
      robots: 'index, follow',
      ogType: 'article',
      ogLocale: 'en_GB',
      ogTitle: 'Subitizing Visual Practice',
      ogDescription: 'Recognize quantities 1 to 10 at a glance.',
      twitterCard: 'summary',
    });

    expect(subitizingMeta.imageUrl).toBe(`${ASSETS_ORIGIN}/social/og-subitizing.png`);
    expect(subitizingMeta.imageWidth).toBe(1200);
    expect(subitizingMeta.imageHeight).toBe(630);
    expect(subitizingMeta.imageAlt).toBe(OG_IMAGES.subitizing.alt);
    expect(subitizingMeta.ogType).toBe('article');
    expect(subitizingMeta.ogLocale).toBe('en_GB');
    expect(subitizingMeta.ogTitle).toBe('Subitizing Visual Practice');
    expect(subitizingMeta.ogDescription).toBe('Recognize quantities 1 to 10 at a glance.');
    expect(subitizingMeta.twitterCard).toBe('summary');

    const fractionsMeta = resolveSeoMeta({
      title: 'Fractions, Decimals & Percentages | StudyTree',
      description: 'Stage 2 interactive fraction bars and number lines.',
      path: '/learn/math/fractions-decimals-percentages',
      image: OG_IMAGES.fractions,
    });
    expect(fractionsMeta.imageUrl).toBe(`${ASSETS_ORIGIN}/social/og-fractions.png`);
    expect(fractionsMeta.imageWidth).toBe(1200);
    expect(fractionsMeta.imageHeight).toBe(630);
    expect(fractionsMeta.imageAlt).toBe(
      'StudyTree Stage 2 Fractions interactive lessons with fraction bars, bare number lines, and visual equivalence proofs.',
    );

    const pressMeta = resolveSeoMeta({
      title: 'Press & Media Kit | StudyTree',
      description: 'Official press kit.',
      path: '/press',
      image: OG_IMAGES.press,
      imageAlt: 'Custom press card alt text',
    });
    expect(pressMeta.imageUrl).toBe(`${ASSETS_ORIGIN}/social/og-press.png`);
    expect(pressMeta.imageAlt).toBe('Custom press card alt text');

    const apexHosted = resolveSeoMeta({
      title: 'Apex Image',
      description: 'Apex hosted image test.',
      path: '/learn',
      image: {
        url: 'https://studytree.org/og-custom.png',
        width: 1600,
        height: 900,
        alt: 'Apex hosted preview',
      },
    });
    expect(apexHosted.imageUrl).toBe('https://studytree.org/og-custom.png');
    expect(apexHosted.imageWidth).toBe(1600);
    expect(apexHosted.imageHeight).toBe(900);
    expect(apexHosted.imageAlt).toBe('Apex hosted preview');
  });

  it('rejects non-HTTPS, non-allowlisted, spoofed, and malformed image URLs safely', () => {
    const hostileUrls = [
      'http://assets.studytree.org/social/og-general.png',
      'javascript:alert(1)',
      'data:image/png;base64,AAAA',
      'https://evil.example/og-general.png',
      'https://assets.studytree.org.evil.example/social/og-general.png',
      'https://user:pass@assets.studytree.org/social/og-general.png',
      'https://assets.studytree.org:8443/social/og-general.png',
      'https://assets.studytree.org/social/og.png\r\nX-Test: 1',
      'not a valid url',
      '',
    ];

    for (const url of hostileUrls) {
      const meta = resolveSeoMeta({
        title: 'Test',
        description: 'Desc',
        path: '/learn',
        image: { url, width: 500, height: 500, alt: 'Untrusted alt' },
      });
      expect(meta.imageUrl).toBe(OG_IMAGES.general.url);
      expect(meta.imageWidth).toBe(1200);
      expect(meta.imageHeight).toBe(630);
      expect(meta.imageAlt).toBe(OG_IMAGES.general.alt);
    }

    const badDimensions = resolveSeoMeta({
      title: 'Bad Dimensions',
      description: 'Desc',
      path: '/learn',
      image: {
        url: OG_IMAGES.general.url,
        width: -10,
        height: 12.5,
      },
    });
    expect(badDimensions.imageWidth).toBe(1200);
    expect(badDimensions.imageHeight).toBe(630);
  });

  it('sanitizes hreflang alternates to HTTPS studytree.org URLs with valid unique lang tags', () => {
    const meta = resolveSeoMeta({
      title: 'Learn | StudyTree',
      description: 'Browse courses.',
      path: '/learn',
      alternates: [
        { lang: 'en', href: 'https://studytree.org/learn/?utm=1#top' },
        { lang: 'EN', href: 'https://studytree.org/learn/duplicate' },
        { lang: 'es-419', href: 'https://studytree.org/es/learn/' },
        { lang: 'x-default', href: 'https://studytree.org/' },
        { lang: '', href: 'https://studytree.org/empty' },
        { lang: 'en" onclick="alert(1)', href: 'https://studytree.org/xss' },
        { lang: 'fr', href: 'http://studytree.org/fr/learn' },
        { lang: 'de', href: 'https://evil.example/de/learn' },
        { lang: 'ja', href: 'https://studytree.org.evil.example/ja/learn' },
        { lang: 'it', href: 'https://assets.studytree.org/it/learn' },
        { lang: 'pt', href: 'https://user@studytree.org/pt/learn' },
        { lang: 'ko', href: 'javascript:alert(1)' },
        { lang: 'zh\n', href: 'https://studytree.org/zh/learn' },
      ],
    });

    expect(meta.alternates).toEqual([
      { lang: 'en', href: 'https://studytree.org/learn' },
      { lang: 'es-419', href: 'https://studytree.org/es/learn' },
      { lang: 'x-default', href: 'https://studytree.org/' },
    ]);
  });

  it('sanitizes control characters and defends against invalid runtime enum values', () => {
    const meta = resolveSeoMeta({
      title: '  Sign In\r\n\t| StudyTree  ',
      description: 'Line one\u0000\nLine two',
      path: '/login\u0000?next=/admin',
      robots: 'invalid, value' as RobotsDirective,
      ogType: 'video' as OgType,
      twitterCard: 'player' as TwitterCard,
      ogLocale: 'en_US\r\nBad',
    });

    expect(meta.title).toBe('Sign In | StudyTree');
    expect(meta.description).toBe('Line one Line two');
    expect(meta.path).toBe('/login');
    expect(meta.robots).toBe('index, follow');
    expect(meta.ogType).toBe('website');
    expect(meta.twitterCard).toBe('summary_large_image');
    expect(meta.ogLocale).toBe('en_US');
  });

  it('falls back to SITE_NAME when title is blank after sanitization', () => {
    const meta = resolveSeoMeta({
      title: '   \r\n  ',
      description: '',
      path: '/',
      robots: 'noindex, nofollow',
    });

    expect(meta.title).toBe(SITE_NAME);
    expect(meta.ogTitle).toBe(SITE_NAME);
    expect(meta.robots).toBe('noindex, nofollow');
  });

  it('resolves OG images by typed key safely and falls back to general for unknown or prototype keys', () => {
    expect(resolveOgImageByKey('general')).toEqual(OG_IMAGES.general);
    expect(resolveOgImageByKey('subitizing')).toEqual(OG_IMAGES.subitizing);
    expect(resolveOgImageByKey('fractions')).toEqual(OG_IMAGES.fractions);
    expect(resolveOgImageByKey('press')).toEqual(OG_IMAGES.press);
    expect(resolveOgImageByKey(undefined)).toEqual(OG_IMAGES.general);
    expect(resolveOgImageByKey('unknown' as OgImageKey)).toEqual(OG_IMAGES.general);
    expect(resolveOgImageByKey('__proto__' as OgImageKey)).toEqual(OG_IMAGES.general);
    expect(resolveOgImageByKey('constructor' as OgImageKey)).toEqual(OG_IMAGES.general);
    expect(resolveOgImageByKey('toString' as OgImageKey)).toEqual(OG_IMAGES.general);
  });
});
