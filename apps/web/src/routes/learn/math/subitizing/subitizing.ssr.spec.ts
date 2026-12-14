import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  SUBITIZING_DEFAULT_SPEC,
  type SubitizingLessonSpec,
} from '#lib/domain/exercises/subitizing/index.ts';
import {
  DEFAULT_FAMILY_SETTINGS,
  type ActiveLearnerContext,
  type ChildProfileSummary,
} from '#lib/domain/family/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
import {
  CC_BY_SA_4_URL,
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
} from '#lib/domain/seo/structured-data.ts';
import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';
import SubitizingPage from './+page.svelte';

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
  familySettings: DEFAULT_FAMILY_SETTINGS,
  childProfiles: [] as ChildProfileSummary[],
};

describe('/learn/math/subitizing SSR contracts', () => {
  it('renders guest markup with controls, keypad, no review pill, and no raw scores', () => {
    const { body, head } = render(SubitizingPage, {
      props: { data: guestPageData },
    });

    expect(head).toContain('<title>Subitizing (Stage 1 Math) | StudyTree</title>');
    expect(head).toContain(
      'Practice recognizing small quantities from 1 to 10 at a glance using five-frames, ten-frames, and research-backed visual patterns.',
    );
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
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(3);

    expect(body).toContain('Subitizing');
    expect(body).toContain('Stage 1 | Lesson 1');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('aria-label="Back to Learn"');
    expect(body).toContain('Learn');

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

  it('renders signed-in subitizing route markup cleanly with identical lesson chrome', () => {
    const { body } = render(SubitizingPage, {
      props: {
        data: {
          ...guestPageData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
        },
      },
    });

    expect(body).toContain('Subitizing');
    expect(body).toContain('Stage 1 | Lesson 1');
    expect(body).not.toContain('In Review');
    expect(body).toContain('Ready to see how many?');
    expect(body).toContain('Show Dots');
    expect(body).toContain(`1 of ${SUBITIZING_DEFAULT_SPEC.rounds.length}`);
    expect(body).toContain('aria-label="Choose 1"');
    expect(body).toContain('aria-label="Choose 5"');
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

  it('keeps active rounds distraction-free in child mode and wires calm child completion footer copy', () => {
    const miaChild: ChildProfileSummary = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };

    const { body } = render(SubitizingPage, {
      props: {
        data: {
          ...guestPageData,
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
