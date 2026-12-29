import { describe, expect, it } from 'vitest';
import {
  SUBITIZING_COURSE_HREF,
  SUBITIZING_OVERVIEW_HREF,
  SUBITIZING_PRACTICE_HREF,
} from '#lib/domain/curriculum/catalog.ts';
import {
  PRESS_ASSETS_ORIGIN,
  PRESS_BUNDLE_URL,
  PRESS_RESPONSIVE_STILL_SIZES,
  PRESS_SCREENSHOTS,
  PRESS_VIDEO_LOOPS,
} from '#lib/domain/press/press-kit-data.ts';
import {
  PRESS_AUTH_ROUTES,
  PRESS_GALLERY_PREVIEW_DERIVATIVES,
  PRESS_LIGHTWEIGHT_PREVIEW_DERIVATIVES,
  PRESS_MARKETING_PACK_IDS,
  PRESS_MOTION_STATE_IDS,
  PRESS_PUBLIC_ROUTES,
  PRESS_VIEWPORTS,
  buildPressKitManifest,
  buildPressKitPlan,
  getExpectedPressPageAssetKeys,
  getPlannedPrimaryAssetKeys,
  isLocalOrigin,
  isValidSmartPair,
  parsePressKitArgs,
  planNextArchiveFilename,
  validatePressKitConfig,
} from '#lib/domain/media/press-kit-plan.ts';

