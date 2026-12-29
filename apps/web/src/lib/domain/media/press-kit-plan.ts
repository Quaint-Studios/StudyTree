import { getReadyMathLessonById } from '#lib/domain/curriculum/ready-lessons.ts';
import {
  PRESS_ALT_TEXTS,
  PRESS_ASSETS_ORIGIN,
  PRESS_BRAND_MARKS,
  PRESS_BUNDLE_URL,
  PRESS_CHANNEL_BANNERS,
  PRESS_OG_CARDS,
  PRESS_OG_IMAGE_URL,
  PRESS_RESPONSIVE_STILL_SIZES,
  PRESS_SCREENSHOTS,
  PRESS_SOCIAL_ICON_DOWNLOADS,
  PRESS_VIDEO_LOOPS,
  getSafeAssetUrl,
  type PressChannelBannerId,
  type PressVideoPreviewKind,
} from '#lib/domain/press/press-kit-data.ts';
import {
  DEFAULT_PUBLIC_ORIGIN,
  normalizeOrigin,
  normalizeRoutePath,
} from '#lib/domain/seo/sitemap.ts';

function requireReadyMathLesson(lessonId: string) {
  const lesson = getReadyMathLessonById(lessonId);
  if (!lesson) {
    throw new Error(`Missing canonical ${lessonId} entry in READY_MATH_LESSONS.`);
  }
  return lesson;
}

function requireBannerAltText(id: PressChannelBannerId): string {
  const banner = PRESS_CHANNEL_BANNERS.find((item) => item.id === id);
  if (!banner) {
    throw new Error(`Missing canonical ${id} entry in PRESS_CHANNEL_BANNERS.`);
  }
  return banner.altText;
}

function requireVideoLoopAltText(id: PressVideoPreviewKind): string {
  const loop = PRESS_VIDEO_LOOPS.find((item) => item.id === id);
  if (!loop) {
    throw new Error(`Missing canonical ${id} entry in PRESS_VIDEO_LOOPS.`);
  }
  return loop.altText;
}

const SUBITIZING_READY_LESSON = requireReadyMathLesson('math-s1-01-subitizing');
const SUBITIZING_TWIN_FRAME_LESSON = requireReadyMathLesson(
  'math-s1-01-u4-parts-that-make-the-same-whole',
);
const FRACTIONS_BAR_LESSON = requireReadyMathLesson('math-s2-09-u1-more-cuts-make-smaller-pieces');
const FRACTIONS_NUMBER_LINE_LESSON = requireReadyMathLesson(
  'math-s2-09-u1-fractions-on-the-number-line',
);
const FRACTIONS_EQUIVALENCE_LESSON = requireReadyMathLesson(
  'math-s2-09-u2-same-size-different-cuts',
);
const FRACTIONS_BENCHMARKS_LESSON = requireReadyMathLesson('math-s2-09-u2-benchmark-comparing');

const SUBITIZING_COURSE_HREF = `/learn/math/${SUBITIZING_READY_LESSON.courseSlug}`;
const SUBITIZING_OVERVIEW_HREF = SUBITIZING_READY_LESSON.overviewHref;
const SUBITIZING_PRACTICE_HREF = SUBITIZING_READY_LESSON.practiceHref;
const SUBITIZING_TWIN_FRAME_PRACTICE_HREF = SUBITIZING_TWIN_FRAME_LESSON.practiceHref;
const FRACTIONS_COURSE_HREF = `/learn/math/${FRACTIONS_BAR_LESSON.courseSlug}`;
const FRACTIONS_BAR_OVERVIEW_HREF = FRACTIONS_BAR_LESSON.overviewHref;
const FRACTIONS_BAR_PRACTICE_HREF = FRACTIONS_BAR_LESSON.practiceHref;
const FRACTIONS_NUMBER_LINE_OVERVIEW_HREF = FRACTIONS_NUMBER_LINE_LESSON.overviewHref;
const FRACTIONS_NUMBER_LINE_PRACTICE_HREF = FRACTIONS_NUMBER_LINE_LESSON.practiceHref;
const FRACTIONS_EQUIVALENCE_OVERVIEW_HREF = FRACTIONS_EQUIVALENCE_LESSON.overviewHref;
const FRACTIONS_EQUIVALENCE_PRACTICE_HREF = FRACTIONS_EQUIVALENCE_LESSON.practiceHref;
const FRACTIONS_BENCHMARKS_OVERVIEW_HREF = FRACTIONS_BENCHMARKS_LESSON.overviewHref;
const FRACTIONS_BENCHMARKS_PRACTICE_HREF = FRACTIONS_BENCHMARKS_LESSON.practiceHref;
const INTEGRAL_CALCULUS_COURSE_HREF = '/learn/math/integral-calculus';

export type PressViewportId = 'desktop' | 'mobile-portrait' | 'mobile-landscape' | 'tablet';
export type PressTheme = 'light' | 'dark';
export type PressRepresentation =
  'raw-viewport' | 'full-page' | 'browser-frame' | 'device-frame' | 'split-theme' | 'motion-clip';
export type PressVideoFormat = 'mp4-h264' | 'webm' | 'webp-anim' | 'gif';
export type PressImageOutput =
  'png-2x' | 'webp-lossless' | 'svg-brand' | 'zip-bundle' | 'r2-manifest';
export type PressMarketingPackId =
  | 'og-general'
  | 'github-social'
  | 'og-subitizing'
  | 'og-fractions'
  | 'og-press'
  | 'logo-mark-svg-png'
  | 'logo-wordmark-pair'
  | 'social-avatars'
  | 'app-icons'
  | 'banner-x'
  | 'banner-linkedin'
  | 'banner-youtube'
  | 'banner-discord'
  | 'banner-bluesky'
  | 'ad-square'
  | 'ad-vertical'
  | 'ad-landscape'
  | 'ad-link-card';
export type PressMotionStateId =
  | 'hover-waves-video'
  | 'inline-preview-video'
  | 'layout-switch-video'
  | 'lesson-flow-video'
  | 'senior-easter-egg-video'
  | 'math-catalog-filter-video'
  | 'guest-progress-flow-video'
  | 'family-child-mode-video'
  | 'fractions-bar-proof-video'
  | 'fractions-number-line-video'
  | 'fractions-equivalence-video';
export type PressStillStatePreset =
  | 'default'
  | 'subitizing-five-frame'
  | 'subitizing-feedback'
  | 'subitizing-twin-frame-proof'
  | 'fractions-bar-proof'
  | 'fractions-number-line-proof'
  | 'fractions-equivalence-proof'
  | 'fractions-benchmarks-proof'
  | 'math-catalog-filtered'
  | 'guest-progress-bar'
  | 'guest-claim-banner'
  | 'family-child-switcher';
export type PressAdReelId =
  'ad-reel-vertical-9x16' | 'ad-reel-square-1x1' | 'ad-reel-landscape-16x9';
export type PressPreviewDerivativeId =
  | 'preview-subitizing-720w'
  | 'preview-math-catalog-720w'
  | 'preview-family-720w'
  | `gallery-${string}-${480 | 720 | 1080}w`;
export type PressMatrixMode = 'smart' | 'full';
export type PressBuildMode = 'curated' | 'all-pages';
export type BrowserPreference = 'auto' | 'msedge' | 'chrome' | 'chromium';
export type PressStateKind = 'static' | 'motion';

export interface PressViewportPreset {
  readonly id: PressViewportId;
  readonly width: number;
  readonly height: number;
  readonly deviceScaleFactor: number;
  readonly isMobile: boolean;
  readonly hasTouch: boolean;
  readonly formFactor: 'desktop' | 'mobile' | 'tablet';
}

export interface PressMarketingPackSpec {
  readonly id: PressMarketingPackId;
  readonly category: 'og' | 'brand' | 'banner' | 'ad';
  readonly width: number;
  readonly height: number;
  readonly r2Keys: readonly string[];
  readonly formats: readonly string[];
  readonly maxBytes?: number;
  readonly altText: string;
}

export interface PressStillCaptureJob {
  readonly id: string;
  readonly route: string;
  readonly viewport: PressViewportId;
  readonly representation: Exclude<PressRepresentation, 'motion-clip'>;
  readonly theme: PressTheme | 'split';
  readonly r2Key: string;
  readonly requiresAuth: boolean;
  readonly requiresDemoAccount: boolean;
  readonly statePreset?: PressStillStatePreset;
  readonly altText: string;
}

export interface PressPreviewDerivativeJob {
  readonly id: PressPreviewDerivativeId;
  readonly sourceR2Key: string;
  readonly r2Key: string;
  readonly width: number;
  readonly height: number;
  readonly quality: number;
  readonly compressionLevel: number;
  readonly maxBytes: number;
  readonly altText: string;
}

export interface PressMotionCaptureJob {
  readonly id: PressMotionStateId;
  readonly slug: string;
  readonly route: string;
  readonly viewport: PressViewportId;
  readonly durationSeconds: number;
  readonly fps: 30 | 60;
  readonly r2Key: string;
  readonly posterR2Key: string;
  readonly videoFormats: readonly PressVideoFormat[];
  readonly requiresDemoAccount: boolean;
  readonly altText: string;
}

export interface PressAdReelJob {
  readonly id: PressAdReelId;
  readonly width: number;
  readonly height: number;
  readonly durationSeconds: number;
  readonly fps: 30;
  readonly r2Key: string;
  readonly posterR2Key: string;
  readonly videoFormats: readonly PressVideoFormat[];
  readonly altText: string;
}

