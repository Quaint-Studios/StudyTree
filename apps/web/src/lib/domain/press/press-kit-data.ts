export type PressTabId = 'kit' | 'media' | 'social';
export type PressAssetTheme = 'light' | 'dark';
export type PressBrandMarkKind = 'tree-mark' | 'wordmark';
export type PressScreenshotPreviewKind =
  | 'landing'
  | 'subitizing'
  | 'subitizing-feedback'
  | 'subitizing-twin-frame'
  | 'fractions-bar'
  | 'fractions-number-line'
  | 'fractions-equivalence'
  | 'fractions-benchmarks'
  | 'fractions-hub'
  | 'math-catalog'
  | 'subitizing-hub'
  | 'subitizing-overview'
  | 'guest-progress'
  | 'family-child-switcher'
  | 'family-dashboard'
  | 'account-privacy'
  | 'integral-calculus-syllabus'
  | 'guest-claim-banner'
  | 'feedback-inbox';
export type PressVideoPreviewKind =
  | 'hover-waves'
  | 'inline-preview'
  | 'layout-switch'
  | 'subitizing-lesson-flow'
  | 'senior-easter-egg'
  | 'math-catalog-filter'
  | 'guest-progress-flow'
  | 'family-child-mode'
  | 'fractions-bar-proof'
  | 'fractions-number-line'
  | 'fractions-equivalence';
export type PressOgCardId =
  'og-general' | 'github-social' | 'og-subitizing' | 'og-fractions' | 'og-press';
export type PressChannelBannerId =
  'banner-x' | 'banner-linkedin' | 'banner-youtube' | 'banner-discord' | 'banner-bluesky';
export type PressAltTextKey =
  | 'landingLight'
  | 'landingDark'
  | 'subitizingFiveFrame'
  | 'subitizingFeedback'
  | 'subitizingTwinFrame'
  | 'fractionsBarLight'
  | 'fractionsBarDark'
  | 'fractionsNumberLine'
  | 'fractionsEquivalence'
  | 'fractionsBenchmarks'
  | 'fractionsCourseHub'
  | 'ogFractions'
  | 'learnHub'
  | 'githubSocial'
  | 'brandMarkTransparent'
  | 'wordmarkPair'
  | 'socialAvatars'
  | 'appIcons'
  | 'mathCatalogLight'
  | 'mathCatalogDark'
  | 'subitizingCourseHub'
  | 'subitizingLessonOverview'
  | 'guestProgressBar'
  | 'familyChildSwitcher'
  | 'familyDashboard'
  | 'accountPrivacy'
  | 'integralCalculusSyllabus'
  | 'guestClaimBanner'
  | 'feedbackInbox'
  | 'loopHoverWaves'
  | 'loopSubitizingFlow'
  | 'loopSeniorEasterEgg'
  | 'loopMathCatalogFilter'
  | 'loopGuestProgressFlow'
  | 'loopFamilyChildMode'
  | 'loopFractionsBarProof'
  | 'loopFractionsNumberLine'
  | 'loopFractionsEquivalence';

export interface PressTabDefinition {
  readonly id: PressTabId;
  readonly label: string;
}

export interface PressFact {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly href?: string;
}

export interface PressContactInfo {
  readonly heading: string;
  readonly summary: string;
  readonly pressEmail: string;
  readonly founderName: string;
  readonly founderEmail: string;
  readonly permissionNote: string;
}

export interface PressColorSwatch {
  readonly id: string;
  readonly name: string;
  readonly hex: string;
  readonly rgb: string;
  readonly role: string;
}

export interface PressBrandMarkAsset {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string;
  readonly kind: PressBrandMarkKind;
  readonly theme: PressAssetTheme;
  readonly svgFilename: string;
  readonly svgUrl: string;
  readonly pngFilename: string;
  readonly pngUrl: string;
}

export interface PressResponsiveImageVariant {
  readonly width: number;
  readonly height: number;
  readonly url: string;
}

export interface PressScreenshotAsset {
  readonly id: string;
  readonly title: string;
  readonly meta: string;
  readonly filename: string;
  readonly url: string;
  readonly previewWebpVariants: readonly PressResponsiveImageVariant[];
  readonly previewWebpSrcset: string;
  readonly previewKind: PressScreenshotPreviewKind;
  readonly theme: PressAssetTheme;
  readonly altText: string;
}

export interface PressVideoLoopAsset {
  readonly id: PressVideoPreviewKind;
  readonly title: string;
  readonly meta: string;
  readonly durationLabel: string;
  readonly filename: string;
  readonly url: string;
  readonly posterUrl: string;
  readonly previewKind: PressVideoPreviewKind;
  readonly altText: string;
}

export interface PressOgCardAsset {
  readonly id: PressOgCardId;
  readonly name: string;
  readonly title: string;
  readonly subtitle: string;
  readonly dimensions: string;
  readonly aspectRatio: '1.91 / 1' | '2 / 1';
  readonly capLabel: string;
  readonly pngFilename: string;
  readonly pngUrl: string;
  readonly webpFilename: string;
  readonly webpUrl: string;
  readonly altText: string;
}

export interface PressChannelBannerAsset {
  readonly id: PressChannelBannerId;
  readonly title: string;
  readonly dimensions: string;
  readonly aspectRatio: string;
  readonly safeZoneNote: string;
  readonly tagline: string;
  readonly metaLine: string;
  readonly lightFilename: string;
  readonly lightUrl: string;
  readonly darkFilename: string;
  readonly darkUrl: string;
  readonly altText: string;
}

export interface PressSocialIconDownloads {
  readonly wordmarkSvgPackUrl: string;
  readonly wordmarkPngPackUrl: string;
  readonly avatar1024Url: string;
  readonly avatar400Url: string;
  readonly faviconSvgUrl: string;
  readonly appIconsPackUrl: string;
}

export const PRESS_ASSETS_ORIGIN = 'https://assets.studytree.org';
export const PRESS_VERSION_TAG = 'Updated December 2026';

export const PRESS_RESPONSIVE_STILL_SIZES = [
  { width: 480, height: 300, quality: 82, maxBytes: 45_000 },
  { width: 720, height: 450, quality: 82, maxBytes: 90_000 },
  { width: 1080, height: 675, quality: 84, maxBytes: 160_000 },
] as const;

const SAFE_SEGMENT_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._@-]*$/;

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a relative asset path (or full URL under the canonical StudyTree
 * assets origin) to a verified https://assets.studytree.org/ URL while
 * rejecting traversal, alternate origins, query/hash injection, backslashes,
 * and control characters.
 */