describe('press-kit-plan smart matrix and build planning', () => {
  it('enforces Smart Pairing Matrix constraints across viewports, frames, and motion states', () => {
    expect(isValidSmartPair('desktop', 'browser-frame', 'static')).toBe(true);
    expect(isValidSmartPair('tablet', 'browser-frame', 'static')).toBe(true);
    expect(isValidSmartPair('mobile-portrait', 'browser-frame', 'static')).toBe(false);
    expect(isValidSmartPair('mobile-landscape', 'browser-frame', 'static')).toBe(false);

    expect(isValidSmartPair('mobile-portrait', 'device-frame', 'static')).toBe(true);
    expect(isValidSmartPair('mobile-landscape', 'device-frame', 'static')).toBe(true);
    expect(isValidSmartPair('desktop', 'device-frame', 'static')).toBe(false);
    expect(isValidSmartPair('tablet', 'device-frame', 'static')).toBe(false);

    expect(isValidSmartPair('desktop', 'split-theme', 'static')).toBe(true);
    expect(isValidSmartPair('mobile-portrait', 'split-theme', 'static')).toBe(true);

    expect(isValidSmartPair('desktop', 'motion-clip', 'motion')).toBe(true);
    expect(isValidSmartPair('desktop', 'motion-clip', 'static')).toBe(false);
    expect(isValidSmartPair('desktop', 'raw-viewport', 'motion')).toBe(false);
  });

  it('prunes mismatched frame pairings under smart matrix and expands them under full matrix', () => {
    const smartAll = buildPressKitPlan({ mode: 'all-pages', matrix: 'smart' });
    const fullAll = buildPressKitPlan({ mode: 'all-pages', matrix: 'full' });

    const smartMobileBrowser = smartAll.stillJobs.filter(
      (job) =>
        (job.viewport === 'mobile-portrait' || job.viewport === 'mobile-landscape') &&
        job.representation === 'browser-frame',
    );
    const smartDesktopDevice = smartAll.stillJobs.filter(
      (job) =>
        (job.viewport === 'desktop' || job.viewport === 'tablet') &&
        job.representation === 'device-frame',
    );
    expect(smartMobileBrowser).toHaveLength(0);
    expect(smartDesktopDevice).toHaveLength(0);

    const smartLandingSplits = smartAll.stillJobs.filter(
      (job) => job.route === '/' && job.representation === 'split-theme',
    );
    expect(smartLandingSplits.every((job) => job.theme === 'split')).toBe(true);
    expect(smartLandingSplits.filter((job) => job.viewport === 'mobile-portrait')).toHaveLength(1);

    const fullMobileBrowser = fullAll.stillJobs.filter(
      (job) => job.viewport === 'mobile-portrait' && job.representation === 'browser-frame',
    );
    const fullDesktopDevice = fullAll.stillJobs.filter(
      (job) => job.viewport === 'desktop' && job.representation === 'device-frame',
    );
    expect(fullMobileBrowser.length).toBeGreaterThan(0);
    expect(fullDesktopDevice.length).toBeGreaterThan(0);
    expect(fullAll.stillJobs.length).toBeGreaterThan(smartAll.stillJobs.length);
  });

  it('aligns curated mode with every asset URL referenced by press-kit-data.ts plus all 18 packs and 3 ad reels', () => {
    const curated = buildPressKitPlan({ mode: 'curated', matrix: 'smart' });
    const plannedKeys = new Set(getPlannedPrimaryAssetKeys(curated));
    const expectedPressKeys = getExpectedPressPageAssetKeys();

    for (const expectedKey of expectedPressKeys) {
      expect(plannedKeys.has(expectedKey)).toBe(true);
    }

    expect(curated.marketingPacks).toHaveLength(18);
    expect(curated.marketingPacks.map((pack) => pack.id)).toEqual(PRESS_MARKETING_PACK_IDS);
    expect(curated.motionJobs.map((job) => job.id)).toEqual(PRESS_MOTION_STATE_IDS);
    expect(curated.adReelJobs).toHaveLength(3);
    expect(curated.routes).toEqual(PRESS_PUBLIC_ROUTES);
    expect(Object.keys(PRESS_VIEWPORTS)).toEqual([
      'desktop',
      'mobile-portrait',
      'mobile-landscape',
      'tablet',
    ]);

    const ogFractionsPack = curated.marketingPacks.find((pack) => pack.id === 'og-fractions');
    expect(ogFractionsPack).toMatchObject({
      category: 'og',
      width: 1200,
      height: 630,
      r2Keys: ['social/og-fractions.png', 'social/og-fractions.webp'],
      formats: ['png', 'webp'],
      maxBytes: 950_000,
    });

    const bannerBlueskyPack = curated.marketingPacks.find((pack) => pack.id === 'banner-bluesky');
    expect(bannerBlueskyPack).toMatchObject({
      category: 'banner',
      width: 1500,
      height: 500,
      r2Keys: ['social/banner-bluesky-light.png', 'social/banner-bluesky-dark.png'],
      formats: ['png'],
      maxBytes: 2_000_000,
    });
  });

  it('includes all curated README stills and loose app icons with zero duplicate R2 keys', () => {
    const curated = buildPressKitPlan({ mode: 'curated', matrix: 'smart' });
    const allRawKeys: string[] = [
      curated.bundleR2Key,
      curated.manifestR2Key,
      ...curated.stillJobs.map((job) => job.r2Key),
      ...curated.previewDerivatives.map((job) => job.r2Key),
      ...curated.motionJobs.flatMap((job) => [job.r2Key, job.posterR2Key]),
      ...curated.adReelJobs.flatMap((job) => [job.r2Key, job.posterR2Key]),
      ...curated.marketingPacks.flatMap((pack) => [...pack.r2Keys]),
    ];

    expect(new Set(allRawKeys).size).toBe(allRawKeys.length);

    const plannedKeys = new Set(getPlannedPrimaryAssetKeys(curated));
    const expectedReadmeStillKeys = [
      'screenshots/learn-desktop-light.png',
      'screenshots/learn-desktop-dark.png',
      'screenshots/landing-mobile-light.png',
      'screenshots/landing-mobile-dark.png',
      'screenshots/learn-mobile-light.png',
      'screenshots/learn-mobile-dark.png',
      'screenshots/login-desktop-light.png',
      'screenshots/login-desktop-dark.png',
      'screenshots/signup-desktop-light.png',
      'screenshots/signup-desktop-dark.png',
    ];
    for (const key of expectedReadmeStillKeys) {
      expect(plannedKeys.has(key)).toBe(true);
    }

    const expectedLooseIconKeys = [
      'press/brand/studytree-icon-512.png',
      'press/brand/studytree-icon-192.png',
      'press/brand/studytree-icon-180.png',
    ];
    for (const key of expectedLooseIconKeys) {
      expect(plannedKeys.has(key)).toBe(true);
    }

    const appIconsPack = curated.marketingPacks.find((pack) => pack.id === 'app-icons');
    expect(appIconsPack?.formats).toEqual(['svg', 'png', 'zip']);

    const lightOnly = buildPressKitPlan({ mode: 'curated', matrix: 'smart', themes: ['light'] });
    const lightKeys = new Set(lightOnly.stillJobs.map((job) => job.r2Key));
    expect(lightKeys.has('screenshots/learn-desktop-light.png')).toBe(true);
    expect(lightKeys.has('screenshots/learn-desktop-dark.png')).toBe(false);
    expect(lightKeys.has('screenshots/signup-desktop-light.png')).toBe(true);
    expect(lightKeys.has('screenshots/signup-desktop-dark.png')).toBe(false);

    const allPages = buildPressKitPlan({ mode: 'all-pages', matrix: 'smart' });
    const allPagesStillKeys = allPages.stillJobs.map((job) => job.r2Key);
    expect(new Set(allPagesStillKeys).size).toBe(allPagesStillKeys.length);
  });

  it('targets canonical subitizing and fractions routes, covers new feature captures, and strictly excludes /try and retired practice paths', () => {
    const retiredPracticePath = '/learn/math/subitizing/practice';

    expect(PRESS_PUBLIC_ROUTES).toContain('/learn/math');
    expect(PRESS_PUBLIC_ROUTES).toContain(SUBITIZING_COURSE_HREF);
    expect(PRESS_PUBLIC_ROUTES).toContain(SUBITIZING_OVERVIEW_HREF);
    expect(PRESS_PUBLIC_ROUTES).toContain(SUBITIZING_PRACTICE_HREF);
    expect(PRESS_PUBLIC_ROUTES).toContain('/learn/math/fractions-decimals-percentages');
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/benchmark-comparing',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain(
      '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
    );
    expect(PRESS_PUBLIC_ROUTES).toContain('/learn/math/integral-calculus');
    expect(PRESS_PUBLIC_ROUTES).toContain('/press');
    expect(PRESS_PUBLIC_ROUTES).toContain('/press/media');
    expect(PRESS_PUBLIC_ROUTES).toContain('/press/social');
    expect(PRESS_PUBLIC_ROUTES).not.toContain('/try');
    expect(PRESS_PUBLIC_ROUTES).not.toContain(retiredPracticePath);
    expect(PRESS_AUTH_ROUTES).not.toContain('/try');

    const plans = [
      buildPressKitPlan({ mode: 'curated', matrix: 'smart', includeAuth: false }),
      buildPressKitPlan({ mode: 'curated', matrix: 'full', includeAuth: false }),
      buildPressKitPlan({ mode: 'all-pages', matrix: 'smart', includeAuth: false }),
      buildPressKitPlan({ mode: 'all-pages', matrix: 'full', includeAuth: true }),
    ];

    for (const plan of plans) {
      const stillIds = plan.stillJobs.map((job) => job.id);
      const previewDerivativeIds = plan.previewDerivatives.map((job) => job.id);
      const motionIds = plan.motionJobs.map((job) => job.id);
      const adIds = plan.adReelJobs.map((job) => job.id);
      const allJobIds = [...stillIds, ...previewDerivativeIds, ...motionIds, ...adIds];
      expect(new Set(allJobIds).size).toBe(allJobIds.length);

      const allKeys = [
        plan.bundleR2Key,
        plan.manifestR2Key,
        ...plan.stillJobs.map((job) => job.r2Key),
        ...plan.previewDerivatives.map((job) => job.r2Key),
        ...plan.motionJobs.flatMap((job) => [job.r2Key, job.posterR2Key]),
        ...plan.adReelJobs.flatMap((job) => [job.r2Key, job.posterR2Key]),
        ...plan.marketingPacks.flatMap((pack) => [...pack.r2Keys]),
      ];
      expect(new Set(allKeys).size).toBe(allKeys.length);

      for (const key of allKeys) {
        expect(key.toLowerCase()).not.toContain('try');
      }

      const stillKeySet = new Set(plan.stillJobs.map((job) => job.r2Key));
      expect(plan.previewDerivatives).toHaveLength(
        PRESS_LIGHTWEIGHT_PREVIEW_DERIVATIVES.length + PRESS_GALLERY_PREVIEW_DERIVATIVES.length,
      );
      expect(plan.previewDerivatives).toHaveLength(69);

      const lightweightDerivatives = plan.previewDerivatives.filter((derivative) =>
        derivative.id.startsWith('preview-'),
      );
      const galleryDerivatives = plan.previewDerivatives.filter((derivative) =>
        derivative.id.startsWith('gallery-'),
      );
      expect(lightweightDerivatives).toHaveLength(3);
      expect(galleryDerivatives).toHaveLength(66);

      for (const derivative of lightweightDerivatives) {
        expect(derivative.width).toBe(720);
        expect(derivative.height).toBe(450);
        expect(derivative.quality).toBe(76);
        expect(derivative.compressionLevel).toBe(6);
        expect(derivative.maxBytes).toBeLessThanOrEqual(35_000);
        expect(derivative.altText.trim().length).toBeGreaterThan(0);
        expect(derivative.r2Key.startsWith('press/stills/preview-')).toBe(true);
        expect(derivative.r2Key.endsWith('-720w.webp')).toBe(true);
        expect(stillKeySet.has(derivative.sourceR2Key)).toBe(true);
      }

      for (const derivative of galleryDerivatives) {
        expect([480, 720, 1080]).toContain(derivative.width);
        expect(derivative.height).toBe((derivative.width * 5) / 8);
        expect(derivative.compressionLevel).toBe(6);
        expect(derivative.maxBytes).toBeGreaterThan(0);
        expect(derivative.altText.trim().length).toBeGreaterThan(0);
        expect(derivative.r2Key.startsWith('press/stills/previews/')).toBe(true);
        expect(derivative.r2Key.endsWith(`-${derivative.width}w.webp`)).toBe(true);
        expect(stillKeySet.has(derivative.sourceR2Key)).toBe(true);
      }

      for (const route of plan.routes) {
        expect(route.startsWith('/')).toBe(true);
        expect(route).not.toBe('/try');
        expect(route.startsWith('/try/')).toBe(false);
        expect(route).not.toBe(retiredPracticePath);
      }

      for (const job of plan.stillJobs) {
        expect(job.route.startsWith('/')).toBe(true);
        expect(job.route).not.toBe('/try');
        expect(job.route.startsWith('/try/')).toBe(false);
        expect(job.route).not.toBe(retiredPracticePath);
        const preset = PRESS_VIEWPORTS[job.viewport];
        expect(preset.width).toBeGreaterThan(0);
        expect(preset.height).toBeGreaterThan(0);
      }

      for (const job of plan.motionJobs) {
        expect(job.route.startsWith('/')).toBe(true);
        expect(job.route).not.toBe('/try');
        expect(job.route.startsWith('/try/')).toBe(false);
        expect(job.route).not.toBe(retiredPracticePath);
        expect(job.durationSeconds).toBeGreaterThan(0);
      }

      for (const pack of plan.marketingPacks) {
        expect(pack.width).toBeGreaterThan(0);
        expect(pack.height).toBeGreaterThan(0);
      }
    }

    const curated = plans[0];
    const stillById = new Map(curated.stillJobs.map((job) => [job.id, job]));
    const motionById = new Map(curated.motionJobs.map((job) => [job.id, job]));

    const curatedShowcaseStills = curated.stillJobs.filter((job) =>
      job.r2Key.startsWith('press/stills/'),
    );
    expect(curatedShowcaseStills).toHaveLength(22);
    expect(PRESS_SCREENSHOTS).toHaveLength(22);
    expect(curated.motionJobs).toHaveLength(11);
    expect(PRESS_VIDEO_LOOPS).toHaveLength(11);

    expect(stillById.get('still-subitizing-desktop-light')).toMatchObject({
      route: SUBITIZING_PRACTICE_HREF,
      statePreset: 'subitizing-five-frame',
    });
    expect(stillById.get('still-subitizing-feedback-dark')?.route).toBe(SUBITIZING_PRACTICE_HREF);
    expect(motionById.get('lesson-flow-video')?.route).toBe(SUBITIZING_PRACTICE_HREF);

    expect(stillById.get('still-math-catalog-desktop-light')).toMatchObject({
      route: '/learn/math',
      statePreset: 'math-catalog-filtered',
      r2Key: 'press/stills/math-catalog-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-math-catalog-desktop-dark')).toMatchObject({
      route: '/learn/math',
      statePreset: 'math-catalog-filtered',
      r2Key: 'press/stills/math-catalog-desktop-dark.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-subitizing-hub-desktop-light')).toMatchObject({
      route: SUBITIZING_COURSE_HREF,
      r2Key: 'press/stills/subitizing-hub-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-subitizing-overview-desktop-light')).toMatchObject({
      route: SUBITIZING_OVERVIEW_HREF,
      r2Key: 'press/stills/subitizing-overview-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-guest-progress-desktop-light')).toMatchObject({
      route: '/learn',
      statePreset: 'guest-progress-bar',
      r2Key: 'press/stills/guest-progress-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-family-child-switcher-desktop-light')).toMatchObject({
      route: '/learn',
      statePreset: 'family-child-switcher',
      r2Key: 'press/stills/family-child-switcher-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
    });
    expect(stillById.get('still-family-dashboard-desktop-light')).toMatchObject({
      route: '/family',
      statePreset: 'default',
      r2Key: 'press/stills/family-dashboard-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
    });
    expect(stillById.get('still-account-privacy-desktop-light')).toMatchObject({
      route: '/account',
      statePreset: 'default',
      r2Key: 'press/stills/account-privacy-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
    });
    expect(stillById.get('still-integral-calculus-syllabus-desktop-light')).toMatchObject({
      route: '/learn/math/integral-calculus',
      statePreset: 'default',
      r2Key: 'press/stills/integral-calculus-syllabus-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-guest-claim-banner-desktop-light')).toMatchObject({
      route: '/learn',
      statePreset: 'guest-claim-banner',
      r2Key: 'press/stills/guest-claim-banner-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
    });
    expect(stillById.get('still-feedback-inbox-desktop-light')).toMatchObject({
      route: '/feedback',
      statePreset: 'default',
      r2Key: 'press/stills/feedback-inbox-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
    });
    expect(stillById.get('still-fractions-bar-desktop-light')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
      theme: 'light',
      statePreset: 'fractions-bar-proof',
      r2Key: 'press/stills/fractions-bar-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-fractions-bar-desktop-dark')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
      theme: 'dark',
      statePreset: 'fractions-bar-proof',
      r2Key: 'press/stills/fractions-bar-desktop-dark.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-fractions-number-line-desktop-light')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
      theme: 'light',
      statePreset: 'fractions-number-line-proof',
      r2Key: 'press/stills/fractions-number-line-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-fractions-equivalence-desktop-light')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
      theme: 'light',
      statePreset: 'fractions-equivalence-proof',
      r2Key: 'press/stills/fractions-equivalence-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-fractions-benchmarks-desktop-light')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
      theme: 'light',
      statePreset: 'fractions-benchmarks-proof',
      r2Key: 'press/stills/fractions-benchmarks-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-fractions-hub-desktop-light')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages',
      theme: 'light',
      statePreset: 'default',
      r2Key: 'press/stills/fractions-hub-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });
    expect(stillById.get('still-subitizing-twin-frame-desktop-light')).toMatchObject({
      route: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
      theme: 'light',
      statePreset: 'subitizing-twin-frame-proof',
      r2Key: 'press/stills/subitizing-twin-frame-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
    });

    expect(motionById.get('math-catalog-filter-video')).toMatchObject({
      route: '/learn/math',
      r2Key: 'press/reels/math-catalog-filter.mp4',
      posterR2Key: 'press/reels/math-catalog-filter-poster.webp',
      requiresDemoAccount: false,
    });
    expect(motionById.get('guest-progress-flow-video')).toMatchObject({
      route: '/learn',
      r2Key: 'press/reels/guest-progress-flow.mp4',
      posterR2Key: 'press/reels/guest-progress-flow-poster.webp',
      requiresDemoAccount: true,
    });
    expect(motionById.get('family-child-mode-video')).toMatchObject({
      route: '/family',
      r2Key: 'press/reels/family-child-mode.mp4',
      posterR2Key: 'press/reels/family-child-mode-poster.webp',
      requiresDemoAccount: true,
    });
    expect(motionById.get('fractions-bar-proof-video')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
      durationSeconds: 10,
      fps: 30,
      r2Key: 'press/reels/fractions-bar-proof.mp4',
      posterR2Key: 'press/reels/fractions-bar-proof-poster.webp',
      requiresDemoAccount: false,
    });
    expect(motionById.get('fractions-number-line-video')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
      durationSeconds: 9,
      fps: 30,
      r2Key: 'press/reels/fractions-number-line.mp4',
      posterR2Key: 'press/reels/fractions-number-line-poster.webp',
      requiresDemoAccount: false,
    });
    expect(motionById.get('fractions-equivalence-video')).toMatchObject({
      route: '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
      durationSeconds: 10,
      fps: 30,
      r2Key: 'press/reels/fractions-equivalence.mp4',
      posterR2Key: 'press/reels/fractions-equivalence-poster.webp',
      requiresDemoAccount: false,
    });

    const appIconsPack = curated.marketingPacks.find((pack) => pack.id === 'app-icons');
    expect(appIconsPack?.altText).toContain('#7ecf58');
    expect(appIconsPack?.altText).toContain('#0d2806');
    expect(appIconsPack?.altText).toContain('512px');
    expect(appIconsPack?.altText).toContain('192px');
    expect(appIconsPack?.altText).toContain('180px');
  });

  it('defines lightweight 720x450 previews and 66 responsive gallery WebP derivatives mapped to existing press stills without /try leakage', () => {
    const curated = buildPressKitPlan({ mode: 'curated', matrix: 'smart' });
    const plannedKeys = new Set(getPlannedPrimaryAssetKeys(curated));
    const stillKeys = new Set(curated.stillJobs.map((job) => job.r2Key));

    expect(PRESS_LIGHTWEIGHT_PREVIEW_DERIVATIVES).toHaveLength(3);
    expect(PRESS_GALLERY_PREVIEW_DERIVATIVES).toHaveLength(
      PRESS_SCREENSHOTS.length * PRESS_RESPONSIVE_STILL_SIZES.length,
    );
    expect(PRESS_GALLERY_PREVIEW_DERIVATIVES).toHaveLength(66);
    expect(curated.previewDerivatives).toEqual([
      ...PRESS_LIGHTWEIGHT_PREVIEW_DERIVATIVES,
      ...PRESS_GALLERY_PREVIEW_DERIVATIVES,
    ]);

    expect(
      PRESS_LIGHTWEIGHT_PREVIEW_DERIVATIVES.map((job) => ({
        id: job.id,
        sourceR2Key: job.sourceR2Key,
        r2Key: job.r2Key,
        width: job.width,
        height: job.height,
      })),
    ).toEqual([
      {
        id: 'preview-subitizing-720w',
        sourceR2Key: 'press/stills/subitizing-desktop-light.png',
        r2Key: 'press/stills/preview-subitizing-720w.webp',
        width: 720,
        height: 450,
      },
      {
        id: 'preview-math-catalog-720w',
        sourceR2Key: 'press/stills/math-catalog-desktop-light.png',
        r2Key: 'press/stills/preview-math-catalog-720w.webp',
        width: 720,
        height: 450,
      },
      {
        id: 'preview-family-720w',
        sourceR2Key: 'press/stills/family-dashboard-desktop-light.png',
        r2Key: 'press/stills/preview-family-720w.webp',
        width: 720,
        height: 450,
      },
    ]);

    for (const shot of PRESS_SCREENSHOTS) {
      for (const size of PRESS_RESPONSIVE_STILL_SIZES) {
        const expectedId = `gallery-${shot.id}-${size.width}w`;
        const job = PRESS_GALLERY_PREVIEW_DERIVATIVES.find((item) => item.id === expectedId);
        expect(job, `missing gallery derivative ${expectedId}`).toEqual({
          id: expectedId,
          sourceR2Key: `press/stills/${shot.filename}`,
          r2Key: `press/stills/previews/${shot.id}-${size.width}w.webp`,
          width: size.width,
          height: size.height,
          quality: size.quality,
          compressionLevel: 6,
          maxBytes: size.maxBytes,
          altText: shot.altText,
        });
      }
    }

    const derivativeIds = curated.previewDerivatives.map((job) => job.id);
    const derivativeKeys = curated.previewDerivatives.map((job) => job.r2Key);
    expect(new Set(derivativeIds).size).toBe(69);
    expect(new Set(derivativeKeys).size).toBe(69);

    for (const derivative of curated.previewDerivatives) {
      expect(stillKeys.has(derivative.sourceR2Key)).toBe(true);
      expect(plannedKeys.has(derivative.r2Key)).toBe(true);
      expect(derivative.r2Key.toLowerCase()).not.toContain('try');
      expect(derivative.sourceR2Key.toLowerCase()).not.toContain('try');
    }
  });

  it('enforces 1:1 duration parity between every PRESS_VIDEO_LOOPS title and its PressMotionCaptureJob durationSeconds', () => {
    const curated = buildPressKitPlan({ mode: 'curated', matrix: 'smart' });
    const motionBySlug = new Map(curated.motionJobs.map((job) => [job.slug, job]));

    expect(PRESS_VIDEO_LOOPS).toHaveLength(curated.motionJobs.length);
    expect(PRESS_VIDEO_LOOPS).toHaveLength(11);

    const titleDurationPattern = /\((\d+(?:\.\d+)?)s Silent Loop\)$/;

    for (const loop of PRESS_VIDEO_LOOPS) {
      const job = motionBySlug.get(loop.id);
      expect(job, `missing PressMotionCaptureJob for loop "${loop.id}"`).toBeDefined();
      if (!job) continue;

      expect(loop.url).toBe(`${PRESS_ASSETS_ORIGIN}/${job.r2Key}`);
      expect(loop.posterUrl).toBe(`${PRESS_ASSETS_ORIGIN}/${job.posterR2Key}`);

      const expectedDurationLabel = `${job.durationSeconds}s`;
      expect(loop.durationLabel).toBe(expectedDurationLabel);

      const match = titleDurationPattern.exec(loop.title);
      expect(match, `unexpected title duration format for "${loop.title}"`).not.toBeNull();
      expect(Number(match?.[1])).toBe(job.durationSeconds);
      expect(loop.title).toBe(`${loop.filename} (${expectedDurationLabel} Silent Loop)`);
      expect(loop.altText).toContain(`Silent ${job.durationSeconds}-second`);
    }
  });

  it('sweeps auth routes only when includeAuth is enabled while keeping curated demo captures separate', () => {
    const publicSweep = buildPressKitPlan({ mode: 'all-pages', includeAuth: false });
    const authSweep = buildPressKitPlan({ mode: 'all-pages', includeAuth: true });

    expect(publicSweep.stillJobs.some((job) => job.requiresAuth)).toBe(false);
    expect(
      publicSweep.stillJobs.filter((job) => job.requiresDemoAccount).map((job) => job.id),
    ).toEqual([
      'still-family-child-switcher-desktop-light',
      'still-family-dashboard-desktop-light',
      'still-account-privacy-desktop-light',
      'still-guest-claim-banner-desktop-light',
      'still-feedback-inbox-desktop-light',
    ]);

    for (const authRoute of PRESS_AUTH_ROUTES) {
      expect(publicSweep.routes).not.toContain(authRoute);
      expect(publicSweep.stillJobs.some((job) => job.route === authRoute && job.requiresAuth)).toBe(
        false,
      );
      expect(authSweep.routes).toContain(authRoute);
      expect(
        authSweep.stillJobs.some(
          (job) => job.route === authRoute && job.requiresAuth && !job.requiresDemoAccount,
        ),
      ).toBe(true);
    }
  });
});

