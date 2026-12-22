import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import PressMediaShowcase from '#lib/components/organisms/press/PressMediaShowcase.svelte';
import PressSocialIconsSection from '#lib/components/organisms/press/PressSocialIconsSection.svelte';
import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
import {
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  PRESS_CONTACT_EMAIL,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
} from '#lib/domain/seo/structured-data.ts';
import {
  PRESS_BOILERPLATE_LONG_PARAGRAPHS,
  PRESS_BOILERPLATE_SHORT,
  PRESS_BRAND_DONTS,
  PRESS_BRAND_DOS,
  PRESS_BRAND_MARKS,
  PRESS_BUNDLE_URL,
  PRESS_COLOR_PALETTE,
  PRESS_CONTACT,
  PRESS_ENTITY_STATEMENT,
  PRESS_FACTS,
  PRESS_FUNDING_STATEMENT,
  PRESS_OG_IMAGE_URL,
  PRESS_SCREENSHOTS,
  PRESS_SOCIAL_ICON_DOWNLOADS,
  PRESS_TABS,
  PRESS_VERSION_TAG,
  PRESS_VIDEO_LOOPS,
} from '#lib/domain/press/press-kit-data.ts';
import PressPage from './+page.svelte';

const PRESS_PAGE_SOURCE = readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');
const PRESS_BRAND_ASSETS_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/press/PressBrandAssets.svelte', import.meta.url),
  'utf8',
);
const PRESS_SOCIAL_ICONS_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/press/PressSocialIconsSection.svelte', import.meta.url),
  'utf8',
);
const PRESS_MEDIA_SHOWCASE_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/press/PressMediaShowcase.svelte', import.meta.url),
  'utf8',
);
const PRESS_MEDIA_FALLBACK_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/press/PressMediaFallback.svelte', import.meta.url),
  'utf8',
);

const NOOP = () => {};