export function getSafeAssetUrl(path: string): string {
  if (typeof path !== 'string') {
    throw new RangeError('Asset path must be a string.');
  }
  if (hasControlChars(path)) {
    throw new RangeError('Asset path must not contain control characters.');
  }
  const trimmed = path.trim();
  if (trimmed.length === 0) {
    throw new RangeError('Asset path must not be empty.');
  }
  if (
    trimmed.includes('\\') ||
    trimmed.includes('?') ||
    trimmed.includes('#') ||
    trimmed.includes('%') ||
    trimmed.includes('..')
  ) {
    throw new RangeError('Asset path contains forbidden characters or traversal.');
  }

  const originPrefix = `${PRESS_ASSETS_ORIGIN}/`;
  let relative: string;

  if (trimmed.startsWith(originPrefix)) {
    relative = trimmed.slice(originPrefix.length);
  } else if (trimmed.startsWith('//') || trimmed.includes(':')) {
    throw new RangeError('Asset path must stay under the canonical StudyTree assets origin.');
  } else if (trimmed.startsWith('/')) {
    relative = trimmed.slice(1);
  } else {
    relative = trimmed;
  }

  if (relative.length === 0 || relative.endsWith('/')) {
    throw new RangeError('Asset path must point to a concrete file.');
  }

  const segments = relative.split('/');
  for (const segment of segments) {
    if (
      segment.length === 0 ||
      segment === '.' ||
      segment === '..' ||
      segment.includes('..') ||
      !SAFE_SEGMENT_PATTERN.test(segment)
    ) {
      throw new RangeError('Asset path contains an invalid path segment.');
    }
  }

  const normalizedRelative = segments.join('/');
  const parsed = new URL(normalizedRelative, originPrefix);
  if (
    parsed.protocol !== 'https:' ||
    parsed.origin !== PRESS_ASSETS_ORIGIN ||
    parsed.username !== '' ||
    parsed.password !== '' ||
    parsed.search !== '' ||
    parsed.hash !== '' ||
    parsed.pathname !== `/${normalizedRelative}` ||
    !parsed.href.startsWith(originPrefix)
  ) {
    throw new RangeError('Asset URL failed canonical origin verification.');
  }

  return parsed.href;
}

export const PRESS_BUNDLE_URL = getSafeAssetUrl('press/studytree-press-kit.zip');
export const PRESS_OG_IMAGE_URL = getSafeAssetUrl('social/og-press.png');

export const PRESS_TABS: readonly PressTabDefinition[] = [
  { id: 'kit', label: 'Press & Brand Kit' },
  { id: 'media', label: 'Screenshots & Videos' },
  { id: 'social', label: 'Social, OG & Banners' },
] as const;

export const PRESS_BOILERPLATE_SHORT =
  'StudyTree is a free, open-source learning platform building interactive tracks across mathematics, science, reading, languages, music, and art from early childhood through graduate study. Its curriculum connects lessons through explicit prerequisites so learners can trace and repair missing fundamentals, with zero ads, paywalls, or behavioral tracking.';

export const PRESS_BOILERPLATE_LONG_PARAGRAPHS: readonly string[] = [
  'StudyTree is a free, open-source educational platform built to take learners from early childhood foundations through graduate-level study inside one structured roadmap. Its curriculum spans mathematics, science, reading and literacy, languages, visual arts, and music, expanding stage by stage in the open.',
  'Lessons use interactive visual models and cognitive-science sequencing to build understanding step by step. Topics are designed around explicit prerequisites so that when an advanced concept stops making sense, learners can trace back to the earlier skill that needs review and move forward with confidence.',
  'Learners of any age can practice right away as guests with no account required. Adults and eligible teens can create a free account to save progress across devices and manage optional parent-supervised child profiles. StudyTree runs with zero paywalls, subscriptions, behavioral tracking, or social feeds. Platform source code is licensed under GNU AGPLv3, curriculum materials are licensed under CC BY-SA 4.0 (with lesson code samples under CC0 1.0), and the StudyTree\u2122 name and brand mark are held by Quaint Studios LLC.',
] as const;

export const PRESS_BOILERPLATE_LONG = PRESS_BOILERPLATE_LONG_PARAGRAPHS.join('\n\n');

export const PRESS_FACTS: readonly PressFact[] = [
  {
    id: 'name',
    label: 'Project name',
    value: 'StudyTree (one word, capital S and T)',
  },
  {
    id: 'website',
    label: 'Website',
    value: 'https://studytree.org',
    href: 'https://studytree.org',
  },
  {
    id: 'founder',
    label: 'Founder',
    value: 'Kristopher Ali',
  },
  {
    id: 'entity',
    label: 'Legal entity',
    value: 'Quaint Studios LLC (holds the StudyTree\u2122 name and brand mark)',
  },
  {
    id: 'pricing',
    label: 'Pricing model',
    value: 'Free forever. Zero paywalls, zero subscriptions, zero ads.',
  },
  {
    id: 'licenses',
    label: 'Open licenses',
    value:
      'Platform code: GNU AGPLv3. Curriculum content: CC BY-SA 4.0 (sample lesson code: CC0-1.0).',
  },
  {
    id: 'scope',
    label: 'Developmental scope',
    value: 'Six stages from Early Childhood (Stage 1) through Graduate Study (Stage 6).',
  },
  {
    id: 'subjects',
    label: 'Subjects',
    value:
      'Mathematics (first live track), Science, Reading & Literacy, Languages, Visual Arts, and Music.',
  },
  {
    id: 'privacy',
    label: 'Youth privacy',
    value:
      'Anonymous guest practice with no account required; optional parent-managed child profiles with verifiable parental consent and zero child analytics; zero ad tracking or social feeds.',
  },
  {
    id: 'stack',
    label: 'Technical stack',
    value:
      'SvelteKit, TypeScript, Cloudflare Workers, and Turso (open-source repository on GitHub).',
  },
] as const;

export const PRESS_ENTITY_STATEMENT =
  'StudyTree is currently operated by Quaint Studios LLC, which holds the StudyTree\u2122 trademark. While StudyTree is not a registered non-profit today, its long-term governance goal is to form a dedicated non-profit stewardship branch to protect the open-source platform and CC BY-SA 4.0 curriculum.';

export const PRESS_FUNDING_STATEMENT =
  'StudyTree does not run ads, sell learner data, or lock lessons behind subscriptions. As the curriculum grows, long-term funding is planned around transparent community backing on Open Collective, public library sponsorships, and institutional school partnerships so individual learners always have free access.';

