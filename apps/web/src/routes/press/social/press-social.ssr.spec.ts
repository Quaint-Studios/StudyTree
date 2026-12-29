import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
import {
  PRESS_BUNDLE_URL,
  PRESS_CHANNEL_BANNERS,
  PRESS_OG_CARDS,
  PRESS_OG_IMAGE_URL,
  PRESS_SOCIAL_ICON_DOWNLOADS,
  PRESS_VERSION_TAG,
} from '#lib/domain/press/press-kit-data.ts';
import {
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  PRESS_CONTACT_EMAIL,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
} from '#lib/domain/seo/structured-data.ts';
import PressSocialPage from './+page.svelte';

const PRESS_SOCIAL_PAGE_SOURCE = readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');
const PRESS_OG_CARDS_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/press/PressOgCardsSection.svelte', import.meta.url),
  'utf8',
);
const PRESS_BANNERS_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/press/PressBannersSection.svelte', import.meta.url),
  'utf8',
);

function extractSvgElementIds(html: string): string[] {
  const ids: string[] = [];
  for (const svgMatch of html.matchAll(/<svg\b[\s\S]*?<\/svg>/g)) {
    for (const idMatch of svgMatch[0].matchAll(/\bid="([^"]+)"/g)) {
      ids.push(idMatch[1]);
    }
  }
  return ids;
}

