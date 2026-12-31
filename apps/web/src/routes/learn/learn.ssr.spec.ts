import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  MATH_CURRICULUM_LESSONS,
  MATH_STAGE_DEFINITIONS,
  STAGE_1_MATH_LESSONS,
  SUBJECTS,
} from '#lib/domain/curriculum/catalog.ts';
import { groupLessonsByStage } from '#lib/domain/curriculum/dag.ts';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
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
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
} from '#lib/domain/seo/structured-data.ts';
import LessonLaunchCard from '#lib/components/molecules/LessonLaunchCard.svelte';
import QuickPreferencesPopover from '#lib/components/molecules/QuickPreferencesPopover.svelte';
import TrackStepCard from '#lib/components/molecules/TrackStepCard.svelte';
import ChildProfilesSection from '#lib/components/organisms/family/ChildProfilesSection.svelte';
import LearnPage from './+page.svelte';

const GUEST_CLAIM_BANNER_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/GuestProgressClaimBanner.svelte', import.meta.url),
  'utf8',
);

const SUBITIZING_REVIEW_URL = SUBITIZING_DEFAULT_SPEC.reviewUrl;
const SUBITIZING_LESSON_ID = SUBITIZING_DEFAULT_SPEC.id;

const selfActiveLearner: ActiveLearnerContext = {
  mode: 'self',
  profileId: DEFAULT_PROGRESS_PROFILE_ID,
  child: null,
};

const baseGuestData = {
  user: null,
  roles: [] as Role[],
  isAdmin: false,
  initialTheme: 'system' as const,
  initialLayout: 'default' as const,
  learnLayout: 'default' as const,
  lessonProgressById: {} as Record<string, LessonProgressSummary>,
  analyticsAllowedByAccount: true,
  activeLearner: selfActiveLearner,
  canAccessFamily: false,
  canAccessFeedback: false,
  familySettings: DEFAULT_FAMILY_SETTINGS,
  childProfiles: [] as ChildProfileSummary[],
};