export const PRESS_CONTACT: PressContactInfo = {
  heading: 'Press contact',
  summary:
    'General press and media inquiries: press@studytree.org. Direct founder inquiries: Kristopher Ali (kris@studytree.org).',
  pressEmail: 'press@studytree.org',
  founderName: 'Kristopher Ali',
  founderEmail: 'kris@studytree.org',
  permissionNote:
    'Journalists, educators, and reviewers may use the screenshots, video loops, and brand marks on this page for editorial coverage without prior permission.',
} as const;

export const PRESS_BRAND_DOS: readonly string[] = [
  'Write StudyTree as one word with a capital S and capital T.',
  "Keep clear space around the sprout mark equal to at least half the mark's width.",
  'Use the dark ink wordmark (#1f1e1b) on Warm Paper or white backgrounds, and the light ink wordmark (#f5f4f0) on dark surfaces.',
  'Link back to studytree.org when embedding screenshots or clips in editorial coverage.',
] as const;

export const PRESS_BRAND_DONTS: readonly string[] = [
  'Do not stretch, rotate, outline, or add drop shadows to the sprout mark or wordmark.',
  'Do not recolor the leaf-green mark (#7ecf58) except when using solid monochrome dark or white variants.',
  'Do not place the mark over busy photography or low-contrast backgrounds where edges blend into the backdrop.',
  'Do not use the StudyTree name or mark to imply official sponsorship, endorsement, or 501(c)(3) non-profit status.',
] as const;

export const PRESS_COLOR_PALETTE: readonly PressColorSwatch[] = [
  {
    id: 'botanical-green',
    name: 'Botanical Green',
    hex: '#7ecf58',
    rgb: 'rgb(126, 207, 88)',
    role: 'Primary brand accent',
  },
  {
    id: 'warm-paper',
    name: 'Warm Paper',
    hex: '#faf9f6',
    rgb: 'rgb(250, 249, 246)',
    role: 'Editorial Light canvas',
  },
  {
    id: 'study-white',
    name: 'Study White',
    hex: '#ffffff',
    rgb: 'rgb(255, 255, 255)',
    role: 'Focused Study canvas',
  },
  {
    id: 'warm-charcoal',
    name: 'Warm Charcoal',
    hex: '#121210',
    rgb: 'rgb(18, 18, 16)',
    role: 'Editorial Dark canvas',
  },
  {
    id: 'editorial-ink',
    name: 'Editorial Ink',
    hex: '#1f1e1b',
    rgb: 'rgb(31, 30, 27)',
    role: 'Primary Light ink',
  },
  {
    id: 'low-glare-slate',
    name: 'Low-Glare Slate',
    hex: '#0f1115',
    rgb: 'rgb(15, 17, 21)',
    role: 'Dark Study canvas',
  },
  {
    id: 'macaw-sky',
    name: 'Macaw Sky',
    hex: '#38c2ff',
    rgb: 'rgb(56, 194, 255)',
    role: 'Group B dual-cue accent',
  },
  {
    id: 'warm-birch',
    name: 'Warm Birch',
    hex: '#f3ede0',
    rgb: 'rgb(243, 237, 224)',
    role: 'Molded math tray surface',
  },
] as const;

export const PRESS_MEDIA_UNAVAILABLE_NOTICE =
  'Media preview is temporarily unavailable. Check your connection or refresh the page to retry.';

