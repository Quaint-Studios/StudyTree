import { describe, expect, it } from 'vitest';
import {
  PRESS_ALT_TEXTS,
  PRESS_ASSETS_ORIGIN,
  PRESS_BOILERPLATE_LONG,
  PRESS_BOILERPLATE_LONG_PARAGRAPHS,
  PRESS_BOILERPLATE_SHORT,
  PRESS_BRAND_DONTS,
  PRESS_BRAND_DOS,
  PRESS_BRAND_MARKS,
  PRESS_BUNDLE_URL,
  PRESS_CHANNEL_BANNERS,
  PRESS_COLOR_PALETTE,
  PRESS_CONTACT,
  PRESS_ENTITY_STATEMENT,
  PRESS_FACTS,
  PRESS_FUNDING_STATEMENT,
  PRESS_MEDIA_UNAVAILABLE_NOTICE,
  PRESS_OG_CARDS,
  PRESS_OG_IMAGE_URL,
  PRESS_RESPONSIVE_STILL_SIZES,
  PRESS_SCREENSHOTS,
  PRESS_SOCIAL_ICON_DOWNLOADS,
  PRESS_TABS,
  PRESS_VERSION_TAG,
  PRESS_VIDEO_LOOPS,
  getSafeAssetUrl,
} from '#lib/domain/press/press-kit-data.ts';

describe('getSafeAssetUrl', () => {
  it('resolves valid relative paths, leading-slash paths, and canonical origin URLs', () => {
    expect(getSafeAssetUrl('press/studytree-press-kit.zip')).toBe(
      `${PRESS_ASSETS_ORIGIN}/press/studytree-press-kit.zip`,
    );
    expect(getSafeAssetUrl('/press/brand/studytree-mark-light@2x.png')).toBe(
      `${PRESS_ASSETS_ORIGIN}/press/brand/studytree-mark-light@2x.png`,
    );
    expect(getSafeAssetUrl(`  ${PRESS_ASSETS_ORIGIN}/social/og-press.png  `)).toBe(
      `${PRESS_ASSETS_ORIGIN}/social/og-press.png`,
    );
  });

  it('rejects non-string, empty, and directory-only asset paths', () => {
    expect(() => getSafeAssetUrl(null as unknown as string)).toThrow(RangeError);
    expect(() => getSafeAssetUrl(undefined as unknown as string)).toThrow(RangeError);
    expect(() => getSafeAssetUrl('')).toThrow(RangeError);
    expect(() => getSafeAssetUrl('   ')).toThrow(RangeError);
    expect(() => getSafeAssetUrl('/')).toThrow(RangeError);
    expect(() => getSafeAssetUrl('press/')).toThrow(RangeError);
    expect(() => getSafeAssetUrl(`${PRESS_ASSETS_ORIGIN}/`)).toThrow(RangeError);
  });

  it('rejects path traversal, dot segments, backslashes, queries, hashes, and percent encoding', () => {
    const invalidPaths = [
      '../secret.png',
      'press/../secret.png',
      'press/..',
      '/press/./logo.svg',
      'press/brand/..logo.svg',
      'press\\brand\\logo.svg',
      'press/logo.svg?download=1',
      'press/logo.svg#top',
      'press/%2e%2e/secret.png',
      'press/logo%20file.png',
      'press//logo.svg',
      'press/.hidden.png',
      'press/-leading-dash.png',
    ];

    for (const candidate of invalidPaths) {
      expect(() => getSafeAssetUrl(candidate), `expected rejection for ${candidate}`).toThrow(
        RangeError,
      );
    }
  });

  it('rejects alternate origins, protocol-relative URLs, credentials, and unsafe schemes', () => {
    const invalidOrigins = [
      'https://evil.example/press/logo.svg',
      'http://assets.studytree.org/press/logo.svg',
      'https://assets.studytree.org.evil.example/press/logo.svg',
      '//evil.example/press/logo.svg',
      'javascript:alert(1)',
      'data:image/svg+xml,<svg/>',
      'file:///etc/passwd',
      'https://user:pass@assets.studytree.org/press/logo.svg',
      'ftp://assets.studytree.org/press/logo.svg',
    ];

    for (const candidate of invalidOrigins) {
      expect(() => getSafeAssetUrl(candidate), `expected rejection for ${candidate}`).toThrow(
        RangeError,
      );
    }
  });

  it('rejects ASCII and C1 control characters anywhere in the path', () => {
    const withControlChars = [
      'press/logo\u0000.svg',
      'press/logo\n.svg',
      'press/logo\r.svg',
      'press/logo\t.svg',
      'press/logo\u001f.svg',
      'press/logo\u007f.svg',
      'press/logo\u0085.svg',
      'press/logo\u009f.svg',
    ];

    for (const candidate of withControlChars) {
      expect(() => getSafeAssetUrl(candidate)).toThrow(RangeError);
    }
  });
});