describe('press-kit-plan CLI parser and security guards', () => {
  it('detects loopback origins strictly and rejects spoofed hosts', () => {
    expect(isLocalOrigin('http://localhost:5173')).toBe(true);
    expect(isLocalOrigin('https://localhost:4173')).toBe(true);
    expect(isLocalOrigin('http://127.0.0.1:4173')).toBe(true);
    expect(isLocalOrigin('http://[::1]:5173')).toBe(true);

    expect(isLocalOrigin('https://studytree.org')).toBe(false);
    expect(isLocalOrigin('http://localhost.evil.example')).toBe(false);
    expect(isLocalOrigin('http://127.0.0.2:5173')).toBe(false);
    expect(isLocalOrigin('http://0.0.0.0:5173')).toBe(false);
    expect(isLocalOrigin('ftp://localhost:21')).toBe(false);
    expect(isLocalOrigin('javascript:alert(1)')).toBe(false);
  });

  it('parses default and explicit CLI flags cleanly', () => {
    const defaults = parsePressKitArgs([], '.out');
    expect(defaults.ok).toBe(true);
    if (!defaults.ok) return;
    expect(defaults.url).toBe('https://studytree.org');
    expect(defaults.outDir).toBe('.out');
    expect(defaults.mode).toBe('curated');
    expect(defaults.matrix).toBe('smart');
    expect(defaults.includeAuth).toBe(false);
    expect(defaults.concurrency).toBe(4);
    expect(defaults.browser).toBe('auto');

    const custom = parsePressKitArgs([
      '--url=http://localhost:4173/',
      '--out',
      './dist-press',
      '--all-pages',
      '--matrix=full',
      '--include-auth',
      '--cpu-only',
      '--force',
      '--concurrency=6',
      '--formats=png-2x,zip-bundle,r2-manifest',
      '--video-formats=mp4-h264,webp-anim',
      '--themes=dark',
      '--browser=chromium',
      '--config=press.config.json',
      '-i',
    ]);
    expect(custom.ok).toBe(true);
    if (!custom.ok) return;
    expect(custom.url).toBe('http://localhost:4173');
    expect(custom.outDir).toBe('./dist-press');
    expect(custom.mode).toBe('all-pages');
    expect(custom.matrix).toBe('full');
    expect(custom.includeAuth).toBe(true);
    expect(custom.cpuOnly).toBe(true);
    expect(custom.force).toBe(true);
    expect(custom.concurrency).toBe(6);
    expect(custom.formats).toEqual(['png-2x', 'zip-bundle', 'r2-manifest']);
    expect(custom.videoFormats).toEqual(['mp4-h264', 'webp-anim']);
    expect(custom.themes).toEqual(['dark']);
    expect(custom.browser).toBe('chromium');
    expect(custom.configPath).toBe('press.config.json');
    expect(custom.interactive).toBe(true);
  });

  it('blocks --include-auth against non-local origins unless --allow-remote-auth is supplied', () => {
    const blocked = parsePressKitArgs(['--url=https://studytree.org', '--include-auth']);
    expect(blocked.ok).toBe(false);

    const allowed = parsePressKitArgs([
      '--url=https://studytree.org',
      '--include-auth',
      '--allow-remote-auth',
    ]);
    expect(allowed.ok).toBe(true);

    const localAllowed = parsePressKitArgs(['--url=http://127.0.0.1:4173', '--include-auth']);
    expect(localAllowed.ok).toBe(true);
  });

  it('rejects malformed URLs, control characters, out-of-range concurrency, and unknown flags', () => {
    expect(parsePressKitArgs(['--url=javascript:alert(1)']).ok).toBe(false);
    expect(parsePressKitArgs(['--url=file:///etc/passwd']).ok).toBe(false);
    expect(parsePressKitArgs(['--out=bad\u0000path']).ok).toBe(false);
    expect(parsePressKitArgs(['--config=bad\npath.json']).ok).toBe(false);
    expect(parsePressKitArgs(['--concurrency=0']).ok).toBe(false);
    expect(parsePressKitArgs(['--concurrency=13']).ok).toBe(false);
    expect(parsePressKitArgs(['--concurrency=4.5']).ok).toBe(false);
    expect(parsePressKitArgs(['--matrix=invalid']).ok).toBe(false);
    expect(parsePressKitArgs(['--formats=exe']).ok).toBe(false);
    expect(parsePressKitArgs(['--video-formats=avi']).ok).toBe(false);
    expect(parsePressKitArgs(['--unknown-flag']).ok).toBe(false);
  });

  it('rejects prototype pollution, non-plain objects, and unknown properties in JSON config', () => {
    const valid = validatePressKitConfig({
      url: 'http://localhost:4173',
      mode: 'curated',
      matrix: 'smart',
      includeAuth: true,
      concurrency: 4,
      themes: ['light', 'dark'],
    });
    expect(valid.ok).toBe(true);

    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    expect(validatePressKitConfig(protoPayload).ok).toBe(false);
    expect(validatePressKitConfig(JSON.parse('{"constructor":{}}')).ok).toBe(false);
    expect(validatePressKitConfig(JSON.parse('{"prototype":{}}')).ok).toBe(false);
    expect(validatePressKitConfig({ unexpectedField: true }).ok).toBe(false);
    expect(validatePressKitConfig(null).ok).toBe(false);
    expect(validatePressKitConfig([]).ok).toBe(false);
    expect(validatePressKitConfig(new Date()).ok).toBe(false);
    expect(validatePressKitConfig({ url: 'https://studytree.org', includeAuth: true }).ok).toBe(
      false,
    );
  });

  it('defaults archive to true, accepts --no-archive, and plans incremental vN archive filenames', () => {
    const defaultArgs = parsePressKitArgs([]);
    expect(defaultArgs.ok).toBe(true);
    if (defaultArgs.ok) {
      expect(defaultArgs.archive).toBe(true);
    }

    const noArchiveArgs = parsePressKitArgs(['--no-archive']);
    expect(noArchiveArgs.ok).toBe(true);
    if (noArchiveArgs.ok) {
      expect(noArchiveArgs.archive).toBe(false);
    }

    expect(
      planNextArchiveFilename(['studytree-screenshots-v1.zip', 'notes.txt'], {
        changedCount: 0,
      }),
    ).toEqual({
      shouldWrite: true,
      version: 1,
      filename: 'studytree-press-kit-v1.zip',
      latestFilename: null,
    });

    expect(
      planNextArchiveFilename(['studytree-press-kit-v1.zip', 'studytree-press-kit-v2.zip'], {
        changedCount: 0,
      }),
    ).toEqual({
      shouldWrite: false,
      version: 2,
      filename: 'studytree-press-kit-v2.zip',
      latestFilename: 'studytree-press-kit-v2.zip',
    });

    expect(
      planNextArchiveFilename(['studytree-press-kit-v1.zip', 'studytree-press-kit-v2.zip'], {
        changedCount: 3,
      }),
    ).toEqual({
      shouldWrite: true,
      version: 3,
      filename: 'studytree-press-kit-v3.zip',
      latestFilename: 'studytree-press-kit-v2.zip',
    });

    expect(
      planNextArchiveFilename(['studytree-press-kit-v2.zip'], {
        changedCount: 0,
        force: true,
      }),
    ).toEqual({
      shouldWrite: true,
      version: 3,
      filename: 'studytree-press-kit-v3.zip',
      latestFilename: 'studytree-press-kit-v2.zip',
    });
  });
});