export const PRESS_ALT_TEXTS: Readonly<Record<PressAltTextKey, string>> = {
  landingLight:
    'StudyTree landing page in Light mode on a warm off-white background. A centered heading reads "Master STEM, languages, and art from beginner to graduate level." with Start Learning and Browse Subjects buttons above three interactive subject preview cards for Mathematics, Science, and Reading & Literacy.',
  landingDark:
    'StudyTree landing page in Dark mode on a warm charcoal background (#121210) with light off-white text and leaf-green brand accents, showing the hero buttons and three subject preview cards.',
  subitizingFiveFrame:
    'StudyTree Stage 1 Subitizing lesson screen on a clean white study canvas. A molded warm-birch five-frame tray holds three green cushion counters on the left and two blue counters with center marks on the right, above a five-key tactile number pad numbered 1 through 5.',
  subitizingFeedback:
    'StudyTree Subitizing lesson in Dark mode on a low-glare slate canvas. Key 5 is highlighted in green with a symmetrical burst accent, and the feedback dock below reads "Yes, 5! 3 and 2 make 5." beside a Next button.',
  subitizingTwinFrame:
    'StudyTree Stage 1 Unit 4 Parts That Make the Same Whole lesson in Light mode showing side-by-side twin trays connected by a lit equals bridge to prove two decompositions build the same total.',
  fractionsBarLight:
    'StudyTree Stage 2 Fractions lesson (Why More Cuts Shrink Each Piece) in Light mode on a white study canvas, showing aligned 1/4 and 1/8 horizontal fraction bars flush at 0 with confirmation feedback explaining why fewer cuts make larger pieces.',
  fractionsBarDark:
    'StudyTree Stage 2 Fractions lesson (Why More Cuts Shrink Each Piece) in Dark mode on a low-glare slate canvas, showing aligned 1/4 and 1/8 horizontal fraction bars flush at 0 after the veiled prediction opens.',
  fractionsNumberLine:
    'StudyTree Stage 2 Fractions on the Number Line lesson in Light mode, showing three parabolic jump arcs stepping along a bare 0 to 1 number line to confirm the pin placed at 3/4.',
  fractionsEquivalence:
    'StudyTree Stage 2 Same Size, Different Cuts lesson in Light mode with thirds locked out, displaying a 2/3 target bar aligned above a 4/6 built bar with dashed split lines showing equal shaded length.',
  fractionsBenchmarks:
    'StudyTree Stage 2 Smart Comparing and Benchmarks lesson in Light mode comparing 5/6 and 7/8, displaying aligned bars with residual gap calipers labeled 1/6 left and 1/8 left to show why 7/8 is closer to 1 whole.',
  fractionsCourseHub:
    'StudyTree Fractions, Decimals & Percentages course hub (/learn/math/fractions-decimals-percentages) in Light mode displaying 2 live units, 4 interactive lessons, typeset fraction notation, milestones, misconceptions, and FAQs.',
  ogFractions:
    'StudyTree Stage 2 Fractions OpenGraph card on a warm paper backdrop with the heading "Fractions: See why more cuts shrink each piece." beside aligned 1/4 and 1/8 horizontal fraction bars.',
  learnHub:
    'StudyTree Learner Home (/learn) showing a guest banner, the active Foundations of Mathematics track starting with Lesson 1 Subitizing, and upcoming subjects listed below.',
  githubSocial:
    'StudyTree repository preview card on a warm paper backdrop. The left side displays the StudyTree leaf sprout logo, open-source headline, and AGPLv3 plus CC BY-SA 4.0 pills. The right side stacks Light and Dark five-frame mathematics displays.',
  brandMarkTransparent:
    'StudyTree borderless transparent botanical leaf sprout mark in SVG and 2x PNG formats for light and dark surfaces.',
  wordmarkPair:
    'StudyTree borderless transparent horizontal Outfit wordmark lockups in SVG and 2x PNG formats for light and dark surfaces.',
  socialAvatars:
    'StudyTree square social profile avatars on Warm Paper light and Warm Charcoal dark backgrounds centered inside an 80 percent circular crop.',
  appIcons:
    'StudyTree favicon and full-bleed 512px, 192px, and 180px app icons featuring a dark forest sprout (#0d2806) on a botanical green badge (#7ecf58).',
  mathCatalogLight:
    'StudyTree Mathematics catalog (/learn/math) in Light mode showing all 77 courses across 6 developmental stages with stage filter chips, a live course search bar, and prerequisite links.',
  mathCatalogDark:
    'StudyTree Mathematics catalog (/learn/math) in Dark mode on a warm charcoal canvas with active stage filtering, live search matching, and course status badges.',
  subitizingCourseHub:
    'StudyTree Subitizing Course Hub (/learn/math/subitizing) displaying the Stage 1 curriculum guide, learning milestones, common misconceptions to watch for, course FAQs, and lesson launch controls.',
  subitizingLessonOverview:
    'StudyTree Flash and Five-Frames Lesson Overview (/learn/math/subitizing/flash-and-five-frames) detailing the 9 untimed rounds, parent and instructor guidance, and prerequisite fit in Stage 1 Mathematics.',
  guestProgressBar:
    'StudyTree Learner Home (/learn) showing the opt-in local guest progress bar with browser-only saved sessions, zero tracking cookies, Export JSON and Clear controls, and an option for eligible learners to move progress into a free account.',
  familyChildSwitcher:
    'StudyTree Learner Home (/learn) in active child mode for Sprout, showing the signed-in child banner and open profile switcher modal listing Sprout, Clover, and the parent unlock option with zero ads or analytics.',
  familyDashboard:
    'StudyTree Family and Child Profiles dashboard (/family) showing active parental consent status, parent-managed botanical child profiles Sprout and Clover with instant switch controls, child-mode exit lock settings, and one-click profile deletion.',
  accountPrivacy:
    'StudyTree Account Settings (/account) displaying account profile details, Light and Dark theme selector, learning layout preferences, youth privacy protection status, and self-service data export and account erasure controls.',
  integralCalculusSyllabus:
    'StudyTree Single-Variable Integral Calculus and Series course page (/learn/math/integral-calculus) in Stage 4 Mathematics, presenting the 6-unit syllabus, prerequisite link to Differential Calculus, and equivalent high-school and university courses.',
  guestClaimBanner:
    'StudyTree Learner Home (/learn) signed into a parent account while browser-saved guest progress is detected, showing the claim banner with a learner profile selector for the parent or child profiles and explicit save or dismiss controls.',
  feedbackInbox:
    'StudyTree private Feedback and Notes inbox (/feedback) for verified adult accounts, showing the topic-tagged note composer, thread list, and optional opt-in email reply notification controls.',
  loopHoverWaves:
    "Silent 9-second screen capture of StudyTree's three landing preview cards responding to pointer hover: five-frame counters ripple across the Mathematics card, a light beam and radial ring expand on the Science prism card, and onset-rime tiles pulse on the Reading card.",
  loopSubitizingFlow:
    'Silent 10-second screen capture of a StudyTree Subitizing math round: dots flash briefly inside a framed tray, hide behind a translucent veil, and confirm "Yes, 5! 3 and 2 make 5." with a brief green burst when 5 is tapped, ending on a clear completion screen with no numeric percentage score.',
  loopSeniorEasterEgg:
    'Silent 7-second screen capture of StudyTree\'s signup age-group selector. Rapidly clicking the "18 or older" option emits subtle ring pulses on clicks 5 and 7, then pops with a burst animation on click 10 as the label switches to "Senior".',
  loopMathCatalogFilter:
    'Silent 9-second screen capture of the StudyTree Mathematics catalog (/learn/math): filtering across developmental stages, typing a search query to narrow the 77-course roadmap, expanding prerequisite links, and returning to the full track.',
  loopGuestProgressFlow:
    'Silent 9-second screen capture of StudyTree guest progress claiming on Learner Home (/learn): a signed-in parent reviews browser-saved guest progress, picks a child profile target, opens the confirmation modal, and confirms saving into the account.',
  loopFamilyChildMode:
    'Silent 10-second screen capture of StudyTree parent-managed child mode: starting on the Family dashboard (/family), launching child mode for Sprout on Learner Home (/learn), and opening the profile switcher modal with parent unlock protection.',
  loopFractionsBarProof:
    'Silent 10-second screen capture of StudyTree Stage 2 Why More Cuts Shrink Each Piece: a learner predicts 1/4 over 1/8 while bars stay veiled, shutters slide open to prove 1/4 is wider, and Puzzle 2 reveals why shading 1 of 4 uneven pieces does not equal 1/4.',
  loopFractionsNumberLine:
    'Silent 9-second screen capture of StudyTree Stage 2 Fractions on the Number Line: placing a pin onto a bare 0 to 1 number line without pre-drawn ticks, committing the estimate, and watching parabolic jump arcs confirm each equal interval.',
  loopFractionsEquivalence:
    'Silent 10-second screen capture of StudyTree Stage 2 Same Size, Different Cuts: with thirds locked out, a learner slices a bar into 6 equal parts, shades 4 sixths to match 2/3, and views the dashed split overlay confirming 2/3 equals 4/6.',
} as const;

