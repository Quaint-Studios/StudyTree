import { readFileSync } from 'node:fs';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
import { MATH_COURSES } from '#lib/domain/curriculum/math-courses.ts';
import {
  loadMathCourseManifest,
  loadMathLessonDetail,
} from '#lib/domain/curriculum/math-manifests.ts';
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
import MathSubjectPage from './+page.svelte';
import { _createMathCourseLoad } from './[course]/+page.server.ts';
import MathCoursePage from './[course]/+page.svelte';
import { _createMathLessonLoad } from './[course]/[lesson]/+page.server.ts';
import MathLessonPage from './[course]/[lesson]/+page.svelte';
import { _createMathPracticeLoad } from './[course]/[lesson]/practice/+page.server.ts';
import MathPracticePage from './[course]/[lesson]/practice/+page.svelte';

const MATH_HUB_SOURCE = readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');
const MATH_CATALOG_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/MathCourseCatalog.svelte', import.meta.url),
  'utf8',
);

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

function makeEmptyCookies() {
  return {
    get: () => undefined,
  };
}

async function expectHttp404(fn: () => Promise<unknown>): Promise<void> {
  try {
    await fn();
    expect.unreachable('Expected SvelteKit 404 HttpError');
  } catch (err) {
    expect(isHttpError(err)).toBe(true);
    if (isHttpError(err)) {
      expect(err.status).toBe(404);
    }
  }
}