export interface PressKitBuildPlan {
  readonly mode: PressBuildMode;
  readonly matrix: PressMatrixMode;
  readonly includeAuth: boolean;
  readonly routes: readonly string[];
  readonly stillJobs: readonly PressStillCaptureJob[];
  readonly previewDerivatives: readonly PressPreviewDerivativeJob[];
  readonly motionJobs: readonly PressMotionCaptureJob[];
  readonly adReelJobs: readonly PressAdReelJob[];
  readonly marketingPacks: readonly PressMarketingPackSpec[];
  readonly imageOutputs: readonly PressImageOutput[];
  readonly videoFormats: readonly PressVideoFormat[];
  readonly bundleR2Key: string;
  readonly manifestR2Key: string;
}

export interface ParsedPressKitArgs {
  readonly ok: true;
  readonly url: string;
  readonly outDir: string;
  readonly mode: PressBuildMode;
  readonly interactive: boolean;
  readonly configPath: string | null;
  readonly matrix: PressMatrixMode;
  readonly includeAuth: boolean;
  readonly allowRemoteAuth: boolean;
  readonly cpuOnly: boolean;
  readonly force: boolean;
  readonly archive: boolean;
  readonly concurrency: number;
  readonly formats: readonly PressImageOutput[];
  readonly videoFormats: readonly PressVideoFormat[];
  readonly themes: readonly PressTheme[];
  readonly browser: BrowserPreference;
  readonly help: boolean;
}

export interface ParsedPressKitArgsError {
  readonly ok: false;
  readonly error: string;
}

export type ParsePressKitArgsResult = ParsedPressKitArgs | ParsedPressKitArgsError;

export interface PressKitConfigFile {
  readonly url?: string;
  readonly outDir?: string;
  readonly mode?: PressBuildMode;
  readonly matrix?: PressMatrixMode;
  readonly includeAuth?: boolean;
  readonly allowRemoteAuth?: boolean;
  readonly cpuOnly?: boolean;
  readonly force?: boolean;
  readonly archive?: boolean;
  readonly concurrency?: number;
  readonly formats?: readonly PressImageOutput[];
  readonly videoFormats?: readonly PressVideoFormat[];
  readonly themes?: readonly PressTheme[];
  readonly viewports?: readonly PressViewportId[];
  readonly representations?: readonly PressRepresentation[];
  readonly marketingPacks?: readonly PressMarketingPackId[];
  readonly browser?: BrowserPreference;
}

export type PressKitConfigValidationResult =
  | { readonly ok: true; readonly config: PressKitConfigFile }
  | { readonly ok: false; readonly error: string };

export interface PressKitManifestItemInput {
  readonly r2Key: string;
  readonly category: 'bundle' | 'brand' | 'still' | 'reel' | 'social' | 'ad' | 'screenshot';
  readonly format: string;
  readonly width?: number;
  readonly height?: number;
  readonly bytes: number;
  readonly sha256: string;
  readonly altText?: string;
}

export interface PressKitManifestEntry {
  readonly r2Key: string;
  readonly url: string;
  readonly category: PressKitManifestItemInput['category'];
  readonly format: string;
  readonly width?: number;
  readonly height?: number;
  readonly bytes: number;
  readonly sha256: string;
  readonly altText: string;
}

export interface PressKitManifest {
  readonly schemaVersion: 1;
  readonly generatedAt: string;
  readonly assetsOrigin: typeof PRESS_ASSETS_ORIGIN;
  readonly bundleUrl: string;
  readonly mode: PressBuildMode;
  readonly matrix: PressMatrixMode;
  readonly itemCount: number;
  readonly items: readonly PressKitManifestEntry[];
}

export const PRESS_VIEWPORT_IDS: readonly PressViewportId[] = [
  'desktop',
  'mobile-portrait',
  'mobile-landscape',
  'tablet',
] as const;

export const PRESS_VIEWPORTS: Readonly<Record<PressViewportId, PressViewportPreset>> = {
  desktop: {
    id: 'desktop',
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    isMobile: false,
    hasTouch: false,
    formFactor: 'desktop',
  },
  'mobile-portrait': {
    id: 'mobile-portrait',
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    formFactor: 'mobile',
  },
  'mobile-landscape': {
    id: 'mobile-landscape',
    width: 844,
    height: 390,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    formFactor: 'mobile',
  },
  tablet: {
    id: 'tablet',
    width: 834,
    height: 1112,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    formFactor: 'tablet',
  },
} as const;

export const PRESS_THEMES: readonly PressTheme[] = ['light', 'dark'] as const;

export const PRESS_REPRESENTATIONS: readonly PressRepresentation[] = [
  'raw-viewport',
  'full-page',
  'browser-frame',
  'device-frame',
  'split-theme',
  'motion-clip',
] as const;

export const PRESS_VIDEO_FORMATS: readonly PressVideoFormat[] = [
  'mp4-h264',
  'webm',
  'webp-anim',
  'gif',
] as const;

export const PRESS_IMAGE_OUTPUTS: readonly PressImageOutput[] = [
  'png-2x',
  'webp-lossless',
  'svg-brand',
  'zip-bundle',
  'r2-manifest',
] as const;

export const PRESS_MARKETING_PACK_IDS: readonly PressMarketingPackId[] = [
  'og-general',
  'github-social',
  'og-subitizing',
  'og-fractions',
  'og-press',
  'logo-mark-svg-png',
  'logo-wordmark-pair',
  'social-avatars',
  'app-icons',
  'banner-x',
  'banner-linkedin',
  'banner-youtube',
  'banner-discord',
  'banner-bluesky',
  'ad-square',
  'ad-vertical',
  'ad-landscape',
  'ad-link-card',
] as const;

export const PRESS_MOTION_STATE_IDS: readonly PressMotionStateId[] = [
  'hover-waves-video',
  'inline-preview-video',
  'layout-switch-video',
  'lesson-flow-video',
  'senior-easter-egg-video',
  'math-catalog-filter-video',
  'guest-progress-flow-video',
  'family-child-mode-video',
  'fractions-bar-proof-video',
  'fractions-number-line-video',
  'fractions-equivalence-video',
] as const;

export const PRESS_PUBLIC_ROUTES: readonly string[] = [
  '/',
  '/learn',
  '/learn/math',
  SUBITIZING_COURSE_HREF,
  SUBITIZING_OVERVIEW_HREF,
  SUBITIZING_PRACTICE_HREF,
  FRACTIONS_COURSE_HREF,
  FRACTIONS_BAR_OVERVIEW_HREF,
  FRACTIONS_BAR_PRACTICE_HREF,
  FRACTIONS_NUMBER_LINE_OVERVIEW_HREF,
  FRACTIONS_NUMBER_LINE_PRACTICE_HREF,
  FRACTIONS_EQUIVALENCE_OVERVIEW_HREF,
  FRACTIONS_EQUIVALENCE_PRACTICE_HREF,
  FRACTIONS_BENCHMARKS_OVERVIEW_HREF,
  FRACTIONS_BENCHMARKS_PRACTICE_HREF,
  INTEGRAL_CALCULUS_COURSE_HREF,
  '/signup',
  '/login',
  '/press',
  '/press/media',
  '/press/social',
] as const;

export const PRESS_AUTH_ROUTES: readonly string[] = ['/account', '/family', '/admin'] as const;

export const PRESS_BUNDLE_R2_KEY = 'press/studytree-press-kit.zip';
export const PRESS_MANIFEST_R2_KEY = 'press/manifest.json';

/**
 * Lightweight 720x450 lossy WebP preview derivatives downscaled from curated
 * desktop light stills to keep mobile cellular payloads under 35 KB each.
 */
export const PRESS_LIGHTWEIGHT_PREVIEW_DERIVATIVES: readonly PressPreviewDerivativeJob[] = [
  {
    id: 'preview-subitizing-720w',
    sourceR2Key: 'press/stills/subitizing-desktop-light.png',
    r2Key: 'press/stills/preview-subitizing-720w.webp',
    width: 720,
    height: 450,
    quality: 76,
    compressionLevel: 6,
    maxBytes: 35_000,
    altText:
      'StudyTree untimed subitizing practice screen with five-frame dot layout and number keypad.',
  },
  {
    id: 'preview-math-catalog-720w',
    sourceR2Key: 'press/stills/math-catalog-desktop-light.png',
    r2Key: 'press/stills/preview-math-catalog-720w.webp',
    width: 720,
    height: 450,
    quality: 76,
    compressionLevel: 6,
    maxBytes: 35_000,
    altText:
      'StudyTree 77-course Mathematics catalog spanning early number sense through university calculus.',
  },
  {
    id: 'preview-family-720w',
    sourceR2Key: 'press/stills/family-dashboard-desktop-light.png',
    r2Key: 'press/stills/preview-family-720w.webp',
    width: 720,
    height: 450,
    quality: 76,
    compressionLevel: 6,
    maxBytes: 35_000,
    altText: 'StudyTree Family parent dashboard and child profiles.',
  },
] as const;

/**
 * Responsive 480w, 720w, and 1080w WebP gallery derivatives downscaled from
 * every curated 2x PNG press still for fast <picture> rendering on /press/media.
 */
export const PRESS_GALLERY_PREVIEW_DERIVATIVES: readonly PressPreviewDerivativeJob[] =
  PRESS_SCREENSHOTS.flatMap((shot) =>
    PRESS_RESPONSIVE_STILL_SIZES.map((size) => ({
      id: `gallery-${shot.id}-${size.width}w` as const,
      sourceR2Key: `press/stills/${shot.filename}`,
      r2Key: `press/stills/previews/${shot.id}-${size.width}w.webp`,
      width: size.width,
      height: size.height,
      quality: size.quality,
      compressionLevel: 6,
      maxBytes: size.maxBytes,
      altText: shot.altText,
    })),
  );