export const PRESS_BRAND_MARKS: readonly PressBrandMarkAsset[] = [
  {
    id: 'studytree-mark-light',
    title: 'Tree Mark (Light Surfaces)',
    subtitle: 'Transparent SVG & 2x PNG | Borderless #7ecf58 sprout (36x36 viewBox)',
    kind: 'tree-mark',
    theme: 'light',
    svgFilename: 'studytree-mark-light.svg',
    svgUrl: getSafeAssetUrl('press/brand/studytree-mark-light.svg'),
    pngFilename: 'studytree-mark-light@2x.png',
    pngUrl: getSafeAssetUrl('press/brand/studytree-mark-light@2x.png'),
  },
  {
    id: 'studytree-mark-dark',
    title: 'Tree Mark (Dark Surfaces)',
    subtitle: 'Transparent SVG & 2x PNG | Borderless #7ecf58 sprout (36x36 viewBox)',
    kind: 'tree-mark',
    theme: 'dark',
    svgFilename: 'studytree-mark-dark.svg',
    svgUrl: getSafeAssetUrl('press/brand/studytree-mark-dark.svg'),
    pngFilename: 'studytree-mark-dark@2x.png',
    pngUrl: getSafeAssetUrl('press/brand/studytree-mark-dark@2x.png'),
  },
  {
    id: 'studytree-wordmark-light',
    title: 'Wordmark Lockup (Light Surfaces)',
    subtitle: 'Transparent SVG & 2x PNG | Outfit dark ink #1f1e1b + #7ecf58',
    kind: 'wordmark',
    theme: 'light',
    svgFilename: 'studytree-wordmark-light.svg',
    svgUrl: getSafeAssetUrl('press/brand/studytree-wordmark-light.svg'),
    pngFilename: 'studytree-wordmark-light@2x.png',
    pngUrl: getSafeAssetUrl('press/brand/studytree-wordmark-light@2x.png'),
  },
  {
    id: 'studytree-wordmark-dark',
    title: 'Wordmark Lockup (Dark Surfaces)',
    subtitle: 'Transparent SVG & 2x PNG | Outfit light ink #f5f4f0 + #7ecf58',
    kind: 'wordmark',
    theme: 'dark',
    svgFilename: 'studytree-wordmark-dark.svg',
    svgUrl: getSafeAssetUrl('press/brand/studytree-wordmark-dark.svg'),
    pngFilename: 'studytree-wordmark-dark@2x.png',
    pngUrl: getSafeAssetUrl('press/brand/studytree-wordmark-dark@2x.png'),
  },
] as const;

interface PressScreenshotSeed {
  readonly id: string;
  readonly title: string;
  readonly meta: string;
  readonly filename: string;
  readonly previewKind: PressScreenshotPreviewKind;
  readonly theme: PressAssetTheme;
  readonly altText: string;
}

function buildScreenshotAsset(seed: PressScreenshotSeed): PressScreenshotAsset {
  const previewWebpVariants: PressResponsiveImageVariant[] = PRESS_RESPONSIVE_STILL_SIZES.map(
    (size) => ({
      width: size.width,
      height: size.height,
      url: getSafeAssetUrl(`press/stills/previews/${seed.id}-${size.width}w.webp`),
    }),
  );

  return {
    ...seed,
    url: getSafeAssetUrl(`press/stills/${seed.filename}`),
    previewWebpVariants,
    previewWebpSrcset: previewWebpVariants
      .map((variant) => `${variant.url} ${variant.width}w`)
      .join(', '),
  };
}