describe('buildPressKitManifest', () => {
  const validHash = 'a'.repeat(64);

  it('produces deterministically sorted canonical asset URLs aligned with PRESS_ASSETS_ORIGIN', () => {
    const manifest = buildPressKitManifest({
      generatedAt: '2026-12-12T20:00:00.000Z',
      mode: 'curated',
      matrix: 'smart',
      items: [
        {
          r2Key: 'social/og-press.png',
          category: 'social',
          format: 'png',
          width: 1200,
          height: 630,
          bytes: 123456,
          sha256: validHash,
          altText: 'Press OpenGraph card.',
        },
        {
          r2Key: 'press/brand/studytree-mark-light.svg',
          category: 'brand',
          format: 'svg',
          width: 512,
          height: 512,
          bytes: 820,
          sha256: validHash,
        },
      ],
    });

    expect(manifest.schemaVersion).toBe(1);
    expect(manifest.assetsOrigin).toBe(PRESS_ASSETS_ORIGIN);
    expect(manifest.bundleUrl).toBe(PRESS_BUNDLE_URL);
    expect(manifest.itemCount).toBe(2);
    expect(manifest.items.map((item) => item.r2Key)).toEqual([
      'press/brand/studytree-mark-light.svg',
      'social/og-press.png',
    ]);
    expect(manifest.items[0].url).toBe(
      'https://assets.studytree.org/press/brand/studytree-mark-light.svg',
    );
    expect(manifest.items[1].url).toBe('https://assets.studytree.org/social/og-press.png');
  });

  it('rejects duplicate keys, traversal keys, malformed digests, and control characters', () => {
    expect(() =>
      buildPressKitManifest({
        generatedAt: '2026-12-12T20:00:00.000Z',
        mode: 'curated',
        matrix: 'smart',
        items: [
          {
            r2Key: 'press/../secret.png',
            category: 'still',
            format: 'png',
            bytes: 100,
            sha256: validHash,
          },
        ],
      }),
    ).toThrow(RangeError);

    expect(() =>
      buildPressKitManifest({
        generatedAt: '2026-12-12T20:00:00.000Z',
        mode: 'curated',
        matrix: 'smart',
        items: [
          {
            r2Key: 'social/og-press.png',
            category: 'social',
            format: 'png',
            bytes: 100,
            sha256: 'not-a-sha256',
          },
        ],
      }),
    ).toThrow(RangeError);

    expect(() =>
      buildPressKitManifest({
        generatedAt: '2026-12-12T20:00:00.000Z',
        mode: 'curated',
        matrix: 'smart',
        items: [
          {
            r2Key: 'social/og-press.png',
            category: 'social',
            format: 'png',
            bytes: 100,
            sha256: validHash,
          },
          {
            r2Key: 'social/og-press.png',
            category: 'social',
            format: 'png',
            bytes: 100,
            sha256: validHash,
          },
        ],
      }),
    ).toThrow(RangeError);
  });
});