export const DEFAULT_PRESS_CONCURRENCY = 4;
export const MIN_PRESS_CONCURRENCY = 1;
export const MAX_PRESS_CONCURRENCY = 12;

export const PRESS_MARKETING_PACKS: Readonly<Record<PressMarketingPackId, PressMarketingPackSpec>> =
  {
    'og-general': {
      id: 'og-general',
      category: 'og',
      width: 1200,
      height: 630,
      r2Keys: ['social/og-general.png', 'social/og-general.webp'],
      formats: ['png', 'webp'],
      maxBytes: 950_000,
      altText: PRESS_ALT_TEXTS.landingLight,
    },
    'github-social': {
      id: 'github-social',
      category: 'og',
      width: 1280,
      height: 640,
      r2Keys: ['social/github-social.png', 'social/github-social.webp'],
      formats: ['png', 'webp'],
      maxBytes: 1_000_000,
      altText: PRESS_ALT_TEXTS.githubSocial,
    },
    'og-subitizing': {
      id: 'og-subitizing',
      category: 'og',
      width: 1200,
      height: 630,
      r2Keys: ['social/og-subitizing.png', 'social/og-subitizing.webp'],
      formats: ['png', 'webp'],
      maxBytes: 950_000,
      altText: PRESS_ALT_TEXTS.subitizingFiveFrame,
    },
    'og-fractions': {
      id: 'og-fractions',
      category: 'og',
      width: 1200,
      height: 630,
      r2Keys: ['social/og-fractions.png', 'social/og-fractions.webp'],
      formats: ['png', 'webp'],
      maxBytes: 950_000,
      altText: PRESS_ALT_TEXTS.ogFractions,
    },
    'og-press': {
      id: 'og-press',
      category: 'og',
      width: 1200,
      height: 630,
      r2Keys: ['social/og-press.png', 'social/og-press.webp'],
      formats: ['png', 'webp'],
      maxBytes: 950_000,
      altText: PRESS_ALT_TEXTS.landingLight,
    },
    'logo-mark-svg-png': {
      id: 'logo-mark-svg-png',
      category: 'brand',
      width: 512,
      height: 512,
      r2Keys: [
        'press/brand/studytree-mark-light.svg',
        'press/brand/studytree-mark-light@2x.png',
        'press/brand/studytree-mark-dark.svg',
        'press/brand/studytree-mark-dark@2x.png',
      ],
      formats: ['svg', 'png'],
      altText: PRESS_ALT_TEXTS.brandMarkTransparent,
    },
    'logo-wordmark-pair': {
      id: 'logo-wordmark-pair',
      category: 'brand',
      width: 1200,
      height: 300,
      r2Keys: [
        'press/brand/studytree-wordmark-light.svg',
        'press/brand/studytree-wordmark-light@2x.png',
        'press/brand/studytree-wordmark-dark.svg',
        'press/brand/studytree-wordmark-dark@2x.png',
        'press/brand/studytree-wordmarks-svg.zip',
        'press/brand/studytree-wordmarks-png.zip',
      ],
      formats: ['svg', 'png', 'zip'],
      altText: PRESS_ALT_TEXTS.wordmarkPair,
    },
    'social-avatars': {
      id: 'social-avatars',
      category: 'brand',
      width: 1024,
      height: 1024,
      r2Keys: ['press/brand/studytree-avatar-1024.png', 'press/brand/studytree-avatar-400.png'],
      formats: ['png'],
      altText: PRESS_ALT_TEXTS.socialAvatars,
    },
    'app-icons': {
      id: 'app-icons',
      category: 'brand',
      width: 512,
      height: 512,
      r2Keys: [
        'press/brand/studytree-favicon.svg',
        'press/brand/studytree-icon-512.png',
        'press/brand/studytree-icon-192.png',
        'press/brand/studytree-icon-180.png',
        'press/brand/studytree-app-icons.zip',
      ],
      formats: ['svg', 'png', 'zip'],
      altText: PRESS_ALT_TEXTS.appIcons,
    },
    'banner-x': {
      id: 'banner-x',
      category: 'banner',
      width: 1500,
      height: 500,
      r2Keys: ['social/banner-x-light.png', 'social/banner-x-dark.png'],
      formats: ['png'],
      maxBytes: 5_000_000,
      altText: requireBannerAltText('banner-x'),
    },
    'banner-linkedin': {
      id: 'banner-linkedin',
      category: 'banner',
      width: 2256,
      height: 382,
      r2Keys: ['social/banner-linkedin-light.png', 'social/banner-linkedin-dark.png'],
      formats: ['png'],
      maxBytes: 3_000_000,
      altText: requireBannerAltText('banner-linkedin'),
    },
    'banner-youtube': {
      id: 'banner-youtube',
      category: 'banner',
      width: 2560,
      height: 1440,
      r2Keys: ['social/banner-youtube-light.png', 'social/banner-youtube-dark.png'],
      formats: ['png'],
      maxBytes: 6_000_000,
      altText: requireBannerAltText('banner-youtube'),
    },
    'banner-discord': {
      id: 'banner-discord',
      category: 'banner',
      width: 1920,
      height: 1080,
      r2Keys: ['social/banner-discord-light.png', 'social/banner-discord-dark.png'],
      formats: ['png'],
      maxBytes: 5_000_000,
      altText: requireBannerAltText('banner-discord'),
    },
    'banner-bluesky': {
      id: 'banner-bluesky',
      category: 'banner',
      width: 1500,
      height: 500,
      r2Keys: ['social/banner-bluesky-light.png', 'social/banner-bluesky-dark.png'],
      formats: ['png'],
      maxBytes: 2_000_000,
      altText: requireBannerAltText('banner-bluesky'),
    },
    'ad-square': {
      id: 'ad-square',
      category: 'ad',
      width: 1080,
      height: 1080,
      r2Keys: ['ads/ad-square-google-1200.png', 'ads/ad-square-social-1080.png'],
      formats: ['png'],
      maxBytes: 5_000_000,
      altText: PRESS_ALT_TEXTS.subitizingFiveFrame,
    },
    'ad-vertical': {
      id: 'ad-vertical',
      category: 'ad',
      width: 1080,
      height: 1920,
      r2Keys: ['ads/ad-vertical-9x16.png'],
      formats: ['png'],
      maxBytes: 5_000_000,
      altText: PRESS_ALT_TEXTS.subitizingFiveFrame,
    },
    'ad-landscape': {
      id: 'ad-landscape',
      category: 'ad',
      width: 1920,
      height: 1080,
      r2Keys: ['ads/ad-landscape-16x9.png'],
      formats: ['png'],
      maxBytes: 5_000_000,
      altText: PRESS_ALT_TEXTS.subitizingFeedback,
    },
    'ad-link-card': {
      id: 'ad-link-card',
      category: 'ad',
      width: 1200,
      height: 628,
      r2Keys: ['ads/ad-link-card-google-1200x628.png', 'ads/ad-link-card-social-1200x628.png'],
      formats: ['png'],
      maxBytes: 5_000_000,
      altText: PRESS_ALT_TEXTS.subitizingFiveFrame,
    },
  } as const;

const MOTION_STATE_SPECS: readonly Omit<PressMotionCaptureJob, 'videoFormats'>[] = [
  {
    id: 'hover-waves-video',
    slug: 'hover-waves',
    route: '/',
    viewport: 'desktop',
    durationSeconds: 9,
    fps: 60,
    r2Key: 'press/reels/hover-waves.mp4',
    posterR2Key: 'press/reels/hover-waves-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('hover-waves'),
  },
  {
    id: 'inline-preview-video',
    slug: 'inline-preview',
    route: '/',
    viewport: 'desktop',
    durationSeconds: 9,
    fps: 30,
    r2Key: 'press/reels/inline-preview.mp4',
    posterR2Key: 'press/reels/inline-preview-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('inline-preview'),
  },
  {
    id: 'layout-switch-video',
    slug: 'layout-switch',
    route: '/learn',
    viewport: 'desktop',
    durationSeconds: 9,
    fps: 30,
    r2Key: 'press/reels/layout-switch.mp4',
    posterR2Key: 'press/reels/layout-switch-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('layout-switch'),
  },
  {
    id: 'lesson-flow-video',
    slug: 'subitizing-lesson-flow',
    route: SUBITIZING_PRACTICE_HREF,
    viewport: 'desktop',
    durationSeconds: 10,
    fps: 30,
    r2Key: 'press/reels/subitizing-lesson-flow.mp4',
    posterR2Key: 'press/reels/subitizing-lesson-flow-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('subitizing-lesson-flow'),
  },
  {
    id: 'senior-easter-egg-video',
    slug: 'senior-easter-egg',
    route: '/signup',
    viewport: 'desktop',
    durationSeconds: 7,
    fps: 30,
    r2Key: 'press/reels/senior-easter-egg.mp4',
    posterR2Key: 'press/reels/senior-easter-egg-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('senior-easter-egg'),
  },
  {
    id: 'math-catalog-filter-video',
    slug: 'math-catalog-filter',
    route: '/learn/math',
    viewport: 'desktop',
    durationSeconds: 9,
    fps: 30,
    r2Key: 'press/reels/math-catalog-filter.mp4',
    posterR2Key: 'press/reels/math-catalog-filter-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('math-catalog-filter'),
  },
  {
    id: 'guest-progress-flow-video',
    slug: 'guest-progress-flow',
    route: '/learn',
    viewport: 'desktop',
    durationSeconds: 9,
    fps: 30,
    r2Key: 'press/reels/guest-progress-flow.mp4',
    posterR2Key: 'press/reels/guest-progress-flow-poster.webp',
    requiresDemoAccount: true,
    altText: requireVideoLoopAltText('guest-progress-flow'),
  },
  {
    id: 'family-child-mode-video',
    slug: 'family-child-mode',
    route: '/family',
    viewport: 'desktop',
    durationSeconds: 10,
    fps: 30,
    r2Key: 'press/reels/family-child-mode.mp4',
    posterR2Key: 'press/reels/family-child-mode-poster.webp',
    requiresDemoAccount: true,
    altText: requireVideoLoopAltText('family-child-mode'),
  },
  {
    id: 'fractions-bar-proof-video',
    slug: 'fractions-bar-proof',
    route: FRACTIONS_BAR_PRACTICE_HREF,
    viewport: 'desktop',
    durationSeconds: 10,
    fps: 30,
    r2Key: 'press/reels/fractions-bar-proof.mp4',
    posterR2Key: 'press/reels/fractions-bar-proof-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('fractions-bar-proof'),
  },
  {
    id: 'fractions-number-line-video',
    slug: 'fractions-number-line',
    route: FRACTIONS_NUMBER_LINE_PRACTICE_HREF,
    viewport: 'desktop',
    durationSeconds: 9,
    fps: 30,
    r2Key: 'press/reels/fractions-number-line.mp4',
    posterR2Key: 'press/reels/fractions-number-line-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('fractions-number-line'),
  },
  {
    id: 'fractions-equivalence-video',
    slug: 'fractions-equivalence',
    route: FRACTIONS_EQUIVALENCE_PRACTICE_HREF,
    viewport: 'desktop',
    durationSeconds: 10,
    fps: 30,
    r2Key: 'press/reels/fractions-equivalence.mp4',
    posterR2Key: 'press/reels/fractions-equivalence-poster.webp',
    requiresDemoAccount: false,
    altText: requireVideoLoopAltText('fractions-equivalence'),
  },
] as const;