const PRESS_SCREENSHOT_SEEDS: readonly PressScreenshotSeed[] = [
  {
    id: 'landing-desktop-light',
    title: 'Landing Hero & 3-Card Showcase (Light)',
    meta: '2880x1800 2x PNG | Warm Paper + Study White',
    filename: 'landing-desktop-light.png',
    previewKind: 'landing',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.landingLight,
  },
  {
    id: 'landing-desktop-dark',
    title: 'Landing Hero & 3-Card Showcase (Dark)',
    meta: '2880x1800 2x PNG | Warm Charcoal + Low-Glare Slate',
    filename: 'landing-desktop-dark.png',
    previewKind: 'landing',
    theme: 'dark',
    altText: PRESS_ALT_TEXTS.landingDark,
  },
  {
    id: 'subitizing-desktop-light',
    title: 'Stage 1 Subitizing Study Stage (Light)',
    meta: '2880x1800 2x PNG | Zero-CLS Five-Frame',
    filename: 'subitizing-desktop-light.png',
    previewKind: 'subitizing',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.subitizingFiveFrame,
  },
  {
    id: 'subitizing-feedback-dark',
    title: 'Subitizing Feedback Reveal (Dark)',
    meta: '2880x1800 2x PNG | Botanical Burst + Bottom Dock',
    filename: 'subitizing-feedback-dark.png',
    previewKind: 'subitizing-feedback',
    theme: 'dark',
    altText: PRESS_ALT_TEXTS.subitizingFeedback,
  },
  {
    id: 'math-catalog-desktop-light',
    title: 'Mathematics 77-Course Catalog (Light)',
    meta: '2880x1800 2x PNG | 6 Stages, Stage Filter & Search',
    filename: 'math-catalog-desktop-light.png',
    previewKind: 'math-catalog',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.mathCatalogLight,
  },
  {
    id: 'math-catalog-desktop-dark',
    title: 'Mathematics 77-Course Catalog (Dark)',
    meta: '2880x1800 2x PNG | Warm Charcoal + Search Filter',
    filename: 'math-catalog-desktop-dark.png',
    previewKind: 'math-catalog',
    theme: 'dark',
    altText: PRESS_ALT_TEXTS.mathCatalogDark,
  },
  {
    id: 'subitizing-hub-desktop-light',
    title: 'Subitizing Course Hub (Light)',
    meta: '2880x1800 2x PNG | Milestones, Misconceptions & FAQs',
    filename: 'subitizing-hub-desktop-light.png',
    previewKind: 'subitizing-hub',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.subitizingCourseHub,
  },
  {
    id: 'subitizing-overview-desktop-light',
    title: 'Flash & Five-Frames Lesson Overview (Light)',
    meta: '2880x1800 2x PNG | 9-Round Guide & Parent Notes',
    filename: 'subitizing-overview-desktop-light.png',
    previewKind: 'subitizing-overview',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.subitizingLessonOverview,
  },
  {
    id: 'guest-progress-desktop-light',
    title: 'Opt-In Guest Progress & Export Bar (Light)',
    meta: '2880x1800 2x PNG | Browser-Only Saving & JSON Export',
    filename: 'guest-progress-desktop-light.png',
    previewKind: 'guest-progress',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.guestProgressBar,
  },
  {
    id: 'family-child-switcher-desktop-light',
    title: 'Family & Child-Mode Switcher (Light)',
    meta: '2880x1800 2x PNG | Child Mode & Parent Unlock Switcher',
    filename: 'family-child-switcher-desktop-light.png',
    previewKind: 'family-child-switcher',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.familyChildSwitcher,
  },
  {
    id: 'family-dashboard-desktop-light',
    title: 'Family & Child Profiles Dashboard (Light)',
    meta: '2880x1800 2x PNG | Consent Status, Profiles & Exit Lock',
    filename: 'family-dashboard-desktop-light.png',
    previewKind: 'family-dashboard',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.familyDashboard,
  },
  {
    id: 'account-privacy-desktop-light',
    title: 'Account Settings & Privacy Controls (Light)',
    meta: '2880x1800 2x PNG | Preferences, Data Export & Erasure',
    filename: 'account-privacy-desktop-light.png',
    previewKind: 'account-privacy',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.accountPrivacy,
  },
  {
    id: 'integral-calculus-syllabus-desktop-light',
    title: 'Integral Calculus & Series Course Syllabus (Light)',
    meta: '2880x1800 2x PNG | Stage 4 Core Math & Prerequisites',
    filename: 'integral-calculus-syllabus-desktop-light.png',
    previewKind: 'integral-calculus-syllabus',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.integralCalculusSyllabus,
  },
  {
    id: 'guest-claim-banner-desktop-light',
    title: 'Signed-In Guest Progress Claim Banner (Light)',
    meta: '2880x1800 2x PNG | Target Learner Picker & Save Controls',
    filename: 'guest-claim-banner-desktop-light.png',
    previewKind: 'guest-claim-banner',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.guestClaimBanner,
  },
  {
    id: 'feedback-inbox-desktop-light',
    title: 'Private Feedback & Notes Inbox (Light)',
    meta: '2880x1800 2x PNG | Verified Adult Threads & Opt-In Email',
    filename: 'feedback-inbox-desktop-light.png',
    previewKind: 'feedback-inbox',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.feedbackInbox,
  },
  {
    id: 'fractions-bar-desktop-light',
    title: 'Stage 2 Fractions Bar Comparison Proof (Light)',
    meta: '2880x1800 2x PNG | Aligned 1/4 vs. 1/8 Bars',
    filename: 'fractions-bar-desktop-light.png',
    previewKind: 'fractions-bar',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.fractionsBarLight,
  },
  {
    id: 'fractions-bar-desktop-dark',
    title: 'Stage 2 Fractions Bar Comparison Proof (Dark)',
    meta: '2880x1800 2x PNG | Low-Glare Slate 1/4 vs. 1/8 Proof',
    filename: 'fractions-bar-desktop-dark.png',
    previewKind: 'fractions-bar',
    theme: 'dark',
    altText: PRESS_ALT_TEXTS.fractionsBarDark,
  },
  {
    id: 'fractions-number-line-desktop-light',
    title: 'Fractions Bare Number Line Jump Proof (Light)',
    meta: '2880x1800 2x PNG | 3/4 Parabolic Jump Arcs on 0 to 1 Rail',
    filename: 'fractions-number-line-desktop-light.png',
    previewKind: 'fractions-number-line',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.fractionsNumberLine,
  },
  {
    id: 'fractions-equivalence-desktop-light',
    title: 'Equivalent Fractions Dashed Split Proof (Light)',
    meta: '2880x1800 2x PNG | Locked-Thirds 2/3 = 4/6 Split Overlay',
    filename: 'fractions-equivalence-desktop-light.png',
    previewKind: 'fractions-equivalence',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.fractionsEquivalence,
  },
  {
    id: 'fractions-benchmarks-desktop-light',
    title: 'Benchmark Comparing Residual Gap Proof (Light)',
    meta: '2880x1800 2x PNG | 5/6 vs. 7/8 Residual Gap Calipers',
    filename: 'fractions-benchmarks-desktop-light.png',
    previewKind: 'fractions-benchmarks',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.fractionsBenchmarks,
  },
  {
    id: 'fractions-hub-desktop-light',
    title: 'Fractions, Decimals & Percentages Course Hub (Light)',
    meta: '2880x1800 2x PNG | 2 Live Units, 4 Lessons & Typeset Math',
    filename: 'fractions-hub-desktop-light.png',
    previewKind: 'fractions-hub',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.fractionsCourseHub,
  },
  {
    id: 'subitizing-twin-frame-desktop-light',
    title: 'Stage 1 Parts That Make the Same Whole (Light)',
    meta: '2880x1800 2x PNG | Side-by-Side Twin Trays & Lit Equals Bridge',
    filename: 'subitizing-twin-frame-desktop-light.png',
    previewKind: 'subitizing-twin-frame',
    theme: 'light',
    altText: PRESS_ALT_TEXTS.subitizingTwinFrame,
  },
] as const;

export const PRESS_SCREENSHOTS: readonly PressScreenshotAsset[] =
  PRESS_SCREENSHOT_SEEDS.map(buildScreenshotAsset);