describe('4-level Mathematics dynamic route server 404 boundaries', () => {
  const courseLoad = _createMathCourseLoad();
  const lessonLoad = _createMathLessonLoad();
  const practiceLoad = _createMathPracticeLoad();

  it('returns 404 on unknown, reserved, and prototype-pollution course slugs', async () => {
    for (const badCourse of [
      'does-not-exist',
      'placement',
      'progress',
      '__proto__',
      'constructor',
      'prototype',
    ]) {
      await expectHttp404(() =>
        courseLoad({
          params: { course: badCourse },
          locals: { user: undefined },
          cookies: makeEmptyCookies(),
        }),
      );
    }
  });

  it('permanently redirects legacy /learn/math/subitizing/practice to featured lesson practice while returning 404 for unbuilt courses and unknown slugs', async () => {
    try {
      await lessonLoad({
        params: { course: 'subitizing', lesson: 'practice' },
        locals: { user: undefined },
        cookies: makeEmptyCookies(),
        url: new URL('https://studytree.org/learn/math/subitizing/practice?from=learn&ignored=1'),
      });
      expect.unreachable('Expected 308 redirect for legacy subitizing/practice route');
    } catch (err) {
      expect(isRedirect(err)).toBe(true);
      if (isRedirect(err)) {
        expect(err.status).toBe(308);
        expect(err.location).toBe(
          '/learn/math/subitizing/flash-and-five-frames/practice?from=learn',
        );
      }
    }

    await expectHttp404(() =>
      lessonLoad({
        params: { course: 'algebra-i', lesson: 'practice' },
        locals: { user: undefined },
        cookies: makeEmptyCookies(),
      }),
    );

    for (const badLesson of ['does-not-exist', '__proto__', 'constructor']) {
      await expectHttp404(() =>
        lessonLoad({
          params: { course: 'subitizing', lesson: badLesson },
          locals: { user: undefined },
          cookies: makeEmptyCookies(),
        }),
      );
    }
  });

  it('returns 404 for planned or unbuilt practice routes', async () => {
    await expectHttp404(() =>
      practiceLoad({
        params: { course: 'algebra-i', lesson: 'foo' },
      }),
    );
    await expectHttp404(() =>
      practiceLoad({
        params: { course: 'subitizing', lesson: 'scattered-vs-dice-patterns' },
      }),
    );
    await expectHttp404(() =>
      practiceLoad({
        params: { course: 'subitizing', lesson: 'practice' },
      }),
    );
  });

  it('loads synthesized planned course manifests cleanly on [course]', async () => {
    const result = await courseLoad({
      params: { course: 'algebra-i' },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(result.manifest.course.slug).toBe('algebra-i');
    expect(result.manifest.isSynthesized).toBe(true);
    expect(result.manifest.units).toHaveLength(5);
  });
});

describe('4-level Mathematics SSR contracts and bundle boundaries', () => {
  it('keeps /learn/math lightweight without importing per-course manifests and renders all 77 courses across 6 stages', () => {
    expect(MATH_HUB_SOURCE).not.toContain('math-manifests.ts');
    expect(MATH_HUB_SOURCE).not.toContain('manifests/subitizing.ts');
    expect(MATH_CATALOG_SOURCE).not.toContain('math-manifests.ts');
    expect(MATH_CATALOG_SOURCE).not.toContain('manifests/subitizing.ts');

    const { body } = render(MathSubjectPage, {
      props: {
        data: {
          ...guestPageData,
          lessonProgressById: {},
        },
      },
    });

    expect(body).toContain('All 6 stages (77)');
    expect(body).toContain('1 live | 76 planned');
    expect(body).toContain('id="stage-1"');
    expect(body).toContain('id="stage-6"');
    expect(body).toContain('Stage 1: Early Childhood');
    expect(body).toContain('Stage 4: High School');
    expect(body).toContain('Stage 5: Undergraduate');
    expect(body).toContain('Stage 6: Graduate &amp; Beyond');
    expect(body).toContain('Core courses');
    expect(body).toContain('Electives');
    expect(body).toContain('Calculus 1');
    expect(body).toContain('AP Calc BC');
    expect(body).toContain('PEMDAS');
    expect(body).toContain('href="/learn/math/subitizing"');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');
    expect(body).toContain('href="/learn/math/algebra-i"');
    expect(body).not.toContain('/learn/math/placement');
    expect(body).not.toContain('/learn/math/subitizing/practice');
    expect(body).not.toMatch(/Linear trunk|Branching pillars|Knowledge frontier/i);
    expect(MATH_COURSES).toHaveLength(77);
  });

  it('renders /learn/math/subitizing Course Hub with 4 units, Course JSON-LD, and ready actions', async () => {
    const manifest = await loadMathCourseManifest('subitizing');
    expect(manifest).not.toBeNull();
    if (!manifest) return;

    const { body, head } = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          manifest,
          lessonProgressById: {},
        },
      },
    });

    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing"\s*\/?>/,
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
    const courseNode = jsonLd['@graph'].find((node) => node['@type'] === 'Course');
    const breadcrumb = jsonLd['@graph'].find((node) => node['@type'] === 'BreadcrumbList');
    expect(courseNode?.['name']).toBe('Subitizing');
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(4);

    expect(body).toContain('Units &amp; lessons');
    expect(body).toContain('Unit 1');
    expect(body).toContain('Unit 4');
    expect(body).toContain('Flash &amp; Five-Frames (1 to 8)');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');
    expect(body).toContain('Where this course fits');
    expect(body).toContain('02. Counting &amp; Cardinality');
    expect(body).toContain('href="/learn/math/counting-cardinality"');
    expect(body).toContain('Start Lesson');

    const completed = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
          manifest,
          lessonProgressById: { [SUBITIZING_DEFAULT_SPEC.id]: masteredProgress },
        },
      },
    });
    expect(completed.body).toContain('Completed');
    expect(completed.body).toContain('Practice Again');

    const plannedManifest = await loadMathCourseManifest('algebra-i');
    expect(plannedManifest).not.toBeNull();
    if (plannedManifest) {
      const planned = render(MathCoursePage, {
        props: {
          data: {
            ...guestPageData,
            manifest: plannedManifest,
            lessonProgressById: {},
          },
        },
      });
      expect(planned.head).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/);
      expect(planned.head).not.toContain('application/ld+json');
    }
  });

  it('renders /learn/math/subitizing/flash-and-five-frames Lesson Overview with Pocket Guide, 4 FAQs, and 5-level Breadcrumb JSON-LD', async () => {
    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    const { body, head } = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          manifest: loaded.manifest,
          unit: loaded.unit,
          lesson: loaded.lesson,
          lessonProgress: null,
        },
      },
    });

    const escapedTitle = SUBITIZING_OVERVIEW_CONTENT.seoTitle.replaceAll('&', '&amp;');
    expect(head).toContain(`<title>${escapedTitle}</title>`);
    expect(SUBITIZING_OVERVIEW_CONTENT.seoTitle).not.toBe(loaded.manifest.seoTitle);
    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/flash-and-five-frames"\s*\/?>/,
    );
    expect(head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(head).toContain(`property="og:image" content="${OG_IMAGES.subitizing.url}"`);

    const jsonLdMatches = [
      ...head.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const jsonLd = JSON.parse(jsonLdMatches[0][1]) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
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
    expect(learningResource?.['name']).toBe('Flash & Five-Frames (1 to 8)');
    expect(learningResource?.['isAccessibleForFree']).toBe(true);
    expect(learningResource?.['license']).toBe(CC_BY_SA_4_URL);
    expect(learningResource?.['provider']).toEqual({ '@id': STUDY_TREE_ORG_ID });
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(5);
    expect((faqPage?.['mainEntity'] as unknown[] | undefined)?.length).toBe(4);

    expect(body).toContain('aria-label="Breadcrumb"');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('href="/learn/math"');
    expect(body).toContain('href="/learn/math/subitizing"');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');
    expect(body).toContain('Back to Subitizing');
    expect(body).toContain('In Review');
    expect(body).toContain(`href="${SUBITIZING_DEFAULT_SPEC.reviewUrl}"`);
    expect(body).toContain('rel="noopener"');
    expect(body).not.toContain('noreferrer');
    expect(body).toContain('What happens in the 8 rounds');
    expect(body).toContain('For parents and instructors');
    expect(body).toContain('Where this fits in Mathematics');
    expect(body).toContain('Common questions about subitizing');
    for (const faq of SUBITIZING_OVERVIEW_CONTENT.faqs) {
      expect(body).toContain(faq.question);
    }

    const completed = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner'] as Role[],
          manifest: loaded.manifest,
          unit: loaded.unit,
          lesson: loaded.lesson,
          lessonProgress: masteredProgress,
        },
      },
    });
    expect(completed.body).toContain('Completed');
    expect(completed.body).toContain('Practice Again');
    expect(completed.body).not.toContain('Start Lesson');
  });

  it('renders /learn/math/subitizing/flash-and-five-frames/practice with noindex, canonical lesson URL, zero JSON-LD, and distraction-free child mode', async () => {
    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    const { body, head } = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: loaded.lesson,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
        },
      },
    });

    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/flash-and-five-frames"\s*\/?>/,
    );
    expect(head).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/);
    expect(head).toContain(`property="og:image" content="${OG_IMAGES.subitizing.url}"`);
    expect(head).not.toContain('application/ld+json');
    expect(head).not.toContain('plausible.quaintstudios.com');

    expect(body).toContain('href="/learn"');
    expect(body).toContain('aria-label="Back to Learn"');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(body).toContain('aria-label="Lesson overview"');
    expect(body).not.toContain('In Review');
    expect(body).not.toContain(`href="${SUBITIZING_DEFAULT_SPEC.reviewUrl}"`);
    expect(body).toContain('Ready to see how many?');
    expect(body).toContain('Show Dots');
    expect(body).toContain(`1 of ${SUBITIZING_DEFAULT_SPEC.rounds.length}`);

    const miaChild: ChildProfileSummary = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };

    const childRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: loaded.lesson,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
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
    expect(childRender.body).toContain('Ready to see how many?');
    expect(childRender.body).not.toContain('Child profile notice');
    expect(childRender.body).not.toContain('plausible.quaintstudios.com');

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

    const frameRender = render(SubitizingLesson, {
      props: {
        isGuest: false,
        initialSeed: 7,
        spec: releasedFrameSpec,
      },
    });
    expect(frameRender.body).not.toContain('In Review');
    expect(frameRender.body).toContain('Five-frame display');
    expect(frameRender.body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
  });
});