const AD_REEL_SPECS: readonly Omit<PressAdReelJob, 'videoFormats'>[] = [
  {
    id: 'ad-reel-vertical-9x16',
    width: 1080,
    height: 1920,
    durationSeconds: 10.0,
    fps: 30,
    r2Key: 'ads/ad-reel-vertical-9x16.mp4',
    posterR2Key: 'ads/ad-reel-vertical-9x16-poster.webp',
    altText: PRESS_ALT_TEXTS.loopSubitizingFlow,
  },
  {
    id: 'ad-reel-square-1x1',
    width: 1080,
    height: 1080,
    durationSeconds: 10.0,
    fps: 30,
    r2Key: 'ads/ad-reel-square-1x1.mp4',
    posterR2Key: 'ads/ad-reel-square-1x1-poster.webp',
    altText: PRESS_ALT_TEXTS.loopSubitizingFlow,
  },
  {
    id: 'ad-reel-landscape-16x9',
    width: 1920,
    height: 1080,
    durationSeconds: 10.0,
    fps: 30,
    r2Key: 'ads/ad-reel-landscape-16x9.mp4',
    posterR2Key: 'ads/ad-reel-landscape-16x9-poster.webp',
    altText: PRESS_ALT_TEXTS.loopSubitizingFlow,
  },
] as const;

