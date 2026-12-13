import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import LandingPage from './+page.svelte';

describe('landing page SSR contracts', () => {
  it('renders Hero, Study-surface 3-card showcase, pillars, subjects, stages, and FAQ in canonical order', () => {
    const { body, head } = render(LandingPage);

    expect(head).toContain('StudyTree');
    expect(head).toContain('Master STEM, Languages, Music, and Art');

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

    // FAQ accordion (first item expanded by default)
    expect(body).toContain('id="faq"');
    expect(body).toContain('Frequently asked questions');
    expect(body).toContain('Is StudyTree really free?');
    expect(body).toContain('aria-expanded="true"');
    expect(body).toContain('aria-controls="faq-panel-faq-free"');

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
});