export const PRESS_VIDEO_LOOPS: readonly PressVideoLoopAsset[] = [
  {
    id: 'hover-waves',
    title: 'hover-waves.mp4 (9s Silent Loop)',
    meta: '1440x900 60fps H.264 | 3-Card Hover Choreography',
    durationLabel: '9s',
    filename: 'hover-waves.mp4',
    url: getSafeAssetUrl('press/reels/hover-waves.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/hover-waves-poster.webp'),
    previewKind: 'hover-waves',
    altText: PRESS_ALT_TEXTS.loopHoverWaves,
  },
  {
    id: 'inline-preview',
    title: 'inline-preview.mp4 (9s Silent Loop)',
    meta: '1440x900 30fps H.264 | Landing Inline Subitizing Preview',
    durationLabel: '9s',
    filename: 'inline-preview.mp4',
    url: getSafeAssetUrl('press/reels/inline-preview.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/inline-preview-poster.webp'),
    previewKind: 'inline-preview',
    altText:
      'Silent 9-second screen capture of trying the StudyTree Subitizing preview directly on the landing page: five-frame counters flash briefly, mask behind a translucent veil, and confirm "Yes, 5! 3 and 2 make 5." when 5 is tapped.',
  },
  {
    id: 'layout-switch',
    title: 'layout-switch.mp4 (9s Silent Loop)',
    meta: '1440x900 30fps H.264 | Default, Compact & Browse + Dark Parity',
    durationLabel: '9s',
    filename: 'layout-switch.mp4',
    url: getSafeAssetUrl('press/reels/layout-switch.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/layout-switch-poster.webp'),
    previewKind: 'layout-switch',
    altText:
      'Silent 9-second screen capture of the StudyTree Learner Home (/learn) Quick preferences popover switching between Default, Compact, and Browse layouts, then toggling from Light mode to Dark mode.',
  },
  {
    id: 'subitizing-lesson-flow',
    title: 'subitizing-lesson-flow.mp4 (10s Silent Loop)',
    meta: '1440x900 & 390x844 | Flash, Veil, Burst, and Completion',
    durationLabel: '10s',
    filename: 'subitizing-lesson-flow.mp4',
    url: getSafeAssetUrl('press/reels/subitizing-lesson-flow.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/subitizing-lesson-flow-poster.webp'),
    previewKind: 'subitizing-lesson-flow',
    altText: PRESS_ALT_TEXTS.loopSubitizingFlow,
  },
  {
    id: 'senior-easter-egg',
    title: 'senior-easter-egg.mp4 (7s Silent Loop)',
    meta: '1440x900 & 1080x1080 | Signup Age-Group Craft Detail',
    durationLabel: '7s',
    filename: 'senior-easter-egg.mp4',
    url: getSafeAssetUrl('press/reels/senior-easter-egg.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/senior-easter-egg-poster.webp'),
    previewKind: 'senior-easter-egg',
    altText: PRESS_ALT_TEXTS.loopSeniorEasterEgg,
  },
  {
    id: 'math-catalog-filter',
    title: 'math-catalog-filter.mp4 (9s Silent Loop)',
    meta: '1440x900 30fps H.264 | 77-Course Stage Filter & Search',
    durationLabel: '9s',
    filename: 'math-catalog-filter.mp4',
    url: getSafeAssetUrl('press/reels/math-catalog-filter.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/math-catalog-filter-poster.webp'),
    previewKind: 'math-catalog-filter',
    altText: PRESS_ALT_TEXTS.loopMathCatalogFilter,
  },
  {
    id: 'guest-progress-flow',
    title: 'guest-progress-flow.mp4 (9s Silent Loop)',
    meta: '1440x900 30fps H.264 | Signed-In Claim Modal & Child Picker',
    durationLabel: '9s',
    filename: 'guest-progress-flow.mp4',
    url: getSafeAssetUrl('press/reels/guest-progress-flow.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/guest-progress-flow-poster.webp'),
    previewKind: 'guest-progress-flow',
    altText: PRESS_ALT_TEXTS.loopGuestProgressFlow,
  },
  {
    id: 'family-child-mode',
    title: 'family-child-mode.mp4 (10s Silent Loop)',
    meta: '1440x900 30fps H.264 | Family Dashboard, Child Mode, and Switcher',
    durationLabel: '10s',
    filename: 'family-child-mode.mp4',
    url: getSafeAssetUrl('press/reels/family-child-mode.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/family-child-mode-poster.webp'),
    previewKind: 'family-child-mode',
    altText: PRESS_ALT_TEXTS.loopFamilyChildMode,
  },
  {
    id: 'fractions-bar-proof',
    title: 'fractions-bar-proof.mp4 (10s Silent Loop)',
    meta: '1440x900 30fps H.264 | Veiled 1/4 vs. 1/8 Bar Proof & Unequal Fourths',
    durationLabel: '10s',
    filename: 'fractions-bar-proof.mp4',
    url: getSafeAssetUrl('press/reels/fractions-bar-proof.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/fractions-bar-proof-poster.webp'),
    previewKind: 'fractions-bar-proof',
    altText: PRESS_ALT_TEXTS.loopFractionsBarProof,
  },
  {
    id: 'fractions-number-line',
    title: 'fractions-number-line.mp4 (9s Silent Loop)',
    meta: '1440x900 30fps H.264 | Bare Number Line Pin & Jump Arcs',
    durationLabel: '9s',
    filename: 'fractions-number-line.mp4',
    url: getSafeAssetUrl('press/reels/fractions-number-line.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/fractions-number-line-poster.webp'),
    previewKind: 'fractions-number-line',
    altText: PRESS_ALT_TEXTS.loopFractionsNumberLine,
  },
  {
    id: 'fractions-equivalence',
    title: 'fractions-equivalence.mp4 (10s Silent Loop)',
    meta: '1440x900 30fps H.264 | Locked Thirds, Split 6, Shade 4 & Overlay Proof',
    durationLabel: '10s',
    filename: 'fractions-equivalence.mp4',
    url: getSafeAssetUrl('press/reels/fractions-equivalence.mp4'),
    posterUrl: getSafeAssetUrl('press/reels/fractions-equivalence-poster.webp'),
    previewKind: 'fractions-equivalence',
    altText: PRESS_ALT_TEXTS.loopFractionsEquivalence,
  },
] as const;

export const PRESS_OG_CARDS: readonly PressOgCardAsset[] = [
  {
    id: 'og-general',
    name: 'og-general',
    title: 'Master STEM, languages, and art.',
    subtitle:
      'Free, interactive lessons from early childhood to graduate level, built to help you fill knowledge gaps.',
    dimensions: '1200x630 (1.91:1)',
    aspectRatio: '1.91 / 1',
    capLabel: '<= 950 KB Bluesky Safe',
    pngFilename: 'og-general.png',
    pngUrl: getSafeAssetUrl('social/og-general.png'),
    webpFilename: 'og-general.webp',
    webpUrl: getSafeAssetUrl('social/og-general.webp'),
    altText: PRESS_ALT_TEXTS.landingLight,
  },
  {
    id: 'github-social',
    name: 'github-social',
    title: 'Open-source interactive learning from Pre-K to graduate study.',
    subtitle:
      'Visual exercises, prerequisite maps, and zero ads. Code: GNU AGPLv3. Curriculum: CC BY-SA 4.0.',
    dimensions: '1280x640 (2:1)',
    aspectRatio: '2 / 1',
    capLabel: '< 1 MB GitHub Cap',
    pngFilename: 'github-social.png',
    pngUrl: getSafeAssetUrl('social/github-social.png'),
    webpFilename: 'github-social.webp',
    webpUrl: getSafeAssetUrl('social/github-social.webp'),
    altText: PRESS_ALT_TEXTS.githubSocial,
  },
  {
    id: 'og-subitizing',
    name: 'og-subitizing',
    title: 'Subitizing: Spot small groups at a glance.',
    subtitle:
      'Stage 1 Foundations of Mathematics. Try the interactive five-frame and ten-frame lesson right away as a guest.',
    dimensions: '1200x630 (1.91:1)',
    aspectRatio: '1.91 / 1',
    capLabel: '<= 950 KB Bluesky Safe',
    pngFilename: 'og-subitizing.png',
    pngUrl: getSafeAssetUrl('social/og-subitizing.png'),
    webpFilename: 'og-subitizing.webp',
    webpUrl: getSafeAssetUrl('social/og-subitizing.webp'),
    altText: PRESS_ALT_TEXTS.subitizingFiveFrame,
  },
  {
    id: 'og-fractions',
    name: 'og-fractions',
    title: 'Fractions: See why more cuts shrink each piece.',
    subtitle:
      'Stage 2 Elementary Mathematics. Explore fraction bars, bare number lines, equivalence, and benchmarks right away as a guest.',
    dimensions: '1200x630 (1.91:1)',
    aspectRatio: '1.91 / 1',
    capLabel: '<= 950 KB Bluesky Safe',
    pngFilename: 'og-fractions.png',
    pngUrl: getSafeAssetUrl('social/og-fractions.png'),
    webpFilename: 'og-fractions.webp',
    webpUrl: getSafeAssetUrl('social/og-fractions.webp'),
    altText: PRESS_ALT_TEXTS.ogFractions,
  },
  {
    id: 'og-press',
    name: 'og-press',
    title: 'StudyTree Press & Media Kit',
    subtitle:
      'Brand marks, product screenshots, silent UI loops, and project facts for journalists and creators.',
    dimensions: '1200x630 (1.91:1)',
    aspectRatio: '1.91 / 1',
    capLabel: '<= 950 KB Bluesky Safe',
    pngFilename: 'og-press.png',
    pngUrl: getSafeAssetUrl('social/og-press.png'),
    webpFilename: 'og-press.webp',
    webpUrl: getSafeAssetUrl('social/og-press.webp'),
    altText: PRESS_ALT_TEXTS.landingLight,
  },
] as const;