describe('press kit data invariants', () => {
  it('keeps every published asset URL under the verified canonical assets origin', () => {
    const allAssetUrls: string[] = [
      PRESS_BUNDLE_URL,
      PRESS_OG_IMAGE_URL,
      ...PRESS_BRAND_MARKS.flatMap((mark) => [mark.svgUrl, mark.pngUrl]),
      ...PRESS_SCREENSHOTS.flatMap((shot) => [
        shot.url,
        ...shot.previewWebpVariants.map((variant) => variant.url),
      ]),
      ...PRESS_VIDEO_LOOPS.flatMap((loop) => [loop.url, loop.posterUrl]),
      ...PRESS_OG_CARDS.flatMap((card) => [card.pngUrl, card.webpUrl]),
      ...PRESS_CHANNEL_BANNERS.flatMap((banner) => [banner.lightUrl, banner.darkUrl]),
      ...Object.values(PRESS_SOCIAL_ICON_DOWNLOADS),
    ];

    expect(allAssetUrls.length).toBeGreaterThan(20);
    for (const url of allAssetUrls) {
      expect(url.startsWith(`${PRESS_ASSETS_ORIGIN}/`)).toBe(true);
      expect(getSafeAssetUrl(url)).toBe(url);
    }
  });

  it('defines unique ids across tabs, facts, swatches, marks, screenshots, videos, OG cards, and banners', () => {
    const collections = [
      PRESS_TABS,
      PRESS_FACTS,
      PRESS_COLOR_PALETTE,
      PRESS_BRAND_MARKS,
      PRESS_SCREENSHOTS,
      PRESS_VIDEO_LOOPS,
      PRESS_OG_CARDS,
      PRESS_CHANNEL_BANNERS,
    ];

    for (const collection of collections) {
      const ids = collection.map((item) => item.id);
      expect(new Set(ids).size).toBe(ids.length);
    }

    expect(PRESS_TABS.map((tab) => tab.id)).toEqual(['kit', 'media', 'social']);
    expect(PRESS_FACTS).toHaveLength(10);
    expect(PRESS_BRAND_MARKS).toHaveLength(4);
    expect(PRESS_COLOR_PALETTE).toHaveLength(8);
    expect(PRESS_SCREENSHOTS).toHaveLength(22);
    expect(PRESS_VIDEO_LOOPS).toHaveLength(11);
    expect(PRESS_OG_CARDS).toHaveLength(5);
    expect(PRESS_CHANNEL_BANNERS).toHaveLength(5);

    const screenshotPreviewKinds = new Set(PRESS_SCREENSHOTS.map((shot) => shot.previewKind));
    expect(screenshotPreviewKinds.has('family-dashboard')).toBe(true);
    expect(screenshotPreviewKinds.has('account-privacy')).toBe(true);
    expect(screenshotPreviewKinds.has('integral-calculus-syllabus')).toBe(true);
    expect(screenshotPreviewKinds.has('guest-claim-banner')).toBe(true);
    expect(screenshotPreviewKinds.has('feedback-inbox')).toBe(true);
    expect(screenshotPreviewKinds.has('fractions-bar')).toBe(true);
    expect(screenshotPreviewKinds.has('fractions-number-line')).toBe(true);
    expect(screenshotPreviewKinds.has('fractions-equivalence')).toBe(true);
    expect(screenshotPreviewKinds.has('fractions-benchmarks')).toBe(true);
    expect(screenshotPreviewKinds.has('fractions-hub')).toBe(true);
    expect(screenshotPreviewKinds.has('subitizing-twin-frame')).toBe(true);

    const videoPreviewKinds = new Set(PRESS_VIDEO_LOOPS.map((loop) => loop.previewKind));
    expect(videoPreviewKinds.has('family-child-mode')).toBe(true);
    expect(videoPreviewKinds.has('fractions-bar-proof')).toBe(true);
    expect(videoPreviewKinds.has('fractions-number-line')).toBe(true);
    expect(videoPreviewKinds.has('fractions-equivalence')).toBe(true);

    const ogFractions = PRESS_OG_CARDS.find((card) => card.id === 'og-fractions');
    expect(ogFractions).toMatchObject({
      name: 'og-fractions',
      title: 'Fractions: See why more cuts shrink each piece.',
      subtitle:
        'Stage 2 Elementary Mathematics. Explore fraction bars, bare number lines, equivalence, and benchmarks right away as a guest.',
      dimensions: '1200x630 (1.91:1)',
      aspectRatio: '1.91 / 1',
      capLabel: '<= 950 KB Bluesky Safe',
      pngUrl: `${PRESS_ASSETS_ORIGIN}/social/og-fractions.png`,
      webpUrl: `${PRESS_ASSETS_ORIGIN}/social/og-fractions.webp`,
    });

    const bannerBluesky = PRESS_CHANNEL_BANNERS.find((banner) => banner.id === 'banner-bluesky');
    expect(bannerBluesky).toMatchObject({
      title: 'Bluesky / Mastodon Header',
      dimensions: '1500x500 (3:1) | Max 2 MB',
      aspectRatio: '3 / 1',
      safeZoneNote: 'Center 1000x340px safe zone; lower-left 260x180px clear for profile avatar.',
      lightUrl: `${PRESS_ASSETS_ORIGIN}/social/banner-bluesky-light.png`,
      darkUrl: `${PRESS_ASSETS_ORIGIN}/social/banner-bluesky-dark.png`,
    });

    const overviewStill = PRESS_SCREENSHOTS.find(
      (shot) => shot.id === 'subitizing-overview-desktop-light',
    );
    expect(overviewStill?.meta).toContain('9-Round Guide & Parent Notes');
    expect(PRESS_ALT_TEXTS.subitizingLessonOverview).toContain('9 untimed rounds');

    for (const shot of PRESS_SCREENSHOTS) {
      expect(shot.title.trim().length).toBeGreaterThan(0);
      expect(shot.meta.trim().length).toBeGreaterThan(0);
      expect(shot.url.endsWith(`/${shot.filename}`)).toBe(true);
    }

    for (const loop of PRESS_VIDEO_LOOPS) {
      expect(loop.meta.trim().length).toBeGreaterThan(0);
      expect(loop.url.endsWith(`/${loop.filename}`)).toBe(true);
      expect(loop.title).toBe(`${loop.filename} (${loop.durationLabel} Silent Loop)`);
    }
  });

  it('maintains approved boilerplate copy, entity/funding statements, contact details, and alt texts', () => {
    expect(PRESS_VERSION_TAG).toBe('Updated December 2026');
    expect(PRESS_BOILERPLATE_SHORT).toContain('StudyTree');
    expect(PRESS_BOILERPLATE_LONG_PARAGRAPHS).toHaveLength(3);
    expect(PRESS_BOILERPLATE_LONG).toBe(PRESS_BOILERPLATE_LONG_PARAGRAPHS.join('\n\n'));
    expect(PRESS_ENTITY_STATEMENT).toContain('Quaint Studios LLC');
    expect(PRESS_FUNDING_STATEMENT).toContain('Open Collective');
    expect(PRESS_CONTACT.pressEmail).toBe('press@studytree.org');
    expect(PRESS_CONTACT.founderEmail).toBe('kris@studytree.org');
    expect(PRESS_BRAND_DOS.length).toBeGreaterThanOrEqual(4);
    expect(PRESS_BRAND_DONTS.length).toBeGreaterThanOrEqual(4);

    for (const alt of Object.values(PRESS_ALT_TEXTS)) {
      expect(alt.trim().length).toBeGreaterThan(30);
    }
    for (const item of [
      ...PRESS_SCREENSHOTS,
      ...PRESS_VIDEO_LOOPS,
      ...PRESS_OG_CARDS,
      ...PRESS_CHANNEL_BANNERS,
    ]) {
      expect(item.altText.trim().length).toBeGreaterThan(30);
    }
  });

  it('contains zero internal upload placeholder copy, harmonized trademarks, unified icon metadata, and strict route exclusions', () => {
    const serialized = JSON.stringify({
      PRESS_VERSION_TAG,
      PRESS_BOILERPLATE_SHORT,
      PRESS_BOILERPLATE_LONG,
      PRESS_FACTS,
      PRESS_ENTITY_STATEMENT,
      PRESS_FUNDING_STATEMENT,
      PRESS_CONTACT,
      PRESS_BRAND_DOS,
      PRESS_BRAND_DONTS,
      PRESS_COLOR_PALETTE,
      PRESS_MEDIA_UNAVAILABLE_NOTICE,
      PRESS_ALT_TEXTS,
      PRESS_BRAND_MARKS,
      PRESS_SCREENSHOTS,
      PRESS_VIDEO_LOOPS,
      PRESS_OG_CARDS,
      PRESS_CHANNEL_BANNERS,
      PRESS_SOCIAL_ICON_DOWNLOADS,
    });

    const entityFact = PRESS_FACTS.find((fact) => fact.id === 'entity');
    expect(PRESS_BOILERPLATE_LONG).toContain('StudyTree\u2122');
    expect(entityFact?.value).toContain('StudyTree\u2122');
    expect(PRESS_ENTITY_STATEMENT).toContain('StudyTree\u2122');
    expect(serialized).not.toContain('(TM)');
    expect(PRESS_BOILERPLATE_LONG).toContain('CC0 1.0');
    expect(serialized).not.toContain('Awaiting R2 Upload');
    expect(serialized).not.toMatch(/\bor tracking\b/i);
    expect(serialized).not.toMatch(/guardian confirmation for learners under 13/i);
    expect(serialized).not.toContain('/learn/math/subitizing/practice');
    expect(serialized).not.toMatch(/\/try(?:["'/?#\s]|$)/i);
    expect(serialized).not.toContain(' -> ');
    expect(serialized).not.toContain(' -- ');
    expect(serialized).not.toMatch(
      /\b(?:calm|calming|calmly|gentle|gently|soothing|serene|cozy|non-punitive)\b/i,
    );

    for (const mark of PRESS_BRAND_MARKS) {
      expect(mark.subtitle).toContain('Transparent SVG & 2x PNG');
      if (mark.kind === 'wordmark') {
        expect(mark.subtitle).toContain('Outfit');
      }
    }

    expect(PRESS_ALT_TEXTS.brandMarkTransparent).toContain('borderless transparent');
    expect(PRESS_ALT_TEXTS.wordmarkPair).toContain('Outfit');
    expect(PRESS_ALT_TEXTS.appIcons).toContain('#7ecf58');
    expect(PRESS_ALT_TEXTS.appIcons).toContain('#0d2806');
    expect(PRESS_ALT_TEXTS.appIcons).toContain('512px');
    expect(PRESS_ALT_TEXTS.appIcons).toContain('192px');
    expect(PRESS_ALT_TEXTS.appIcons).toContain('180px');

    const screenshotUrls = PRESS_SCREENSHOTS.map((shot) => shot.url);
    expect(new Set(screenshotUrls).size).toBe(screenshotUrls.length);
    const loopUrls = PRESS_VIDEO_LOOPS.flatMap((loop) => [loop.url, loop.posterUrl]);
    expect(new Set(loopUrls).size).toBe(loopUrls.length);
  });

  it('exposes 480w, 720w, and 1080w responsive WebP preview variants and srcset for all 22 screenshots while keeping full-res PNG urls', () => {
    expect(PRESS_RESPONSIVE_STILL_SIZES).toEqual([
      { width: 480, height: 300, quality: 82, maxBytes: 45_000 },
      { width: 720, height: 450, quality: 82, maxBytes: 90_000 },
      { width: 1080, height: 675, quality: 84, maxBytes: 160_000 },
    ]);

    const seenPreviewUrls = new Set<string>();
    for (const shot of PRESS_SCREENSHOTS) {
      expect(shot.url).toBe(`${PRESS_ASSETS_ORIGIN}/press/stills/${shot.id}.png`);
      expect(shot.previewWebpVariants).toHaveLength(3);

      const expectedVariants = PRESS_RESPONSIVE_STILL_SIZES.map((size) => ({
        width: size.width,
        height: size.height,
        url: `${PRESS_ASSETS_ORIGIN}/press/stills/previews/${shot.id}-${size.width}w.webp`,
      }));
      expect(shot.previewWebpVariants).toEqual(expectedVariants);

      for (const variant of shot.previewWebpVariants) {
        expect(variant.url.startsWith(`${PRESS_ASSETS_ORIGIN}/press/stills/previews/`)).toBe(true);
        expect(getSafeAssetUrl(variant.url)).toBe(variant.url);
        seenPreviewUrls.add(variant.url);
      }

      const expectedSrcset = expectedVariants
        .map((variant) => `${variant.url} ${variant.width}w`)
        .join(', ');
      expect(shot.previewWebpSrcset).toBe(expectedSrcset);
    }

    expect(seenPreviewUrls.size).toBe(PRESS_SCREENSHOTS.length * 3);
  });
});