const masteredSubitizingProgress: LessonProgressSummary = {
  profileId: 'self',
  lessonId: SUBITIZING_LESSON_ID,
  status: 'mastered',
  sessionsCompleted: 3,
  bestTier: 'strong',
  lastTier: 'strong',
  lastMode: 'flash',
  lastCompletedAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

const practicedSubitizingProgress: LessonProgressSummary = {
  profileId: 'self',
  lessonId: SUBITIZING_LESSON_ID,
  status: 'completed',
  sessionsCompleted: 1,
  bestTier: 'growing',
  lastTier: 'growing',
  lastMode: 'steady',
  lastCompletedAt: '2026-12-14T10:00:00.000Z',
  updatedAt: '2026-12-14T10:00:00.000Z',
};

describe('/learn molecules and 3-layout SSR contracts', () => {
  it('LessonLaunchCard renders banner, split, and centered variants with unnumbered titles', () => {
    const readyLesson = STAGE_1_MATH_LESSONS[0];
    const upcomingLesson = STAGE_1_MATH_LESSONS[1];

    const banner = render(LessonLaunchCard, {
      props: { lesson: readyLesson, variant: 'banner' },
    });
    expect(banner.body).toContain('Foundations of Mathematics | Stage 1 | Lesson 1');
    expect(banner.body).toContain('Subitizing');
    expect(banner.body).not.toMatch(/>\s*Ready\s*</);
    expect(banner.body).toContain('In Review');
    expect(banner.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(banner.body).toContain('target="_blank"');
    expect(banner.body).toContain('rel="noopener"');
    expect(banner.body).not.toContain('noreferrer');
    expect(banner.body).toContain('aria-label="Lesson curriculum note is in review on GitHub"');
    expect(banner.body).toContain('Start Lesson');
    expect(banner.body).toContain('View Course');
    expect(banner.body).toContain('Next lesson:');
    expect(banner.body).toContain('Flash &amp; Five-Frames');
    expect(banner.body).toContain('href="/learn/math/subitizing"');
    expect(banner.body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(banner.body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');

    const splitReady = render(LessonLaunchCard, {
      props: { lesson: readyLesson, variant: 'split' },
    });
    expect(splitReady.body).toContain('launch-split');
    expect(splitReady.body).not.toMatch(/>\s*Ready\s*</);
    expect(splitReady.body).toContain('In Review');
    expect(splitReady.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(splitReady.body).toContain('target="_blank"');
    expect(splitReady.body).toContain('rel="noopener"');
    expect(splitReady.body).not.toContain('noreferrer');
    expect(splitReady.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice"',
    );

    const splitUpcoming = render(LessonLaunchCard, {
      props: { lesson: upcomingLesson, variant: 'split' },
    });
    expect(splitUpcoming.body).toContain('launch-split');
    expect(splitUpcoming.body).toContain('Stage 1 | Lesson 2');
    expect(splitUpcoming.body).toContain('Counting &amp; Cardinality');
    expect(splitUpcoming.body).toContain('Soon');
    expect(splitUpcoming.body).not.toMatch(/>\s*Ready\s*</);
    expect(splitUpcoming.body).not.toContain('In Review');
    expect(splitUpcoming.body).not.toContain('Start Lesson');

    const centered = render(LessonLaunchCard, {
      props: { lesson: readyLesson, variant: 'centered' },
    });
    expect(centered.body).toContain('launch-centered');
    expect(centered.body).toContain('Subitizing');
    expect(centered.body).not.toMatch(/>\s*Ready\s*</);
    expect(centered.body).toContain('In Review');
    expect(centered.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(centered.body).toContain('Start Lesson');
  });

  it('TrackStepCard renders flat steps and stage-grouped units with expandable connections', () => {
    const { body } = render(TrackStepCard, {
      props: { steps: STAGE_1_MATH_LESSONS },
    });

    expect(body).toContain('track-ol');
    expect(body).toContain('Stage 1 | Lesson 1');
    expect(body).toContain('Stage 1 | Lesson 2');
    expect(body).toContain('Stage 1 | Lesson 3');
    expect(body).toContain('Subitizing');
    expect(body).toContain('Spatial Sense &amp; Object Relations');
    expect(body).toContain('Counting &amp; Cardinality');
    expect(body).toContain('View Course');
    expect(body).toContain('Start Lesson');
    expect(body).toContain('href="/learn/math/subitizing"');
    expect(body).toContain('href="/learn/math/spatial-sense"');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');
    expect(body).not.toMatch(/>\s*Ready\s*</);
    expect(body).toContain('In Review');
    expect(body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(body).toContain('target="_blank"');
    expect(body).toContain('rel="noopener"');
    expect(body).not.toContain('noreferrer');
    expect(body).toContain('aria-label="Lesson curriculum note is in review on GitHub"');
    expect(body).toContain('Practice soon');
    expect(body).toContain('View Course Guide');
    expect(body).not.toContain('aria-label="Locked"');

    const stageGroups = groupLessonsByStage(MATH_CURRICULUM_LESSONS, MATH_STAGE_DEFINITIONS);
    const grouped = render(TrackStepCard, {
      props: { stageGroups, allLessons: MATH_CURRICULUM_LESSONS },
    });
    expect(grouped.body).toContain('Stage 1: Early Foundations');
    expect(grouped.body).toContain('Ages 2 to 6');
    expect(grouped.body).toContain('1 interactive');
    expect(grouped.body).toContain('5 course guides');
    expect(grouped.body).toContain('Stage 2: Elementary Foundations');
    expect(grouped.body).toContain('3 course guides');
    expect(grouped.body).toContain('Starting point');
    expect(grouped.body).toContain('Leads to 3');
    expect(grouped.body).toContain('aria-expanded="false"');
    expect(grouped.body).toContain('Practice soon');
    expect(grouped.body).toContain('View Course Guide');
    expect(grouped.body).not.toContain('Coming soon');
    expect(grouped.body).not.toContain('aria-label="Locked"');
    expect(grouped.body).toContain('View Course');
    expect(grouped.body).toContain('href="/learn/math/subitizing"');
    expect(grouped.body).toContain('href="/learn/math/spatial-sense"');
    expect(grouped.body).toContain('href="/learn/math/number-sense-place-value"');
    expect(grouped.body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');
  });

  it('QuickPreferencesPopover shows All Account Settings only when signed in and omits mono echoes', () => {
    const guest = render(QuickPreferencesPopover, {
      props: {
        layout: 'default',
        isSignedIn: false,
        open: true,
        layoutAction: '?/setLayout',
      },
    });

    expect(guest.body).toContain('Quick preferences');
    expect(guest.body).toContain('Layout');
    expect(guest.body).toContain('Default');
    expect(guest.body).toContain('Compact');
    expect(guest.body).toContain('Browse');
    expect(guest.body).toContain('Theme');
    expect(guest.body).toContain('System');
    expect(guest.body).toContain('Light');
    expect(guest.body).toContain('Dark');
    expect(guest.body).toContain('?/setLayout');
    expect(guest.body).not.toContain('All Account Settings');
    expect(guest.body).not.toContain('/account');

    const signedIn = render(QuickPreferencesPopover, {
      props: {
        layout: 'compact',
        isSignedIn: true,
        open: true,
        layoutAction: '?/setLayout',
      },
    });

    expect(signedIn.body).toContain('All Account Settings');
    expect(signedIn.body).toContain('/account');
  });

  it('/learn renders Default, Compact, and Browse SSR layouts cleanly for guests and signed-in users', () => {
    const guestDefault = render(LearnPage, {
      props: {
        data: baseGuestData,
        form: null,
      },
    });
    expect(guestDefault.head).toContain(
      '<title>Learn - Interactive Tracks &amp; Lessons | StudyTree</title>',
    );
    expect(guestDefault.head).toContain(
      'Explore StudyTree interactive learning tracks starting with Foundations of Mathematics, with Science, Reading, and Art in development.',
    );
    expect(guestDefault.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn"\s*\/?>/,
    );
    expect(guestDefault.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(guestDefault.head).toContain(`property="og:image" content="${OG_IMAGES.general.url}"`);
    expect(guestDefault.head).toContain(`name="twitter:image" content="${OG_IMAGES.general.url}"`);
    expect(guestDefault.head).not.toContain('screenshots/og-image.png');

    const learnJsonLdMatches = [
      ...guestDefault.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(learnJsonLdMatches).toHaveLength(1);
    const learnJsonLd = JSON.parse(learnJsonLdMatches[0][1]) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    expect(learnJsonLd['@context']).toBe('https://schema.org');
    const learnOrg = learnJsonLd['@graph'].find(
      (node) => node['@type'] === 'EducationalOrganization',
    );
    const collectionPage = learnJsonLd['@graph'].find((node) => node['@type'] === 'CollectionPage');
    const breadcrumb = learnJsonLd['@graph'].find((node) => node['@type'] === 'BreadcrumbList');
    expect(learnOrg?.['@id']).toBe(STUDY_TREE_ORG_ID);
    expect(learnOrg?.['email']).toBe(ORGANIZATION_EMAIL);
    expect(learnOrg?.['parentOrganization']).toEqual({
      '@type': 'Organization',
      name: 'Quaint Studios LLC',
      url: QUAINT_STUDIOS_URL,
    });
    expect(learnOrg?.['sameAs']).toEqual([...ORGANIZATION_SAME_AS]);
    const subjectList = collectionPage?.['mainEntity'] as
      { '@type': string; numberOfItems: number } | undefined;
    expect(subjectList?.['@type']).toBe('ItemList');
    expect(subjectList?.numberOfItems).toBe(SUBJECTS.length);
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(2);

    expect(guestDefault.body).toContain('Start learning');
    expect(guestDefault.body).toContain('What would you like to learn today?');
    expect(guestDefault.body).toContain('Exploring as a guest');
    expect(guestDefault.body).toContain('Create Account');
    expect(guestDefault.body).toContain('Start here');
    expect(guestDefault.body).toContain('Live interactive lesson');
    expect(guestDefault.body).toContain('Browse all 77 Math courses');
    expect(guestDefault.body).toContain('Pre-K to Graduate');
    expect(guestDefault.body).toContain('3 live courses (11 lessons), 74 course guides');
    expect(guestDefault.body).toContain('Find your grade or level');
    expect(guestDefault.body).toContain(
      'Pick a level below to view courses, unit outlines, and prerequisites.',
    );
    for (let stage = 1; stage <= 6; stage += 1) {
      expect(guestDefault.body).toContain(`href="/learn/math?stage=${stage}"`);
    }
    expect(guestDefault.body).toContain('Counting, shapes &amp; patterns');
    expect(guestDefault.body).toContain('Arithmetic, fractions &amp; geometry');
    expect(guestDefault.body).toContain('Ratios, integers &amp; pre-algebra');
    expect(guestDefault.body).toContain('Algebra I &amp; II, geometry &amp; calculus');
    expect(guestDefault.body).toContain('Linear algebra, proofs &amp; probability');
    expect(guestDefault.body).toContain('Topology, measure theory &amp; PDEs');
    expect(guestDefault.body).not.toContain('Popular syllabi');
    expect(guestDefault.body).not.toMatch(/>\s*New\s*</);
    expect(guestDefault.body).toContain('Stage 1: Early Childhood');
    expect(guestDefault.body).toContain('Ages 2 to 6');
    expect(guestDefault.body).toContain('1 live course (4 lessons), 5 course guides');
    expect(guestDefault.body).toContain('View full Math catalog');
    expect(guestDefault.body).toContain('Browse all 77 Mathematics courses');
    expect(guestDefault.body).toContain('3 live courses (11 lessons) and 74 course guides');
    expect(guestDefault.body).toContain('Practice soon');
    expect(guestDefault.body).toContain('View Course Guide');
    expect(guestDefault.body).not.toContain('aria-label="Locked"');
    expect(guestDefault.body).not.toContain('Stage 2: Elementary Foundations');
    expect(guestDefault.body).not.toContain('href="/try"');
    expect(guestDefault.body).toContain('href="/learn/math"');
    expect(guestDefault.body).toContain('href="/learn/math/subitizing"');
    expect(guestDefault.body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(guestDefault.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice?from=learn"',
    );
    expect(guestDefault.body).not.toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice"',
    );
    expect(guestDefault.body).toContain('Stage 1: Early Foundations');
    expect(guestDefault.body).toContain('More subjects coming soon');
    expect(guestDefault.body).toContain('Expanding as curriculum grows');
    expect(guestDefault.body).toContain('data-layout="default"');
    expect(guestDefault.body).not.toMatch(/>\s*Ready\s*</);
    expect(guestDefault.body).toContain('In Review');
    expect(guestDefault.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(guestDefault.body).toContain('target="_blank"');
    expect(guestDefault.body).toContain('rel="noopener"');
    expect(guestDefault.body).not.toContain('noreferrer');

    const signedInCompact = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
          initialLayout: 'compact' as const,
          learnLayout: 'compact' as const,
        },
        form: null,
      },
    });
    expect(signedInCompact.body).toContain('Welcome back, Maya Chen');
    expect(signedInCompact.body).not.toContain('Exploring as a guest');
    expect(signedInCompact.body).toContain('data-layout="compact"');
    expect(signedInCompact.body).toContain('role="tablist"');
    expect(signedInCompact.body).toContain('Mathematics');
    expect(signedInCompact.body).toContain('Science');
    expect(signedInCompact.body).toContain('Reading &amp; Literacy');
    expect(signedInCompact.body).toContain('Languages');
    expect(signedInCompact.body).toContain('The Arts &amp; Music');
    expect(signedInCompact.body).toContain('Browse all 77 Math courses');
    expect(signedInCompact.body).toContain('Find your grade or level');
    for (let stage = 1; stage <= 6; stage += 1) {
      expect(signedInCompact.body).toContain(`href="/learn/math?stage=${stage}"`);
    }
    expect(signedInCompact.body).toContain('Stage 1: Early Childhood');
    expect(signedInCompact.body).toContain('Practice soon');
    expect(signedInCompact.body).toContain('View Course Guide');
    expect(signedInCompact.body).not.toContain('Stage 2: Elementary Foundations');
    expect(signedInCompact.body).not.toContain('aria-label="Locked"');
    expect(signedInCompact.body).not.toMatch(/>\s*Ready\s*</);
    expect(signedInCompact.body).toContain('In Review');
    expect(signedInCompact.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
    expect(signedInCompact.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice?from=learn"',
    );

    const guestBrowse = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          initialLayout: 'browse' as const,
          learnLayout: 'browse' as const,
        },
        form: null,
      },
    });
    expect(guestBrowse.body).toContain('data-layout="browse"');
    expect(guestBrowse.body).toContain('Subjects');
    expect(guestBrowse.body).toContain('1 available');
    expect(guestBrowse.body).toContain('4 coming soon');
    expect(guestBrowse.body).toContain('Pre-K to Graduate');
    expect(guestBrowse.body).toContain('77 Math courses');
    expect(guestBrowse.body).toContain('Browse all 77 Math courses');
    expect(guestBrowse.body).not.toContain('Open Mathematics');
    expect(guestBrowse.body).not.toContain('Find your grade or level');
    expect(guestBrowse.body).not.toContain('href="/learn/math?stage=1"');
    expect(guestBrowse.body).toContain('href="/learn/math"');
    expect(guestBrowse.body).toContain(
      'href="/learn/math/subitizing/flash-and-five-frames/practice?from=learn"',
    );
    expect(guestBrowse.body).toContain('Stage 1: Early Childhood');
    expect(guestBrowse.body).toContain('View full Math catalog');
    expect(guestBrowse.body).not.toContain('Stage 2: Elementary Foundations');
    expect(guestBrowse.body).not.toMatch(/>\s*Ready\s*</);
    expect(guestBrowse.body).toContain('In Review');
    expect(guestBrowse.body).toContain(`href="${SUBITIZING_REVIEW_URL}"`);
  });

  it('renders Completed/Practiced badges and Practice Again without numeric scores or Ready chips when progress exists', () => {
    const guest = render(LearnPage, {
      props: { data: baseGuestData, form: null },
    });
    expect(guest.body).toContain('Start Lesson');
    expect(guest.body).not.toContain('Practice Again');
    expect(guest.body).not.toMatch(/>\s*Completed\s*</);
    expect(guest.body).not.toMatch(/>\s*Practiced\s*</);
    expect(guest.body).not.toMatch(/>\s*Ready\s*</);

    const completedLearn = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
          lessonProgressById: { [SUBITIZING_LESSON_ID]: masteredSubitizingProgress },
        },
        form: null,
      },
    });
    expect(completedLearn.body).toContain('Completed');
    expect(completedLearn.body).toContain('Practice Again');
    expect(completedLearn.body).toContain('unit-row--done');
    expect(completedLearn.body).not.toContain('Start Lesson');
    expect(completedLearn.body).not.toMatch(/>\s*Ready\s*</);
    const completedLearnText = completedLearn.body.replace(/<[^>]+>/g, ' ');
    expect(completedLearnText).not.toMatch(/\b\d+\s*%/);
    expect(completedLearnText).not.toMatch(/\b\d+\s*\/\s*\d+\b/);
    expect(completedLearn.body).not.toContain('sessionsCompleted');

    const practicedLearn = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
          lessonProgressById: { [SUBITIZING_LESSON_ID]: practicedSubitizingProgress },
        },
        form: null,
      },
    });
    expect(practicedLearn.body).toContain('Practiced');
    expect(practicedLearn.body).toContain('Practice Again');
    expect(practicedLearn.body).not.toContain('unit-row--done');
    expect(practicedLearn.body).not.toContain('Start Lesson');
    expect(practicedLearn.body).not.toMatch(/>\s*Ready\s*</);
    expect(practicedLearn.body).not.toMatch(/\b\d+\s*%/);

    const readyLesson = STAGE_1_MATH_LESSONS[0];
    for (const variant of ['banner', 'split', 'centered'] as const) {
      const card = render(LessonLaunchCard, {
        props: { lesson: readyLesson, variant, progress: masteredSubitizingProgress },
      });
      expect(card.body).toContain('Completed');
      expect(card.body).toContain('Practice Again');
      expect(card.body).not.toContain('Start Lesson');
      expect(card.body).not.toMatch(/>\s*Ready\s*</);
    }

    const trackPracticed = render(TrackStepCard, {
      props: {
        steps: STAGE_1_MATH_LESSONS,
        progressByLessonId: { [SUBITIZING_LESSON_ID]: practicedSubitizingProgress },
      },
    });
    expect(trackPracticed.body).toContain('Practiced');
    expect(trackPracticed.body).toContain('Practice Again');
    expect(trackPracticed.body).toContain('>01<');
    expect(trackPracticed.body).not.toContain('track-item--completed');
  });

  it('/learn renders child-mode parental visibility banner and hides guest banner without numeric scores', () => {
    const miaChild: ChildProfileSummary = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };

    const { body } = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          user: { id: 'usr_parent', name: 'Jordan Parent', email: 'parent@studytree.example' },
          roles: ['learner', 'parent'] as Role[],
          analyticsAllowedByAccount: false,
          canAccessFamily: true,
          activeLearner: {
            mode: 'child',
            profileId: miaChild.id,
            child: miaChild,
          },
          familySettings: { childExitLock: 'password', allowSiblingSwitch: false },
          childProfiles: [],
        },
        form: null,
      },
    });

    expect(body).toContain('aria-label="Child profile notice"');
    expect(body).toContain('Learning as Mia');
    expect(body).toContain('Your parent or guardian can see and manage your learning progress.');
    expect(body).toContain('Switch profile');
    expect(body).toContain('Welcome back, Mia');
    expect(body).toContain('Start here');
    expect(body).toContain('Stage 1: Early Childhood');
    expect(body).toContain('Practice soon');
    expect(body).toContain('View Course Guide');
    expect(body).toContain('Browse all 77 Mathematics courses');
    expect(body).toContain('View full Math catalog');
    expect(body).toContain('href="/learn/math"');
    expect(body).not.toContain('Find your grade or level');
    expect(body).not.toContain('Browse all 77 Math courses');
    expect(body).not.toContain('href="/learn/math?stage=1"');
    expect(body).not.toContain('Stage 2: Elementary Foundations');
    expect(body).not.toContain('Exploring as a guest');
    expect(body).not.toMatch(/\b\d+\s*%/);

    const childCompact = render(LearnPage, {
      props: {
        data: {
          ...baseGuestData,
          user: { id: 'usr_parent', name: 'Jordan Parent', email: 'parent@studytree.example' },
          roles: ['learner', 'parent'] as Role[],
          initialLayout: 'compact' as const,
          learnLayout: 'compact' as const,
          analyticsAllowedByAccount: false,
          canAccessFamily: true,
          activeLearner: {
            mode: 'child',
            profileId: miaChild.id,
            child: miaChild,
          },
          familySettings: { childExitLock: 'password', allowSiblingSwitch: false },
          childProfiles: [],
        },
        form: null,
      },
    });
    expect(childCompact.body).toContain('aria-label="Child profile notice"');
    expect(childCompact.body).toContain('Start here');
    expect(childCompact.body).toContain('Stage 1: Early Childhood');
    expect(childCompact.body).not.toContain('Find your grade or level');
    expect(childCompact.body).not.toContain('href="/learn/math?stage=1"');
  });

  it('summarizes ChildProfilesSection across multiple ready lessons and wires GuestProgressClaimBanner to ready-lesson titles and storage sync', () => {
    const baseChild = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout' as const,
      avatarColor: 'sage' as const,
      ageBand: 'under_13' as const,
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };
    const secondChild = {
      id: 'chd_fedcba9876543210fedcba9876543210',
      nickname: 'Leo',
      avatarIcon: 'star' as const,
      avatarColor: 'sky' as const,
      ageBand: 'under_13' as const,
      createdAt: '2026-12-14T10:05:00.000Z',
      updatedAt: '2026-12-14T10:05:00.000Z',
    };

    const multiLessonFamily = render(ChildProfilesSection, {
      props: {
        childrenList: [
          {
            ...baseChild,
            lessonProgressById: {
              [SUBITIZING_LESSON_ID]: masteredSubitizingProgress,
            },
          },
          {
            ...secondChild,
            lessonProgressById: {
              [SUBITIZING_LESSON_ID]: masteredSubitizingProgress,
              'math-s1-01-subitizing-l2': {
                ...practicedSubitizingProgress,
                lessonId: 'math-s1-01-subitizing-l2',
              },
            },
          },
        ],
        maxChildren: 6,
        parentEmail: 'parent@studytree.example',
        busyAction: null,
        onBusyChange: () => {},
        onDeleteChild: () => {},
        createChildError: null,
        deleteChildError: null,
        createChildMessage: null,
        deleteChildMessage: null,
        readyLessonIds: [SUBITIZING_LESSON_ID, 'math-s1-01-subitizing-l2'],
      },
    });

    expect(multiLessonFamily.body).toContain('Mathematics progress');
    expect(multiLessonFamily.body).toContain('1 of 2 lessons completed');
    expect(multiLessonFamily.body).toContain('2 of 2 lessons completed');
    expect(multiLessonFamily.body).not.toMatch(/\b\d+\s*%/);
    expect(multiLessonFamily.body).not.toMatch(/\b\d+\s*\/\s*\d+\b/);

    expect(GUEST_CLAIM_BANNER_SOURCE).toContain('getReadyMathLessonById');
    expect(GUEST_CLAIM_BANNER_SOURCE).not.toContain('MATH_CURRICULUM_LESSONS');
    expect(GUEST_CLAIM_BANNER_SOURCE).toContain('GUEST_PROGRESS_STORAGE_KEY');
    expect(GUEST_CLAIM_BANNER_SOURCE).toContain("window.addEventListener('storage'");
    expect(GUEST_CLAIM_BANNER_SOURCE).toContain("window.removeEventListener('storage'");
  });
});
