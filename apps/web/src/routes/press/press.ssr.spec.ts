import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';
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
  PRESS_TABS,
  PRESS_VERSION_TAG,
} from '#lib/domain/press/press-kit-data.ts';
import PressPage from './+page.svelte';

const PRESS_PAGE_SOURCE = readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');

describe('press page SSR contracts', () => {
  it('renders head metadata, hero CTAs, all 3 tab controls, and approved Press & Brand Kit content', () => {
    const { body, head } = render(PressPage);

    expect(head).toContain('Press &amp; Media Kit - StudyTree');
    expect(head).toContain(`content="${PRESS_OG_IMAGE_URL}"`);
    expect(head).toContain('content="https://studytree.org/press"');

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

    // Approved short and full boilerplates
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
    expect(body).toContain(PRESS_ENTITY_STATEMENT);
    expect(body).toContain(PRESS_FUNDING_STATEMENT);

    // Brand marks, usage guidelines, and click-to-copy color palette
    for (const mark of PRESS_BRAND_MARKS) {
      expect(body).toContain(mark.title);
      expect(body).toContain(`href="${mark.svgUrl}"`);
      expect(body).toContain(`href="${mark.pngUrl}"`);
    }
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
});