const VALID_VIEWPORTS = new Set<string>(PRESS_VIEWPORT_IDS);
const VALID_THEMES = new Set<string>(PRESS_THEMES);
const VALID_REPRESENTATIONS = new Set<string>(PRESS_REPRESENTATIONS);
const VALID_VIDEO_FORMATS = new Set<string>(PRESS_VIDEO_FORMATS);
const VALID_IMAGE_OUTPUTS = new Set<string>(PRESS_IMAGE_OUTPUTS);
const VALID_MARKETING_PACKS = new Set<string>(PRESS_MARKETING_PACK_IDS);
const VALID_BROWSERS = new Set<string>(['auto', 'msedge', 'chrome', 'chromium']);
const VALID_MODES = new Set<string>(['curated', 'all-pages']);
const VALID_MATRICES = new Set<string>(['smart', 'full']);
const FORBIDDEN_OBJECT_KEYS = new Set<string>(['__proto__', 'constructor', 'prototype']);
const ALLOWED_CONFIG_KEYS = new Set<string>([
  'url',
  'outDir',
  'mode',
  'matrix',
  'includeAuth',
  'allowRemoteAuth',
  'cpuOnly',
  'force',
  'archive',
  'concurrency',
  'formats',
  'videoFormats',
  'themes',
  'viewports',
  'representations',
  'marketingPacks',
  'browser',
]);
const SHA256_HEX_PATTERN = /^[a-f0-9]{64}$/;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function splitCsv(raw: string): string[] {
  return raw
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

function dedupe<T>(values: readonly T[]): T[] {
  return [...new Set(values)];
}

export function isValidHttpUrl(raw: string): boolean {
  if (typeof raw !== 'string' || hasControlChars(raw)) {
    return false;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

/**
 * Returns true only for loopback origins (localhost, 127.0.0.1, [::1]) over
 * http or https, ensuring authenticated captures never hit remote hosts by
 * accident.
 */
export function isLocalOrigin(rawUrl: string): boolean {
  if (!isValidHttpUrl(rawUrl)) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl.trim());
    const host = parsed.hostname.toLowerCase();
    return host === 'localhost' || host === '127.0.0.1' || host === '[::1]' || host === '::1';
  } catch {
    return false;
  }
}

export function routeToSlug(route: string): string {
  const normalized = normalizeRoutePath(route);
  if (normalized === '/') {
    return 'landing';
  }
  const slug = normalized
    .slice(1)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'page';
}

/**
 * Evaluates whether a (viewport, representation, stateKind) tuple is valid
 * under the Smart Pairing Matrix.
 */
export function isValidSmartPair(
  viewport: PressViewportId,
  representation: PressRepresentation,
  stateKind: PressStateKind,
): boolean {
  if (representation === 'motion-clip') {
    return stateKind === 'motion';
  }
  if (stateKind === 'motion') {
    return false;
  }
  if (representation === 'browser-frame') {
    return viewport === 'desktop' || viewport === 'tablet';
  }
  if (representation === 'device-frame') {
    return viewport === 'mobile-portrait' || viewport === 'mobile-landscape';
  }
  return true;
}

function getDefaultAltTextForRoute(route: string, theme: PressTheme | 'split'): string {
  const normalized = normalizeRoutePath(route);
  if (normalized === '/') {
    return theme === 'dark' ? PRESS_ALT_TEXTS.landingDark : PRESS_ALT_TEXTS.landingLight;
  }
  if (normalized === '/learn') {
    return PRESS_ALT_TEXTS.learnHub;
  }
  if (normalized === '/learn/math') {
    return theme === 'dark' ? PRESS_ALT_TEXTS.mathCatalogDark : PRESS_ALT_TEXTS.mathCatalogLight;
  }
  if (normalized === SUBITIZING_COURSE_HREF) {
    return PRESS_ALT_TEXTS.subitizingCourseHub;
  }
  if (normalized === SUBITIZING_OVERVIEW_HREF) {
    return PRESS_ALT_TEXTS.subitizingLessonOverview;
  }
  if (normalized === SUBITIZING_PRACTICE_HREF) {
    return theme === 'dark'
      ? PRESS_ALT_TEXTS.subitizingFeedback
      : PRESS_ALT_TEXTS.subitizingFiveFrame;
  }
  if (normalized === SUBITIZING_TWIN_FRAME_PRACTICE_HREF) {
    return PRESS_ALT_TEXTS.subitizingTwinFrame;
  }
  if (normalized === FRACTIONS_COURSE_HREF) {
    return PRESS_ALT_TEXTS.fractionsCourseHub;
  }
  if (normalized === FRACTIONS_BAR_OVERVIEW_HREF) {
    return 'StudyTree Why More Cuts Shrink Each Piece lesson overview detailing 6 untimed visual bar puzzles, parent guidance, and Stage 2 Fractions fit.';
  }
  if (normalized === FRACTIONS_BAR_PRACTICE_HREF) {
    return theme === 'dark' ? PRESS_ALT_TEXTS.fractionsBarDark : PRESS_ALT_TEXTS.fractionsBarLight;
  }
  if (normalized === FRACTIONS_NUMBER_LINE_OVERVIEW_HREF) {
    return 'StudyTree Fractions on the Number Line lesson overview detailing 6 untimed bare number line puzzles across 0 to 1 and 0 to 2.';
  }
  if (normalized === FRACTIONS_NUMBER_LINE_PRACTICE_HREF) {
    return PRESS_ALT_TEXTS.fractionsNumberLine;
  }
  if (normalized === FRACTIONS_EQUIVALENCE_OVERVIEW_HREF) {
    return 'StudyTree Same Size, Different Cuts lesson overview detailing 6 untimed equivalent fraction and simplifying puzzles.';
  }
  if (normalized === FRACTIONS_EQUIVALENCE_PRACTICE_HREF) {
    return PRESS_ALT_TEXTS.fractionsEquivalence;
  }
  if (normalized === FRACTIONS_BENCHMARKS_OVERVIEW_HREF) {
    return 'StudyTree Smart Comparing and Benchmarks lesson overview detailing 6 untimed fraction comparing puzzles using 1/2 and 1 landmarks.';
  }
  if (normalized === FRACTIONS_BENCHMARKS_PRACTICE_HREF) {
    return PRESS_ALT_TEXTS.fractionsBenchmarks;
  }
  if (normalized === INTEGRAL_CALCULUS_COURSE_HREF) {
    return PRESS_ALT_TEXTS.integralCalculusSyllabus;
  }
  if (normalized === '/family') {
    return PRESS_ALT_TEXTS.familyDashboard;
  }
  if (normalized === '/account') {
    return PRESS_ALT_TEXTS.accountPrivacy;
  }
  if (normalized === '/feedback') {
    return PRESS_ALT_TEXTS.feedbackInbox;
  }
  if (normalized === '/press') {
    return 'StudyTree Press and Media Kit page displaying brand marks, color swatches, screenshots, and social assets.';
  }
  if (normalized === '/press/media') {
    return 'StudyTree Press Screenshots and Videos gallery displaying full-resolution product captures and silent UI loops.';
  }
  if (normalized === '/press/social') {
    return 'StudyTree Social Cards, OpenGraph Images, and Channel Banners gallery with Light and Dark theme previews and safe-zone guides.';
  }
  if (normalized === '/signup') {
    return 'StudyTree account signup page with editorial layout and age-group selector.';
  }
  if (normalized === '/login') {
    return 'StudyTree sign-in page on an editorial canvas.';
  }
  return `StudyTree ${normalized} screen capture in ${theme} theme.`;
}

function buildCuratedStillJobs(
  themes: readonly PressTheme[],
  matrix: PressMatrixMode,
): PressStillCaptureJob[] {
  const themeSet = new Set<PressTheme>(themes);
  const jobs: PressStillCaptureJob[] = [
    {
      id: 'still-landing-desktop-light',
      route: '/',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/landing-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.landingLight,
    },
    {
      id: 'still-landing-desktop-dark',
      route: '/',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'dark',
      r2Key: 'press/stills/landing-desktop-dark.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.landingDark,
    },
    {
      id: 'still-subitizing-desktop-light',
      route: SUBITIZING_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/subitizing-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'subitizing-five-frame',
      altText: PRESS_ALT_TEXTS.subitizingFiveFrame,
    },
    {
      id: 'still-subitizing-feedback-dark',
      route: SUBITIZING_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'dark',
      r2Key: 'press/stills/subitizing-feedback-dark.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'subitizing-feedback',
      altText: PRESS_ALT_TEXTS.subitizingFeedback,
    },
    {
      id: 'still-math-catalog-desktop-light',
      route: '/learn/math',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/math-catalog-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'math-catalog-filtered',
      altText: PRESS_ALT_TEXTS.mathCatalogLight,
    },
    {
      id: 'still-math-catalog-desktop-dark',
      route: '/learn/math',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'dark',
      r2Key: 'press/stills/math-catalog-desktop-dark.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'math-catalog-filtered',
      altText: PRESS_ALT_TEXTS.mathCatalogDark,
    },
    {
      id: 'still-subitizing-hub-desktop-light',
      route: SUBITIZING_COURSE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/subitizing-hub-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.subitizingCourseHub,
    },
    {
      id: 'still-subitizing-overview-desktop-light',
      route: SUBITIZING_OVERVIEW_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/subitizing-overview-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.subitizingLessonOverview,
    },
    {
      id: 'still-guest-progress-desktop-light',
      route: '/learn',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/guest-progress-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'guest-progress-bar',
      altText: PRESS_ALT_TEXTS.guestProgressBar,
    },
    {
      id: 'still-family-child-switcher-desktop-light',
      route: '/learn',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/family-child-switcher-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
      statePreset: 'family-child-switcher',
      altText: PRESS_ALT_TEXTS.familyChildSwitcher,
    },
    {
      id: 'still-family-dashboard-desktop-light',
      route: '/family',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/family-dashboard-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.familyDashboard,
    },
    {
      id: 'still-account-privacy-desktop-light',
      route: '/account',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/account-privacy-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.accountPrivacy,
    },
    {
      id: 'still-integral-calculus-syllabus-desktop-light',
      route: INTEGRAL_CALCULUS_COURSE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/integral-calculus-syllabus-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.integralCalculusSyllabus,
    },
    {
      id: 'still-guest-claim-banner-desktop-light',
      route: '/learn',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/guest-claim-banner-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
      statePreset: 'guest-claim-banner',
      altText: PRESS_ALT_TEXTS.guestClaimBanner,
    },
    {
      id: 'still-feedback-inbox-desktop-light',
      route: '/feedback',
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/feedback-inbox-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: true,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.feedbackInbox,
    },
    {
      id: 'still-fractions-bar-desktop-light',
      route: FRACTIONS_BAR_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/fractions-bar-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'fractions-bar-proof',
      altText: PRESS_ALT_TEXTS.fractionsBarLight,
    },
    {
      id: 'still-fractions-bar-desktop-dark',
      route: FRACTIONS_BAR_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'dark',
      r2Key: 'press/stills/fractions-bar-desktop-dark.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'fractions-bar-proof',
      altText: PRESS_ALT_TEXTS.fractionsBarDark,
    },
    {
      id: 'still-fractions-number-line-desktop-light',
      route: FRACTIONS_NUMBER_LINE_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/fractions-number-line-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'fractions-number-line-proof',
      altText: PRESS_ALT_TEXTS.fractionsNumberLine,
    },
    {
      id: 'still-fractions-equivalence-desktop-light',
      route: FRACTIONS_EQUIVALENCE_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/fractions-equivalence-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'fractions-equivalence-proof',
      altText: PRESS_ALT_TEXTS.fractionsEquivalence,
    },
    {
      id: 'still-fractions-benchmarks-desktop-light',
      route: FRACTIONS_BENCHMARKS_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/fractions-benchmarks-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'fractions-benchmarks-proof',
      altText: PRESS_ALT_TEXTS.fractionsBenchmarks,
    },
    {
      id: 'still-fractions-hub-desktop-light',
      route: FRACTIONS_COURSE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/fractions-hub-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'default',
      altText: PRESS_ALT_TEXTS.fractionsCourseHub,
    },
    {
      id: 'still-subitizing-twin-frame-desktop-light',
      route: SUBITIZING_TWIN_FRAME_PRACTICE_HREF,
      viewport: 'desktop',
      representation: 'raw-viewport',
      theme: 'light',
      r2Key: 'press/stills/subitizing-twin-frame-desktop-light.png',
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'subitizing-twin-frame-proof',
      altText: PRESS_ALT_TEXTS.subitizingTwinFrame,
    },
  ];

  const framedExtras: Array<{
    readonly route: string;
    readonly viewport: PressViewportId;
    readonly representation: Exclude<PressRepresentation, 'motion-clip'>;
    readonly theme: PressTheme | 'split';
  }> = [
    { route: '/', viewport: 'desktop', representation: 'split-theme', theme: 'split' },
    { route: '/learn', viewport: 'desktop', representation: 'browser-frame', theme: 'light' },
    { route: '/learn/math', viewport: 'desktop', representation: 'browser-frame', theme: 'light' },
    {
      route: SUBITIZING_PRACTICE_HREF,
      viewport: 'mobile-portrait',
      representation: 'device-frame',
      theme: 'light',
    },
    { route: '/press', viewport: 'desktop', representation: 'browser-frame', theme: 'light' },
  ];

  for (const extra of framedExtras) {
    if (extra.theme !== 'split' && !themeSet.has(extra.theme)) {
      continue;
    }
    if (matrix === 'smart' && !isValidSmartPair(extra.viewport, extra.representation, 'static')) {
      continue;
    }
    const slug = routeToSlug(extra.route);
    const suffix = extra.theme === 'split' ? 'split' : extra.theme;
    jobs.push({
      id: `curated-${slug}-${extra.viewport}-${extra.representation}-${suffix}`,
      route: extra.route,
      viewport: extra.viewport,
      representation: extra.representation,
      theme: extra.theme,
      r2Key: `screenshots/${slug}-${extra.viewport}-${extra.representation}-${suffix}.png`,
      requiresAuth: false,
      requiresDemoAccount: false,
      statePreset: 'default',
      altText: getDefaultAltTextForRoute(extra.route, extra.theme),
    });
  }

  const readmeStills: Array<{
    readonly idPrefix: string;
    readonly route: string;
    readonly viewport: PressViewportId;
    readonly keyPrefix: string;
  }> = [
    {
      idPrefix: 'readme-learn-desktop',
      route: '/learn',
      viewport: 'desktop',
      keyPrefix: 'learn-desktop',
    },
    {
      idPrefix: 'readme-landing-mobile',
      route: '/',
      viewport: 'mobile-portrait',
      keyPrefix: 'landing-mobile',
    },
    {
      idPrefix: 'readme-learn-mobile',
      route: '/learn',
      viewport: 'mobile-portrait',
      keyPrefix: 'learn-mobile',
    },
    {
      idPrefix: 'readme-login-desktop',
      route: '/login',
      viewport: 'desktop',
      keyPrefix: 'login-desktop',
    },
    {
      idPrefix: 'readme-signup-desktop',
      route: '/signup',
      viewport: 'desktop',
      keyPrefix: 'signup-desktop',
    },
  ];

  for (const spec of readmeStills) {
    for (const theme of PRESS_THEMES) {
      if (!themeSet.has(theme)) {
        continue;
      }
      jobs.push({
        id: `${spec.idPrefix}-${theme}`,
        route: spec.route,
        viewport: spec.viewport,
        representation: 'raw-viewport',
        theme,
        r2Key: `screenshots/${spec.keyPrefix}-${theme}.png`,
        requiresAuth: false,
        requiresDemoAccount: false,
        statePreset: 'default',
        altText: getDefaultAltTextForRoute(spec.route, theme),
      });
    }
  }

  return jobs;
}

export interface BuildPressKitPlanOptions {
  readonly mode?: PressBuildMode;
  readonly matrix?: PressMatrixMode;
  readonly includeAuth?: boolean;
  readonly themes?: readonly PressTheme[];
  readonly viewports?: readonly PressViewportId[];
  readonly representations?: readonly PressRepresentation[];
  readonly formats?: readonly PressImageOutput[];
  readonly videoFormats?: readonly PressVideoFormat[];
  readonly marketingPacks?: readonly PressMarketingPackId[];
}

export function buildPressKitPlan(options: BuildPressKitPlanOptions = {}): PressKitBuildPlan {
  const mode: PressBuildMode = options.mode ?? 'curated';
  const matrix: PressMatrixMode = options.matrix ?? 'smart';
  const includeAuth = options.includeAuth ?? false;
  const themes: readonly PressTheme[] =
    options.themes && options.themes.length > 0 ? dedupe(options.themes) : [...PRESS_THEMES];
  const viewports: readonly PressViewportId[] =
    options.viewports && options.viewports.length > 0
      ? dedupe(options.viewports)
      : [...PRESS_VIEWPORT_IDS];
  const representations: readonly PressRepresentation[] =
    options.representations && options.representations.length > 0
      ? dedupe(options.representations)
      : [...PRESS_REPRESENTATIONS];
  const imageOutputs: readonly PressImageOutput[] =
    options.formats && options.formats.length > 0
      ? dedupe(options.formats)
      : [...PRESS_IMAGE_OUTPUTS];
  const videoFormats: readonly PressVideoFormat[] =
    options.videoFormats && options.videoFormats.length > 0
      ? dedupe(options.videoFormats)
      : [...PRESS_VIDEO_FORMATS];
  const packIds: readonly PressMarketingPackId[] =
    options.marketingPacks && options.marketingPacks.length > 0
      ? dedupe(options.marketingPacks)
      : [...PRESS_MARKETING_PACK_IDS];

  const routes: string[] = [...PRESS_PUBLIC_ROUTES];
  if (includeAuth) {
    routes.push(...PRESS_AUTH_ROUTES);
  }

  const stillJobs: PressStillCaptureJob[] = buildCuratedStillJobs(themes, matrix);
  const seenR2Keys = new Set<string>(stillJobs.map((job) => job.r2Key));

  const staticRepresentations = representations.filter(
    (rep): rep is Exclude<PressRepresentation, 'motion-clip'> => rep !== 'motion-clip',
  );

  if (mode === 'all-pages') {
    const authRouteSet = new Set<string>(PRESS_AUTH_ROUTES);
    for (const route of routes) {
      const slug = routeToSlug(route);
      const requiresAuth = authRouteSet.has(route);

      for (const viewport of viewports) {
        for (const representation of staticRepresentations) {
          if (matrix === 'smart' && !isValidSmartPair(viewport, representation, 'static')) {
            continue;
          }

          if (representation === 'split-theme') {
            const r2Key = `screenshots/${slug}-${viewport}-split-theme.png`;
            if (!seenR2Keys.has(r2Key)) {
              seenR2Keys.add(r2Key);
              stillJobs.push({
                id: `sweep-${slug}-${viewport}-split-theme`,
                route,
                viewport,
                representation,
                theme: 'split',
                r2Key,
                requiresAuth,
                requiresDemoAccount: false,
                statePreset: 'default',
                altText: getDefaultAltTextForRoute(route, 'split'),
              });
            }
            continue;
          }

          for (const theme of themes) {
            const r2Key = `screenshots/${slug}-${viewport}-${representation}-${theme}.png`;
            if (!seenR2Keys.has(r2Key)) {
              seenR2Keys.add(r2Key);
              stillJobs.push({
                id: `sweep-${slug}-${viewport}-${representation}-${theme}`,
                route,
                viewport,
                representation,
                theme,
                r2Key,
                requiresAuth,
                requiresDemoAccount: false,
                statePreset: 'default',
                altText: getDefaultAltTextForRoute(route, theme),
              });
            }
          }
        }
      }
    }
  } else if (matrix === 'full') {
    for (const route of [
      '/',
      '/learn/math',
      SUBITIZING_COURSE_HREF,
      SUBITIZING_PRACTICE_HREF,
    ] as const) {
      const slug = routeToSlug(route);
      for (const viewport of viewports) {
        for (const representation of staticRepresentations) {
          if (representation === 'split-theme') {
            const r2Key = `screenshots/${slug}-${viewport}-split-theme.png`;
            if (!seenR2Keys.has(r2Key)) {
              seenR2Keys.add(r2Key);
              stillJobs.push({
                id: `full-${slug}-${viewport}-split-theme`,
                route,
                viewport,
                representation,
                theme: 'split',
                r2Key,
                requiresAuth: false,
                requiresDemoAccount: false,
                statePreset: 'default',
                altText: getDefaultAltTextForRoute(route, 'split'),
              });
            }
            continue;
          }
          for (const theme of themes) {
            const r2Key = `screenshots/${slug}-${viewport}-${representation}-${theme}.png`;
            if (!seenR2Keys.has(r2Key)) {
              seenR2Keys.add(r2Key);
              stillJobs.push({
                id: `full-${slug}-${viewport}-${representation}-${theme}`,
                route,
                viewport,
                representation,
                theme,
                r2Key,
                requiresAuth: false,
                requiresDemoAccount: false,
                statePreset: 'default',
                altText: getDefaultAltTextForRoute(route, theme),
              });
            }
          }
        }
      }
    }
  }

  const previewDerivatives: PressPreviewDerivativeJob[] = [
    ...PRESS_LIGHTWEIGHT_PREVIEW_DERIVATIVES,
    ...PRESS_GALLERY_PREVIEW_DERIVATIVES,
  ].filter((derivative) => seenR2Keys.has(derivative.sourceR2Key));

  const includeMotion = representations.includes('motion-clip');
  const motionJobs: PressMotionCaptureJob[] = includeMotion
    ? MOTION_STATE_SPECS.map((spec) => ({
        ...spec,
        videoFormats,
      }))
    : [];

  const adReelJobs: PressAdReelJob[] = includeMotion
    ? AD_REEL_SPECS.map((spec) => ({
        ...spec,
        videoFormats,
      }))
    : [];

  const marketingPacks = packIds.map((id) => PRESS_MARKETING_PACKS[id]);

  return {
    mode,
    matrix,
    includeAuth,
    routes,
    stillJobs,
    previewDerivatives,
    motionJobs,
    adReelJobs,
    marketingPacks,
    imageOutputs,
    videoFormats,
    bundleR2Key: PRESS_BUNDLE_R2_KEY,
    manifestR2Key: PRESS_MANIFEST_R2_KEY,
  };
}

function readFlagValue(
  argv: readonly string[],
  index: number,
  flagName: string,
):
  | { readonly ok: true; readonly value: string; readonly nextIndex: number }
  | ParsedPressKitArgsError {
  const token = argv[index] ?? '';
  const eqIndex = token.indexOf('=');
  if (eqIndex !== -1) {
    const value = token.slice(eqIndex + 1);
    if (value.length === 0) {
      return { ok: false, error: `Missing value for ${flagName}.` };
    }
    return { ok: true, value, nextIndex: index };
  }
  const next = argv[index + 1];
  if (next === undefined || next.length === 0 || next.startsWith('-')) {
    return { ok: false, error: `Missing value for ${flagName}.` };
  }
  return { ok: true, value: next, nextIndex: index + 1 };
}

function parseCsvEnum<T extends string>(
  raw: string,
  validSet: ReadonlySet<string>,
  flagName: string,
): { readonly ok: true; readonly values: readonly T[] } | ParsedPressKitArgsError {
  if (hasControlChars(raw)) {
    return { ok: false, error: `${flagName} contains forbidden control characters.` };
  }
  const items = splitCsv(raw);
  if (items.length === 0) {
    return { ok: false, error: `${flagName} requires at least one value.` };
  }
  for (const item of items) {
    if (!validSet.has(item)) {
      return { ok: false, error: `Unknown value "${item}" for ${flagName}.` };
    }
  }
  return { ok: true, values: dedupe(items) as T[] };
}

function validateSafeLocalPath(raw: string, label: string): string | null {
  if (typeof raw !== 'string' || hasControlChars(raw)) {
    return `${label} must not contain control characters or null bytes.`;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return `${label} must not be empty.`;
  }
  return null;
}

export function parsePressKitArgs(
  argv: readonly string[],
  fallbackOutDir: string = '.press-kit-out',
): ParsePressKitArgsResult {
  const fallbackErr = validateSafeLocalPath(fallbackOutDir, 'Default output directory');
  if (fallbackErr) {
    return { ok: false, error: fallbackErr };
  }

  let url = DEFAULT_PUBLIC_ORIGIN;
  let outDir = fallbackOutDir.trim();
  let mode: PressBuildMode = 'curated';
  let interactive = false;
  let configPath: string | null = null;
  let matrix: PressMatrixMode = 'smart';
  let includeAuth = false;
  let allowRemoteAuth = false;
  let cpuOnly = false;
  let force = false;
  let archive = true;
  let concurrency = DEFAULT_PRESS_CONCURRENCY;
  let formats: readonly PressImageOutput[] = [...PRESS_IMAGE_OUTPUTS];
  let videoFormats: readonly PressVideoFormat[] = [...PRESS_VIDEO_FORMATS];
  let themes: readonly PressTheme[] = [...PRESS_THEMES];
  let browser: BrowserPreference = 'auto';
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i] ?? '';
    if (token === '--') continue;

    if (token === '--help' || token === '-h') {
      help = true;
      continue;
    }
    if (token === '--interactive' || token === '-i') {
      interactive = true;
      continue;
    }
    if (token === '--all-pages') {
      mode = 'all-pages';
      continue;
    }
    if (token === '--include-auth') {
      includeAuth = true;
      continue;
    }
    if (token === '--allow-remote-auth') {
      allowRemoteAuth = true;
      continue;
    }
    if (token === '--cpu-only') {
      cpuOnly = true;
      continue;
    }
    if (token === '--force') {
      force = true;
      continue;
    }
    if (token === '--no-archive') {
      archive = false;
      continue;
    }

    const flagName = token.includes('=') ? token.slice(0, token.indexOf('=')) : token;

    if (flagName === '--url') {
      const read = readFlagValue(argv, i, '--url');
      if (!read.ok) return read;
      if (!isValidHttpUrl(read.value)) {
        return { ok: false, error: `Invalid --url value "${read.value}". Expected http(s) URL.` };
      }
      url = normalizeOrigin(read.value);
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--out') {
      const read = readFlagValue(argv, i, '--out');
      if (!read.ok) return read;
      const err = validateSafeLocalPath(read.value, '--out');
      if (err) return { ok: false, error: err };
      outDir = read.value.trim();
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--config') {
      const read = readFlagValue(argv, i, '--config');
      if (!read.ok) return read;
      const err = validateSafeLocalPath(read.value, '--config');
      if (err) return { ok: false, error: err };
      configPath = read.value.trim();
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--mode') {
      const read = readFlagValue(argv, i, '--mode');
      if (!read.ok) return read;
      if (!VALID_MODES.has(read.value)) {
        return {
          ok: false,
          error: `Invalid --mode "${read.value}". Expected curated or all-pages.`,
        };
      }
      mode = read.value as PressBuildMode;
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--matrix') {
      const read = readFlagValue(argv, i, '--matrix');
      if (!read.ok) return read;
      if (!VALID_MATRICES.has(read.value)) {
        return { ok: false, error: `Invalid --matrix "${read.value}". Expected smart or full.` };
      }
      matrix = read.value as PressMatrixMode;
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--concurrency') {
      const read = readFlagValue(argv, i, '--concurrency');
      if (!read.ok) return read;
      if (!/^\d+$/.test(read.value)) {
        return {
          ok: false,
          error: `Invalid --concurrency "${read.value}". Expected integer ${MIN_PRESS_CONCURRENCY}..${MAX_PRESS_CONCURRENCY}.`,
        };
      }
      const parsedNum = Number(read.value);
      if (
        !Number.isSafeInteger(parsedNum) ||
        parsedNum < MIN_PRESS_CONCURRENCY ||
        parsedNum > MAX_PRESS_CONCURRENCY
      ) {
        return {
          ok: false,
          error: `Out-of-range --concurrency "${read.value}". Expected integer ${MIN_PRESS_CONCURRENCY}..${MAX_PRESS_CONCURRENCY}.`,
        };
      }
      concurrency = parsedNum;
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--formats') {
      const read = readFlagValue(argv, i, '--formats');
      if (!read.ok) return read;
      const parsedFormats = parseCsvEnum<PressImageOutput>(
        read.value,
        VALID_IMAGE_OUTPUTS,
        '--formats',
      );
      if (!parsedFormats.ok) return parsedFormats;
      formats = parsedFormats.values;
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--video-formats') {
      const read = readFlagValue(argv, i, '--video-formats');
      if (!read.ok) return read;
      const parsedVideo = parseCsvEnum<PressVideoFormat>(
        read.value,
        VALID_VIDEO_FORMATS,
        '--video-formats',
      );
      if (!parsedVideo.ok) return parsedVideo;
      videoFormats = parsedVideo.values;
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--themes') {
      const read = readFlagValue(argv, i, '--themes');
      if (!read.ok) return read;
      const parsedThemes = parseCsvEnum<PressTheme>(read.value, VALID_THEMES, '--themes');
      if (!parsedThemes.ok) return parsedThemes;
      themes = parsedThemes.values;
      i = read.nextIndex;
      continue;
    }

    if (flagName === '--browser') {
      const read = readFlagValue(argv, i, '--browser');
      if (!read.ok) return read;
      if (!VALID_BROWSERS.has(read.value)) {
        return {
          ok: false,
          error: `Invalid --browser "${read.value}". Expected auto, msedge, chrome, or chromium.`,
        };
      }
      browser = read.value as BrowserPreference;
      i = read.nextIndex;
      continue;
    }

    return { ok: false, error: `Unknown argument "${token}".` };
  }

  if (includeAuth && !isLocalOrigin(url) && !allowRemoteAuth) {
    return {
      ok: false,
      error: 'Refusing --include-auth against a non-local origin without --allow-remote-auth.',
    };
  }

  return {
    ok: true,
    url,
    outDir,
    mode,
    interactive,
    configPath,
    matrix,
    includeAuth,
    allowRemoteAuth,
    cpuOnly,
    force,
    archive,
    concurrency,
    formats,
    videoFormats,
    themes,
    browser,
    help,
  };
}