describe('press social page SSR contracts', () => {
  it('renders canonical metadata, social JSON-LD, all 5 OG cards, all 5 banners, safe-zone guides, and unique SVG IDs', () => {
    const { body, head } = render(PressSocialPage);

    expect(head).toContain('<title>Social Cards, OG Images &amp; Banners | StudyTree</title>');
    expect(head).toContain(
      'Download official StudyTree OpenGraph cards, Bluesky, X, LinkedIn, YouTube, and Discord banners, social avatars, and app icons in Light and Dark themes.',
    );
    expect(head).toContain(`content="${PRESS_OG_IMAGE_URL}"`);
    expect(head).toContain('content="https://studytree.org/press/social"');
    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/press\/social"\s*\/?>/,
    );
    expect(head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);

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
    expect(webPage?.['url']).toBe('https://studytree.org/press/social');
    expect(webPage?.['name']).toBe('Social Cards, OG Images & Channel Banners');
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(3);

    const imageNodes = jsonLd['@graph'].filter((node) => node['@type'] === 'ImageObject');
    const videoNodes = jsonLd['@graph'].filter((node) => node['@type'] === 'VideoObject');
    expect(PRESS_OG_CARDS).toHaveLength(5);
    expect(PRESS_CHANNEL_BANNERS).toHaveLength(5);
    expect(imageNodes).toHaveLength(PRESS_OG_CARDS.length + PRESS_CHANNEL_BANNERS.length * 2);
    expect(videoNodes).toHaveLength(0);

    const expectedImageUrls = [
      ...PRESS_OG_CARDS.map((card) => card.pngUrl),
      ...PRESS_CHANNEL_BANNERS.flatMap((banner) => [banner.lightUrl, banner.darkUrl]),
    ];
    expect(imageNodes.map((node) => node['contentUrl'])).toEqual(expectedImageUrls);

    const fractionsOgNode = imageNodes.find(
      (node) => node['@id'] === 'https://studytree.org/press/social#image-og-fractions',
    );
    expect(fractionsOgNode?.['width']).toBe(1200);
    expect(fractionsOgNode?.['height']).toBe(630);

    const blueskyLightNode = imageNodes.find(
      (node) => node['@id'] === 'https://studytree.org/press/social#image-banner-bluesky-light',
    );
    const blueskyDarkNode = imageNodes.find(
      (node) => node['@id'] === 'https://studytree.org/press/social#image-banner-bluesky-dark',
    );
    expect(blueskyLightNode?.['width']).toBe(1500);
    expect(blueskyLightNode?.['height']).toBe(500);
    expect(blueskyDarkNode?.['width']).toBe(1500);
    expect(blueskyDarkNode?.['height']).toBe(500);

    // Strict nonce CSP: SSR output must never emit inline event handler attributes
    expect(body).not.toMatch(/\bon[a-z]+\s*=/i);
    expect(head).not.toMatch(/\bon[a-z]+\s*=/i);

    // Shared hero and uniform navigation links with zero ?tab=social references
    expect(body).toContain('Press and media kit');
    expect(body).toContain(`href="${PRESS_BUNDLE_URL}"`);
    expect(body).toContain(`href="${OPEN_SOURCE_REPO_URL}"`);
    expect(body).toContain(PRESS_VERSION_TAG);
    expect(body).not.toContain('?tab=social');

    const kitTabLink = body.match(/<a\b[^>]*\bid="press-tab-kit"[^>]*>/)?.[0] ?? '';
    const mediaTabLink = body.match(/<a\b[^>]*\bid="press-tab-media"[^>]*>/)?.[0] ?? '';
    const socialTabLink = body.match(/<a\b[^>]*\bid="press-tab-social"[^>]*>/)?.[0] ?? '';
    expect(kitTabLink).toContain('href="/press"');
    expect(kitTabLink).not.toContain('aria-current=');
    expect(mediaTabLink).toContain('href="/press/media"');
    expect(mediaTabLink).not.toContain('aria-current=');
    expect(socialTabLink).toContain('href="/press/social"');
    expect(socialTabLink).toContain('aria-current="page"');
    expect(socialTabLink).toContain('press-tab--active');

    // All three social sections render visibly with no hidden wrappers
    expect(body).toContain('id="sec-og"');
    expect(body).toContain('id="sec-icons"');
    expect(body).toContain('id="sec-banners"');
    expect(body).not.toMatch(/<div\b[^>]*\s+hidden(?:\s*=|\s|>)/);

    // OG cards include Stage 1 Course 01 subitizing pill and Stage 2 Course 09 fractions preview
    expect(body).toContain('Stage 1 | Course 01');
    expect(body).not.toContain('Stage 1 | Lesson 1');
    expect(body).toContain('Stage 2 | Course 09');
    expect(body).toContain('Aligned 1/4 and 1/8 horizontal fraction bars flush at 0');
    expect(body).toContain('4 equal cuts vs. 8 equal cuts | 1/4 > 1/8');
    for (const card of PRESS_OG_CARDS) {
      expect(body).toContain(card.name);
      expect(body).toContain(card.title.replaceAll('&', '&amp;'));
      expect(body).toContain(`href="${card.pngUrl}"`);
      expect(body).toContain(`href="${card.webpUrl}"`);
    }

    // Social avatars and app icons downloads
    expect(body).toContain(`href="${PRESS_SOCIAL_ICON_DOWNLOADS.faviconSvgUrl}"`);
    expect(body).toContain(`href="${PRESS_SOCIAL_ICON_DOWNLOADS.avatar1024Url}"`);
    expect(body).toContain(`href="${PRESS_SOCIAL_ICON_DOWNLOADS.appIconsPackUrl}"`);

    // All 5 channel banners including Bluesky / Mastodon header and safe-zone overlays
    for (const banner of PRESS_CHANNEL_BANNERS) {
      expect(body).toContain(banner.title.replaceAll('&', '&amp;'));
      expect(body).toContain(`href="${banner.lightUrl}"`);
      expect(body).toContain(`href="${banner.darkUrl}"`);
    }
    expect(body).toContain('Bluesky / Mastodon Header');
    expect(body).toContain('1500x500 (3:1) | Max 2 MB');
    expect(body).toContain('48px Outer Margin Safe Box');
    expect(body.match(/Center 1000x340px Safe Zone/g)?.length).toBe(2);
    expect(body.match(/Avatar 260x180/g)?.length).toBe(2);
    expect(body).toContain('Left Logo Overlap');
    expect(body).toContain('All-Device Safe 1546x423px');
    expect(body).toContain('Middle 70% Focal Box');

    // Every SVG element ID in rendered HTML must be unique
    const svgIds = extractSvgElementIds(body);
    expect(svgIds.length).toBeGreaterThan(0);
    expect(new Set(svgIds).size).toBe(svgIds.length);

    // Owned external links preserve referrer while blocking window.opener, with zero raw HTML injection
    expect(PRESS_SOCIAL_PAGE_SOURCE).not.toContain('{@html');
    expect(PRESS_OG_CARDS_SOURCE).not.toContain('{@html');
    expect(PRESS_BANNERS_SOURCE).not.toContain('{@html');
    const renderedBlankLinks = [...body.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)];
    expect(renderedBlankLinks.length).toBeGreaterThan(0);
    for (const match of renderedBlankLinks) {
      expect(match[0]).toContain('rel="noopener"');
      expect(match[0]).not.toContain('noreferrer');
    }
  });
});
