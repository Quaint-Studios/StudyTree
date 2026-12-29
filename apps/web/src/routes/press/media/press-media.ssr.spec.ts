import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
import {
  PRESS_BUNDLE_URL,
  PRESS_OG_IMAGE_URL,
  PRESS_SCREENSHOTS,
  PRESS_VERSION_TAG,
  PRESS_VIDEO_LOOPS,
} from '#lib/domain/press/press-kit-data.ts';
import {
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  PRESS_CONTACT_EMAIL,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
} from '#lib/domain/seo/structured-data.ts';
import PressMediaPage from './+page.svelte';

const PRESS_MEDIA_PAGE_SOURCE = readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');

describe('press media page SSR contracts', () => {
  it('renders canonical metadata, full media JSON-LD, responsive WebP pictures, viewport-gated videos, and back-links', () => {
    const { body, head } = render(PressMediaPage);

    expect(head).toContain('<title>Press Screenshots &amp; Videos | StudyTree</title>');
    expect(head).toContain(
      'High-resolution StudyTree desktop screenshots and silent H.264 UI video loops for journalists, educators, and creators.',
    );
    expect(head).toContain(`content="${PRESS_OG_IMAGE_URL}"`);
    expect(head).toContain('content="https://studytree.org/press/media"');
    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/press\/media"\s*\/?>/,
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
    expect(webPage?.['url']).toBe('https://studytree.org/press/media');
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(3);

    const imageNodes = jsonLd['@graph'].filter((node) => node['@type'] === 'ImageObject');
    const videoNodes = jsonLd['@graph'].filter((node) => node['@type'] === 'VideoObject');
    expect(PRESS_SCREENSHOTS).toHaveLength(22);
    expect(PRESS_VIDEO_LOOPS).toHaveLength(11);
    expect(imageNodes).toHaveLength(PRESS_SCREENSHOTS.length);
    expect(videoNodes).toHaveLength(PRESS_VIDEO_LOOPS.length);
    expect(imageNodes.map((node) => node['contentUrl'])).toEqual(
      PRESS_SCREENSHOTS.map((shot) => shot.url),
    );
    expect(videoNodes.map((node) => node['contentUrl'])).toEqual(
      PRESS_VIDEO_LOOPS.map((loop) => loop.url),
    );
    for (const videoNode of videoNodes) {
      expect(videoNode['duration']).toMatch(/^PT\d+S$/);
    }

    // Strict nonce CSP: SSR output must never emit inline event handler attributes
    expect(body).not.toMatch(/\bon[a-z]+\s*=/i);
    expect(head).not.toMatch(/\bon[a-z]+\s*=/i);

    // Shared hero and navigation links back to /press
    expect(body).toContain('Press and media kit');
    expect(body).toContain(`href="${PRESS_BUNDLE_URL}"`);
    expect(body).toContain(`href="${OPEN_SOURCE_REPO_URL}"`);
    expect(body).toContain(PRESS_VERSION_TAG);

    const kitTabLink = body.match(/<a\b[^>]*\bid="press-tab-kit"[^>]*>/)?.[0] ?? '';
    const mediaTabLink = body.match(/<a\b[^>]*\bid="press-tab-media"[^>]*>/)?.[0] ?? '';
    const socialTabLink = body.match(/<a\b[^>]*\bid="press-tab-social"[^>]*>/)?.[0] ?? '';
    expect(kitTabLink).toContain('href="/press"');
    expect(kitTabLink).not.toContain('aria-current=');
    expect(mediaTabLink).toContain('href="/press/media"');
    expect(mediaTabLink).toContain('aria-current="page"');
    expect(mediaTabLink).toContain('press-tab--active');
    expect(socialTabLink).toContain('href="/press/social"');
    expect(socialTabLink).not.toContain('aria-current=');
    expect(body).not.toContain('?tab=social');

    // Sections are rendered visibly on load with no hidden wrapper
    expect(body).toContain('id="sec-screenshots"');
    expect(body).toContain('id="sec-videos"');
    expect(body).not.toMatch(/<div\b[^>]*\s+hidden(?:\s*=|\s|>)/);

    // All 22 screenshots use <picture> with 480w/720w/1080w WebP sources and full PNG img fallback
    const pictureBlocks = [...body.matchAll(/<picture\b[^>]*>[\s\S]*?<\/picture>/g)].map(
      (match) => match[0],
    );
    expect(pictureBlocks).toHaveLength(PRESS_SCREENSHOTS.length);
    for (const shot of PRESS_SCREENSHOTS) {
      const block = pictureBlocks.find((entry) => entry.includes(`src="${shot.url}"`));
      expect(block).toBeDefined();
      expect(block).toContain('type="image/webp"');
      expect(block).toContain(`${shot.id}-480w.webp 480w`);
      expect(block).toContain(`${shot.id}-720w.webp 720w`);
      expect(block).toContain(`${shot.id}-1080w.webp 1080w`);
      expect(block).toContain(`srcset="${shot.previewWebpSrcset}"`);
      expect(block).toContain('loading="lazy"');
      expect(block).toContain('width="2880"');
      expect(block).toContain('height="1800"');
    }

    // All 11 videos render preload="none" without autoplay in SSR HTML
    const videoTags = [...body.matchAll(/<video\b[^>]*>/g)].map((match) => match[0]);
    expect(videoTags).toHaveLength(PRESS_VIDEO_LOOPS.length);
    for (const loop of PRESS_VIDEO_LOOPS) {
      const videoTag = videoTags.find((tag) => tag.includes(`src="${loop.url}"`));
      expect(videoTag).toBeDefined();
      expect(videoTag).toContain(`poster="${loop.posterUrl}"`);
      expect(videoTag).toContain('preload="none"');
      expect(videoTag).not.toMatch(/\bautoplay(?:\s*=|\s|>)/);
    }

    // External links preserve referrer while blocking window.opener, and source avoids raw HTML injection
    expect(PRESS_MEDIA_PAGE_SOURCE).not.toContain('{@html');
    const renderedBlankLinks = [...body.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)];
    expect(renderedBlankLinks.length).toBeGreaterThan(0);
    for (const match of renderedBlankLinks) {
      expect(match[0]).toContain('rel="noopener"');
      expect(match[0]).not.toContain('noreferrer');
    }
  });
});