function validateEnumArray<T extends string>(
  raw: unknown,
  validSet: ReadonlySet<string>,
  fieldName: string,
):
  | { readonly ok: true; readonly values: readonly T[] }
  | { readonly ok: false; readonly error: string } {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { ok: false, error: `Config field "${fieldName}" must be a non-empty array.` };
  }
  const out: T[] = [];
  for (const item of raw) {
    if (typeof item !== 'string' || !validSet.has(item)) {
      return { ok: false, error: `Invalid entry in config field "${fieldName}".` };
    }
    out.push(item as T);
  }
  return { ok: true, values: dedupe(out) };
}

/**
 * Validates an untrusted JSON configuration object with strict plain-object,
 * own-property allowlist, and prototype-pollution guards.
 */
export function validatePressKitConfig(raw: unknown): PressKitConfigValidationResult {
  if (!isPlainObject(raw)) {
    return { ok: false, error: 'Config root must be a plain JSON object.' };
  }

  const ownKeys = Object.getOwnPropertyNames(raw);
  for (const key of ownKeys) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) {
      return { ok: false, error: `Forbidden config property "${key}".` };
    }
    if (!ALLOWED_CONFIG_KEYS.has(key)) {
      return { ok: false, error: `Unknown config property "${key}".` };
    }
  }

  const config: {
    url?: string;
    outDir?: string;
    mode?: PressBuildMode;
    matrix?: PressMatrixMode;
    includeAuth?: boolean;
    allowRemoteAuth?: boolean;
    cpuOnly?: boolean;
    force?: boolean;
    archive?: boolean;
    concurrency?: number;
    formats?: readonly PressImageOutput[];
    videoFormats?: readonly PressVideoFormat[];
    themes?: readonly PressTheme[];
    viewports?: readonly PressViewportId[];
    representations?: readonly PressRepresentation[];
    marketingPacks?: readonly PressMarketingPackId[];
    browser?: BrowserPreference;
  } = {};

  if ('url' in raw) {
    if (typeof raw.url !== 'string' || !isValidHttpUrl(raw.url)) {
      return { ok: false, error: 'Config field "url" must be a valid http(s) URL.' };
    }
    config.url = normalizeOrigin(raw.url);
  }

  if ('outDir' in raw) {
    if (typeof raw.outDir !== 'string') {
      return { ok: false, error: 'Config field "outDir" must be a string.' };
    }
    const err = validateSafeLocalPath(raw.outDir, 'Config field "outDir"');
    if (err) return { ok: false, error: err };
    config.outDir = raw.outDir.trim();
  }

  if ('mode' in raw) {
    if (typeof raw.mode !== 'string' || !VALID_MODES.has(raw.mode)) {
      return { ok: false, error: 'Config field "mode" must be "curated" or "all-pages".' };
    }
    config.mode = raw.mode as PressBuildMode;
  }

  if ('matrix' in raw) {
    if (typeof raw.matrix !== 'string' || !VALID_MATRICES.has(raw.matrix)) {
      return { ok: false, error: 'Config field "matrix" must be "smart" or "full".' };
    }
    config.matrix = raw.matrix as PressMatrixMode;
  }

  for (const boolKey of [
    'includeAuth',
    'allowRemoteAuth',
    'cpuOnly',
    'force',
    'archive',
  ] as const) {
    if (boolKey in raw) {
      if (typeof raw[boolKey] !== 'boolean') {
        return { ok: false, error: `Config field "${boolKey}" must be a boolean.` };
      }
      config[boolKey] = raw[boolKey];
    }
  }

  if ('concurrency' in raw) {
    if (
      typeof raw.concurrency !== 'number' ||
      !Number.isSafeInteger(raw.concurrency) ||
      raw.concurrency < MIN_PRESS_CONCURRENCY ||
      raw.concurrency > MAX_PRESS_CONCURRENCY
    ) {
      return {
        ok: false,
        error: `Config field "concurrency" must be an integer between ${MIN_PRESS_CONCURRENCY} and ${MAX_PRESS_CONCURRENCY}.`,
      };
    }
    config.concurrency = raw.concurrency;
  }

  if ('formats' in raw) {
    const res = validateEnumArray<PressImageOutput>(raw.formats, VALID_IMAGE_OUTPUTS, 'formats');
    if (!res.ok) return res;
    config.formats = res.values;
  }

  if ('videoFormats' in raw) {
    const res = validateEnumArray<PressVideoFormat>(
      raw.videoFormats,
      VALID_VIDEO_FORMATS,
      'videoFormats',
    );
    if (!res.ok) return res;
    config.videoFormats = res.values;
  }

  if ('themes' in raw) {
    const res = validateEnumArray<PressTheme>(raw.themes, VALID_THEMES, 'themes');
    if (!res.ok) return res;
    config.themes = res.values;
  }

  if ('viewports' in raw) {
    const res = validateEnumArray<PressViewportId>(raw.viewports, VALID_VIEWPORTS, 'viewports');
    if (!res.ok) return res;
    config.viewports = res.values;
  }

  if ('representations' in raw) {
    const res = validateEnumArray<PressRepresentation>(
      raw.representations,
      VALID_REPRESENTATIONS,
      'representations',
    );
    if (!res.ok) return res;
    config.representations = res.values;
  }

  if ('marketingPacks' in raw) {
    const res = validateEnumArray<PressMarketingPackId>(
      raw.marketingPacks,
      VALID_MARKETING_PACKS,
      'marketingPacks',
    );
    if (!res.ok) return res;
    config.marketingPacks = res.values;
  }

  if ('browser' in raw) {
    if (typeof raw.browser !== 'string' || !VALID_BROWSERS.has(raw.browser)) {
      return {
        ok: false,
        error: 'Config field "browser" must be auto, msedge, chrome, or chromium.',
      };
    }
    config.browser = raw.browser as BrowserPreference;
  }

  const effectiveUrl = config.url ?? DEFAULT_PUBLIC_ORIGIN;
  if (config.includeAuth && !isLocalOrigin(effectiveUrl) && !config.allowRemoteAuth) {
    return {
      ok: false,
      error: 'Config refuses includeAuth against a non-local origin without allowRemoteAuth: true.',
    };
  }

  return { ok: true, config };
}

