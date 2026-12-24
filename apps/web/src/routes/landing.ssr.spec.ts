import { render } from 'svelte/server';
import { describe, expect, it, vi } from 'vitest';
import { LANDING_FAQS } from '#lib/domain/curriculum/catalog.ts';

const mockedPage = vi.hoisted(() => ({
  url: new URL('https://studytree.org/'),
}));

vi.mock('$app/state', () => ({
  page: mockedPage,
}));
import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
import {
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
  STUDY_TREE_WEBSITE_ID,
} from '#lib/domain/seo/structured-data.ts';
import LandingPage from './+page.svelte';

describe('landing page SSR contracts', () => {
  it('renders Hero, Study-surface 3-card showcase, pillars, subjects, stages, and FAQ in canonical order', () => {
    mockedPage.url = new URL('https://studytree.org/');
    const { body, head } = render(LandingPage);

    expect(head).toContain(
      '<title>StudyTree - Free Interactive STEM, Languages, Music &amp; Art</title>',
    );
    expect(head).toContain(
      '<meta name="description" content="Free, open-source interactive lessons from Pre-K to graduate level that fill knowledge gaps with clear prerequisite maps. Zero ads, paywalls, or login."',
    );
    expect(head).toMatch(/<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/"\s*\/?>/);
    expect(head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(head).toContain(`property="og:image" content="${OG_IMAGES.general.url}"`);
    expect(head).toContain(`name="twitter:image" content="${OG_IMAGES.general.url}"`);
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
    const website = jsonLd['@graph'].find((node) => node['@type'] === 'WebSite');
    const faqPage = jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage');
    expect(org?.['@id']).toBe(STUDY_TREE_ORG_ID);
    expect(org?.['email']).toBe(ORGANIZATION_EMAIL);
    expect(org?.['parentOrganization']).toEqual({
      '@type': 'Organization',
      name: 'Quaint Studios LLC',
      url: QUAINT_STUDIOS_URL,
    });
    expect(org?.['sameAs']).toEqual([...ORGANIZATION_SAME_AS]);
    expect(website?.['@id']).toBe(STUDY_TREE_WEBSITE_ID);
    expect(website?.['publisher']).toEqual({ '@id': STUDY_TREE_ORG_ID });
    expect((faqPage?.['mainEntity'] as unknown[] | undefined)?.length).toBe(LANDING_FAQS.length);

    // Hero and bounded Study-surface 3-card showcase
    expect(body).toContain('Master STEM, languages, and art from beginner to graduate level.');
    expect(body).toContain('Start Learning');
    expect(body).toContain('Browse Subjects');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('href="/#subjects"');
    expect(body).toContain('data-surface="study"');
    expect(body).toContain('Try an interactive lesson');
    expect(body).toContain('Start with Mathematics or preview what is coming next.');
    expect(body).toContain('Visual number sense, subitizing, and clear prerequisites.');
    expect(body).toContain('Try Preview');
    expect(body).toContain('In development');
    expect(body).not.toContain('Interactive lessons are on the way');
    expect(body).not.toMatch(/>\s*Ready\s*</);

    // How StudyTree works (4 pillars, AGPLv3 + CC BY-SA 4.0)
    expect(body).toContain('id="how-it-works"');
    expect(body).toContain('How StudyTree works');
    expect(body).toContain('Course Structure');
    expect(body).toContain('Troubleshooting');
    expect(body).toContain('One Roadmap');
    expect(body).toContain('Open Source');
    expect(body).toContain('AGPLv3 + CC BY-SA 4.0 | Zero ads or paywalls');
    expect(body).not.toContain('MIT Licensed');

    // Subjects (Mathematics In Progress spotlight + 4 quiet upcoming cards)
    expect(body).toContain('id="subjects"');
    expect(body).toContain('Curriculum Subjects');
    expect(body).toContain('Mathematics');
    expect(body).toContain('Learn Mathematics');
    expect(body).toContain('In Progress');
    expect(body).toContain('Science');
    expect(body).toContain('Reading &amp; Literacy');
    expect(body).toContain('Languages');
    expect(body).toContain('The Arts &amp; Music');
    expect(body).toContain('Soon');
    expect(body).not.toContain('>Focus<');

    // 6 Developmental stages
    expect(body).toContain('id="stages"');
    expect(body).toContain('One roadmap from early basics to graduate depth');
    expect(body).toContain('Stage 1');
    expect(body).toContain('Early Childhood');
    expect(body).toContain('Stage 6');
    expect(body).toContain('Graduate');
    for (let stageNumber = 1; stageNumber <= 6; stageNumber += 1) {
      expect(body).toContain(`href="/learn/math?stage=${stageNumber}"`);
    }
    expect(body).not.toContain('/learn/math#stage-');

    // FAQ accordion (first item expanded by default)
    expect(body).toContain('id="faq"');
    expect(body).toContain('Frequently asked questions');
    expect(body).toContain('Is StudyTree really free?');
    expect(body).toContain('aria-expanded="true"');
    const controlsMatch = body.match(/aria-controls="([^"]+-panel-faq-free)"/);
    expect(controlsMatch).not.toBeNull();
    expect(body).toContain(`id="${controlsMatch![1]}"`);

    const normalizedBody = body.replace(/\s+/g, ' ');
    expect(normalizedBody).not.toContain('certified sources');
    expect(normalizedBody).toContain(
      'peer-reviewed educational research and open curriculum standards',
    );
    expect(normalizedBody).not.toContain('Your account and saved learning data have been deleted.');

    // Verify canonical vertical section order
    const howIdx = body.indexOf('id="how-it-works"');
    const subjectsIdx = body.indexOf('id="subjects"');
    const stagesIdx = body.indexOf('id="stages"');
    const faqIdx = body.indexOf('id="faq"');
    expect(howIdx).toBeGreaterThan(-1);
    expect(subjectsIdx).toBeGreaterThan(howIdx);
    expect(stagesIdx).toBeGreaterThan(subjectsIdx);
    expect(faqIdx).toBeGreaterThan(stagesIdx);
  });

  it('displays a dismissible account-deleted banner only when accountDeleted=1 is present', () => {
    mockedPage.url = new URL('https://studytree.org/?accountDeleted=1');
    const deletedRender = render(LandingPage);
    expect(deletedRender.body).toContain('Account deleted');
    expect(deletedRender.body).toContain('Your account and saved learning data have been deleted.');

    mockedPage.url = new URL('https://studytree.org/?accountDeleted=yes');
    const nonMatchingRender = render(LandingPage);
    expect(nonMatchingRender.body).not.toContain(
      'Your account and saved learning data have been deleted.',
    );
  });
});
