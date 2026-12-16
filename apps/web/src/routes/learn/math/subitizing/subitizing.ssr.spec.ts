import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
import {
  SUBITIZING_DEFAULT_SPEC,
  type SubitizingLessonSpec,
} from '#lib/domain/exercises/subitizing/index.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  type ActiveLearnerContext,
  type ChildProfileSummary,
} from '#lib/domain/family/index.ts';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  type LessonProgressSummary,
} from '#lib/domain/progress/index.ts';
import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
import {
  CC_BY_SA_4_URL,
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
} from '#lib/domain/seo/structured-data.ts';
import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';
import SubitizingOverviewPage from './+page.svelte';
import SubitizingPracticePage from './practice/+page.svelte';

const selfActiveLearner: ActiveLearnerContext = {
  mode: 'self',
  profileId: DEFAULT_PROGRESS_PROFILE_ID,
  child: null,
};

const guestPageData = {
  user: null,
  roles: [] as Role[],
  isAdmin: false,
  initialTheme: 'system' as const,
  learnLayout: 'default' as const,
  analyticsAllowedByAccount: true,
  activeLearner: selfActiveLearner,
  canAccessFamily: false,
  canAccessFeedback: false,
  familySettings: DEFAULT_FAMILY_SETTINGS,
  childProfiles: [] as ChildProfileSummary[],
};

const masteredProgress: LessonProgressSummary = {
  profileId: 'self',
  lessonId: SUBITIZING_DEFAULT_SPEC.id,
  status: 'mastered',
  sessionsCompleted: 2,
  bestTier: 'strong',
  lastTier: 'strong',
  lastMode: 'flash',
  lastCompletedAt: '2026-12-15T10:00:00.000Z',
  updatedAt: '2026-12-15T10:00:00.000Z',
};