export interface BuildPressKitManifestOptions {
  readonly generatedAt: string;
  readonly mode: PressBuildMode;
  readonly matrix: PressMatrixMode;
  readonly items: readonly PressKitManifestItemInput[];
}

/**
 * Produces a deterministic, key-sorted manifest mapping every generated asset
 * to a verified https://assets.studytree.org/ URL with dimensions, hash, and
 * accessibility alt text.
 */
export function buildPressKitManifest(options: BuildPressKitManifestOptions): PressKitManifest {
  if (typeof options.generatedAt !== 'string' || hasControlChars(options.generatedAt)) {
    throw new RangeError('Manifest generatedAt must be a clean ISO timestamp string.');
  }
  const generatedAt = options.generatedAt.trim();
  if (generatedAt.length === 0) {
    throw new RangeError('Manifest generatedAt must not be empty.');
  }

  const seenKeys = new Set<string>();
  const entries: PressKitManifestEntry[] = [];

  for (const item of options.items) {
    const url = getSafeAssetUrl(item.r2Key);
    const normalizedKey = url.slice(`${PRESS_ASSETS_ORIGIN}/`.length);
    if (seenKeys.has(normalizedKey)) {
      throw new RangeError(`Duplicate manifest r2Key "${normalizedKey}".`);
    }
    seenKeys.add(normalizedKey);

    if (
      typeof item.format !== 'string' ||
      item.format.trim().length === 0 ||
      hasControlChars(item.format)
    ) {
      throw new RangeError(`Invalid manifest format for "${normalizedKey}".`);
    }
    if (!Number.isSafeInteger(item.bytes) || item.bytes < 0) {
      throw new RangeError(`Invalid byte size for "${normalizedKey}".`);
    }
    if (typeof item.sha256 !== 'string' || !SHA256_HEX_PATTERN.test(item.sha256)) {
      throw new RangeError(`Invalid sha256 digest for "${normalizedKey}".`);
    }
    if (item.width !== undefined && (!Number.isSafeInteger(item.width) || item.width <= 0)) {
      throw new RangeError(`Invalid width for "${normalizedKey}".`);
    }
    if (item.height !== undefined && (!Number.isSafeInteger(item.height) || item.height <= 0)) {
      throw new RangeError(`Invalid height for "${normalizedKey}".`);
    }

    const altText = typeof item.altText === 'string' ? item.altText.trim() : '';
    if (hasControlChars(altText)) {
      throw new RangeError(`Manifest altText for "${normalizedKey}" contains control characters.`);
    }

    entries.push({
      r2Key: normalizedKey,
      url,
      category: item.category,
      format: item.format.trim(),
      ...(item.width !== undefined ? { width: item.width } : {}),
      ...(item.height !== undefined ? { height: item.height } : {}),
      bytes: item.bytes,
      sha256: item.sha256,
      altText,
    });
  }

  entries.sort((a, b) => (a.r2Key < b.r2Key ? -1 : a.r2Key > b.r2Key ? 1 : 0));

  return {
    schemaVersion: 1,
    generatedAt,
    assetsOrigin: PRESS_ASSETS_ORIGIN,
    bundleUrl: PRESS_BUNDLE_URL,
    mode: options.mode,
    matrix: options.matrix,
    itemCount: entries.length,
    items: entries,
  };
}