describe('press page SSR contracts', () => {
  it('renders head metadata, hero CTAs, all 3 tab controls, and approved Press & Brand Kit content', () => {
    const { body, head } = render(PressPage);

    expect(head).toContain('<title>Press &amp; Media Kit | StudyTree</title>');
    expect(head).toContain(
      'Official StudyTree brand marks, product screenshots, silent UI loops, OpenGraph cards, and project facts for journalists, educators, and creators.',
    );
    expect(head).toContain(`content="${PRESS_OG_IMAGE_URL}"`);
    expect(head).toContain('content="https://studytree.org/press"');
    expect(head).toMatch(/<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/press"\s*\/?>/);
    expect(head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(head).not.toContain('screenshots/og-image.png');

    const jsonLdMatches = [
      ...head.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const jsonLd = JSON.parse(jsonLdMatches[0][1]) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    expect(jsonLd['@context']).toBe('https://schema.org');
    const org = jsonLd['@graph'].find((node) => node['@type'] === 'EducationalOrganization');
    const webPage = jsonLd['@graph'].find((node) => node['@type'] === 'WebPage');
    const breadcrumb = jsonLd['@graph'].find((node) => node['@type'] === 'BreadcrumbList');
    expect(org?.['@id']).toBe(STUDY_TREE_ORG_ID);
    expect(org?.['email']).toBe(ORGANIZATION_EMAIL);
    expect(org?.['parentOrganization']).toEqual({
      '@type': 'Organization',
      name: 'Quaint Studios LLC',
      url: QUAINT_STUDIOS_URL,
    });
    expect(org?.['sameAs']).toEqual([...ORGANIZATION_SAME_AS]);
    expect(org?.['contactPoint']).toEqual([
      {
        '@type': 'ContactPoint',
        contactType: 'press',
        email: PRESS_CONTACT_EMAIL,
      },
    ]);
    expect(webPage?.['url']).toBe('https://studytree.org/press');
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(2);

    // Hero heading, primary download CTA, open-source repository CTA, and metadata pills
    expect(body).toContain('Press and media kit');
    expect(body).toContain('Download Press Kit (.zip)');
    expect(body).toContain(`href="${PRESS_BUNDLE_URL}"`);
    expect(body).toContain('View Open-Source Repo');
    expect(body).toContain(`href="${OPEN_SOURCE_REPO_URL}"`);
    expect(body).toContain(PRESS_VERSION_TAG);

    // Accessible 3-tab navigation bar with Press & Brand Kit active by default
    expect(body).toContain('role="tablist"');
    for (const tab of PRESS_TABS) {
      expect(body).toContain(`id="press-tab-${tab.id}"`);
      expect(body).toContain(`aria-controls="press-panel-${tab.id}"`);
      expect(body).toContain(tab.label.replaceAll('&', '&amp;'));
    }
    expect(body).toContain('id="press-panel-kit"');
    expect(body).toContain('role="tabpanel"');

    // Approved short and full boilerplates with dynamic word counts
    const shortWords = PRESS_BOILERPLATE_SHORT.trim().split(/\s+/).length;
    const longWords = PRESS_BOILERPLATE_LONG_PARAGRAPHS.join('\n\n').trim().split(/\s+/).length;
    expect(body).toContain(`Short description (${shortWords} words)`);
    expect(body).toContain(`Full boilerplate (${longWords} words)`);
    expect(body).toContain(PRESS_BOILERPLATE_SHORT);
    for (const paragraph of PRESS_BOILERPLATE_LONG_PARAGRAPHS) {
      expect(body).toContain(paragraph);
    }

    // Fact sheet, entity & governance statement, and funding & sustainability statement
    expect(body).toContain('Fact sheet');
    for (const fact of PRESS_FACTS) {
      expect(body).toContain(fact.label);
      expect(body).toContain(fact.value.replaceAll('&', '&amp;'));
    }
    expect(PRESS_ENTITY_STATEMENT).toContain('StudyTree\u2122');
    expect(body).toContain(PRESS_ENTITY_STATEMENT);
    expect(body).not.toContain('(TM)');
    expect(body).toContain(PRESS_FUNDING_STATEMENT);

    // Brand marks, usage guidelines, and click-to-copy color palette
    for (const mark of PRESS_BRAND_MARKS) {
      expect(body).toContain(mark.title);
      expect(body).toContain(mark.subtitle.replaceAll('&', '&amp;'));
      expect(body).toContain(`href="${mark.svgUrl}"`);
      expect(body).toContain(`href="${mark.pngUrl}"`);
    }
    expect(PRESS_BRAND_ASSETS_SOURCE).toContain('background-color: #faf9f6;');
    expect(PRESS_BRAND_ASSETS_SOURCE).toContain('background-color: #121210;');
    expect(PRESS_BRAND_ASSETS_SOURCE).not.toContain('gradient(');
    for (const item of [...PRESS_BRAND_DOS, ...PRESS_BRAND_DONTS]) {
      expect(body).toContain(item);
    }
    for (const swatch of PRESS_COLOR_PALETTE) {
      expect(body).toContain(swatch.name);
      expect(body).toContain(swatch.hex);
    }

    // Press and founder contact emails rendered as clickable mailto links
    expect(body).toContain(`href="mailto:${PRESS_CONTACT.pressEmail}"`);
    expect(body).toContain('press@studytree.org');
    expect(body).toContain(`href="mailto:${PRESS_CONTACT.founderEmail}"`);
    expect(body).toContain('kris@studytree.org');
    expect(body).toContain(PRESS_CONTACT.permissionNote);
  });

  it('omits internal upload placeholder copy and enforces safe external links and zero raw HTML injection', () => {
    const { body } = render(PressPage);

    expect(body).not.toContain('Awaiting R2 Upload');
    expect(PRESS_PAGE_SOURCE).not.toContain('Awaiting R2 Upload');
    expect(PRESS_PAGE_SOURCE).not.toContain('{@html');

    // Owned external links preserve origin referrer while blocking window.opener
    const renderedBlankLinks = [...body.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)];
    expect(renderedBlankLinks.length).toBeGreaterThan(0);
    for (const match of renderedBlankLinks) {
      expect(match[0]).toContain('rel="noopener"');
      expect(match[0]).not.toContain('noreferrer');
    }

    // Every target="_blank" link across all three tabs in source enforces rel="noopener"
    const sourceBlankTags = [
      ...PRESS_PAGE_SOURCE.matchAll(/<[A-Za-z][^>]*target="_blank"[^>]*>/gs),
    ];
    expect(sourceBlankTags.length).toBeGreaterThan(0);
    for (const match of sourceBlankTags) {
      expect(match[0]).toContain('rel="noopener"');
      expect(match[0]).not.toContain('noreferrer');
    }
  });

  it('renders unified app icons and canonical alt-text wiring in PressSocialIconsSection', () => {
    const { body } = render(PressSocialIconsSection, {
      props: {
        showAvatarRing: true,
        copiedKey: null,
        onCopy: NOOP,
        onTrackDownload: NOOP,
      },
    });

    expect(body).toContain('512px');
    expect(body).toContain('192px');
    expect(body).toContain('180px');
    expect(body).toContain(`href="${PRESS_SOCIAL_ICON_DOWNLOADS.faviconSvgUrl}"`);
    expect(body).toContain(`href="${PRESS_SOCIAL_ICON_DOWNLOADS.appIconsPackUrl}"`);
    expect(body).not.toContain('app-squircle--dark');
    expect(body.match(/stroke="#0d2806"/g)?.length).toBe(3);
    expect(body.match(/fill="#0d2806"/g)?.length).toBe(3);

    expect(PRESS_SOCIAL_ICONS_SOURCE).toContain('background-color: #7ecf58;');
    expect(PRESS_SOCIAL_ICONS_SOURCE).not.toContain('app-squircle--dark');
    expect(PRESS_SOCIAL_ICONS_SOURCE).toContain('PRESS_ALT_TEXTS.wordmarkPair');
    expect(PRESS_SOCIAL_ICONS_SOURCE).toContain('PRESS_ALT_TEXTS.socialAvatars');
    expect(PRESS_SOCIAL_ICONS_SOURCE).toContain('PRESS_ALT_TEXTS.appIcons');
  });

  it('renders all 15 screenshots and 8 video loops in PressMediaShowcase with dedicated fallbacks', () => {
    expect(PRESS_SCREENSHOTS).toHaveLength(15);
    expect(PRESS_VIDEO_LOOPS).toHaveLength(8);

    const liveRender = render(PressMediaShowcase, {
      props: {
        safeId: 'press-test',
        prefersReducedMotion: false,
        copiedKey: null,
        failedScreenshots: {},
        failedVideos: {},
        onScreenshotError: NOOP,
        onVideoError: NOOP,
        onCopy: NOOP,
        onTrackDownload: NOOP,
      },
    });

    for (const shot of PRESS_SCREENSHOTS) {
      expect(liveRender.body).toContain(shot.title.replaceAll('&', '&amp;'));
      expect(liveRender.body).toContain(`src="${shot.url}"`);
      expect(liveRender.body).toContain(`href="${shot.url}"`);
    }
    for (const loop of PRESS_VIDEO_LOOPS) {
      expect(liveRender.body).toContain(loop.title.replaceAll('&', '&amp;'));
      expect(loop.title).toContain(`(${loop.durationLabel} Silent Loop)`);
      expect(liveRender.body).toContain(`src="${loop.url}"`);
      expect(liveRender.body).toContain(`poster="${loop.posterUrl}"`);
    }

    const expectedDurationBadges = PRESS_VIDEO_LOOPS.map(
      (loop) => `${loop.durationLabel} | Silent MP4`,
    );
    const liveDurationBadges = [
      ...liveRender.body.matchAll(/<span[^>]*media-card__badge[^>]*>\s*([^<]+?)\s*<\/span>/g),
    ].map((match) => match[1].trim());
    expect(liveDurationBadges).toEqual(expectedDurationBadges);

    const allFailedScreenshots = Object.fromEntries(
      PRESS_SCREENSHOTS.map((shot) => [shot.id, true]),
    );
    const allFailedVideos = Object.fromEntries(PRESS_VIDEO_LOOPS.map((loop) => [loop.id, true]));
    const fallbackRender = render(PressMediaShowcase, {
      props: {
        safeId: 'press-fallback',
        prefersReducedMotion: false,
        copiedKey: null,
        failedScreenshots: allFailedScreenshots,
        failedVideos: allFailedVideos,
        onScreenshotError: NOOP,
        onVideoError: NOOP,
        onCopy: NOOP,
        onTrackDownload: NOOP,
      },
    });

    const fallbackKinds = [...fallbackRender.body.matchAll(/data-fallback-kind="([^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(fallbackKinds).toEqual([
      ...PRESS_SCREENSHOTS.map((shot) => shot.previewKind),
      ...PRESS_VIDEO_LOOPS.map((loop) => loop.previewKind),
    ]);

    const fallbackDurationBadges = [
      ...fallbackRender.body.matchAll(/<span[^>]*media-card__badge[^>]*>\s*([^<]+?)\s*<\/span>/g),
    ].map((match) => match[1].trim());
    expect(fallbackDurationBadges).toEqual(expectedDurationBadges);

    expect(fallbackRender.body).toContain('Subitizing Course Hub');
    expect(fallbackRender.body).toContain('Parent &amp; instructor guide');
    expect(fallbackRender.body).toContain('Progress saved on this device');
    expect(fallbackRender.body).toContain('Switch learner profile');
    expect(fallbackRender.body).toContain('77 courses');
    expect(fallbackRender.body).toContain('Family &amp; Child Profiles');
    expect(fallbackRender.body).toContain('1 of 1 completed');
    expect(fallbackRender.body).toContain('0 of 1 completed');
    expect(fallbackRender.body).toContain('Child-mode lock');
    expect(fallbackRender.body).toContain('Account Settings');
    expect(fallbackRender.body).toContain('Age &amp; Privacy Protection');
    expect(fallbackRender.body).toContain('Download JSON');
    expect(fallbackRender.body).toContain('Delete Account');
    expect(fallbackRender.body).toContain('26. Single-Variable Integral Calculus &amp; Series');
    expect(fallbackRender.body).toContain('Misconceptions');
    expect(fallbackRender.body).toContain('Guest progress found on this browser');
    expect(fallbackRender.body).toContain('Claim progress');
    expect(fallbackRender.body).toContain('Feedback &amp; direct notes');
    expect(fallbackRender.body).toContain('Send reply');
    expect(fallbackRender.body).toContain('Child Mode Flow');
    expect(fallbackRender.body).toContain('Launch Child Mode');
    expect(fallbackRender.body.match(/Click 5 ring \| Click 7 ring/g)?.length).toBe(1);
  });

  it('excludes unlisted research and retired practice routes across all rendered press views and sources', () => {
    const pageHtml = render(PressPage).body;
    const mediaHtml = render(PressMediaShowcase, {
      props: {
        safeId: 'route-check',
        prefersReducedMotion: false,
        copiedKey: null,
        failedScreenshots: {},
        failedVideos: {},
        onScreenshotError: NOOP,
        onVideoError: NOOP,
        onCopy: NOOP,
        onTrackDownload: NOOP,
      },
    }).body;
    const fallbackMediaHtml = render(PressMediaShowcase, {
      props: {
        safeId: 'route-check-fallback',
        prefersReducedMotion: false,
        copiedKey: null,
        failedScreenshots: Object.fromEntries(PRESS_SCREENSHOTS.map((shot) => [shot.id, true])),
        failedVideos: Object.fromEntries(PRESS_VIDEO_LOOPS.map((loop) => [loop.id, true])),
        onScreenshotError: NOOP,
        onVideoError: NOOP,
        onCopy: NOOP,
        onTrackDownload: NOOP,
      },
    }).body;
    const socialHtml = render(PressSocialIconsSection, {
      props: {
        showAvatarRing: true,
        copiedKey: null,
        onCopy: NOOP,
        onTrackDownload: NOOP,
      },
    }).body;

    const combined = [
      pageHtml,
      mediaHtml,
      fallbackMediaHtml,
      socialHtml,
      PRESS_PAGE_SOURCE,
      PRESS_BRAND_ASSETS_SOURCE,
      PRESS_SOCIAL_ICONS_SOURCE,
      PRESS_MEDIA_SHOWCASE_SOURCE,
      PRESS_MEDIA_FALLBACK_SOURCE,
    ].join('\n');

    expect(combined).not.toContain('/learn/math/subitizing/practice');
    expect(combined).not.toMatch(/\/try(?:["'/?#\s]|$)/i);
  });
});