describe('/learn/math/subitizing overview and /practice SSR contracts', () => {
  it('renders /learn/math/subitizing lesson overview with Hairline List, 4 FAQs, review pill, and structured data', () => {
    const { body, head } = render(SubitizingOverviewPage, {
      props: {
        data: {
          ...guestPageData,
          lessonProgress: null,
        },
      },
    });

    expect(head).toContain(`<title>${SUBITIZING_OVERVIEW_CONTENT.seoTitle}</title>`);
    expect(head).toContain(SUBITIZING_OVERVIEW_CONTENT.seoDescription);
    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing"\s*\/?>/,
    );
    expect(head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(head).toContain(`property="og:image" content="${OG_IMAGES.subitizing.url}"`);
    expect(head).toContain(`name="twitter:image" content="${OG_IMAGES.subitizing.url}"`);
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
    const learningResource = jsonLd['@graph'].find((node) => node['@type'] === 'LearningResource');
    const breadcrumb = jsonLd['@graph'].find((node) => node['@type'] === 'BreadcrumbList');
    const faqPage = jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage');
    expect(org?.['@id']).toBe(STUDY_TREE_ORG_ID);
    expect(org?.['email']).toBe(ORGANIZATION_EMAIL);
    expect(org?.['parentOrganization']).toEqual({
      '@type': 'Organization',
      name: 'Quaint Studios LLC',
      url: QUAINT_STUDIOS_URL,
    });
    expect(org?.['sameAs']).toEqual([...ORGANIZATION_SAME_AS]);
    expect(learningResource?.['name']).toBe('Subitizing');
    expect(learningResource?.['isAccessibleForFree']).toBe(true);
    expect(learningResource?.['license']).toBe(CC_BY_SA_4_URL);
    expect(learningResource?.['provider']).toEqual({ '@id': STUDY_TREE_ORG_ID });
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(4);
    expect((faqPage?.['mainEntity'] as unknown[] | undefined)?.length).toBe(4);

    expect(body).toContain('aria-label="Breadcrumb"');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('href="/learn/math"');
    expect(body).toContain('href="/learn/math/subitizing/practice"');
    expect(body).toContain('Start Lesson');
    expect(body).toContain('Back to Mathematics');
    expect(body).toContain('In Review');
    expect(body).toContain(`href="${SUBITIZING_DEFAULT_SPEC.reviewUrl}"`);
    expect(body).toContain('rel="noopener"');
    expect(body).not.toContain('noreferrer');
    expect(body).toContain('What happens in the 8 rounds');
    expect(body).toContain('Spotting 2, 3, and 4 at a glance');
    expect(body).toContain('Seeing 5 in a five-frame');
    expect(body).toContain('Building up to 7 and 8 with ten-frames');
    expect(body).toContain('For parents and instructors');
    expect(body).toContain('Where this fits in Mathematics');
    expect(body).toContain('Before this');
    expect(body).toContain('Builds toward');
    expect(body).toContain('03. Counting &amp; Cardinality');
    expect(body).toContain('04. Pattern Recognition');
    expect(body).toContain('07. Number Sense &amp; Place Value');
    expect(body).toContain('Common questions about subitizing');
    for (const faq of SUBITIZING_OVERVIEW_CONTENT.faqs) {
      expect(body).toContain(faq.question);
    }
    expect(body).toContain('Ready to try Subitizing?');

    const completed = render(SubitizingOverviewPage, {
      props: {
        data: {
          ...guestPageData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
          lessonProgress: masteredProgress,
        },
      },
    });
    expect(completed.body).toContain('Completed');
    expect(completed.body).toContain('Practice Again');
    expect(completed.body).not.toContain('Start Lesson');
  });

  it('renders /learn/math/subitizing/practice with noindex, canonical overview URL, controls, keypad, and no review pill', () => {
    const { body, head } = render(SubitizingPracticePage, {
      props: {
        data: {
          ...guestPageData,
          lessonId: SUBITIZING_DEFAULT_SPEC.id,
        },
      },
    });

    expect(head).toContain('<title>Practice Subitizing | StudyTree</title>');
    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing"\s*\/?>/,
    );
    expect(head).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/);
    expect(head).toContain(`property="og:image" content="${OG_IMAGES.subitizing.url}"`);
    expect(head).toContain(`name="twitter:image" content="${OG_IMAGES.subitizing.url}"`);
    expect(head).not.toContain('application/ld+json');

    expect(body).toContain('Subitizing');
    expect(body).toContain('Stage 1 | Lesson 1');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('aria-label="Back to Learn"');
    expect(body).toContain('href="/learn/math/subitizing"');
    expect(body).toContain('aria-label="Lesson overview"');

    expect(body).not.toContain('In Review');
    expect(body).not.toContain(`href="${SUBITIZING_DEFAULT_SPEC.reviewUrl}"`);
    expect(body).not.toContain('aria-label="Lesson curriculum note is in review on GitHub"');

    expect(body).toContain('role="radiogroup"');
    expect(body).toContain('Flash');
    expect(body).toContain('Steady');

    expect(body).toContain('role="progressbar"');
    expect(body).toContain('aria-valuenow="1"');
    expect(body).toContain(`aria-valuemax="${SUBITIZING_DEFAULT_SPEC.rounds.length}"`);
    expect(body).toContain(`1 of ${SUBITIZING_DEFAULT_SPEC.rounds.length}`);

    expect(body).toContain('Ready to see how many?');
    expect(body).toContain('Show Dots');

    for (let num = 1; num <= 5; num += 1) {
      expect(body).toContain(`aria-label="Choose ${num}"`);
    }
    expect(body).not.toContain('aria-label="Choose 6"');
    expect(body).not.toContain('Peek Again');

    const visibleText = body.replace(/<[^>]+>/g, ' ');
    expect(visibleText).not.toMatch(/\b\d+\s*%/);
    expect(visibleText).not.toMatch(/\b\d+\s*\/\s*8\b/);
    expect(visibleText).not.toContain('Untimed answering');
    expect(visibleText).not.toContain('Tap a number');
  });

  it('omits In Review on active lessons and renders frame SVGs accessibly', () => {
    const releasedFrameSpec: SubitizingLessonSpec = {
      ...SUBITIZING_DEFAULT_SPEC,
      reviewStatus: 'released',
      rounds: [
        {
          id: 'r1-five-frame-3-2',
          layout: 'five-frame',
          targetCount: 5,
          parts: [3, 2],
          maxKeys: 5,
          shape: 'cushion',
          flashMs: 800,
          band: 'conceptual',
        },
      ],
    };

    const { body } = render(SubitizingLesson, {
      props: {
        isGuest: false,
        initialSeed: 7,
        spec: releasedFrameSpec,
      },
    });

    expect(body).not.toContain('In Review');
    expect(body).toContain('Five-frame display');
    expect(body).toContain('role="img"');
    expect(body).toContain('1 of 1');
    expect(body).toContain('Show Dots');
  });

  it('keeps active practice rounds distraction-free in child mode and wires calm child completion footer copy', () => {
    const miaChild: ChildProfileSummary = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };

    const { body } = render(SubitizingPracticePage, {
      props: {
        data: {
          ...guestPageData,
          lessonId: SUBITIZING_DEFAULT_SPEC.id,
          user: { id: 'usr_parent', name: 'Jordan Parent', email: 'parent@studytree.example' },
          roles: ['learner', 'parent'] as Role[],
          analyticsAllowedByAccount: false,
          canAccessFamily: true,
          activeLearner: {
            mode: 'child',
            profileId: miaChild.id,
            child: miaChild,
          },
        },
      },
    });

    expect(body).toContain('Ready to see how many?');
    expect(body).toContain('Show Dots');
    expect(body).not.toContain('Child profile notice');
    expect(body).not.toContain('Create a free account anytime');

    const lessonSource = readFileSync(
      new URL('../../../../lib/components/organisms/SubitizingLesson.svelte', import.meta.url),
      'utf8',
    );
    expect(lessonSource).toContain("Saved to {activeChildName}'s profile.");
    expect(lessonSource).toContain('Your parent or guardian can see your');
  });
});