function urlToR2Key(url: string): string {
  const safeUrl = getSafeAssetUrl(url);
  return safeUrl.slice(`${PRESS_ASSETS_ORIGIN}/`.length);
}

/**
 * Returns every canonical R2 asset key referenced by the public /press route
 * data module so build plans and verification tests stay locked in sync.
 */
export function getExpectedPressPageAssetKeys(): readonly string[] {
  const keys = new Set<string>([
    urlToR2Key(PRESS_BUNDLE_URL),
    urlToR2Key(PRESS_OG_IMAGE_URL),
    urlToR2Key(PRESS_SOCIAL_ICON_DOWNLOADS.wordmarkSvgPackUrl),
    urlToR2Key(PRESS_SOCIAL_ICON_DOWNLOADS.wordmarkPngPackUrl),
    urlToR2Key(PRESS_SOCIAL_ICON_DOWNLOADS.avatar1024Url),
    urlToR2Key(PRESS_SOCIAL_ICON_DOWNLOADS.avatar400Url),
    urlToR2Key(PRESS_SOCIAL_ICON_DOWNLOADS.faviconSvgUrl),
    urlToR2Key(PRESS_SOCIAL_ICON_DOWNLOADS.appIconsPackUrl),
  ]);

  for (const mark of PRESS_BRAND_MARKS) {
    keys.add(urlToR2Key(mark.svgUrl));
    keys.add(urlToR2Key(mark.pngUrl));
  }
  for (const still of PRESS_SCREENSHOTS) {
    keys.add(urlToR2Key(still.url));
    for (const variant of still.previewWebpVariants) {
      keys.add(urlToR2Key(variant.url));
    }
  }
  for (const loop of PRESS_VIDEO_LOOPS) {
    keys.add(urlToR2Key(loop.url));
    keys.add(urlToR2Key(loop.posterUrl));
  }
  for (const card of PRESS_OG_CARDS) {
    keys.add(urlToR2Key(card.pngUrl));
    keys.add(urlToR2Key(card.webpUrl));
  }
  for (const banner of PRESS_CHANNEL_BANNERS) {
    keys.add(urlToR2Key(banner.lightUrl));
    keys.add(urlToR2Key(banner.darkUrl));
  }

  return [...keys].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/**
 * Collects every R2 asset key scheduled by a PressKitBuildPlan (excluding
 * optional secondary video formats beyond the primary MP4 + poster keys).
 */
export function getPlannedPrimaryAssetKeys(plan: PressKitBuildPlan): readonly string[] {
  const keys = new Set<string>([plan.bundleR2Key, plan.manifestR2Key]);

  for (const job of plan.stillJobs) {
    keys.add(job.r2Key);
  }
  for (const derivative of plan.previewDerivatives) {
    keys.add(derivative.r2Key);
  }
  for (const job of plan.motionJobs) {
    keys.add(job.r2Key);
    keys.add(job.posterR2Key);
  }
  for (const job of plan.adReelJobs) {
    keys.add(job.r2Key);
    keys.add(job.posterR2Key);
  }
  for (const pack of plan.marketingPacks) {
    for (const r2Key of pack.r2Keys) {
      keys.add(r2Key);
    }
  }

  return [...keys].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

export const PRESS_ARCHIVE_DIR_NAME = 'press-kit-archives';
export const PRESS_ARCHIVE_PREFIX = 'studytree-press-kit-v';
const PRESS_ARCHIVE_FILENAME_PATTERN = /^studytree-press-kit-v([1-9]\d*)\.zip$/;

export interface PressArchivePlan {
  readonly shouldWrite: boolean;
  readonly version: number;
  readonly filename: string;
  readonly latestFilename: string | null;
}

/**
 * Computes the next incremental versioned archive filename (v1, v2, ...) from
 * existing files in the archive folder, skipping duplicate snapshots when zero
 * assets changed and an archive already exists (unless force is true).
 */
export function planNextArchiveFilename(
  existingFilenames: readonly string[],
  options: { readonly changedCount: number; readonly force?: boolean },
): PressArchivePlan {
  let maxVersion = 0;
  for (const name of existingFilenames) {
    const match = PRESS_ARCHIVE_FILENAME_PATTERN.exec(name);
    if (!match) continue;
    const parsed = Number(match[1]);
    if (Number.isSafeInteger(parsed) && parsed > maxVersion) {
      maxVersion = parsed;
    }
  }

  const latestFilename = maxVersion > 0 ? `${PRESS_ARCHIVE_PREFIX}${maxVersion}.zip` : null;
  const force = Boolean(options.force);
  if (maxVersion > 0 && options.changedCount === 0 && !force) {
    return {
      shouldWrite: false,
      version: maxVersion,
      filename: `${PRESS_ARCHIVE_PREFIX}${maxVersion}.zip`,
      latestFilename,
    };
  }

  const nextVersion = maxVersion + 1;
  return {
    shouldWrite: true,
    version: nextVersion,
    filename: `${PRESS_ARCHIVE_PREFIX}${nextVersion}.zip`,
    latestFilename,
  };
}