export const PRESS_CHANNEL_BANNERS: readonly PressChannelBannerAsset[] = [
  {
    id: 'banner-x',
    title: 'X / Twitter Header',
    dimensions: '1500x500 (3:1) | Max 5 MB',
    aspectRatio: '3 / 1',
    safeZoneNote: 'Center 1000x340px safe zone; lower-left 260x180px clear for profile avatar.',
    tagline: 'Structured, open-source learning from early basics to graduate depth.',
    metaLine: 'Free forever | Zero ads | studytree.org',
    lightFilename: 'banner-x-light.png',
    lightUrl: getSafeAssetUrl('social/banner-x-light.png'),
    darkFilename: 'banner-x-dark.png',
    darkUrl: getSafeAssetUrl('social/banner-x-dark.png'),
    altText:
      'StudyTree X header banner featuring the leaf sprout mark, StudyTree wordmark, tagline "Structured, open-source learning from early basics to graduate depth.", and "Free forever | Zero ads | studytree.org".',
  },
  {
    id: 'banner-linkedin',
    title: 'LinkedIn Company Cover',
    dimensions: '1128x191 (2x 2256x382, ~5.9:1) | Max 3 MB',
    aspectRatio: '1128 / 191',
    safeZoneNote: 'Left 18% reserved for company logo overlap; copy aligned right-of-center.',
    tagline: 'Structured, open-source learning from early basics to graduate depth.',
    metaLine: 'studytree.org',
    lightFilename: 'banner-linkedin-light.png',
    lightUrl: getSafeAssetUrl('social/banner-linkedin-light.png'),
    darkFilename: 'banner-linkedin-dark.png',
    darkUrl: getSafeAssetUrl('social/banner-linkedin-dark.png'),
    altText:
      'StudyTree LinkedIn cover banner aligned right of the profile logo area, showing the StudyTree leaf mark, Open-Source Curriculum heading, and studytree.org badge.',
  },
  {
    id: 'banner-youtube',
    title: 'YouTube Channel Banner',
    dimensions: '2560x1440 (16:9) | Safe 1546x423px | Max 6 MB',
    aspectRatio: '16 / 9',
    safeZoneNote: 'All critical text and mark centered inside 1546x423px all-device safe box.',
    tagline: 'Structured, open-source learning from early basics to graduate depth.',
    metaLine: 'Free forever | Zero ads | studytree.org',
    lightFilename: 'banner-youtube-light.png',
    lightUrl: getSafeAssetUrl('social/banner-youtube-light.png'),
    darkFilename: 'banner-youtube-dark.png',
    darkUrl: getSafeAssetUrl('social/banner-youtube-dark.png'),
    altText:
      'StudyTree YouTube channel banner centered for all devices with the leaf sprout mark, StudyTree wordmark, tagline, and "Free forever | Zero ads | studytree.org".',
  },
  {
    id: 'banner-discord',
    title: 'Discord Invite Splash / Server Banner',
    dimensions: '1920x1080 (16:9) | Top 18% Server Title Clear',
    aspectRatio: '16 / 9',
    safeZoneNote: 'Top 18% clear for server title; focal content centered in middle 70%.',
    tagline: 'Open-source curriculum contributors, educators, and self-learners.',
    metaLine: 'Free forever | Zero ads | studytree.org',
    lightFilename: 'banner-discord-light.png',
    lightUrl: getSafeAssetUrl('social/banner-discord-light.png'),
    darkFilename: 'banner-discord-dark.png',
    darkUrl: getSafeAssetUrl('social/banner-discord-dark.png'),
    altText:
      'StudyTree Discord server banner with top title clearance, centered StudyTree Community heading, and a five-frame math visual.',
  },
  {
    id: 'banner-bluesky',
    title: 'Bluesky / Mastodon Header',
    dimensions: '1500x500 (3:1) | Max 2 MB',
    aspectRatio: '3 / 1',
    safeZoneNote: 'Center 1000x340px safe zone; lower-left 260x180px clear for profile avatar.',
    tagline: 'Structured, open-source learning from early basics to graduate depth.',
    metaLine: 'Free forever | Zero ads | studytree.org',
    lightFilename: 'banner-bluesky-light.png',
    lightUrl: getSafeAssetUrl('social/banner-bluesky-light.png'),
    darkFilename: 'banner-bluesky-dark.png',
    darkUrl: getSafeAssetUrl('social/banner-bluesky-dark.png'),
    altText:
      'StudyTree Bluesky and Mastodon header banner featuring the leaf sprout mark, StudyTree wordmark, tagline "Structured, open-source learning from early basics to graduate depth.", and "Free forever | Zero ads | studytree.org".',
  },
] as const;

export const PRESS_SOCIAL_ICON_DOWNLOADS: PressSocialIconDownloads = {
  wordmarkSvgPackUrl: getSafeAssetUrl('press/brand/studytree-wordmarks-svg.zip'),
  wordmarkPngPackUrl: getSafeAssetUrl('press/brand/studytree-wordmarks-png.zip'),
  avatar1024Url: getSafeAssetUrl('press/brand/studytree-avatar-1024.png'),
  avatar400Url: getSafeAssetUrl('press/brand/studytree-avatar-400.png'),
  faviconSvgUrl: getSafeAssetUrl('press/brand/studytree-favicon.svg'),
  appIconsPackUrl: getSafeAssetUrl('press/brand/studytree-app-icons.zip'),
} as const;
