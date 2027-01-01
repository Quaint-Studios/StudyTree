import { readFileSync } from 'node:fs';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT,
  PARTS_SAME_WHOLE_OVERVIEW_CONTENT,
  SUBITIZING_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/catalog.ts';
import {
  MATH_COURSES,
  parseMathStageParam,
  type CurriculumCourseSummary,
} from '#lib/domain/curriculum/math-courses.ts';
import {
  isMathCourseIndexable,
  loadMathCourseManifest,
  loadMathLessonDetail,
  type CurriculumCourseManifest,
} from '#lib/domain/curriculum/math-manifests.ts';
import {
  buildTeachStimulus,
  generateStimulus,
  initSubitizing,
  loadSubitizingLessonSpec,
  SUBITIZING_DEFAULT_SPEC,
  updateSubitizing,
  type FiveFrameStimulus,
  type SubitizingLessonSpec,
  type SubitizingState,
  type TenFrameStimulus,
  type TwinFrameStimulus,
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
import type { TenantDb } from '#lib/server/db/tenant/router.ts';
import type { LessonProgressRow } from '#lib/server/db/tenant/schema.ts';
import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
import { buildSitemapXml } from '#lib/domain/seo/sitemap.ts';
import {
  CC_BY_SA_4_URL,
  ORGANIZATION_EMAIL,
  ORGANIZATION_SAME_AS,
  QUAINT_STUDIOS_URL,
  STUDY_TREE_ORG_ID,
} from '#lib/domain/seo/structured-data.ts';
import MathExpression from '#lib/components/atoms/MathExpression.svelte';
import SeoHead from '#lib/components/atoms/SeoHead.svelte';
import LessonHeader from '#lib/components/molecules/LessonHeader.svelte';
import TenFrameSvg from '#lib/components/molecules/TenFrameSvg.svelte';
import TwinFrameStage from '#lib/components/molecules/TwinFrameStage.svelte';
import MathCourseCatalog from '#lib/components/organisms/MathCourseCatalog.svelte';
import PracticeSessionChrome from '#lib/components/organisms/PracticeSessionChrome.svelte';
import PracticeShell from '#lib/components/organisms/PracticeShell.svelte';
import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';
import MathSubjectPage from './+page.svelte';
import { _createMathSubjectLoad } from './+page.server.ts';
import { _createMathCourseLoad, _renderCourseManifestMath } from './[course]/+page.server.ts';
import MathCoursePage from './[course]/+page.svelte';
import {
  _createMathLessonLoad,
  _renderLessonOverviewMath,
} from './[course]/[lesson]/+page.server.ts';
import MathLessonPage from './[course]/[lesson]/+page.svelte';
import {
  _createMathPracticeLoad,
  _hasCompletedPriorCourseLessons,
  _preRenderPracticeMathMap,
  _resolveNextReadyPracticeLesson,
  _resolvePracticeExitHref,
} from './[course]/[lesson]/practice/+page.server.ts';
import MathPracticePage from './[course]/[lesson]/practice/+page.svelte';

const MATH_HUB_SOURCE = readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');
const MATH_COURSE_PAGE_SOURCE = readFileSync(
  new URL('./[course]/+page.svelte', import.meta.url),
  'utf8',
);
const MATH_LESSON_PAGE_SOURCE = readFileSync(
  new URL('./[course]/[lesson]/+page.svelte', import.meta.url),
  'utf8',
);
const MATH_PRACTICE_PAGE_SOURCE = readFileSync(
  new URL('./[course]/[lesson]/practice/+page.svelte', import.meta.url),
  'utf8',
);
const MATH_CATALOG_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/MathCourseCatalog.svelte', import.meta.url),
  'utf8',
);
const PRACTICE_SESSION_CHROME_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/PracticeSessionChrome.svelte', import.meta.url),
  'utf8',
);
const PRACTICE_SHELL_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/PracticeShell.svelte', import.meta.url),
  'utf8',
);
const FRACTIONS_LESSON_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/FractionsLesson.svelte', import.meta.url),
  'utf8',
);
const FRACTION_EXPRESSION_SOURCE = readFileSync(
  new URL('../../../lib/components/atoms/FractionExpression.svelte', import.meta.url),
  'utf8',
);
const MATH_EXPRESSION_SOURCE = readFileSync(
  new URL('../../../lib/components/atoms/MathExpression.svelte', import.meta.url),
  'utf8',
);
const FRACTION_BAR_SVG_SOURCE = readFileSync(
  new URL('../../../lib/components/molecules/FractionBarSvg.svelte', import.meta.url),
  'utf8',
);
const FRACTION_CUT_PICKER_SOURCE = readFileSync(
  new URL('../../../lib/components/molecules/FractionCutPicker.svelte', import.meta.url),
  'utf8',
);
const FRACTION_NUMBER_LINE_SVG_SOURCE = readFileSync(
  new URL('../../../lib/components/molecules/FractionNumberLineSvg.svelte', import.meta.url),
  'utf8',
);
const SUBITIZING_LESSON_SOURCE = readFileSync(
  new URL('../../../lib/components/organisms/SubitizingLesson.svelte', import.meta.url),
  'utf8',
);
const TEN_FRAME_SVG_SOURCE = readFileSync(
  new URL('../../../lib/components/molecules/TenFrameSvg.svelte', import.meta.url),
  'utf8',
);
const TWIN_FRAME_STAGE_SOURCE = readFileSync(
  new URL('../../../lib/components/molecules/TwinFrameStage.svelte', import.meta.url),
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

  it('resolves practice exitHref from a strict ?from allowlist and fails closed to lessonHref on missing or hostile values', async () => {
    const lessonHref = '/learn/math/subitizing/flash-and-five-frames';
    const courseHref = '/learn/math/subitizing';

    expect(_resolvePracticeExitHref('learn', { lessonHref, courseHref })).toBe('/learn');
    expect(_resolvePracticeExitHref('math', { lessonHref, courseHref })).toBe('/learn/math');
    expect(_resolvePracticeExitHref('course', { lessonHref, courseHref })).toBe(courseHref);
    expect(_resolvePracticeExitHref('try', { lessonHref, courseHref })).toBe('/try?returned=1');
    expect(_resolvePracticeExitHref(null, { lessonHref, courseHref })).toBe(lessonHref);
    expect(_resolvePracticeExitHref(undefined, { lessonHref, courseHref })).toBe(lessonHref);

    for (const hostile of [
      '',
      'LEARN',
      'learn ',
      'TRY',
      'try ',
      '/try',
      'try?returned=1',
      'try/evil',
      'unknown',
      '//evil.example',
      'https://evil.example',
      '/admin',
      'javascript:alert(1)',
      '__proto__',
      'constructor',
      'prototype',
    ]) {
      expect(_resolvePracticeExitHref(hostile, { lessonHref, courseHref }), hostile).toBe(
        lessonHref,
      );
    }

    const withoutUrl = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
    });
    expect(withoutUrl.exitHref).toBe(lessonHref);

    const fromLearn = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames/practice?from=learn',
      ),
    });
    expect(fromLearn.exitHref).toBe('/learn');

    const fromMath = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames/practice?from=math',
      ),
    });
    expect(fromMath.exitHref).toBe('/learn/math');

    const fromCourse = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames/practice?from=course',
      ),
    });
    expect(fromCourse.exitHref).toBe(courseHref);

    const fromTry = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames/practice?from=try',
      ),
    });
    expect(fromTry.exitHref).toBe('/try?returned=1');

    for (const badFrom of [
      '//evil.example',
      'https://evil.example',
      '/admin',
      'unknown-origin',
      'TRY',
    ]) {
      const hostileResult = await practiceLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
        url: new URL(
          `https://studytree.org/learn/math/subitizing/flash-and-five-frames/practice?from=${encodeURIComponent(badFrom)}`,
        ),
      });
      expect(hostileResult.exitHref, badFrom).toBe(lessonHref);
    }
  });

  it('loads authored Open Syllabus course manifests cleanly on [course]', async () => {
    const algebraResult = await courseLoad({
      params: { course: 'algebra-i' },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(algebraResult.manifest.course.slug).toBe('algebra-i');
    expect(algebraResult.manifest.isSynthesized).toBe(false);
    expect(algebraResult.manifest.hasRichSyllabus).toBe(true);
    expect(algebraResult.manifest.units).toHaveLength(5);
    expect(algebraResult.renderedMath.excerptHtml.length).toBeGreaterThan(0);
    expect(Object.keys(algebraResult.renderedMath.unitDescriptionsHtml)).toHaveLength(5);
    expect(algebraResult.renderedMath.seoFaqs).toHaveLength(
      algebraResult.manifest.faqs?.length ?? 0,
    );

    const repTheoryResult = await courseLoad({
      params: { course: 'representation-theory' },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(repTheoryResult.manifest.course.slug).toBe('representation-theory');
    expect(repTheoryResult.manifest.isSynthesized).toBe(false);
    expect(repTheoryResult.manifest.hasRichSyllabus).toBe(true);
    expect(repTheoryResult.manifest.units).toHaveLength(6);
    expect(repTheoryResult.renderedMath.excerptHtml.length).toBeGreaterThan(0);
    expect(Object.keys(repTheoryResult.renderedMath.unitDescriptionsHtml)).toHaveLength(6);
  });
});

describe('4-level Mathematics SSR contracts and bundle boundaries', () => {
  it('keeps /learn/math lightweight without eagerly importing per-course manifests and renders all 77 courses across 6 stages with indexable-only ItemList URLs', () => {
    expect(MATH_HUB_SOURCE).not.toContain('manifests/subitizing.ts');
    expect(MATH_HUB_SOURCE).not.toContain('syllabi/stage-');
    expect(MATH_HUB_SOURCE).not.toContain('loadMathCourseManifest');
    expect(MATH_CATALOG_SOURCE).not.toContain('math-manifests.ts');
    expect(MATH_CATALOG_SOURCE).not.toContain('manifests/subitizing.ts');

    const { body, head } = render(MathSubjectPage, {
      props: {
        data: {
          ...guestPageData,
          lessonProgressById: {},
        },
      },
    });

    const jsonLdMatches = [
      ...head.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const jsonLd = JSON.parse(jsonLdMatches[0][1]) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    const collection = jsonLd['@graph'].find((node) => node['@type'] === 'CollectionPage');
    const itemList = collection?.['mainEntity'] as
      | {
          itemListElement?: Array<{ name?: string; url?: string }>;
        }
      | undefined;
    const listItems = itemList?.itemListElement ?? [];
    expect(listItems).toHaveLength(MATH_COURSES.length);

    const subitizingItem = listItems.find((item) => item.name === 'Subitizing');
    const algebraItem = listItems.find((item) => item.name === 'Algebra I');
    const repTheoryItem = listItems.find((item) => item.name === 'Representation Theory');
    expect(subitizingItem?.url).toBe('https://studytree.org/learn/math/subitizing');
    expect(algebraItem?.url).toBe('https://studytree.org/learn/math/algebra-i');
    expect(repTheoryItem?.url).toBe('https://studytree.org/learn/math/representation-theory');

    const expectedIndexableCount = MATH_COURSES.filter((course) =>
      isMathCourseIndexable(course.slug),
    ).length;
    expect(expectedIndexableCount).toBe(MATH_COURSES.length);
    const itemsWithUrl = listItems.filter((item) => typeof item.url === 'string');
    expect(itemsWithUrl).toHaveLength(expectedIndexableCount);
    for (const item of itemsWithUrl) {
      const slug = item.url?.split('/learn/math/')[1] ?? '';
      expect(isMathCourseIndexable(slug)).toBe(true);
    }

    expect(body).toContain('structured open math courses');
    expect(body).not.toContain('planned courses');
    expect(body).toContain('Math Courses in Order');
    for (let stageNumber = 1; stageNumber <= 6; stageNumber += 1) {
      expect(body).toContain(`href="/learn/math?stage=${stageNumber}"`);
    }
    expect(body).toContain('Mathematics curriculum questions');
    expect(body).toContain('All 6 stages (77)');
    expect(body).toContain('3 live | 74 planned');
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

  it('SSR-filters /learn/math?stage=4 without flashing other stages, fails closed on hostile ?stage=, and keeps canonical URL query-free', async () => {
    const mathLoad = _createMathSubjectLoad();

    const stage4Data = await mathLoad({
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
      url: new URL('https://studytree.org/learn/math?stage=4'),
    });
    expect(stage4Data.initialStageFilter).toBe(4);

    const stage4Render = render(MathSubjectPage, {
      props: {
        data: {
          ...guestPageData,
          ...stage4Data,
        },
      },
    });

    expect(stage4Render.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math"\s*\/?>/,
    );
    expect(stage4Render.head).not.toContain('?stage=');
    expect(stage4Render.body).toContain('id="stage-4"');
    expect(stage4Render.body).toContain('Stage 4: High School');
    expect(stage4Render.body).toContain('Showing 10 of 77');
    expect(stage4Render.body).not.toContain('id="stage-1"');
    expect(stage4Render.body).not.toContain('id="stage-2"');
    expect(stage4Render.body).not.toContain('id="stage-3"');
    expect(stage4Render.body).not.toContain('id="stage-5"');
    expect(stage4Render.body).not.toContain('id="stage-6"');

    const hostileData = await mathLoad({
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
      url: new URL('https://studytree.org/learn/math?stage=__proto__'),
    });
    expect(hostileData.initialStageFilter).toBe('all');
    expect(parseMathStageParam('01')).toBe('all');

    const hostileRender = render(MathSubjectPage, {
      props: {
        data: {
          ...guestPageData,
          ...hostileData,
        },
      },
    });

    expect(hostileRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math"\s*\/?>/,
    );
    expect(hostileRender.head).not.toContain('?stage=');
    for (const stageNum of [1, 2, 3, 4, 5, 6]) {
      expect(hostileRender.body).toContain(`id="stage-${stageNum}"`);
    }
    expect(hostileRender.body).toContain('3 live | 74 planned');
  });

  it('renders /learn/math/subitizing Course Hub with 4 units, guide sections, Course + FAQPage JSON-LD, and ready actions', async () => {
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
    const faqNode = jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage');
    expect(courseNode?.['@id']).toBe('https://studytree.org/learn/math/subitizing#course');
    expect(courseNode?.['name']).toBe('Subitizing');
    expect(courseNode?.['typicalAgeRange']).toBe('2-6');
    expect(courseNode?.['offers']).toEqual({
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'USD',
      category: 'Free',
    });
    expect(courseNode?.['hasCourseInstance']).toEqual([
      {
        '@type': 'CourseInstance',
        courseMode: 'online',
        courseWorkload: 'PT15M',
      },
    ]);
    const hasPart = (courseNode?.['hasPart'] as Array<{ name?: string; url?: string }>) ?? [];
    const partsWithUrl = hasPart.filter((part) => typeof part.url === 'string');
    expect(manifest.readyLessonCount).toBe(4);
    expect(manifest.units[3]?.status).toBe('ready');
    expect(partsWithUrl).toHaveLength(4);
    expect(partsWithUrl.map((part) => part.url)).toEqual([
      'https://studytree.org/learn/math/subitizing/flash-and-five-frames',
      'https://studytree.org/learn/math/subitizing/seeing-five-as-parts',
      'https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame',
      'https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole',
    ]);
    expect((breadcrumb?.['itemListElement'] as unknown[] | undefined)?.length).toBe(4);
    expect(manifest.faqs).toHaveLength(4);
    expect((faqNode?.['mainEntity'] as unknown[] | undefined)?.length).toBe(
      manifest.faqs?.length ?? 0,
    );

    const escapeSvelteText = (value: string): string =>
      value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

    expect(body).toContain('Units &amp; lessons');
    expect(body).toContain('Unit 1');
    expect(body).toContain('Unit 4');
    expect(body).toContain('Flash &amp; Five-Frames (2 to 8)');
    expect(body).toContain('Parts That Make the Same Whole');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');
    expect(body).toContain('href="/learn/math/subitizing/parts-that-make-the-same-whole"');
    expect(body).toContain('href="/learn/math/subitizing/parts-that-make-the-same-whole/practice"');
    expect(body).toContain('What you will be able to do');
    expect(body).toContain('Common misconceptions to watch for');
    expect(body).toContain('Where this course fits');
    expect(body).toContain('Common questions');
    expect(body).toContain('02. Counting &amp; Cardinality');
    expect(body).toContain('href="/learn/math/counting-cardinality"');
    expect(body).toContain('Start Lesson');
    expect(body).toContain('Back to Mathematics');
    expect(body).toContain('aria-label="Course navigation (top)"');
    expect(body).toContain('aria-label="Course navigation"');
    expect(body).not.toContain('Open syllabus preview');
    expect(body).not.toContain('Open course guide.');
    expect(body).not.toContain('Try StudyTree or help shape this course');
    expect(body).not.toContain('Try live practice (Subitizing)');
    expect(MATH_COURSE_PAGE_SOURCE).not.toContain("course.slug === 'subitizing'");

    for (const milestone of manifest.milestones ?? []) {
      expect(body).toContain(escapeSvelteText(milestone));
    }
    for (const misconception of manifest.misconceptions ?? []) {
      expect(body).toContain(escapeSvelteText(misconception.title));
    }
    for (const faq of manifest.faqs ?? []) {
      expect(body).toContain(escapeSvelteText(faq.question));
    }

    const actionsBlock = /<div class="guide-hero__actions\b[^"]*">([\s\S]*?)<\/div>/.exec(body);
    expect(actionsBlock).not.toBeNull();
    const heroLinks = [...(actionsBlock?.[1].matchAll(/<a\b[^>]*href="([^"]+)"/g) ?? [])];
    expect(heroLinks.map((match) => match[1])).toEqual([
      '/learn/math/subitizing/flash-and-five-frames/practice',
      '/learn/math',
    ]);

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

    const syntheticStubManifest: CurriculumCourseManifest = {
      ...manifest,
      isSynthesized: true,
      hasRichSyllabus: false,
      readyLessonCount: 0,
      totalLessonCount: 0,
      units: [
        {
          id: 'synthetic-stub-u1',
          unitNumber: 1,
          label: 'Unit 1',
          title: 'Unit 1',
          description: 'Coming soon.',
          status: 'upcoming',
          lessons: [],
        },
      ],
      milestones: undefined,
      misconceptions: undefined,
      faqs: undefined,
    };
    const syntheticStub = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          manifest: syntheticStubManifest,
          lessonProgressById: {},
        },
      },
    });
    expect(syntheticStub.head).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/);
    expect(syntheticStub.head).not.toContain('application/ld+json');
    expect(syntheticStub.body).not.toContain('What you will be able to do');
    expect(syntheticStub.body).not.toContain('Common misconceptions to watch for');
    expect(syntheticStub.body).not.toContain('Common questions');
  });

  it('renders authored Open Syllabus course pages across Stages 1, 4, and 6 with LearningResource syllabus JSON-LD, FAQPage, syllabus cards, minimal CTA, and SequencePager', async () => {
    const sampleSlugs = ['counting-cardinality', 'algebra-i', 'representation-theory'] as const;

    for (const slug of sampleSlugs) {
      const manifest = await loadMathCourseManifest(slug);
      expect(manifest, slug).not.toBeNull();
      if (!manifest) continue;

      expect(manifest.isSynthesized, slug).toBe(false);
      expect(manifest.hasRichSyllabus, slug).toBe(true);
      expect(manifest.readyLessonCount, slug).toBe(0);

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
        new RegExp(
          `<link\\s+rel="canonical"\\s+href="https://studytree\\.org/learn/math/${slug}"\\s*/?>`,
        ),
      );
      expect(head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);

      const jsonLdMatches = [
        ...head.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
      ];
      expect(jsonLdMatches, slug).toHaveLength(1);
      const rawJsonLd = jsonLdMatches[0][1];
      expect(rawJsonLd, slug).not.toContain('CourseInstance');

      const jsonLd = JSON.parse(rawJsonLd) as {
        '@context': string;
        '@graph': Record<string, unknown>[];
      };
      const types = jsonLd['@graph'].map((node) => node['@type']);
      expect(types, slug).toContain('LearningResource');
      expect(types, slug).toContain('FAQPage');
      expect(types, slug).not.toContain('Course');

      const syllabusNode = jsonLd['@graph'].find((node) => node['@type'] === 'LearningResource');
      expect(syllabusNode?.['@id'], slug).toBe(`https://studytree.org/learn/math/${slug}#syllabus`);
      expect(syllabusNode?.['learningResourceType'], slug).toBe('syllabus');
      expect(syllabusNode?.['interactivityType'], slug).toBe('expositive');

      if (slug === 'counting-cardinality') {
        expect(syllabusNode?.['competencyRequired']).toEqual(['Subitizing']);
      }

      const faqNode = jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage');
      expect((faqNode?.['mainEntity'] as unknown[] | undefined)?.length, slug).toBe(
        manifest.faqs?.length ?? 0,
      );

      expect(body, slug).toContain('Planned');
      expect(body, slug).toContain(
        'Open course guide. Interactive practice lessons for this course are being authored.',
      );
      expect(body, slug).not.toContain('Open syllabus preview');
      expect(body, slug).toContain('What you will be able to do');
      expect(body, slug).toContain('Common misconceptions to watch for');
      expect(body, slug).toContain('Where this course fits');
      expect(body, slug).toContain('Common questions');
      expect(body, slug).toContain('Try StudyTree or help shape this course');
      expect(body, slug).toContain('Try live practice (Subitizing)');
      expect(body, slug).toContain(
        'href="/learn/math/subitizing/flash-and-five-frames/practice?from=learn"',
      );
      expect(body, slug).toContain('Review or co-author on GitHub');
      expect(body, slug).toContain(
        'href="https://github.com/Quaint-Studios/StudyTree/tree/main/curriculum"',
      );
      expect(body, slug).toContain('target="_blank"');
      expect(body, slug).toContain('rel="noopener noreferrer"');
      expect(body, slug).toContain('Back to Mathematics');
      expect(body, slug).toContain('aria-label="Course navigation (top)"');
      expect(body, slug).toContain('aria-label="Course navigation"');
      expect(body, slug).not.toContain('Coming soon.');
      expect(body, slug).not.toContain('Start Lesson');
      expect(body, slug).not.toContain('Practice Again');

      const faqHeadingIdx = body.indexOf('id="syllabus-faq-heading"');
      const ctaHeadingIdx = body.indexOf('id="syllabus-cta-heading"');
      const bottomPagerIdx = body.indexOf('aria-label="Course navigation"');
      expect(faqHeadingIdx, slug).toBeGreaterThan(-1);
      expect(ctaHeadingIdx, slug).toBeGreaterThan(faqHeadingIdx);
      expect(bottomPagerIdx, slug).toBeGreaterThan(ctaHeadingIdx);

      const escapeSvelteText = (value: string): string =>
        value.replaceAll('&', '&amp;').replaceAll('<', '&lt;');

      for (const unit of manifest.units) {
        expect(body, `${slug} unit ${unit.unitNumber}`).toContain(escapeSvelteText(unit.title));
      }
      for (const milestone of manifest.milestones ?? []) {
        expect(body, `${slug} milestone`).toContain(escapeSvelteText(milestone));
      }
      for (const misconception of manifest.misconceptions ?? []) {
        expect(body, `${slug} misconception`).toContain(escapeSvelteText(misconception.title));
      }
      for (const faq of manifest.faqs ?? []) {
        expect(body, `${slug} faq`).toContain(escapeSvelteText(faq.question));
      }

      const actionsBlock = /<div class="guide-hero__actions\b[^"]*">([\s\S]*?)<\/div>/.exec(body);
      expect(actionsBlock, slug).not.toBeNull();
      const heroLinks = [...(actionsBlock?.[1].matchAll(/<a\b[^>]*href="([^"]+)"/g) ?? [])];
      expect(heroLinks, slug).toHaveLength(1);
      expect(heroLinks[0]?.[1], slug).toBe('/learn/math');
    }
  });

  it('pre-renders inline KaTeX HTML+MathML across course guide prose while emitting plain-text FAQ JSON-LD with zero raw LaTeX', async () => {
    expect(MATH_COURSE_PAGE_SOURCE).not.toContain('katex');
    expect(MATH_COURSE_PAGE_SOURCE).not.toContain('math-renderer');

    const baseManifest = await loadMathCourseManifest('representation-theory');
    expect(baseManifest).not.toBeNull();
    if (!baseManifest) return;

    const mathFixtureManifest: CurriculumCourseManifest = {
      ...baseManifest,
      excerpt:
        'Explore superposition $|+\\rangle = (|0\\rangle + |1\\rangle)/\\sqrt{2}$ on qubits.',
      units: [
        {
          ...baseManifest.units[0]!,
          description: 'Verify pure bipartite states satisfy $S(\\rho_{AB}) = 0$.',
        },
        ...baseManifest.units.slice(1),
      ],
      milestones: [
        'Prepare $|+\\rangle = (|0\\rangle + |1\\rangle)/\\sqrt{2}$ and compute $S(\\rho_{AB}) = 0$.',
      ],
      misconceptions: [
        {
          title: 'Treating pure joint states as unentangled',
          explanation:
            'A pure entangled pair still has $S(\\rho_{AB}) = 0$ even when subsystem entropy is positive.',
        },
      ],
      faqs: [
        {
          question: 'How does entanglement show up in joint entropy?',
          answer:
            'For $|+\\rangle = (|0\\rangle + |1\\rangle)/\\sqrt{2}$ and a pure entangled pair, $S(\\rho_{AB}) = 0$ while reduced states are mixed.',
        },
      ],
    };

    const renderedMath = _renderCourseManifestMath(mathFixtureManifest);
    const { body, head } = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          manifest: mathFixtureManifest,
          renderedMath,
          lessonProgressById: {},
        },
      },
    });

    expect(body).toContain('<span class="katex">');
    expect(body).toContain('<math');
    expect(body.match(/<span class="katex">/g)?.length ?? 0).toBeGreaterThanOrEqual(6);
    expect(body.match(/<math\b/g)?.length ?? 0).toBeGreaterThanOrEqual(6);

    const jsonLdMatches = [
      ...head.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const rawJsonLd = jsonLdMatches[0][1];
    expect(rawJsonLd).not.toContain('$');
    expect(rawJsonLd).not.toContain('\\');

    const jsonLd = JSON.parse(rawJsonLd) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    const faqNode = jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage') as
      | {
          mainEntity?: Array<{
            acceptedAnswer?: { text?: string };
          }>;
        }
      | undefined;
    const faqAnswerText = faqNode?.mainEntity?.[0]?.acceptedAnswer?.text ?? '';
    expect(faqAnswerText).toContain('|+> = (|0> + |1>)/sqrt(2)');
    expect(faqAnswerText).toContain('S(rho_AB) = 0');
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
    expect(learningResource?.['@id']).toBe(
      'https://studytree.org/learn/math/subitizing/flash-and-five-frames#learning-resource',
    );
    expect(learningResource?.['isPartOf']).toEqual({
      '@id': 'https://studytree.org/learn/math/subitizing#course',
    });
    expect(learningResource?.['timeRequired']).toBe('PT5M');
    expect(learningResource?.['typicalAgeRange']).toBe('2-6');
    expect(learningResource?.['name']).toBe('Flash & Five-Frames (2 to 8)');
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
    expect(body).toContain('What happens in the 9 rounds');
    expect(body).toContain('For parents and instructors');
    expect(body).toContain('Where this fits in Mathematics');
    expect(body).toContain('Common questions about subitizing');
    const courseFaqQuestions = new Set((loaded.manifest.faqs ?? []).map((faq) => faq.question));
    expect(courseFaqQuestions.size).toBe(4);
    for (const faq of SUBITIZING_OVERVIEW_CONTENT.faqs) {
      expect(body).toContain(faq.question);
      expect(courseFaqQuestions.has(faq.question)).toBe(false);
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

  it('renders /learn/math/subitizing/flash-and-five-frames/practice with noindex, self-canonical URL, zero JSON-LD, and distraction-free child mode', async () => {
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
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
          exitHref: '/learn/math/subitizing/flash-and-five-frames',
        },
      },
    });

    expect(head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/flash-and-five-frames\/practice"\s*\/?>/,
    );
    expect(head).not.toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/flash-and-five-frames"\s*\/?>/,
    );
    expect(head).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/);
    expect(head).toContain(`property="og:image" content="${OG_IMAGES.subitizing.url}"`);
    expect(head).not.toContain('application/ld+json');
    expect(head).not.toContain('plausible.quaintstudios.com');

    const guardedNoindexHead = render(SeoHead, {
      props: {
        title: 'Practice Test | StudyTree',
        description: 'Noindex canonical guard test.',
        path: '/learn/math/subitizing/flash-and-five-frames/practice',
        canonicalPath: '/learn/math/subitizing/flash-and-five-frames',
        robots: 'noindex, follow',
      },
    }).head;
    expect(guardedNoindexHead).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/flash-and-five-frames\/practice"\s*\/?>/,
    );

    expect(body).not.toContain('href="/learn"');
    expect(body).not.toContain('href="/try"');
    expect(body).not.toContain('Parent Guide');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(body).toContain('aria-label="Lesson overview"');
    expect(body).not.toContain('In Review');
    expect(body).not.toContain(`href="${SUBITIZING_DEFAULT_SPEC.reviewUrl}"`);
    expect(body).toContain('data-example-pill="true"');
    expect(body).toContain('Skip Example');
    expect(body).toContain('First, 3 green counters.');
    expect(body).toContain('Show Next');
    expect(body).toContain(`1 of ${SUBITIZING_DEFAULT_SPEC.rounds.length}`);

    const fromLearnRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: loaded.lesson,
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
          exitHref: '/learn',
        },
      },
    });
    expect(fromLearnRender.body).toContain('href="/learn"');
    expect(fromLearnRender.body).toContain('aria-label="Back to Learn"');
    expect(fromLearnRender.body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(fromLearnRender.body).toContain('aria-label="Lesson overview"');

    const fromCourseRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: loaded.lesson,
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
          exitHref: '/learn/math/subitizing',
        },
      },
    });
    expect(fromCourseRender.body).toContain('href="/learn/math/subitizing"');
    expect(fromCourseRender.body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');

    const fromTryRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: loaded.lesson,
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
          exitHref: '/try?returned=1',
        },
      },
    });
    expect(fromTryRender.body).toContain('href="/try?returned=1"');
    expect(fromTryRender.body).toContain('aria-label="Back to Parent Guide"');
    expect(fromTryRender.body).toContain('Parent Guide');
    expect(fromTryRender.body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');
    expect(fromTryRender.body).toContain('aria-label="Lesson overview"');

    const headerTryRender = render(LessonHeader, {
      props: {
        title: 'Subitizing',
        meta: 'Ages 2-6',
        current: 1,
        total: 8,
        steadyMode: false,
        exitHref: '/try?returned=1',
        overviewHref: '/learn/math/subitizing/flash-and-five-frames',
      },
    });
    expect(headerTryRender.body).toContain('href="/try?returned=1"');
    expect(headerTryRender.body).toContain('aria-label="Back to Parent Guide"');
    expect(headerTryRender.body).toContain('Parent Guide');

    const headerHostileRender = render(LessonHeader, {
      props: {
        title: 'Subitizing',
        meta: 'Ages 2-6',
        current: 1,
        total: 8,
        steadyMode: false,
        exitHref: '//evil.example/try?returned=1',
      },
    });
    expect(headerHostileRender.body).toContain('href="/learn"');
    expect(headerHostileRender.body).not.toContain('evil.example');
    expect(headerHostileRender.body).not.toContain('Parent Guide');

    const lessonTryRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialSeed: 7,
        exitHref: '/try?returned=1',
      },
    });
    expect(lessonTryRender.body).toContain('href="/try?returned=1"');
    expect(lessonTryRender.body).toContain('aria-label="Back to Parent Guide"');
    expect(lessonTryRender.body).toContain('Parent Guide');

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
          fractionsSpec: null,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
          exitHref: '/learn/math/subitizing/flash-and-five-frames',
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
    expect(childRender.body).toContain('data-example-pill="true"');
    expect(childRender.body).toContain('Skip Example');
    expect(childRender.body).toContain('Show Next');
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

  it('renders top and bottom SequencePager navigation on course hubs and multi-lesson overviews without live status labels', async () => {
    const countingManifest = await loadMathCourseManifest('counting-cardinality');
    expect(countingManifest).not.toBeNull();
    if (!countingManifest) return;

    const courseRender = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          manifest: countingManifest,
          lessonProgressById: {},
        },
      },
    });
    expect(courseRender.body).toContain('aria-label="Course navigation (top)"');
    expect(courseRender.body).toContain('aria-label="Course navigation"');
    expect(courseRender.body).toContain('Previous course');
    expect(courseRender.body).toContain('01. Subitizing');
    expect(courseRender.body).toContain('Next course');
    expect(courseRender.body).toContain('03. Pattern Recognition');
    expect(courseRender.body).not.toContain('Stage 1 &middot; Live');

    const boundaryManifest = await loadMathCourseManifest('comparative-measurement');
    expect(boundaryManifest).not.toBeNull();
    if (!boundaryManifest) return;

    const boundaryRender = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          manifest: boundaryManifest,
          lessonProgressById: {},
        },
      },
    });
    expect(boundaryRender.body).toContain('Enters Stage 2');
    expect(boundaryRender.body).toContain('07. Number Sense &amp; Place Value');

    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    const liveOverviewRender = render(MathLessonPage, {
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
    expect(liveOverviewRender.body).toContain('aria-label="Lesson navigation (top)"');
    expect(liveOverviewRender.body).toContain('Seeing 5 as Parts');
    expect(liveOverviewRender.body).toContain('href="/learn/math/subitizing/seeing-five-as-parts"');

    const singleLessonManifest = {
      ...loaded.manifest,
      readyLessonCount: 1,
      units: [
        {
          ...loaded.unit,
          lessons: [loaded.lesson],
        },
      ],
    };
    const singleLessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          manifest: singleLessonManifest,
          unit: singleLessonManifest.units[0]!,
          lesson: loaded.lesson,
          lessonProgress: null,
        },
      },
    });
    expect(singleLessonRender.body).not.toContain('aria-label="Lesson navigation (top)"');

    const secondLesson = {
      ...loaded.lesson,
      id: 'math-s1-01-subitizing-l2',
      progressLessonId: 'math-s1-01-subitizing-l2',
      slug: 'dice-and-split-patterns',
      lessonNumber: 2,
      title: 'Dice & Split Dot Patterns',
      overviewHref: '/learn/math/subitizing/dice-and-split-patterns',
    };
    const multiLessonManifest = {
      ...loaded.manifest,
      readyLessonCount: 2,
      units: [
        {
          ...loaded.unit,
          lessons: [loaded.lesson, secondLesson],
        },
      ],
    };

    const multiLessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          manifest: multiLessonManifest,
          unit: multiLessonManifest.units[0]!,
          lesson: loaded.lesson,
          lessonProgress: null,
        },
      },
    });
    expect(multiLessonRender.body).toContain('aria-label="Lesson navigation (top)"');
    expect(multiLessonRender.body).toContain('aria-label="Lesson navigation"');
    expect(multiLessonRender.body).toContain('Next lesson');
    expect(multiLessonRender.body).toContain('Dice &amp; Split Dot Patterns');
    expect(multiLessonRender.body).not.toContain('Unit 1 &middot; Live');
  });

  it('renders MathCourseCatalog multi-lesson progress rollups without course-ID fallback and supports Stage 4-6 ready grid cards', () => {
    const subitizingCourse = MATH_COURSES.find((course) => course.slug === 'subitizing');
    const linearAlgebraCourse = MATH_COURSES.find((course) => course.slug === 'linear-algebra');
    const discreteElectiveCourse = MATH_COURSES.find(
      (course) => course.stageNumber === 4 && course.group === 'Electives',
    );
    expect(subitizingCourse).toBeDefined();
    expect(linearAlgebraCourse).toBeDefined();
    expect(discreteElectiveCourse).toBeDefined();
    if (!subitizingCourse || !linearAlgebraCourse || !discreteElectiveCourse) return;

    const multiLessonCourses: readonly CurriculumCourseSummary[] = [
      {
        ...subitizingCourse,
        readyLessonIds: ['math-s1-01-subitizing', 'math-s1-01-subitizing-l2'],
      },
      {
        ...discreteElectiveCourse,
        status: 'ready',
        featuredLessonSlug: 'sets-and-logic',
        readyLessonIds: ['math-s4-elective-l1'],
      },
      {
        ...linearAlgebraCourse,
        status: 'ready',
        featuredLessonSlug: 'vectors-and-spans',
        readyLessonIds: ['math-s5-la-l1', 'math-s5-la-l2'],
      },
    ];

    const completedEntry = (lessonId: string): LessonProgressSummary => ({
      ...masteredProgress,
      lessonId,
      status: 'completed',
      bestTier: 'growing',
      lastTier: 'growing',
    });
    const masteredEntry = (lessonId: string): LessonProgressSummary => ({
      ...masteredProgress,
      lessonId,
      status: 'mastered',
    });

    const courseIdOnlyRender = render(MathCourseCatalog, {
      props: {
        courses: multiLessonCourses,
        progressByLessonId: {
          [subitizingCourse.id]: masteredEntry(subitizingCourse.id),
          [linearAlgebraCourse.id]: masteredEntry(linearAlgebraCourse.id),
        },
      },
    });
    expect(courseIdOnlyRender.body).not.toContain('1 of 2 completed');
    expect(courseIdOnlyRender.body).not.toMatch(/>\s*Completed\s*</);
    expect(courseIdOnlyRender.body).not.toMatch(/>\s*Practiced\s*</);
    expect(courseIdOnlyRender.body).toContain('Start Lesson');
    expect(courseIdOnlyRender.body).toContain(
      `href="/learn/math/${linearAlgebraCourse.slug}/vectors-and-spans/practice"`,
    );
    expect(courseIdOnlyRender.body).toContain(
      `href="/learn/math/${discreteElectiveCourse.slug}/sets-and-logic/practice"`,
    );
    expect(courseIdOnlyRender.body).toContain('area-card--ready');
    expect(courseIdOnlyRender.body).not.toMatch(/>\s*Planned\s*</);

    const partialRender = render(MathCourseCatalog, {
      props: {
        courses: multiLessonCourses,
        progressByLessonId: {
          'math-s1-01-subitizing': masteredEntry('math-s1-01-subitizing'),
          'math-s4-elective-l1': completedEntry('math-s4-elective-l1'),
          'math-s5-la-l1': completedEntry('math-s5-la-l1'),
        },
      },
    });
    expect(partialRender.body).toContain('1 of 2 completed');
    expect(partialRender.body).toContain('Practiced');
    expect(partialRender.body).toContain('Practice Again');
    expect(partialRender.body).not.toContain('course-row--done');
    expect(partialRender.body).not.toContain('area-card--done');

    const masteredRender = render(MathCourseCatalog, {
      props: {
        courses: multiLessonCourses,
        progressByLessonId: {
          'math-s1-01-subitizing': masteredEntry('math-s1-01-subitizing'),
          'math-s1-01-subitizing-l2': masteredEntry('math-s1-01-subitizing-l2'),
          'math-s4-elective-l1': masteredEntry('math-s4-elective-l1'),
          'math-s5-la-l1': masteredEntry('math-s5-la-l1'),
          'math-s5-la-l2': masteredEntry('math-s5-la-l2'),
        },
      },
    });
    expect(masteredRender.body).toContain('Completed');
    expect(masteredRender.body).toContain('course-row--done');
    expect(masteredRender.body).toContain('area-card--done');
    expect(masteredRender.body).not.toContain('1 of 2 completed');
  });

  it('loads lessonSpec and nextLesson cleanly on practice routes and fails closed when specs or successors are unavailable', async () => {
    const practiceLoad = _createMathPracticeLoad();

    const liveResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
    });
    expect(liveResult.lessonSpec).not.toBeNull();
    expect(liveResult.lessonSpec?.id).toBe(SUBITIZING_DEFAULT_SPEC.id);
    expect(liveResult.lessonSpec?.rounds).toHaveLength(SUBITIZING_DEFAULT_SPEC.rounds.length);
    expect(liveResult.nextLesson).toEqual({
      title: 'Seeing 5 as Parts',
      href: '/learn/math/subitizing/seeing-five-as-parts/practice',
    });

    const liveFromLearnResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/flash-and-five-frames/practice?from=learn',
      ),
    });
    expect(liveFromLearnResult.nextLesson).toEqual({
      title: 'Seeing 5 as Parts',
      href: '/learn/math/subitizing/seeing-five-as-parts/practice?from=learn',
    });

    const u2l1PracticeResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'seeing-five-as-parts' },
    });
    expect(u2l1PracticeResult.lessonSpec).not.toBeNull();
    expect(u2l1PracticeResult.lessonSpec?.id).toBe('math-s1-01-u2-seeing-five-as-parts');
    expect(u2l1PracticeResult.lessonSpec?.rounds).toHaveLength(8);
    expect(u2l1PracticeResult.nextLesson).toEqual({
      title: 'Building 6 to 10 on a Ten-Frame',
      href: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
    });

    const u2l1FromLearnResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'seeing-five-as-parts' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/seeing-five-as-parts/practice?from=learn',
      ),
    });
    expect(u2l1FromLearnResult.nextLesson).toEqual({
      title: 'Building 6 to 10 on a Ten-Frame',
      href: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice?from=learn',
    });

    const u2l2PracticeResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'building-six-to-ten-ten-frame' },
    });
    expect(u2l2PracticeResult.lessonSpec).not.toBeNull();
    expect(u2l2PracticeResult.lessonSpec?.id).toBe('math-s1-01-u2-building-six-to-ten-ten-frame');
    expect(u2l2PracticeResult.lessonSpec?.rounds).toHaveLength(8);
    expect(u2l2PracticeResult.nextLesson).toEqual({
      title: 'Parts That Make the Same Whole',
      href: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
    });

    const u2l2FromLearnResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'building-six-to-ten-ten-frame' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame/practice?from=learn',
      ),
    });
    expect(u2l2FromLearnResult.nextLesson).toEqual({
      title: 'Parts That Make the Same Whole',
      href: '/learn/math/subitizing/parts-that-make-the-same-whole/practice?from=learn',
    });

    const u4l1PracticeResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'parts-that-make-the-same-whole' },
    });
    expect(u4l1PracticeResult.lessonSpec).not.toBeNull();
    expect(u4l1PracticeResult.lessonSpec?.id).toBe('math-s1-01-u4-parts-that-make-the-same-whole');
    expect(u4l1PracticeResult.lessonSpec?.rounds).toHaveLength(8);
    expect(u4l1PracticeResult.nextLesson).toBeNull();

    const u4l1FromLearnResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'parts-that-make-the-same-whole' },
      url: new URL(
        'https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole/practice?from=learn',
      ),
    });
    expect(u4l1FromLearnResult.nextLesson).toBeNull();

    await expectHttp404(() =>
      practiceLoad({
        params: { course: 'subitizing', lesson: 'unknown-lesson' },
      }),
    );

    const missingSpecLoad = _createMathPracticeLoad({
      loadSpec: async () => null,
    });
    await expectHttp404(() =>
      missingSpecLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      }),
    );

    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    expect(_resolveNextReadyPracticeLesson(loaded.manifest, 'flash-and-five-frames')).toEqual({
      title: 'Seeing 5 as Parts',
      href: '/learn/math/subitizing/seeing-five-as-parts/practice',
    });
    expect(
      _resolveNextReadyPracticeLesson(loaded.manifest, 'flash-and-five-frames', 'learn'),
    ).toEqual({
      title: 'Seeing 5 as Parts',
      href: '/learn/math/subitizing/seeing-five-as-parts/practice?from=learn',
    });
    expect(_resolveNextReadyPracticeLesson(loaded.manifest, 'seeing-five-as-parts')).toEqual({
      title: 'Building 6 to 10 on a Ten-Frame',
      href: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
    });
    expect(
      _resolveNextReadyPracticeLesson(loaded.manifest, 'seeing-five-as-parts', 'learn'),
    ).toEqual({
      title: 'Building 6 to 10 on a Ten-Frame',
      href: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice?from=learn',
    });
    expect(
      _resolveNextReadyPracticeLesson(loaded.manifest, 'building-six-to-ten-ten-frame'),
    ).toEqual({
      title: 'Parts That Make the Same Whole',
      href: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
    });
    expect(
      _resolveNextReadyPracticeLesson(loaded.manifest, 'building-six-to-ten-ten-frame', 'learn'),
    ).toEqual({
      title: 'Parts That Make the Same Whole',
      href: '/learn/math/subitizing/parts-that-make-the-same-whole/practice?from=learn',
    });
    expect(
      _resolveNextReadyPracticeLesson(loaded.manifest, 'parts-that-make-the-same-whole'),
    ).toBeNull();
    expect(_resolveNextReadyPracticeLesson(loaded.manifest, 'does-not-exist')).toBeNull();

    const plannedNextManifest: CurriculumCourseManifest = {
      ...loaded.manifest,
      units: [
        {
          ...loaded.unit,
          lessons: [
            loaded.lesson,
            {
              ...loaded.lesson,
              id: 'math-s1-01-u1-scattered-vs-dice-patterns',
              progressLessonId: 'math-s1-01-u1-scattered-vs-dice-patterns',
              slug: 'scattered-vs-dice-patterns',
              lessonNumber: 2,
              title: 'Scattered vs. dice patterns (1 to 4)',
              status: 'upcoming',
              engine: null,
              overviewHref: '/learn/math/subitizing/scattered-vs-dice-patterns',
              practiceHref: null,
            },
          ],
        },
      ],
    };
    expect(
      _resolveNextReadyPracticeLesson(plannedNextManifest, 'flash-and-five-frames'),
    ).toBeNull();

    const readyNextManifest: CurriculumCourseManifest = {
      ...loaded.manifest,
      readyLessonCount: 2,
      units: [
        {
          ...loaded.unit,
          lessons: [
            loaded.lesson,
            {
              ...loaded.lesson,
              id: 'math-s1-01-u1-scattered-vs-dice-patterns',
              progressLessonId: 'math-s1-01-u1-scattered-vs-dice-patterns',
              slug: 'scattered-vs-dice-patterns',
              lessonNumber: 2,
              title: 'Scattered vs. dice patterns (1 to 4)',
              status: 'ready',
              engine: 'subitizing',
              overviewHref: '/learn/math/subitizing/scattered-vs-dice-patterns',
              practiceHref: '/learn/math/subitizing/scattered-vs-dice-patterns/practice',
            },
          ],
        },
      ],
    };

    expect(_resolveNextReadyPracticeLesson(readyNextManifest, 'flash-and-five-frames')).toEqual({
      title: 'Scattered vs. dice patterns (1 to 4)',
      href: '/learn/math/subitizing/scattered-vs-dice-patterns/practice',
    });
    expect(
      _resolveNextReadyPracticeLesson(readyNextManifest, 'flash-and-five-frames', 'learn'),
    ).toEqual({
      title: 'Scattered vs. dice patterns (1 to 4)',
      href: '/learn/math/subitizing/scattered-vs-dice-patterns/practice?from=learn',
    });
    expect(
      _resolveNextReadyPracticeLesson(readyNextManifest, 'flash-and-five-frames', 'try'),
    ).toEqual({
      title: 'Scattered vs. dice patterns (1 to 4)',
      href: '/learn/math/subitizing/scattered-vs-dice-patterns/practice',
    });
    expect(
      _resolveNextReadyPracticeLesson(readyNextManifest, 'flash-and-five-frames', '//evil.example'),
    ).toEqual({
      title: 'Scattered vs. dice patterns (1 to 4)',
      href: '/learn/math/subitizing/scattered-vs-dice-patterns/practice',
    });
    expect(
      _resolveNextReadyPracticeLesson(readyNextManifest, 'scattered-vs-dice-patterns'),
    ).toBeNull();

    for (const unsafePracticeHref of [
      null,
      '',
      'https://evil.example/learn/math/subitizing/next/practice',
      '//evil.example/learn/math/subitizing/next/practice',
      '/admin',
      '/learn/math/subitizing/../admin/practice',
      '/learn/math/subitizing/practice',
      '/learn/math/subitizing/__proto__/practice',
      '/learn/math/subitizing/scattered-vs-dice-patterns/practice?evil=1',
      '/learn/math/subitizing/scattered-vs-dice-patterns',
    ]) {
      const hostileManifest: CurriculumCourseManifest = {
        ...readyNextManifest,
        units: [
          {
            ...loaded.unit,
            lessons: [
              loaded.lesson,
              {
                ...readyNextManifest.units[0]!.lessons[1]!,
                practiceHref: unsafePracticeHref,
              },
            ],
          },
        ],
      };
      expect(
        _resolveNextReadyPracticeLesson(hostileManifest, 'flash-and-five-frames'),
        String(unsafePracticeHref),
      ).toBeNull();
    }
  });

  it('passes lessonSpec and nextLesson through PracticeShell and renders completion Next Lesson CTA, touch target floors, and PlayAudioCue no-op', async () => {
    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    const customSpec: SubitizingLessonSpec = {
      ...SUBITIZING_DEFAULT_SPEC,
      title: 'Custom Passed Spec Title',
      rounds: [SUBITIZING_DEFAULT_SPEC.rounds[0]!],
    };

    const practicePageWithSpec = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: loaded.lesson,
          lessonSpec: customSpec,
          fractionsSpec: null,
          nextLesson: null,
          lessonHref: '/learn/math/subitizing/flash-and-five-frames',
          practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
          exitHref: '/learn/math/subitizing/flash-and-five-frames',
        },
      },
    });
    expect(practicePageWithSpec.body).toContain('Custom Passed Spec Title');
    expect(practicePageWithSpec.body).toContain('1 of 1');

    const baseState = initSubitizing({ spec: SUBITIZING_DEFAULT_SPEC, seed: 7 }).state;
    const completedState: SubitizingState = {
      ...baseState,
      phase: 'complete',
      completionTier: 'strong',
    };

    const withNextLesson = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: completedState,
        exitHref: '/learn/math/subitizing/flash-and-five-frames',
        nextLesson: {
          title: 'Scattered vs. dice patterns (1 to 4)',
          href: '/learn/math/subitizing/scattered-vs-dice-patterns/practice?from=learn',
        },
      },
    });
    expect(withNextLesson.body).toContain('Next Lesson');
    expect(withNextLesson.body).toContain(
      'href="/learn/math/subitizing/scattered-vs-dice-patterns/practice?from=learn"',
    );
    expect(withNextLesson.body).toContain('btn--primary btn--lg');
    expect(withNextLesson.body).toContain(
      'aria-label="Next Lesson: Scattered vs. dice patterns (1 to 4)"',
    );
    expect(withNextLesson.body).toMatch(
      /class="btn btn--outline btn--md btn--full[^"]*"[^>]*>(?:<!---->|\s)*Practice Again(?:<!---->|\s)*<\/button>/,
    );

    const withoutNextLesson = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: completedState,
        exitHref: '/learn/math/subitizing/flash-and-five-frames',
        nextLesson: null,
      },
    });
    expect(withoutNextLesson.body).not.toContain('Next Lesson');
    expect(withoutNextLesson.body).toMatch(
      /class="btn btn--primary btn--lg btn--full complete-actions__primary[^"]*"[^>]*>(?:<!---->|\s)*Practice Again(?:<!---->|\s)*<\/button>/,
    );

    const nextLessonTarget = {
      title: 'Building 6 to 10 on a Ten-Frame',
      href: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice?from=learn',
    };

    const growingWithNext = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: { ...completedState, completionTier: 'growing' },
        exitHref: '/learn',
        nextLesson: nextLessonTarget,
      },
    });
    expect(growingWithNext.body).toMatch(
      /class="btn btn--primary btn--lg btn--full complete-actions__primary[^"]*"[^>]*>(?:<!---->|\s)*Practice Again(?:<!---->|\s)*<\/button>/,
    );
    expect(growingWithNext.body).toMatch(
      /class="btn btn--outline btn--md btn--full[^"]*"[^>]*href="\/learn\/math\/subitizing\/building-six-to-ten-ten-frame\/practice\?from=learn"[^>]*>(?:<!---->|\s)*Next Lesson(?:<!---->|\s)*<\/a>/,
    );
    expect(growingWithNext.body).toContain('Back to Learn');
    expect(growingWithNext.body).not.toMatch(/\son[a-z]+\s*=/i);

    const graduateWithNext = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: { ...completedState, completionTier: 'graduate', steadyMode: true },
        exitHref: '/learn/math/subitizing',
        nextLesson: nextLessonTarget,
      },
    });
    expect(graduateWithNext.body).toMatch(
      /class="btn btn--primary btn--lg btn--full complete-actions__primary[^"]*"[^>]*>(?:<!---->|\s)*Try Quick Flash(?:<!---->|\s)*<\/button>/,
    );
    expect(graduateWithNext.body).toMatch(
      /class="btn btn--outline btn--md btn--full[^"]*"[^>]*>(?:<!---->|\s)*Practice Again(?:<!---->|\s)*<\/button>/,
    );
    expect(graduateWithNext.body).toContain('Back to Subitizing');
    expect(graduateWithNext.body).not.toContain('Next Lesson');
    expect(graduateWithNext.body).not.toMatch(/\son[a-z]+\s*=/i);

    const trickyFlashWithNext = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: { ...completedState, completionTier: 'tricky', steadyMode: false },
        exitHref: '/learn',
        nextLesson: nextLessonTarget,
      },
    });
    expect(trickyFlashWithNext.body).toMatch(
      /class="btn btn--primary btn--lg btn--full complete-actions__primary[^"]*"[^>]*>(?:<!---->|\s)*Try Steady View(?:<!---->|\s)*<\/button>/,
    );
    expect(trickyFlashWithNext.body).toContain('Back to Learn');
    expect(trickyFlashWithNext.body).not.toContain('Next Lesson');
    expect(trickyFlashWithNext.body).not.toMatch(/\son[a-z]+\s*=/i);

    const trickySteadyWithNext = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: { ...completedState, completionTier: 'tricky', steadyMode: true },
        exitHref: '/learn/math/subitizing',
        nextLesson: nextLessonTarget,
      },
    });
    expect(trickySteadyWithNext.body).toMatch(
      /class="btn btn--primary btn--lg btn--full complete-actions__primary[^"]*"[^>]*>(?:<!---->|\s)*Try Again(?:<!---->|\s)*<\/button>/,
    );
    expect(trickySteadyWithNext.body).toContain('Back to Subitizing');
    expect(trickySteadyWithNext.body).not.toContain('Next Lesson');
    expect(trickySteadyWithNext.body).not.toMatch(/\son[a-z]+\s*=/i);

    const playtestWithNextLesson = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: completedState,
        exitHref: '/try?returned=1',
        nextLesson: {
          title: 'Scattered vs. dice patterns (1 to 4)',
          href: '/learn/math/subitizing/scattered-vs-dice-patterns/practice',
        },
      },
    });
    expect(playtestWithNextLesson.body).not.toContain('Next Lesson');
    expect(playtestWithNextLesson.body).toContain('Back to Parent Guide');

    for (const unsafeHref of [
      'https://evil.example/learn/math/subitizing/next/practice',
      '//evil.example/learn/math/subitizing/next/practice',
      '/admin',
      '/learn/math/subitizing/../admin/practice',
      '/learn/math/subitizing/next/practice?from=evil',
    ]) {
      const unsafeNextRender = render(SubitizingLesson, {
        props: {
          isGuest: true,
          initialState: completedState,
          exitHref: '/learn/math/subitizing/flash-and-five-frames',
          nextLesson: {
            title: 'Untrusted Target',
            href: unsafeHref,
          },
        },
      });
      expect(unsafeNextRender.body, unsafeHref).not.toContain('Next Lesson');
      expect(unsafeNextRender.body, unsafeHref).not.toContain('evil.example');
    }

    expect(SUBITIZING_LESSON_SOURCE).toMatch(
      /\.unified-prompt-action-btn[\s\S]*?\.peek-again-btn\)\s*\{[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;/s,
    );
    expect(PRACTICE_SESSION_CHROME_SOURCE).toMatch(
      /\.unified-prompt-action-btn\)\s*\{[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;/s,
    );
    expect(SUBITIZING_LESSON_SOURCE).toMatch(/\.teach-primary-btn\)\s*\{[^}]*min-height:\s*52px;/s);
    expect(PRACTICE_SESSION_CHROME_SOURCE).toMatch(
      /\.complete-actions__primary\)\s*\{[^}]*min-height:\s*52px;/s,
    );
    expect(PRACTICE_SESSION_CHROME_SOURCE).not.toContain('exercises/subitizing');
    expect(PRACTICE_SESSION_CHROME_SOURCE).not.toContain('DotFlashCanvas');
    expect(PRACTICE_SESSION_CHROME_SOURCE).not.toContain('TenFrameSvg');
    expect(PRACTICE_SESSION_CHROME_SOURCE).not.toContain('NumberKeyPad');
    expect(PRACTICE_SESSION_CHROME_SOURCE).not.toContain('katex');
    expect(SUBITIZING_LESSON_SOURCE).toMatch(
      /\.nudge-dismiss\s*\{[^}]*min-width:\s*44px;[^}]*min-height:\s*44px;/s,
    );
    expect(SUBITIZING_LESSON_SOURCE).toMatch(/case\s+'PlayAudioCue':\s*\{\s*break;\s*\}/s);
  });

  it('renders tap-to-step teach phase, See Example revisit control, part-bracket accents, snap/sweep VFX, and static reduced-motion fallbacks', () => {
    const initialTeachRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialSeed: 7,
      },
    });
    expect(initialTeachRender.body).toContain('data-example-pill="true"');
    expect(initialTeachRender.body).toContain('Skip Example');
    expect(initialTeachRender.body).toContain('First, 3 green counters.');
    expect(initialTeachRender.body).toContain('Show Next');
    expect(initialTeachRender.body).not.toContain('Start Practice');
    expect(initialTeachRender.body).not.toContain('Show Counters');
    expect(initialTeachRender.body).not.toContain('See Example');
    expect(initialTeachRender.body).toContain('part-bracket');
    expect(initialTeachRender.body).toContain('token-snap-settle');
    expect(initialTeachRender.body).toContain('well-snap-ripple');

    const step2State = updateSubitizing(
      initSubitizing({ spec: SUBITIZING_DEFAULT_SPEC, seed: 7 }).state,
      { type: 'AdvanceTeach' },
    ).state;
    const step2Render = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: step2State,
      },
    });
    expect(step2Render.body).toContain('data-example-pill="true"');
    expect(step2Render.body).toContain('Step Back');
    expect(step2Render.body).toContain('Spot small groups at a glance. Look: 3 and 2 make 5.');
    expect(step2Render.body).toContain('Start Practice');
    expect(step2Render.body).toContain('data-part-group="A"');
    expect(step2Render.body).toContain('data-part-group="B"');
    expect(step2Render.body).toContain('part-bracket__smile');

    const reducedTeachState = initSubitizing({
      spec: SUBITIZING_DEFAULT_SPEC,
      seed: 7,
      prefersReducedMotion: true,
    }).state;
    const reducedTeachRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: reducedTeachState,
      },
    });
    expect(reducedTeachRender.body).toContain('Start Practice');
    expect(reducedTeachRender.body).toContain('part-bracket');
    expect(reducedTeachRender.body).not.toContain('token-snap-settle');
    expect(reducedTeachRender.body).not.toContain('well-snap-ripple');
    expect(reducedTeachRender.body).not.toContain('token-sweep-wave');

    const repeatReadyState = initSubitizing({
      spec: SUBITIZING_DEFAULT_SPEC,
      seed: 7,
      sessionNumber: 2,
    }).state;
    const repeatReadyRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: repeatReadyState,
      },
    });
    expect(repeatReadyRender.body).toContain('Ready to see how many?');
    expect(repeatReadyRender.body).toContain('Show Counters');
    expect(repeatReadyRender.body).toContain('See Example');

    const specWithoutTeach: SubitizingLessonSpec = {
      ...SUBITIZING_DEFAULT_SPEC,
      teach: undefined,
      teachVariants: undefined,
    };
    const noTeachRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialSeed: 7,
        spec: specWithoutTeach,
      },
    });
    expect(noTeachRender.body).toContain('Ready to see how many?');
    expect(noTeachRender.body).toContain('Show Counters');
    expect(noTeachRender.body).not.toContain('See Example');

    const flashingState = updateSubitizing(step2State, { type: 'StartPractice' }).state;
    const awaitingFlashState = updateSubitizing(flashingState, { type: 'FlashElapsed' }).state;
    const awaitingFlashRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: awaitingFlashState,
      },
    });
    expect(awaitingFlashRender.body).toContain('Peek Again');
    expect(awaitingFlashRender.body).toContain('See Example');
    expect(awaitingFlashRender.body).not.toContain('part-bracket');

    const tenFrameRound = SUBITIZING_DEFAULT_SPEC.rounds[5]!;
    const tenFrameStimulus = generateStimulus(tenFrameRound, 7) as TenFrameStimulus;
    const tenFrameFeedbackState: SubitizingState = {
      ...awaitingFlashState,
      roundIndex: 5,
      phase: 'feedback',
      stimulus: tenFrameStimulus,
      feedback: {
        correct: true,
        pickedAnswer: 6,
        expectedAnswer: 6,
        parts: [5, 1],
        hintKind: 'parts-confirm',
        diagnosticCode: null,
      },
    };
    const feedbackRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: tenFrameFeedbackState,
      },
    });
    expect(feedbackRender.body).toContain('part-bracket');
    expect(feedbackRender.body).toContain('part-bracket__smile');
    expect(feedbackRender.body).toContain('token-sweep-wave');
    expect(feedbackRender.body).toContain('bracket-sweep');
    expect(feedbackRender.body).toContain('bracket-pill-fade');
    expect(feedbackRender.body).not.toContain('See Example');

    const reducedFeedbackRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: { ...tenFrameFeedbackState, prefersReducedMotion: true },
      },
    });
    expect(reducedFeedbackRender.body).toContain('part-bracket');
    expect(reducedFeedbackRender.body).not.toContain('token-sweep-wave');
    expect(reducedFeedbackRender.body).not.toContain('bracket-sweep');
    expect(reducedFeedbackRender.body).not.toContain('bracket-pill-fade');

    const fiveFrameTeachStimulus = buildTeachStimulus(
      SUBITIZING_DEFAULT_SPEC.teach!,
      2,
    ) as FiveFrameStimulus;
    const defaultTenFrameRender = render(TenFrameSvg, {
      props: {
        stimulus: fiveFrameTeachStimulus,
        showTokens: true,
        showRevealBars: true,
        idPrefix: 'standalone-a',
      },
    });
    expect(defaultTenFrameRender.body).toContain('viewBox="0 0 320 100"');
    expect(defaultTenFrameRender.body).not.toContain('part-bracket');
    expect(defaultTenFrameRender.body).not.toContain('token-snap-settle');
    expect(defaultTenFrameRender.body).not.toContain('token-sweep-wave');

    const hiddenBracketsRender = render(TenFrameSvg, {
      props: {
        stimulus: fiveFrameTeachStimulus,
        showTokens: true,
        showRevealBars: false,
        partBrackets: true,
        vfxMode: 'entry-snap',
        idPrefix: 'flash-hidden',
      },
    });
    expect(hiddenBracketsRender.body).not.toContain('part-bracket');
    expect(hiddenBracketsRender.body).toContain('token-snap-settle');
    expect(hiddenBracketsRender.body).toContain('well-snap-ripple');

    const firstFrame = render(TenFrameSvg, {
      props: {
        stimulus: tenFrameStimulus,
        showTokens: true,
        showRevealBars: true,
        partBrackets: true,
        vfxMode: 'reveal-sweep',
        idPrefix: 'frame-alpha',
      },
    });
    const secondFrame = render(TenFrameSvg, {
      props: {
        stimulus: tenFrameStimulus,
        showTokens: true,
        showRevealBars: true,
        partBrackets: true,
        vfxMode: 'reveal-sweep',
        reducedMotion: true,
        idPrefix: 'frame-beta',
      },
    });
    expect(firstFrame.body).toContain('viewBox="0 -16 320 198"');
    expect(firstFrame.body).toContain('token-sweep-wave');
    expect(firstFrame.body).toContain('bracket-sweep');
    expect(secondFrame.body).not.toContain('token-sweep-wave');
    expect(secondFrame.body).not.toContain('bracket-sweep');

    const combinedIds = [
      ...`${firstFrame.body}${secondFrame.body}`.matchAll(/\bid="([^"]+)"/g),
    ].map((match) => match[1]);
    expect(combinedIds.length).toBeGreaterThanOrEqual(24);
    expect(new Set(combinedIds).size).toBe(combinedIds.length);
    expect(TEN_FRAME_SVG_SOURCE).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*\.token-snap-settle[\s\S]*\.token-sweep-wave[\s\S]*\.bracket-sweep[\s\S]*animation:\s*none;/s,
    );
  });

  it('renders /learn/math/subitizing/seeing-five-as-parts overview, fill-to-target well-tap builder, idle pulse fallbacks, and zero inline event handlers', async () => {
    const u2l1Detail = await loadMathLessonDetail('subitizing', 'seeing-five-as-parts');
    expect(u2l1Detail).not.toBeNull();
    if (!u2l1Detail) return;

    const overviewRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          manifest: u2l1Detail.manifest,
          unit: u2l1Detail.unit,
          lesson: u2l1Detail.lesson,
          lessonProgress: null,
        },
      },
    });

    expect(overviewRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/seeing-five-as-parts"\s*\/?>/,
    );
    expect(overviewRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const jsonLdMatches = [
      ...overviewRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const jsonLd = JSON.parse(jsonLdMatches[0][1]) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    const learningResource = jsonLd['@graph'].find((node) => node['@type'] === 'LearningResource');
    expect(learningResource?.['@id']).toBe(
      'https://studytree.org/learn/math/subitizing/seeing-five-as-parts#learning-resource',
    );
    expect(learningResource?.['name']).toBe('Seeing 5 as Parts');
    expect(overviewRender.body).toContain('Seeing 5 as Parts');
    expect(overviewRender.body).toContain(
      'href="/learn/math/subitizing/seeing-five-as-parts/practice"',
    );
    expect(overviewRender.body).toContain('href="/learn/math/subitizing/flash-and-five-frames"');

    const u2l1Spec = await loadSubitizingLessonSpec('seeing-five-as-parts');
    expect(u2l1Spec).not.toBeNull();
    if (!u2l1Spec) return;

    let state = initSubitizing({ spec: u2l1Spec, seed: 7, sessionNumber: 2 }).state;
    // Advance past R1 and R2 to reach R3 (fill-to-target: 3 given, 2 to fill 5).
    state = updateSubitizing(state, { type: 'StartFlash' }).state;
    state = updateSubitizing(state, { type: 'FlashElapsed' }).state;
    state = updateSubitizing(state, { type: 'SubmitAnswer', answer: 5, latencyMs: 600 }).state;
    state = updateSubitizing(state, { type: 'AdvanceRound' }).state;
    state = updateSubitizing(state, { type: 'FlashElapsed' }).state;
    state = updateSubitizing(state, { type: 'SubmitAnswer', answer: 5, latencyMs: 600 }).state;
    const fillState = updateSubitizing(state, { type: 'AdvanceRound' }).state;
    expect(fillState.phase).toBe('awaiting-answer');
    expect(fillState.roundIndex).toBe(2);

    const fillRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: fillState,
      },
    });
    expect(fillRender.body).toContain('How many more to fill 5?');
    expect(fillRender.body).toContain('Tap empty spots above');
    expect(fillRender.body).toContain('Check');
    expect(fillRender.body).toContain('Clear');
    expect(fillRender.body).toContain('See Example');
    expect(fillRender.body).not.toContain('Peek Again');
    expect(fillRender.body).toContain('role="button"');
    expect(fillRender.body).toContain('aria-label="Spot 4, empty"');
    expect(fillRender.body).toContain('aria-label="Spot 5, empty"');
    expect(fillRender.body).toContain('aria-pressed="false"');
    expect(fillRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    const placedOneState = updateSubitizing(fillState, { type: 'ToggleWell', wellIndex: 3 }).state;
    const placedOneRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: placedOneState,
      },
    });
    expect(placedOneRender.body).toContain('1 blue counter added');
    expect(placedOneRender.body).toContain('aria-label="Spot 4, blue counter placed"');
    expect(placedOneRender.body).toContain('aria-pressed="true"');
    expect(placedOneRender.body).toContain('aria-label="Spot 5, empty"');
    expect(placedOneRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    const retryFillState = updateSubitizing(placedOneState, {
      type: 'CheckConstructive',
      nowMs: 500,
    }).state;
    const retryFillRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: retryFillState,
      },
    });
    expect(retryFillRender.body).toContain('Not quite yet.');
    expect(retryFillRender.body).toContain(
      'That is too few blue counters. Add more and check again.',
    );
    expect(retryFillRender.body).toContain('Try Again');
    expect(retryFillRender.body).not.toContain('You needed 2 more.');
    expect(retryFillRender.body).not.toContain('part-bracket');

    const retriedFillState = updateSubitizing(retryFillState, { type: 'RetryRound' }).state;
    expect(retriedFillState.phase).toBe('awaiting-answer');
    expect(retriedFillState.placedWellIndices).toEqual([3]);

    const missFillState = updateSubitizing(retriedFillState, {
      type: 'CheckConstructive',
      nowMs: 500,
    }).state;
    const missFillRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: missFillState,
      },
    });
    expect(missFillRender.body).toContain('You needed 2 more.');
    expect(missFillRender.body).toContain('3 are already in the tray. 2 more fill all 5 spots.');
    expect(missFillRender.body).toContain('part-bracket');

    // Verify Round 6 stays single-color Group A on both flash and answer reveal.
    const uniformRound = u2l1Spec.rounds[5]!;
    const uniformStimulus = generateStimulus(uniformRound, 7) as FiveFrameStimulus;
    const uniformAskState: SubitizingState = {
      ...fillState,
      roundIndex: 5,
      phase: 'flashing',
      stimulus: uniformStimulus,
      placedWellIndices: [],
      feedback: null,
    };
    const uniformAskRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: uniformAskState,
      },
    });
    expect(uniformAskRender.body).not.toMatch(/url\(#[^)]*-grad-b\)/);

    const uniformFeedbackState = updateSubitizing(
      updateSubitizing(uniformAskState, { type: 'FlashElapsed' }).state,
      { type: 'SubmitAnswer', answer: 5, latencyMs: 500 },
    ).state;
    const uniformFeedbackRender = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: uniformFeedbackState,
      },
    });
    expect(uniformFeedbackRender.body).not.toMatch(/url\(#[^)]*-grad-b\)/);
    expect(uniformFeedbackRender.body).toContain(
      'Every spot is full: all one color still makes 5.',
    );

    // Verify custom completion body from lesson spec.
    const completedU2L1Render = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: {
          ...fillState,
          phase: 'complete',
          completionTier: 'strong',
        },
      },
    });
    expect(completedU2L1Render.body).toContain('You spotted the parts that fill 5 with ease.');

    // Verify TenFrameSvg idlePulse animated halo vs static reduced-motion ring and zero inline on*=.
    const fillStimulus = fillState.stimulus as FiveFrameStimulus;
    const idlePulseAnimated = render(TenFrameSvg, {
      props: {
        stimulus: fillStimulus,
        showTokens: true,
        showRevealBars: false,
        interactiveWells: true,
        lockedWellCount: 3,
        placedWellIndices: [],
        idlePulse: true,
        reducedMotion: false,
        idPrefix: 'idle-anim',
      },
    });
    expect(idlePulseAnimated.body).toContain('is-idle-nudge');
    expect(idlePulseAnimated.body).toContain('well-idle-halo');
    expect(idlePulseAnimated.body).toContain('well-idle-static-ring');
    expect(idlePulseAnimated.body).not.toMatch(/\son[a-z]+\s*=/i);

    const idlePulseReduced = render(TenFrameSvg, {
      props: {
        stimulus: fillStimulus,
        showTokens: true,
        showRevealBars: false,
        interactiveWells: true,
        lockedWellCount: 3,
        placedWellIndices: [],
        idlePulse: true,
        reducedMotion: true,
        idPrefix: 'idle-reduced',
      },
    });
    expect(idlePulseReduced.body).toContain('data-reduced-motion="true"');
    expect(idlePulseReduced.body).toContain('is-idle-nudge');
    expect(idlePulseReduced.body).toContain('well-idle-static-ring');
    expect(idlePulseReduced.body).not.toContain('well-idle-halo');
    expect(idlePulseReduced.body).not.toMatch(/\son[a-z]+\s*=/i);

    expect(SUBITIZING_LESSON_SOURCE).toMatch(/\.well-check-btn\)\s*\{[^}]*min-height:\s*52px;/s);
    expect(SUBITIZING_LESSON_SOURCE).toMatch(
      /\.well-clear-btn\)\s*\{[^}]*min-height:\s*44px;[^}]*min-width:\s*44px;/s,
    );
    expect(TEN_FRAME_SVG_SOURCE).toMatch(/@keyframes\s+well-idle-nudge/);
    expect(TEN_FRAME_SVG_SOURCE).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*\.well-hit\.is-idle-nudge\s+\.well-idle-static-ring[\s\S]*opacity:\s*1;/s,
    );
  });

  it('renders /learn/math/subitizing/building-six-to-ten-ten-frame overview, practice, and empty bottom-well outlines with strict phase gating', async () => {
    const u2l2Detail = await loadMathLessonDetail('subitizing', 'building-six-to-ten-ten-frame');
    expect(u2l2Detail).not.toBeNull();
    if (!u2l2Detail) return;

    const overviewRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          manifest: u2l2Detail.manifest,
          unit: u2l2Detail.unit,
          lesson: u2l2Detail.lesson,
          lessonProgress: null,
        },
      },
    });

    expect(overviewRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/building-six-to-ten-ten-frame"\s*\/?>/,
    );
    expect(overviewRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const jsonLdMatches = [
      ...overviewRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const jsonLd = JSON.parse(jsonLdMatches[0][1]) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    const learningResource = jsonLd['@graph'].find((node) => node['@type'] === 'LearningResource');
    expect(learningResource?.['@id']).toBe(
      'https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame#learning-resource',
    );
    expect(learningResource?.['name']).toBe('Building 6 to 10 on a Ten-Frame');
    expect(overviewRender.body).toContain('Building 6 to 10 on a Ten-Frame');
    expect(overviewRender.body).toContain(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.roundGroupsHeading);
    expect(overviewRender.body).toContain(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT.faqHeading);
    expect(overviewRender.body).toContain(
      'href="/learn/math/subitizing/building-six-to-ten-ten-frame/practice"',
    );
    expect(overviewRender.body).toContain('href="/learn/math/subitizing/seeing-five-as-parts"');
    expect(overviewRender.body).not.toContain('plausible.quaintstudios.com');
    expect(overviewRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    const sitemapXml = buildSitemapXml('https://studytree.org');
    expect(sitemapXml).toContain(
      '<loc>https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame</loc>',
    );
    expect(sitemapXml).not.toContain('/practice');

    const u2l2Spec = await loadSubitizingLessonSpec('building-six-to-ten-ten-frame');
    expect(u2l2Spec).not.toBeNull();
    if (!u2l2Spec) return;

    const practiceRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: u2l2Detail.lesson,
          lessonSpec: u2l2Spec,
          fractionsSpec: null,
          nextLesson: null,
          lessonHref: '/learn/math/subitizing/building-six-to-ten-ten-frame',
          practiceHref: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
          exitHref: '/learn/math/subitizing/building-six-to-ten-ten-frame',
        },
      },
    });
    expect(practiceRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/building-six-to-ten-ten-frame\/practice"\s*\/?>/,
    );
    expect(practiceRender.head).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/);
    expect(practiceRender.head).not.toContain('application/ld+json');
    expect(practiceRender.head).not.toContain('plausible.quaintstudios.com');
    expect(practiceRender.body).not.toContain('plausible.quaintstudios.com');
    expect(practiceRender.body).toContain('First, a full top row of 5.');
    expect(practiceRender.body).not.toContain('well-empty-outline');
    expect(practiceRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Teach Step 1 and Step 2 hide empty bottom-well outlines while part brackets label the top row of 5.
    const teachStep1State = initSubitizing({ spec: u2l2Spec, seed: 7 }).state;
    const teachStep2State = updateSubitizing(teachStep1State, { type: 'AdvanceTeach' }).state;
    const teachStep2Render = render(SubitizingLesson, {
      props: { isGuest: true, initialState: teachStep2State },
    });
    expect(teachStep2Render.body).toContain('A full top row is 5. One more on the bottom makes 6!');
    expect(teachStep2Render.body).not.toContain('well-empty-outline');
    expect(teachStep2Render.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Round 4 (9 = 5 + 4, emptyWellOutline): hidden on ready, flashing, awaiting-answer.
    const round9 = u2l2Spec.rounds[3]!;
    const stim9 = generateStimulus(round9, 7) as TenFrameStimulus;
    for (const phase of ['ready', 'flashing', 'awaiting-answer'] as const) {
      const hiddenRender = render(SubitizingLesson, {
        props: {
          isGuest: true,
          initialState: {
            ...teachStep2State,
            roundIndex: 3,
            phase,
            stimulus: stim9,
            feedback: null,
          },
        },
      });
      expect(hiddenRender.body, `phase ${phase} hides empty-well outline`).not.toContain(
        'well-empty-outline',
      );
      expect(hiddenRender.body, `phase ${phase} has no inline handlers`).not.toMatch(
        /\son[a-z]+\s*=/i,
      );
    }

    // Round 4 feedback renders exactly 1 empty bottom-well outline.
    const feedback9Render = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: {
          ...teachStep2State,
          roundIndex: 3,
          phase: 'feedback',
          stimulus: stim9,
          feedback: {
            correct: true,
            pickedAnswer: 9,
            expectedAnswer: 9,
            parts: [5, 4],
            hintKind: 'parts-confirm',
            diagnosticCode: null,
            customSubtitle: round9.correctFeedback,
          },
        },
      },
    });
    expect(feedback9Render.body.match(/well-empty-outline/g)).toHaveLength(1);
    expect(feedback9Render.body).toContain('viewBox="0 -16 320 198"');
    expect(feedback9Render.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Round 3 (8 = 5 + 3) feedback renders 2 empty bottom-well outlines; Round 5 (10) renders 0.
    const round8 = u2l2Spec.rounds[2]!;
    const stim8 = generateStimulus(round8, 7) as TenFrameStimulus;
    const feedback8Render = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: {
          ...teachStep2State,
          roundIndex: 2,
          phase: 'feedback',
          stimulus: stim8,
          feedback: {
            correct: true,
            pickedAnswer: 8,
            expectedAnswer: 8,
            parts: [5, 3],
            hintKind: 'parts-confirm',
            diagnosticCode: null,
          },
        },
      },
    });
    expect(feedback8Render.body.match(/well-empty-outline/g)).toHaveLength(2);

    const round10 = u2l2Spec.rounds[4]!;
    const stim10 = generateStimulus(round10, 7) as TenFrameStimulus;
    const feedback10Render = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: {
          ...teachStep2State,
          roundIndex: 4,
          phase: 'feedback',
          stimulus: stim10,
          feedback: {
            correct: true,
            pickedAnswer: 10,
            expectedAnswer: 10,
            parts: [5, 5],
            hintKind: 'parts-confirm',
            diagnosticCode: null,
          },
        },
      },
    });
    expect(feedback10Render.body).not.toContain('well-empty-outline');

    // Complete phase renders custom U2 L2 strong body and no empty-well outlines.
    const completeU2L2Render = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: {
          ...teachStep2State,
          phase: 'complete',
          completionTier: 'strong',
        },
      },
    });
    expect(completeU2L2Render.body).toContain(
      'You used the top row of 5 to spot numbers up to 10.',
    );
    expect(completeU2L2Render.body).not.toContain('well-empty-outline');

    // Standalone TenFrameSvg guardrails: five-frame ignores empty bottom-well outlines.
    const partialTopTenFrame: TenFrameStimulus = {
      ...stim9,
      targetCount: 3,
      parts: null,
      cells: stim9.cells.map((cell) => ({
        index: cell.index,
        group: cell.index < 3 ? 'A' : null,
      })),
    };
    const partialTopRender = render(TenFrameSvg, {
      props: {
        stimulus: partialTopTenFrame,
        showTokens: true,
        showRevealBars: true,
        partBrackets: true,
        highlightEmptyWells: true,
        idPrefix: 'partial-top',
      },
    });
    expect(partialTopRender.body).toContain('viewBox="0 -16 320 198"');
    expect(partialTopRender.body.match(/well-empty-outline/g)).toHaveLength(5);
    expect(partialTopRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    const fiveFrameStim = buildTeachStimulus(
      SUBITIZING_DEFAULT_SPEC.teach!,
      2,
    ) as FiveFrameStimulus;
    const fiveFrameGuardRender = render(TenFrameSvg, {
      props: {
        stimulus: fiveFrameStim,
        showTokens: true,
        showRevealBars: true,
        highlightEmptyWells: true,
        idPrefix: 'five-guard',
      },
    });
    expect(fiveFrameGuardRender.body).toContain('viewBox="0 0 320 100"');
    expect(fiveFrameGuardRender.body).not.toContain('well-empty-outline');
  });

  it('renders /learn/math/subitizing/parts-that-make-the-same-whole overview, twin-frame teach, visual-match choices, build-other-way interactive trays, and final completion CTAs', async () => {
    const u4l1Detail = await loadMathLessonDetail('subitizing', 'parts-that-make-the-same-whole');
    expect(u4l1Detail).not.toBeNull();
    if (!u4l1Detail) return;

    const overviewRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          manifest: u4l1Detail.manifest,
          unit: u4l1Detail.unit,
          lesson: u4l1Detail.lesson,
          lessonProgress: null,
        },
      },
    });

    expect(overviewRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/parts-that-make-the-same-whole"\s*\/?>/,
    );
    expect(overviewRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const jsonLdMatches = [
      ...overviewRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const jsonLd = JSON.parse(jsonLdMatches[0][1]) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    const learningResource = jsonLd['@graph'].find((node) => node['@type'] === 'LearningResource');
    expect(learningResource?.['@id']).toBe(
      'https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole#learning-resource',
    );
    expect(learningResource?.['name']).toBe('Parts That Make the Same Whole');
    expect(overviewRender.body).toContain('Parts That Make the Same Whole');
    expect(overviewRender.body).toContain(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.roundGroupsHeading);
    expect(overviewRender.body).toContain(PARTS_SAME_WHOLE_OVERVIEW_CONTENT.faqHeading);
    expect(overviewRender.body).toContain(
      'href="/learn/math/subitizing/parts-that-make-the-same-whole/practice"',
    );
    expect(overviewRender.body).toContain(
      'href="/learn/math/subitizing/building-six-to-ten-ten-frame"',
    );
    expect(overviewRender.body).not.toContain('plausible.quaintstudios.com');
    expect(overviewRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    const sitemapXml = buildSitemapXml('https://studytree.org');
    expect(sitemapXml.match(/<url>/g)).toHaveLength(97);
    expect(sitemapXml).toContain(
      '<loc>https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole</loc>',
    );
    expect(sitemapXml).toContain(
      '<loc>https://studytree.org/learn/math/pre-algebra-expressions/equations-as-balanced-scales</loc>',
    );
    expect(sitemapXml).toContain(
      '<loc>https://studytree.org/learn/math/pre-algebra-expressions/two-step-equations-undoing</loc>',
    );
    expect(sitemapXml).toContain('<loc>https://studytree.org/press/social</loc>');
    expect(sitemapXml).not.toContain('/practice');

    const u4l1Spec = await loadSubitizingLessonSpec('parts-that-make-the-same-whole');
    expect(u4l1Spec).not.toBeNull();
    if (!u4l1Spec) return;

    const practiceRender = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          courseSlug: 'subitizing',
          courseTitle: 'Subitizing',
          lesson: u4l1Detail.lesson,
          lessonSpec: u4l1Spec,
          fractionsSpec: null,
          nextLesson: null,
          lessonHref: '/learn/math/subitizing/parts-that-make-the-same-whole',
          practiceHref: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
          exitHref: '/learn/math/subitizing/parts-that-make-the-same-whole',
        },
      },
    });
    expect(practiceRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/subitizing\/parts-that-make-the-same-whole\/practice"\s*\/?>/,
    );
    expect(practiceRender.head).toMatch(/<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/);
    expect(practiceRender.head).not.toContain('application/ld+json');
    expect(practiceRender.head).not.toContain('plausible.quaintstudios.com');
    expect(practiceRender.body).not.toContain('plausible.quaintstudios.com');
    expect(practiceRender.body).toContain('data-example-pill="true"');
    expect(practiceRender.body).toContain('Skip Example');
    expect(practiceRender.body).toContain('First, 2 and 2 make 4.');
    expect(practiceRender.body).toContain('Show Next');
    expect(practiceRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    const assertUniqueSvgIds = (html: string, minIds: number) => {
      const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
      expect(ids.length).toBeGreaterThanOrEqual(minIds);
      expect(new Set(ids).size).toBe(ids.length);
    };

    // Teach Step 1: centered single reference tray with part brackets and no equals bridge yet.
    const teachStep1State = initSubitizing({ spec: u4l1Spec, seed: 7 }).state;
    const teachStep1Render = render(SubitizingLesson, {
      props: { isGuest: true, initialState: teachStep1State },
    });
    expect(teachStep1Render.body).toContain('twin-stage--single');
    expect(teachStep1Render.body).toContain('part-bracket');
    expect(teachStep1Render.body).not.toContain('twin-equals-bridge');
    expect(teachStep1Render.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Teach Step 2: side-by-side twin trays linked by lit equals bridge with unique SVG IDs.
    const teachStep2State = updateSubitizing(teachStep1State, { type: 'AdvanceTeach' }).state;
    const teachStep2Render = render(SubitizingLesson, {
      props: { isGuest: true, initialState: teachStep2State },
    });
    expect(teachStep2Render.body).toContain(
      'Different parts, same total: 2 and 2 is 4, and 3 and 1 is 4.',
    );
    expect(teachStep2Render.body).toContain('Start Practice');
    expect(teachStep2Render.body.match(/class="twin-tray-wrap\b/g)).toHaveLength(2);
    expect(teachStep2Render.body).toContain('twin-equals-bridge');
    expect(teachStep2Render.body).toContain('data-equals-lit="true"');
    expect(teachStep2Render.body).toContain('Same total: 4');
    expect(teachStep2Render.body).toContain('part-bracket');
    assertUniqueSvgIds(teachStep2Render.body, 16);
    expect(teachStep2Render.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Round 1 visual-match awaiting-answer: reference tray + 2 accessible choice cards, no veil/peek.
    const r1State = updateSubitizing(teachStep2State, { type: 'StartPractice' }).state;
    expect(r1State.phase).toBe('awaiting-answer');
    expect(r1State.roundIndex).toBe(0);
    const r1Render = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r1State },
    });
    expect(r1Render.body).toContain('Which tray also makes 5?');
    expect(r1Render.body).toContain('twin-stage--single');
    expect(r1Render.body).not.toContain('Show Counters');
    expect(r1Render.body).not.toContain('Peek Again');
    expect(r1Render.body).not.toContain('part-bracket');
    expect(r1Render.body.match(/class="match-card-btn\b/g)).toHaveLength(2);
    expect(r1Render.body).toContain('aria-label="Tray with 4 green and 1 blue counters"');
    expect(r1Render.body).toContain('aria-label="Tray with 3 green and 1 blue counters"');
    expect(r1Render.body).toContain('data-choice-id="match"');
    expect(r1Render.body).toContain('data-choice-id="distractor"');
    assertUniqueSvgIds(r1Render.body, 24);
    expect(r1Render.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Round 1 visual-match feedback (correct and miss): twin-tray reveal with lit equals bridge.
    const r1CorrectState = updateSubitizing(r1State, {
      type: 'SelectMatchChoice',
      choiceId: 'match',
      latencyMs: 700,
    }).state;
    const r1CorrectRender = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r1CorrectState },
    });
    expect(r1CorrectRender.body).toContain('Take a look at the parts');
    expect(r1CorrectRender.body).toContain('Yes, 5!');
    expect(r1CorrectRender.body).toContain('3 and 2 is 5, and 4 and 1 is 5.');
    expect(r1CorrectRender.body.match(/class="twin-tray-wrap\b/g)).toHaveLength(2);
    expect(r1CorrectRender.body).toContain('data-equals-lit="true"');
    expect(r1CorrectRender.body).toContain('match-card-btn--correct');
    expect(r1CorrectRender.body).toContain('part-bracket');
    assertUniqueSvgIds(r1CorrectRender.body, 32);
    expect(r1CorrectRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    const r1MissState = updateSubitizing(r1State, {
      type: 'SelectMatchChoice',
      choiceId: 'distractor',
      latencyMs: 700,
    }).state;
    const r1MissRender = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r1MissState },
    });
    expect(r1MissRender.body).toContain('That tray made 4.');
    expect(r1MissRender.body).toContain('Both trays make 5: 3 and 2 is 5, and 4 and 1 is 5.');
    expect(r1MissRender.body).toContain('match-card-btn--miss');
    expect(r1MissRender.body).toContain('match-card-btn--correct');
    expect(r1MissRender.body).toContain('data-equals-lit="true"');
    expect(r1MissRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Advance to Round 3 (build-other-way five-frame: 2+2 vs 3+1 = 4).
    let state = updateSubitizing(r1CorrectState, { type: 'AdvanceRound' }).state;
    state = updateSubitizing(state, {
      type: 'SelectMatchChoice',
      choiceId: 'match',
      latencyMs: 650,
    }).state;
    const r3State = updateSubitizing(state, { type: 'AdvanceRound' }).state;
    expect(r3State.roundIndex).toBe(2);
    expect(r3State.phase).toBe('awaiting-answer');

    const r3Render = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r3State },
    });
    expect(r3Render.body).toContain('Add blue counters to make 4 a new way.');
    expect(r3Render.body).toContain('build-other-stage');
    expect(r3Render.body).toContain('2 and 2 = 4');
    expect(r3Render.body).toContain('data-equals-lit="false"');
    expect(r3Render.body).toContain('Tap empty spots above');
    expect(r3Render.body).toContain('Check');
    expect(r3Render.body).toContain('Clear');
    expect(r3Render.body).toContain('role="button"');
    expect(r3Render.body).toContain('aria-pressed="false"');
    expect(r3Render.body).not.toContain('Show Counters');
    expect(r3Render.body).not.toContain('Peek Again');
    assertUniqueSvgIds(r3Render.body, 16);
    expect(r3Render.body).not.toMatch(/\son[a-z]+\s*=/i);

    const r3PlacedState = updateSubitizing(r3State, { type: 'ToggleWell', wellIndex: 3 }).state;
    const r3PlacedRender = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r3PlacedState },
    });
    expect(r3PlacedRender.body).toContain('1 blue counter added');
    expect(r3PlacedRender.body).toContain('aria-pressed="true"');
    expect(r3PlacedRender.body).toContain('data-equals-lit="true"');
    expect(r3PlacedRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Advance to Round 5 (build-other-way ten-frame: 4+2 vs 3+3 = 6).
    let r5State = updateSubitizing(r3PlacedState, { type: 'CheckConstructive', nowMs: 600 }).state;
    r5State = updateSubitizing(r5State, { type: 'AdvanceRound' }).state;
    r5State = updateSubitizing(r5State, { type: 'ToggleWell', wellIndex: 2 }).state;
    r5State = updateSubitizing(r5State, { type: 'ToggleWell', wellIndex: 3 }).state;
    r5State = updateSubitizing(r5State, { type: 'ToggleWell', wellIndex: 4 }).state;
    r5State = updateSubitizing(r5State, { type: 'CheckConstructive', nowMs: 600 }).state;
    r5State = updateSubitizing(r5State, { type: 'AdvanceRound' }).state;
    expect(r5State.roundIndex).toBe(4);
    expect(r5State.phase).toBe('awaiting-answer');

    const r5Render = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r5State },
    });
    expect(r5Render.body).toContain('Add blue counters to make 6 a new way.');
    expect(r5Render.body).toContain('4 and 2 = 6');
    expect(r5Render.body).toContain('build-ref-svg--ten');
    expect(r5Render.body).toContain('build-main-svg--ten');
    expect(r5Render.body).toContain('data-equals-lit="false"');
    expect(r5Render.body.match(/data-well-index="\d+"/g)).toHaveLength(7);
    expect(r5Render.body.match(/aria-label="Spot \d+, empty"/g)).toHaveLength(7);
    assertUniqueSvgIds(r5Render.body, 26);
    expect(r5Render.body).not.toMatch(/\son[a-z]+\s*=/i);

    let r5Filled = updateSubitizing(r5State, { type: 'ToggleWell', wellIndex: 3 }).state;
    r5Filled = updateSubitizing(r5Filled, { type: 'ToggleWell', wellIndex: 4 }).state;
    r5Filled = updateSubitizing(r5Filled, { type: 'ToggleWell', wellIndex: 5 }).state;
    const r5FilledRender = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r5Filled },
    });
    expect(r5FilledRender.body).toContain('3 blue counters added');
    expect(r5FilledRender.body).toContain('data-equals-lit="true"');

    const r5FeedbackState = updateSubitizing(r5Filled, {
      type: 'CheckConstructive',
      nowMs: 800,
    }).state;
    const r5FeedbackRender = render(SubitizingLesson, {
      props: { isGuest: true, initialState: r5FeedbackState },
    });
    expect(r5FeedbackRender.body.match(/class="twin-tray-wrap\b/g)).toHaveLength(2);
    expect(r5FeedbackRender.body).toContain('twin-row--ten');
    expect(r5FeedbackRender.body).toContain('Same total: 6');
    expect(r5FeedbackRender.body).toContain('data-equals-lit="true"');
    expect(r5FeedbackRender.body).toContain('part-bracket');
    assertUniqueSvgIds(r5FeedbackRender.body, 26);
    expect(r5FeedbackRender.body).not.toMatch(/\son[a-z]+\s*=/i);

    // Final lesson completion CTAs across all 4 tiers and return-origin policies.
    const completedFinalDirect = render(SubitizingLesson, {
      props: {
        isGuest: true,
        initialState: { ...r5FeedbackState, phase: 'complete', completionTier: 'strong' },
        exitHref: '/learn/math/subitizing/parts-that-make-the-same-whole',
        nextLesson: null,
      },
    });
    expect(completedFinalDirect.body).toContain(
      'You spotted different parts that make the same whole.',
    );
    expect(completedFinalDirect.body).toContain('Back to Subitizing');
    expect(completedFinalDirect.body).toContain('href="/learn/math/subitizing"');
    expect(completedFinalDirect.body).not.toContain('Next Lesson');
    expect(completedFinalDirect.body).not.toMatch(/\son[a-z]+\s*=/i);

    for (const tierCase of [
      { tier: 'strong' as const, exitHref: '/learn/math/subitizing', label: 'Back to Subitizing' },
      { tier: 'growing' as const, exitHref: '/learn', label: 'Back to Learn' },
      {
        tier: 'graduate' as const,
        exitHref: '/learn/math/subitizing/parts-that-make-the-same-whole',
        label: 'Back to Subitizing',
      },
      { tier: 'tricky' as const, exitHref: '/try?returned=1', label: 'Back to Parent Guide' },
    ]) {
      const rendered = render(SubitizingLesson, {
        props: {
          isGuest: true,
          initialState: {
            ...r5FeedbackState,
            phase: 'complete',
            completionTier: tierCase.tier,
            steadyMode: tierCase.tier === 'graduate',
          },
          exitHref: tierCase.exitHref,
          nextLesson: null,
        },
      });
      expect(rendered.body, tierCase.tier).toContain(tierCase.label);
      expect(rendered.body, tierCase.tier).not.toContain('Next Lesson');
      expect(rendered.body, tierCase.tier).not.toMatch(/\son[a-z]+\s*=/i);
    }

    // Standalone TwinFrameStage reduced-motion and source-level focus-preservation invariants.
    const twinStimulus = r5State.stimulus as TwinFrameStimulus;
    const standaloneTwin = render(TwinFrameStage, {
      props: {
        stimulus: twinStimulus,
        showTokens: true,
        showRevealBars: true,
        partBrackets: true,
        reducedMotion: true,
        idPrefix: 'standalone-twin',
      },
    });
    expect(standaloneTwin.body).toContain('data-reduced-motion="true"');
    assertUniqueSvgIds(standaloneTwin.body, 26);
    expect(standaloneTwin.body).not.toMatch(/\son[a-z]+\s*=/i);

    expect(SUBITIZING_LESSON_SOURCE).toMatch(/\.match-card-btn\s*\{[^}]*min-height:\s*56px;/s);
    const vfxKeyExpr = /const canvasVfxKey = \$derived\(([\s\S]*?)\);/.exec(
      SUBITIZING_LESSON_SOURCE,
    );
    expect(vfxKeyExpr).not.toBeNull();
    expect(vfxKeyExpr?.[1]).not.toContain('placedWellIndices');
    expect(TWIN_FRAME_STAGE_SOURCE).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*\.twin-equals-bridge[\s\S]*transition:\s*none;/s,
    );
  });

  it('pre-renders SSR KaTeX across lesson overview prose, escapes hostile HTML, and strips LaTeX cleanly for JSON-LD with zero client katex imports', async () => {
    expect(MATH_LESSON_PAGE_SOURCE).not.toContain('katex');
    expect(MATH_PRACTICE_PAGE_SOURCE).not.toContain('katex');
    expect(PRACTICE_SHELL_SOURCE).not.toContain('katex');

    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded || !loaded.lesson.overviewContent) return;

    const lessonLoad = _createMathLessonLoad();
    const liveLessonData = await lessonLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(liveLessonData.renderedMath.excerptHtml.length).toBeGreaterThan(0);
    expect(liveLessonData.renderedMath.roundGroupDescriptionsHtml).toHaveLength(
      loaded.lesson.overviewContent.roundGroups.length,
    );
    expect(liveLessonData.renderedMath.parentGuideParagraphsHtml).toHaveLength(
      loaded.lesson.overviewContent.parentGuideParagraphs.length,
    );
    expect(liveLessonData.renderedMath.seoFaqs).toHaveLength(
      loaded.lesson.overviewContent.faqs.length,
    );

    const mathFixtureLesson = {
      ...loaded.lesson,
      teaches: ['Compare unit fractions $\\frac{1}{4}$ and $\\frac{1}{8}$ on equal bars.'],
      overviewContent: {
        ...loaded.lesson.overviewContent,
        seoDescription:
          'Compare $\\frac{1}{4}$ and $\\frac{1}{8}$ on aligned bars to see why more cuts make smaller pieces.',
        excerpt:
          'Cutting one whole into more equal pieces makes each unit fraction smaller: $\\frac{1}{4} > \\frac{1}{8}$ even when <b>raw HTML</b> appears.',
        roundGroups: [
          {
            tag: 'Rounds 1 to 3',
            title: 'Unit fraction bars',
            description:
              'Compare $\\frac{1}{2}$ and $\\frac{1}{4}$ without <img src=x onerror=alert(1)> injection.',
          },
        ],
        parentGuideParagraphs: [
          'Notice how $\\frac{1}{6}$ fits inside one whole <script>alert(1)</script> cleanly.',
        ],
        faqs: [
          {
            id: 'faq-fractions-unit',
            question: 'Why is $\\frac{1}{4}$ larger than $\\frac{1}{8}$?',
            answer:
              'Sharing one whole into 4 equal pieces gives a larger share ($\\frac{1}{4}$) than sharing it into 8 equal pieces ($\\frac{1}{8}$).',
          },
        ],
      },
    };

    const renderedMath = _renderLessonOverviewMath(mathFixtureLesson);
    expect(renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(renderedMath.excerptHtml).toContain('&lt;b&gt;raw HTML&lt;/b&gt;');
    expect(renderedMath.excerptHtml).not.toContain('<b>raw HTML</b>');
    expect(renderedMath.roundGroupDescriptionsHtml[0]).toContain('<span class="katex">');
    expect(renderedMath.roundGroupDescriptionsHtml[0]).toContain(
      '&lt;img src=x onerror=alert(1)&gt;',
    );
    expect(renderedMath.roundGroupDescriptionsHtml[0]).not.toContain('<img');
    expect(renderedMath.parentGuideParagraphsHtml[0]).toContain('<span class="katex">');
    expect(renderedMath.parentGuideParagraphsHtml[0]).toContain(
      '&lt;script&gt;alert(1)&lt;/script&gt;',
    );
    expect(renderedMath.parentGuideParagraphsHtml[0]).not.toContain('<script>');
    expect(renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    expect(renderedMath.seoDescription).toBe(
      'Compare 1/4 and 1/8 on aligned bars to see why more cuts make smaller pieces.',
    );
    expect(renderedMath.seoTeaches).toEqual(['Compare unit fractions 1/4 and 1/8 on equal bars.']);
    expect(renderedMath.seoFaqs).toEqual([
      {
        question: 'Why is 1/4 larger than 1/8?',
        answer:
          'Sharing one whole into 4 equal pieces gives a larger share (1/4) than sharing it into 8 equal pieces (1/8).',
      },
    ]);

    const { body, head } = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          manifest: loaded.manifest,
          unit: loaded.unit,
          lesson: mathFixtureLesson,
          renderedMath,
          lessonProgress: null,
        },
      },
    });

    expect(body).toContain('<span class="katex">');
    expect(body).toContain('<math');
    expect(body.match(/<span class="katex">/g)?.length ?? 0).toBeGreaterThanOrEqual(5);
    expect(body).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(body).not.toContain('<img src=x');
    expect(body).not.toContain('<script>alert(1)</script>');
    expect(body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    const jsonLdMatches = [
      ...head.matchAll(/<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g),
    ];
    expect(jsonLdMatches).toHaveLength(1);
    const rawJsonLd = jsonLdMatches[0][1];
    expect(rawJsonLd).not.toContain('$');
    expect(rawJsonLd).not.toContain('\\');

    const jsonLd = JSON.parse(rawJsonLd) as {
      '@context': string;
      '@graph': Record<string, unknown>[];
    };
    const resourceNode = jsonLd['@graph'].find((node) => node['@type'] === 'LearningResource');
    expect(resourceNode?.['description']).toBe(renderedMath.seoDescription);
    expect(resourceNode?.['teaches']).toEqual(renderedMath.seoTeaches);
    const faqNode = jsonLd['@graph'].find((node) => node['@type'] === 'FAQPage') as
      | {
          mainEntity?: Array<{
            name?: string;
            acceptedAnswer?: { text?: string };
          }>;
        }
      | undefined;
    expect(faqNode?.mainEntity?.[0]?.name).toBe('Why is 1/4 larger than 1/8?');
    expect(faqNode?.mainEntity?.[0]?.acceptedAnswer?.text).toContain('(1/4)');
    expect(faqNode?.mainEntity?.[0]?.acceptedAnswer?.text).toContain('(1/8)');
  });

  it('pre-renders practice KaTeX maps safely, returns empty maps for Subitizing, and rejects prototype pollution or untrusted commands', async () => {
    expect(_preRenderPracticeMathMap()).toEqual({});
    expect(_preRenderPracticeMathMap({})).toEqual({});

    const rendered = _preRenderPracticeMathMap({
      '1/2': '\\frac{1}{2}',
      '5/4': '\\frac{5}{4}',
    });
    expect(Object.getPrototypeOf(rendered)).toBe(Object.prototype);
    expect(Object.keys(rendered)).toEqual(['1/2', '5/4']);
    expect(rendered['1/2']).toContain('<span class="katex">');
    expect(rendered['1/2']).toContain('<math');
    expect(rendered['5/4']).toContain('<span class="katex">');
    expect(rendered['5/4']).not.toMatch(/\son[a-z]+\s*=/i);

    const practiceLoad = _createMathPracticeLoad();
    const subitizingResult = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
    });
    expect(subitizingResult.renderedMathMap).toEqual({});

    const protoPolluted = JSON.parse('{"__proto__":"\\\\frac{1}{2}"}') as Record<string, string>;
    expect(() => _preRenderPracticeMathMap(protoPolluted)).toThrow(/forbidden/i);

    const badMaps: readonly Readonly<Record<string, string>>[] = [
      { constructor: '\\frac{1}{2}' },
      { prototype: '\\frac{1}{2}' },
      { '': '\\frac{1}{2}' },
      { '   ': '\\frac{1}{2}' },
    ];
    for (const badMap of badMaps) {
      expect(() => _preRenderPracticeMathMap(badMap)).toThrow();
    }

    expect(() => _preRenderPracticeMathMap([] as unknown as Record<string, string>)).toThrow(
      /plain object/i,
    );
    expect(() => _preRenderPracticeMathMap(new Map() as unknown as Record<string, string>)).toThrow(
      /plain object/i,
    );

    const symbolKey = Symbol('math');
    expect(() =>
      _preRenderPracticeMathMap({ [symbolKey]: '\\frac{1}{2}' } as unknown as Record<
        string,
        string
      >),
    ).toThrow(/symbol/i);

    for (const hostileLatex of [
      '\\href{javascript:alert(1)}{click}',
      '\\url{https://evil.example}',
      '\\htmlClass{evil}{1}',
      '\\frac{1}{',
    ]) {
      expect(() => _preRenderPracticeMathMap({ expr: hostileLatex }), hostileLatex).toThrow();
    }
  });

  it('dispatches fractions lessons to the safe PracticeShell fallback and supports untimed spacious PracticeSessionChrome layouts', async () => {
    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    const fractionsLesson = {
      ...loaded.lesson,
      id: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      progressLessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      slug: 'more-cuts-make-smaller-pieces',
      courseSlug: 'fractions-decimals-percentages',
      title: 'More Cuts Make Smaller Pieces',
      engine: 'fractions' as const,
      overviewHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      practiceHref:
        '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
    };

    const fractionsShell = render(PracticeShell, {
      props: {
        lesson: fractionsLesson,
        lessonHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
        courseHref: '/learn/math/fractions-decimals-percentages',
        courseTitle: 'Fractions, Decimals & Percentages',
        renderedMathMap: _preRenderPracticeMathMap({ '1/2': '\\frac{1}{2}' }),
      },
    });
    expect(fractionsShell.body).toContain('More Cuts Make Smaller Pieces');
    expect(fractionsShell.body).toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(fractionsShell.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces"',
    );
    expect(fractionsShell.body).not.toContain('subitizing-lesson');
    expect(fractionsShell.body).not.toMatch(/\son[a-z]+\s*=/i);

    const untimedHeader = render(LessonHeader, {
      props: {
        title: 'More Cuts Make Smaller Pieces',
        meta: 'Stage 2 | Unit 1 | Lesson 1',
        current: 1,
        total: 8,
        exitHref: '/learn/math/fractions-decimals-percentages',
      },
    });
    expect(untimedHeader.body).toContain('More Cuts Make Smaller Pieces');
    expect(untimedHeader.body).not.toContain('Display timing');
    expect(untimedHeader.body).not.toContain('mobile-mode-btn');
    expect(untimedHeader.body).not.toContain('Quick flash');

    const spaciousChrome = render(PracticeSessionChrome, {
      props: {
        lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
        title: 'More Cuts Make Smaller Pieces',
        meta: 'Stage 2 | Unit 1 | Lesson 1',
        progressCurrent: 2,
        progressTotal: 8,
        stageVariant: 'spacious',
        exitHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
        courseHref: '/learn/math/fractions-decimals-percentages',
        courseTitle: 'Fractions, Decimals & Percentages',
      },
    });
    expect(spaciousChrome.body).toContain('data-stage-variant="spacious"');
    expect(spaciousChrome.body).toContain('lesson-main--spacious');
    expect(spaciousChrome.body).not.toContain('Display timing');
    expect(spaciousChrome.body).not.toContain('mobile-mode-btn');
    expect(spaciousChrome.body).not.toMatch(/\son[a-z]+\s*=/i);

    const finalFractionsComplete = render(PracticeSessionChrome, {
      props: {
        lessonId: 'math-s2-09-u2-benchmark-comparing',
        title: 'Benchmark Comparing',
        meta: 'Stage 2 | Unit 2 | Lesson 2',
        progressCurrent: 8,
        progressTotal: 8,
        stageVariant: 'spacious',
        isGuest: true,
        exitHref: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
        courseHref: '/learn/math/fractions-decimals-percentages',
        courseTitle: 'Fractions, Decimals & Percentages',
        nextLesson: null,
        completion: {
          tier: 'strong',
          title: 'Nice work!',
          body: 'You compared fractions cleanly using 1/2 and 1.',
          primaryLabel: 'Practice Again',
          onPrimaryAction: () => {},
          practiceMode: 'standard',
          sessionNumber: 1,
        },
      },
    });
    expect(finalFractionsComplete.body).toContain('Back to Fractions, Decimals &amp; Percentages');
    expect(finalFractionsComplete.body).toContain(
      'href="/learn/math/fractions-decimals-percentages"',
    );
    expect(finalFractionsComplete.body).not.toContain('Next Lesson');
    expect(finalFractionsComplete.body).not.toMatch(/\son[a-z]+\s*=/i);
  });

  it('loads Stage 2 Fractions Course 09 and all 4 Unit 1 and Unit 2 lessons with SSR KaTeX overviews, validated fractionsSpecs, Next Lesson handoffs, pre-rendered renderedMathMaps, and fail-closed 404 guards', async () => {
    const courseLoad = _createMathCourseLoad();
    const lessonLoad = _createMathLessonLoad();
    const practiceLoad = _createMathPracticeLoad();

    const courseData = await courseLoad({
      params: { course: 'fractions-decimals-percentages' },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(courseData.manifest.isSynthesized).toBe(false);
    expect(courseData.manifest.hasRichSyllabus).toBe(false);
    expect(courseData.manifest.readyLessonCount).toBe(4);
    expect(courseData.manifest.units).toHaveLength(6);

    const courseRender = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          ...courseData,
        },
      },
    });
    expect(courseRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/fractions-decimals-percentages"\s*\/?>/,
    );
    expect(courseRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(courseRender.head).toContain(`property="og:image" content="${OG_IMAGES.fractions.url}"`);
    expect(courseRender.head).toContain(
      `name="twitter:image" content="${OG_IMAGES.fractions.url}"`,
    );
    const courseJsonLdMatches = [
      ...courseRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(courseJsonLdMatches).toHaveLength(1);
    const courseJsonLd = JSON.parse(courseJsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    expect(courseJsonLd['@graph'].find((node) => node['@type'] === 'Course')?.['image']).toBe(
      OG_IMAGES.fractions.url,
    );
    expect(courseRender.body).toContain('Why More Cuts Shrink Each Piece');
    expect(courseRender.body).toContain('Fractions on the Number Line');
    expect(courseRender.body).toContain('Same Size, Different Cuts');
    expect(courseRender.body).toContain('Smart Comparing and Benchmarks');
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/benchmark-comparing"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/benchmark-comparing/practice"',
    );
    expect(courseRender.body).not.toContain('plausible.quaintstudios.com');

    try {
      await lessonLoad({
        params: { course: 'fractions-decimals-percentages', lesson: 'practice' },
        locals: { user: undefined },
        cookies: makeEmptyCookies(),
        url: new URL(
          'https://studytree.org/learn/math/fractions-decimals-percentages/practice?from=learn',
        ),
      });
      expect.unreachable('Expected 308 redirect for Course 09 /practice shortcut');
    } catch (err) {
      expect(isRedirect(err)).toBe(true);
      if (isRedirect(err)) {
        expect(err.status).toBe(308);
        expect(err.location).toBe(
          '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice?from=learn',
        );
      }
    }

    const lessonData = await lessonLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'more-cuts-make-smaller-pieces',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(lessonData.lesson.progressLessonId).toBe('math-s2-09-u1-more-cuts-make-smaller-pieces');
    expect(lessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(lessonData.renderedMath.excerptHtml).toContain('<math');
    expect(lessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain('<span class="katex">');
    expect(lessonData.renderedMath.parentGuideParagraphsHtml[0]).toContain('<span class="katex">');
    expect(lessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const lessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...lessonData,
        },
      },
    });
    expect(lessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/fractions-decimals-percentages\/more-cuts-make-smaller-pieces"\s*\/?>/,
    );
    expect(lessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(lessonRender.head).toContain(`property="og:image" content="${OG_IMAGES.fractions.url}"`);
    expect(lessonRender.head).toContain(
      `name="twitter:image" content="${OG_IMAGES.fractions.url}"`,
    );
    const lessonJsonLdMatches = [
      ...lessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(lessonJsonLdMatches).toHaveLength(1);
    expect(lessonJsonLdMatches[0][1]).not.toContain('$');
    expect(lessonJsonLdMatches[0][1]).not.toContain('\\');
    const l1LessonJsonLd = JSON.parse(lessonJsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    expect(
      l1LessonJsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.fractions.url);
    expect(lessonRender.body).toContain('<span class="katex">');
    expect(lessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(lessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    const practiceData = await practiceLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'more-cuts-make-smaller-pieces',
      },
      url: new URL(
        'https://studytree.org/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice?from=course',
      ),
    });
    expect(practiceData.courseSlug).toBe('fractions-decimals-percentages');
    expect(practiceData.courseTitle).toBe('Fractions, Decimals & Percentages');
    expect(practiceData.lesson.engine).toBe('fractions');
    expect(practiceData.lessonSpec).toBeNull();
    expect(practiceData.fractionsSpec).not.toBeNull();
    expect(practiceData.fractionsSpec?.id).toBe('math-s2-09-u1-more-cuts-make-smaller-pieces');
    expect(practiceData.fractionsSpec?.puzzles).toHaveLength(6);
    expect(practiceData.nextLesson).toEqual({
      title: 'Fractions on the Number Line',
      href: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
    });
    expect(practiceData.exitHref).toBe('/learn/math/fractions-decimals-percentages');

    const l1PracticeFromLearn = await practiceLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'more-cuts-make-smaller-pieces',
      },
      url: new URL(
        'https://studytree.org/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice?from=learn',
      ),
    });
    expect(l1PracticeFromLearn.nextLesson).toEqual({
      title: 'Fractions on the Number Line',
      href: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice?from=learn',
    });

    // Unit 1 Lesson 2 overview renders SSR KaTeX prose and plain-text JSON-LD with zero Plausible.
    const l2LessonData = await lessonLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'fractions-on-the-number-line',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(l2LessonData.lesson.progressLessonId).toBe('math-s2-09-u1-fractions-on-the-number-line');
    expect(l2LessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(l2LessonData.renderedMath.excerptHtml).toContain('<math');
    expect(l2LessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(l2LessonData.renderedMath.parentGuideParagraphsHtml[1]).toContain(
      '<span class="katex">',
    );
    expect(l2LessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const l2LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...l2LessonData,
        },
      },
    });
    expect(l2LessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/fractions-decimals-percentages\/fractions-on-the-number-line"\s*\/?>/,
    );
    expect(l2LessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(l2LessonRender.head).toContain(
      `property="og:image" content="${OG_IMAGES.fractions.url}"`,
    );
    expect(l2LessonRender.head).toContain(
      `name="twitter:image" content="${OG_IMAGES.fractions.url}"`,
    );
    const l2JsonLdMatches = [
      ...l2LessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(l2JsonLdMatches).toHaveLength(1);
    expect(l2JsonLdMatches[0][1]).not.toContain('$');
    expect(l2JsonLdMatches[0][1]).not.toContain('\\');
    const l2LessonJsonLd = JSON.parse(l2JsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    expect(
      l2LessonJsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.fractions.url);
    expect(l2LessonRender.body).toContain('Fractions on the Number Line');
    expect(l2LessonRender.body).toContain('<span class="katex">');
    expect(l2LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces"',
    );
    expect(l2LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts"',
    );
    expect(l2LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(l2LessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 1 Lesson 2 practice loads validated fractionsSpec + SSR KaTeX renderedMathMap and hands off to Unit 2 Lesson 1.
    const l2PracticeData = await practiceLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'fractions-on-the-number-line',
      },
      url: new URL(
        'https://studytree.org/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice?from=course',
      ),
    });
    expect(l2PracticeData.courseSlug).toBe('fractions-decimals-percentages');
    expect(l2PracticeData.courseTitle).toBe('Fractions, Decimals & Percentages');
    expect(l2PracticeData.lesson.engine).toBe('fractions');
    expect(l2PracticeData.lessonSpec).toBeNull();
    expect(l2PracticeData.fractionsSpec).not.toBeNull();
    expect(l2PracticeData.fractionsSpec?.id).toBe('math-s2-09-u1-fractions-on-the-number-line');
    expect(l2PracticeData.fractionsSpec?.puzzles).toHaveLength(6);
    expect(l2PracticeData.nextLesson).toEqual({
      title: 'Same Size, Different Cuts',
      href: '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
    });
    expect(l2PracticeData.exitHref).toBe('/learn/math/fractions-decimals-percentages');

    const l2PracticeFromLearn = await practiceLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'fractions-on-the-number-line',
      },
      url: new URL(
        'https://studytree.org/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice?from=learn',
      ),
    });
    expect(l2PracticeFromLearn.nextLesson).toEqual({
      title: 'Same Size, Different Cuts',
      href: '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice?from=learn',
    });

    for (const key of [
      '0',
      '1',
      '2',
      '1/2',
      '2/2',
      '3/2',
      '4/2',
      '1/4',
      '3/4',
      '4/4',
      '5/4',
      '1/5',
      '2/5',
      '4/5',
    ]) {
      expect(Object.hasOwn(l2PracticeData.renderedMathMap, key), `missing L2 key ${key}`).toBe(
        true,
      );
      expect(l2PracticeData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(l2PracticeData.renderedMathMap[key], key).toContain('<math');
      expect(l2PracticeData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    const l2PracticeShellSsr = render(PracticeShell, {
      props: {
        lesson: l2PracticeData.lesson,
        lessonHref: l2PracticeData.lessonHref,
        exitHref: l2PracticeData.exitHref,
        courseHref: `/learn/math/${l2PracticeData.courseSlug}`,
        courseTitle: l2PracticeData.courseTitle,
        fractionsSpec: l2PracticeData.fractionsSpec ?? undefined,
        renderedMathMap: l2PracticeData.renderedMathMap,
        nextLesson: l2PracticeData.nextLesson,
      },
    });
    expect(l2PracticeShellSsr.body).toContain('data-example-pill="true"');
    expect(l2PracticeShellSsr.body).toContain('Skip Example');
    expect(l2PracticeShellSsr.body).toContain(
      'Tap or drag along the line to mark 1 of 3 equal jumps.',
    );
    expect(l2PracticeShellSsr.body).toContain('Place 1/3 on the Line');
    expect(l2PracticeShellSsr.body).toContain('<span class="katex">');
    expect(l2PracticeShellSsr.body).toContain('<math');
    expect(l2PracticeShellSsr.body).toContain('role="slider"');
    expect(l2PracticeShellSsr.body).toContain('aria-valuetext="Pin not placed yet"');
    expect(l2PracticeShellSsr.body).not.toContain('data-nl-pin=');
    expect(l2PracticeShellSsr.body).not.toContain('nl-pin-disc');
    expect(l2PracticeShellSsr.body).not.toContain('data-nl-tick="interior"');
    expect(l2PracticeShellSsr.body).not.toContain('data-nl-tick="proof"');
    expect(l2PracticeShellSsr.body).not.toContain('nl-arc-svg');
    expect(l2PracticeShellSsr.body).not.toContain('Display timing');
    expect(l2PracticeShellSsr.body).not.toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(l2PracticeShellSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    const l2PracticePageSsr = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          ...l2PracticeData,
        },
      },
    });
    expect(l2PracticePageSsr.head).toMatch(
      /<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/,
    );
    expect(l2PracticePageSsr.head).toContain(
      `property="og:image" content="${OG_IMAGES.fractions.url}"`,
    );
    expect(l2PracticePageSsr.head).toContain(
      `name="twitter:image" content="${OG_IMAGES.fractions.url}"`,
    );
    expect(l2PracticePageSsr.body).toContain('data-example-pill="true"');
    expect(l2PracticePageSsr.body).toContain(
      'Tap or drag along the line to mark 1 of 3 equal jumps.',
    );
    expect(l2PracticePageSsr.body).toContain('<span class="katex">');
    expect(l2PracticePageSsr.body).not.toContain('data-nl-pin=');
    expect(l2PracticePageSsr.body).not.toContain('data-nl-tick="interior"');
    expect(l2PracticePageSsr.body).not.toContain('Display timing');
    expect(l2PracticePageSsr.body).not.toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(l2PracticePageSsr.body).not.toContain('plausible.quaintstudios.com');
    expect(l2PracticePageSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 2 Lesson 1 overview renders SSR KaTeX prose and plain-text JSON-LD with zero Plausible.
    const l3LessonData = await lessonLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'same-size-different-cuts',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(l3LessonData.lesson.progressLessonId).toBe('math-s2-09-u2-same-size-different-cuts');
    expect(l3LessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(l3LessonData.renderedMath.excerptHtml).toContain('<math');
    expect(l3LessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(l3LessonData.renderedMath.parentGuideParagraphsHtml[1]).toContain(
      '<span class="katex">',
    );
    expect(l3LessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const l3LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...l3LessonData,
        },
      },
    });
    expect(l3LessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/fractions-decimals-percentages\/same-size-different-cuts"\s*\/?>/,
    );
    expect(l3LessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(l3LessonRender.head).toContain(
      `property="og:image" content="${OG_IMAGES.fractions.url}"`,
    );
    expect(l3LessonRender.head).toContain(
      `name="twitter:image" content="${OG_IMAGES.fractions.url}"`,
    );
    const l3JsonLdMatches = [
      ...l3LessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(l3JsonLdMatches).toHaveLength(1);
    expect(l3JsonLdMatches[0][1]).not.toContain('$');
    expect(l3JsonLdMatches[0][1]).not.toContain('\\');
    const l3LessonJsonLd = JSON.parse(l3JsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    expect(
      l3LessonJsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.fractions.url);
    expect(l3LessonRender.body).toContain('Same Size, Different Cuts');
    expect(l3LessonRender.body).toContain('<span class="katex">');
    expect(l3LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/fractions-on-the-number-line"',
    );
    expect(l3LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/benchmark-comparing"',
    );
    expect(l3LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(l3LessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 2 Lesson 1 practice loads validated fractionsSpec + SSR KaTeX renderedMathMap and hands off to Unit 2 Lesson 2.
    const l3PracticeData = await practiceLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'same-size-different-cuts',
      },
      url: new URL(
        'https://studytree.org/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice?from=course',
      ),
    });
    expect(l3PracticeData.courseSlug).toBe('fractions-decimals-percentages');
    expect(l3PracticeData.courseTitle).toBe('Fractions, Decimals & Percentages');
    expect(l3PracticeData.lesson.engine).toBe('fractions');
    expect(l3PracticeData.lessonSpec).toBeNull();
    expect(l3PracticeData.fractionsSpec).not.toBeNull();
    expect(l3PracticeData.fractionsSpec?.id).toBe('math-s2-09-u2-same-size-different-cuts');
    expect(l3PracticeData.fractionsSpec?.puzzles).toHaveLength(6);
    expect(l3PracticeData.nextLesson).toEqual({
      title: 'Smart Comparing and Benchmarks',
      href: '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
    });
    expect(l3PracticeData.exitHref).toBe('/learn/math/fractions-decimals-percentages');

    const l3PracticeFromLearn = await practiceLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'same-size-different-cuts',
      },
      url: new URL(
        'https://studytree.org/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice?from=learn',
      ),
    });
    expect(l3PracticeFromLearn.nextLesson).toEqual({
      title: 'Smart Comparing and Benchmarks',
      href: '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice?from=learn',
    });

    for (const key of [
      '1/2',
      '2/4',
      '1/3',
      '2/3',
      '2/6',
      '3/6',
      '4/6',
      '3/8',
      '4/8',
      '6/8',
      '3/4',
      '3/9',
      '6/9',
      '0/12',
      '4/12',
      '8/12',
      '12/12',
    ]) {
      expect(Object.hasOwn(l3PracticeData.renderedMathMap, key), `missing L3 key ${key}`).toBe(
        true,
      );
      expect(l3PracticeData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(l3PracticeData.renderedMathMap[key], key).toContain('<math');
      expect(l3PracticeData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    const l3PracticeShellSsr = render(PracticeShell, {
      props: {
        lesson: l3PracticeData.lesson,
        lessonHref: l3PracticeData.lessonHref,
        exitHref: l3PracticeData.exitHref,
        courseHref: `/learn/math/${l3PracticeData.courseSlug}`,
        courseTitle: l3PracticeData.courseTitle,
        fractionsSpec: l3PracticeData.fractionsSpec ?? undefined,
        renderedMathMap: l3PracticeData.renderedMathMap,
        nextLesson: l3PracticeData.nextLesson,
      },
    });
    expect(l3PracticeShellSsr.body).toContain('data-example-pill="true"');
    expect(l3PracticeShellSsr.body).toContain('Skip Example');
    expect(l3PracticeShellSsr.body).toContain('Pick a cut size below to split the bar into 4ths.');
    expect(l3PracticeShellSsr.body).toContain('Shade 2 Fourths');
    expect(l3PracticeShellSsr.body).toContain('data-puzzle-id="L3-P1"');
    expect(l3PracticeShellSsr.body).toContain('data-puzzle-kind="equiv-bar"');
    expect(l3PracticeShellSsr.body).toContain('data-example-stage="equiv-bar"');
    expect(l3PracticeShellSsr.body).toContain('data-example-step="1"');
    expect(l3PracticeShellSsr.body).toContain('<span class="katex">');
    expect(l3PracticeShellSsr.body).toContain('<math');
    expect(l3PracticeShellSsr.body).toContain('cut-picker-wrap');
    expect(l3PracticeShellSsr.body).not.toContain('data-lock-line="true"');
    expect(l3PracticeShellSsr.body).not.toContain('guide-vline--leaf');
    expect(l3PracticeShellSsr.body).not.toContain('cut-seam--overlay');
    expect(l3PracticeShellSsr.body).not.toContain('data-overlay-seam="true"');
    expect(l3PracticeShellSsr.body).not.toContain('gap-bracket');
    expect(l3PracticeShellSsr.body).not.toContain('stage-visual--unsupported');
    expect(l3PracticeShellSsr.body).not.toContain('Display timing');
    expect(l3PracticeShellSsr.body).not.toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(l3PracticeShellSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    const l3PracticePageSsr = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          ...l3PracticeData,
        },
      },
    });
    expect(l3PracticePageSsr.head).toMatch(
      /<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/,
    );
    expect(l3PracticePageSsr.head).toContain(
      `property="og:image" content="${OG_IMAGES.fractions.url}"`,
    );
    expect(l3PracticePageSsr.head).toContain(
      `name="twitter:image" content="${OG_IMAGES.fractions.url}"`,
    );
    expect(l3PracticePageSsr.body).toContain('data-example-pill="true"');
    expect(l3PracticePageSsr.body).toContain('Pick a cut size below to split the bar into 4ths.');
    expect(l3PracticePageSsr.body).toContain('<span class="katex">');
    expect(l3PracticePageSsr.body).toContain('<math');
    expect(l3PracticePageSsr.body).not.toContain('data-lock-line="true"');
    expect(l3PracticePageSsr.body).not.toContain('cut-seam--overlay');
    expect(l3PracticePageSsr.body).not.toContain('stage-visual--unsupported');
    expect(l3PracticePageSsr.body).not.toContain('Display timing');
    expect(l3PracticePageSsr.body).not.toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(l3PracticePageSsr.body).not.toContain('plausible.quaintstudios.com');
    expect(l3PracticePageSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 2 Lesson 2 overview renders SSR KaTeX prose and plain-text JSON-LD with zero Plausible.
    const l4LessonData = await lessonLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'benchmark-comparing',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(l4LessonData.lesson.progressLessonId).toBe('math-s2-09-u2-benchmark-comparing');
    expect(l4LessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(l4LessonData.renderedMath.excerptHtml).toContain('<math');
    expect(l4LessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(l4LessonData.renderedMath.parentGuideParagraphsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(l4LessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const l4LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...l4LessonData,
        },
      },
    });
    expect(l4LessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/fractions-decimals-percentages\/benchmark-comparing"\s*\/?>/,
    );
    expect(l4LessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    expect(l4LessonRender.head).toContain(
      `property="og:image" content="${OG_IMAGES.fractions.url}"`,
    );
    expect(l4LessonRender.head).toContain(
      `name="twitter:image" content="${OG_IMAGES.fractions.url}"`,
    );
    const l4JsonLdMatches = [
      ...l4LessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(l4JsonLdMatches).toHaveLength(1);
    expect(l4JsonLdMatches[0][1]).not.toContain('$');
    expect(l4JsonLdMatches[0][1]).not.toContain('\\');
    const l4LessonJsonLd = JSON.parse(l4JsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    expect(
      l4LessonJsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.fractions.url);
    expect(l4LessonRender.body).toContain('Smart Comparing and Benchmarks');
    expect(l4LessonRender.body).toContain('<span class="katex">');
    expect(l4LessonRender.body).toContain(
      'href="/learn/math/fractions-decimals-percentages/same-size-different-cuts"',
    );
    expect(l4LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(l4LessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 2 Lesson 2 practice loads validated fractionsSpec + SSR KaTeX renderedMathMap with nextLesson: null.
    const l4PracticeData = await practiceLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'benchmark-comparing',
      },
      url: new URL(
        'https://studytree.org/learn/math/fractions-decimals-percentages/benchmark-comparing/practice?from=course',
      ),
    });
    expect(l4PracticeData.courseSlug).toBe('fractions-decimals-percentages');
    expect(l4PracticeData.courseTitle).toBe('Fractions, Decimals & Percentages');
    expect(l4PracticeData.lesson.engine).toBe('fractions');
    expect(l4PracticeData.lessonSpec).toBeNull();
    expect(l4PracticeData.fractionsSpec).not.toBeNull();
    expect(l4PracticeData.fractionsSpec?.id).toBe('math-s2-09-u2-benchmark-comparing');
    expect(l4PracticeData.fractionsSpec?.puzzles).toHaveLength(6);
    expect(l4PracticeData.fractionsSpec?.isCourseFinale).toBe(true);
    expect(l4PracticeData.priorCourseLessonsCompleted).toBe(false);
    expect(l4PracticeData.nextLesson).toBeNull();
    expect(l4PracticeData.exitHref).toBe('/learn/math/fractions-decimals-percentages');

    // Verify course-finale gating on verified prior lesson progress (fail-closed for guests & partial progress).
    const fractionsManifest = await loadMathCourseManifest('fractions-decimals-percentages');
    expect(fractionsManifest).not.toBeNull();
    if (fractionsManifest) {
      const makeProgress = (
        lessonId: string,
        status: 'completed' | 'mastered' = 'completed',
      ): LessonProgressSummary => ({
        profileId: 'self',
        lessonId,
        status,
        sessionsCompleted: 1,
        bestTier: status === 'mastered' ? 'strong' : 'growing',
        lastTier: status === 'mastered' ? 'strong' : 'growing',
        lastMode: 'standard',
        lastCompletedAt: '2026-12-20T12:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
      });

      expect(
        _hasCompletedPriorCourseLessons(fractionsManifest, 'math-s2-09-u2-benchmark-comparing', {}),
      ).toBe(false);
      expect(
        _hasCompletedPriorCourseLessons(fractionsManifest, 'math-s2-09-u2-benchmark-comparing', {
          'math-s2-09-u1-more-cuts-make-smaller-pieces': makeProgress(
            'math-s2-09-u1-more-cuts-make-smaller-pieces',
            'mastered',
          ),
          'math-s2-09-u1-fractions-on-the-number-line': makeProgress(
            'math-s2-09-u1-fractions-on-the-number-line',
          ),
        }),
      ).toBe(false);
      expect(
        _hasCompletedPriorCourseLessons(fractionsManifest, 'math-s2-09-u2-benchmark-comparing', {
          'math-s2-09-u1-more-cuts-make-smaller-pieces': makeProgress(
            'math-s2-09-u1-more-cuts-make-smaller-pieces',
            'mastered',
          ),
          'math-s2-09-u1-fractions-on-the-number-line': makeProgress(
            'math-s2-09-u1-fractions-on-the-number-line',
          ),
          'math-s2-09-u2-same-size-different-cuts': makeProgress(
            'math-s2-09-u2-same-size-different-cuts',
          ),
        }),
      ).toBe(true);
    }

    // Signed-in user with no existing tenant DB fails closed to priorCourseLessonsCompleted: false without provisioning.
    let getExistingCalls = 0;
    const noTenantPracticeLoad = _createMathPracticeLoad({
      progressDeps: {
        tenantRouter: {
          getExistingTenantDb: async () => {
            getExistingCalls += 1;
            return null;
          },
        },
      },
    });
    const signedInNoTenant = await noTenantPracticeLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'benchmark-comparing',
      },
      locals: {
        user: {
          id: 'usr_maya',
          name: 'Maya Chen',
          email: 'maya@studytree.example',
          emailVerified: true,
          createdAt: new Date('2026-12-01T00:00:00.000Z'),
          updatedAt: new Date('2026-12-01T00:00:00.000Z'),
        },
      },
      cookies: makeEmptyCookies(),
    });
    expect(getExistingCalls).toBe(1);
    expect(signedInNoTenant.priorCourseLessonsCompleted).toBe(false);

    // Guest load on course finale performs zero tenant DB reads and returns priorCourseLessonsCompleted: false.
    const guestFinaleCheck = await noTenantPracticeLoad({
      params: {
        course: 'fractions-decimals-percentages',
        lesson: 'benchmark-comparing',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(getExistingCalls).toBe(1);
    expect(guestFinaleCheck.priorCourseLessonsCompleted).toBe(false);

    for (const key of [
      '0',
      '1',
      '1/2',
      '1/6',
      '1/8',
      '2/5',
      '3/5',
      '3/6',
      '3/8',
      '4/6',
      '4/8',
      '4/9',
      '5/6',
      '5/8',
      '7/8',
    ]) {
      expect(Object.hasOwn(l4PracticeData.renderedMathMap, key), `missing L4 key ${key}`).toBe(
        true,
      );
      expect(l4PracticeData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(l4PracticeData.renderedMathMap[key], key).toContain('<math');
      expect(l4PracticeData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    const l4PracticeShellSsr = render(PracticeShell, {
      props: {
        lesson: l4PracticeData.lesson,
        lessonHref: l4PracticeData.lessonHref,
        exitHref: l4PracticeData.exitHref,
        courseHref: `/learn/math/${l4PracticeData.courseSlug}`,
        courseTitle: l4PracticeData.courseTitle,
        fractionsSpec: l4PracticeData.fractionsSpec ?? undefined,
        renderedMathMap: l4PracticeData.renderedMathMap,
        nextLesson: l4PracticeData.nextLesson,
      },
    });
    expect(l4PracticeShellSsr.body).toContain('data-example-pill="true"');
    expect(l4PracticeShellSsr.body).toContain('Skip Example');
    expect(l4PracticeShellSsr.body).toContain('Compare each fraction to the 1/2 landmark first.');
    expect(l4PracticeShellSsr.body).toContain('Reveal Both Bars');
    expect(l4PracticeShellSsr.body).toContain('data-puzzle-id="L4-P1"');
    expect(l4PracticeShellSsr.body).toContain('data-puzzle-kind="duel-compare"');
    expect(l4PracticeShellSsr.body).toContain('data-example-stage="duel-compare"');
    expect(l4PracticeShellSsr.body).toContain('data-example-step="1"');
    expect(l4PracticeShellSsr.body).toContain('duel-grid');
    expect(l4PracticeShellSsr.body).toContain('duel-card');
    expect(l4PracticeShellSsr.body).toContain('duel-vs');
    expect(l4PracticeShellSsr.body).toContain('<span class="katex">');
    expect(l4PracticeShellSsr.body).toContain('<math');
    expect(l4PracticeShellSsr.body).not.toContain('data-duel-proof=');
    expect(l4PracticeShellSsr.body).not.toContain('bar-track');
    expect(l4PracticeShellSsr.body).not.toContain('bar-seg');
    expect(l4PracticeShellSsr.body).not.toContain('residual-box');
    expect(l4PracticeShellSsr.body).not.toContain('guide-vline');
    expect(l4PracticeShellSsr.body).not.toContain('stage-visual--unsupported');
    expect(l4PracticeShellSsr.body).not.toContain('Display timing');
    expect(l4PracticeShellSsr.body).not.toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(l4PracticeShellSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    const l4PracticePageSsr = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          ...l4PracticeData,
        },
      },
    });
    expect(l4PracticePageSsr.head).toMatch(
      /<meta\s+name="robots"\s+content="noindex, follow"\s*\/?>/,
    );
    expect(l4PracticePageSsr.body).toContain('data-example-pill="true"');
    expect(l4PracticePageSsr.body).toContain('Compare each fraction to the 1/2 landmark first.');
    expect(l4PracticePageSsr.body).toContain('data-puzzle-id="L4-P1"');
    expect(l4PracticePageSsr.body).toContain('data-puzzle-kind="duel-compare"');
    expect(l4PracticePageSsr.body).toContain('duel-grid');
    expect(l4PracticePageSsr.body).toContain('<span class="katex">');
    expect(l4PracticePageSsr.body).toContain('<math');
    expect(l4PracticePageSsr.body).not.toContain('data-duel-proof=');
    expect(l4PracticePageSsr.body).not.toContain('bar-track');
    expect(l4PracticePageSsr.body).not.toContain('residual-box');
    expect(l4PracticePageSsr.body).not.toContain('stage-visual--unsupported');
    expect(l4PracticePageSsr.body).not.toContain('Display timing');
    expect(l4PracticePageSsr.body).not.toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(l4PracticePageSsr.body).not.toContain('plausible.quaintstudios.com');
    expect(l4PracticePageSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    for (const key of [
      '0',
      '1',
      '1/2',
      '1/3',
      '1/4',
      '1/5',
      '1/6',
      '1/8',
      '1/9',
      '0/3',
      '2/6',
      '8/8',
    ]) {
      expect(Object.hasOwn(practiceData.renderedMathMap, key), `missing key ${key}`).toBe(true);
      expect(practiceData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(practiceData.renderedMathMap[key], key).toContain('<math');
      expect(practiceData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    // Subitizing practice still returns fractionsSpec: null and empty renderedMathMap.
    const subitizingPractice = await practiceLoad({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
    });
    expect(subitizingPractice.lessonSpec).not.toBeNull();
    expect(subitizingPractice.fractionsSpec).toBeNull();
    expect(subitizingPractice.renderedMathMap).toEqual({});

    // Unknown or unbuilt fractions lesson slug fails closed with 404.
    await expectHttp404(() =>
      practiceLoad({
        params: {
          course: 'fractions-decimals-percentages',
          lesson: 'adding-unlike-fractions',
        },
      }),
    );

    // Missing fractions spec loader result fails closed with 404.
    const failClosedPracticeLoad = _createMathPracticeLoad({
      loadFractionsSpec: async () => null,
    });
    await expectHttp404(() =>
      failClosedPracticeLoad({
        params: {
          course: 'fractions-decimals-percentages',
          lesson: 'more-cuts-make-smaller-pieces',
        },
      }),
    );

    // SSR PracticeShell + MathPracticePage render FractionsLesson with zero pre-commit shutter segments,
    // pre-rendered KaTeX HTML, zero inline event handlers, and zero client katex imports.
    for (const source of [
      FRACTION_EXPRESSION_SOURCE,
      MATH_EXPRESSION_SOURCE,
      FRACTION_BAR_SVG_SOURCE,
      FRACTION_CUT_PICKER_SOURCE,
      FRACTION_NUMBER_LINE_SVG_SOURCE,
      FRACTIONS_LESSON_SOURCE,
      PRACTICE_SHELL_SOURCE,
      MATH_PRACTICE_PAGE_SOURCE,
    ]) {
      expect(source).not.toMatch(/from\s+['"]katex|import\s+['"]katex/);
    }

    const practiceShellSsr = render(PracticeShell, {
      props: {
        lesson: practiceData.lesson,
        lessonHref: practiceData.lessonHref,
        exitHref: practiceData.exitHref,
        courseHref: `/learn/math/${practiceData.courseSlug}`,
        courseTitle: practiceData.courseTitle,
        fractionsSpec: practiceData.fractionsSpec ?? undefined,
        renderedMathMap: practiceData.renderedMathMap,
        nextLesson: practiceData.nextLesson,
      },
    });
    expect(practiceShellSsr.body).toContain('data-example-pill="true"');
    expect(practiceShellSsr.body).toContain('Skip Example');
    expect(practiceShellSsr.body).toContain('1/2 vs 1/6: more cuts make each piece smaller.');
    expect(practiceShellSsr.body).toContain('Reveal Both Bars');
    expect(practiceShellSsr.body).toContain('<span class="katex">');
    expect(practiceShellSsr.body).toContain('<math');
    expect(practiceShellSsr.body).toContain('bar-shutter');
    expect(practiceShellSsr.body).toContain('data-veiled="true"');
    expect(practiceShellSsr.body).not.toContain('bar-seg');
    expect(practiceShellSsr.body).not.toContain('cut-seam');
    expect(practiceShellSsr.body).not.toContain('Display timing');
    expect(practiceShellSsr.body).not.toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(practiceShellSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    const practicePageSsr = render(MathPracticePage, {
      props: {
        data: {
          ...guestPageData,
          ...practiceData,
        },
      },
    });
    expect(practicePageSsr.body).toContain('data-example-pill="true"');
    expect(practicePageSsr.body).toContain('1/2 vs 1/6: more cuts make each piece smaller.');
    expect(practicePageSsr.body).toContain('<span class="katex">');
    expect(practicePageSsr.body).not.toContain('bar-seg');
    expect(practicePageSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);
  });

  it('dispatches prealgebra lessons to the safe PracticeShell fallback and SSR-renders MathExpression safely', async () => {
    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    if (!loaded) return;

    const prealgebraLesson = {
      ...loaded.lesson,
      id: 'math-s3-16-u1-balance-and-equality',
      progressLessonId: 'math-s3-16-u1-balance-and-equality',
      slug: 'balance-and-equality',
      courseSlug: 'pre-algebra-expressions',
      title: 'Balance and Equality',
      engine: 'prealgebra' as const,
      overviewHref: '/learn/math/pre-algebra-expressions/balance-and-equality',
      practiceHref: '/learn/math/pre-algebra-expressions/balance-and-equality/practice',
    };

    const renderedMathMap = _preRenderPracticeMathMap({
      '3x + 2': '3x + 2',
      '-2(x - 5)': '-2(x - 5)',
    });

    const prealgebraShell = render(PracticeShell, {
      props: {
        lesson: prealgebraLesson,
        lessonHref: '/learn/math/pre-algebra-expressions/balance-and-equality',
        courseHref: '/learn/math/pre-algebra-expressions',
        courseTitle: 'Pre-Algebra: Expressions & Early Equations',
        renderedMathMap,
      },
    });
    expect(prealgebraShell.body).toContain('Balance and Equality');
    expect(prealgebraShell.body).toContain(
      'Interactive practice for this lesson is not available yet.',
    );
    expect(prealgebraShell.body).toContain(
      'href="/learn/math/pre-algebra-expressions/balance-and-equality"',
    );
    expect(prealgebraShell.body).not.toContain('subitizing-lesson');
    expect(prealgebraShell.body).not.toContain('fractions-lesson');
    expect(prealgebraShell.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    const mathExprSsr = render(MathExpression, {
      props: {
        exprKey: '-2(x - 5)',
        renderedMathMap,
        size: 'lg',
      },
    });
    expect(mathExprSsr.body).toContain('role="math"');
    expect(mathExprSsr.body).toContain('aria-label="negative 2 times the quantity x minus 5"');
    expect(mathExprSsr.body).toContain('<span class="katex">');
    expect(mathExprSsr.body).toContain('<math');
    expect(mathExprSsr.body).toContain('math-expr--lg');
    expect(mathExprSsr.body).not.toContain('math-expr__fallback');
    expect(mathExprSsr.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);
  });

  it('loads and SSR-renders Pre-Algebra course, all 4 Unit 1, 4, and 5 lesson overviews, and practice server data with pre-rendered KaTeX, next-lesson handoffs, and verified finale gating', async () => {
    const courseLoad = _createMathCourseLoad();
    const lessonLoad = _createMathLessonLoad();
    const practiceLoad = _createMathPracticeLoad();

    // Course hub loads bespoke manifest with Units 1, 4, and 5 ready (4 lessons) and Units 2, 3, and 6 upcoming.
    const courseData = await courseLoad({
      params: { course: 'pre-algebra-expressions' },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(courseData.manifest.course.slug).toBe('pre-algebra-expressions');
    expect(courseData.manifest.isSynthesized).toBe(false);
    expect(courseData.manifest.hasRichSyllabus).toBe(false);
    expect(courseData.manifest.readyLessonCount).toBe(4);
    expect(courseData.manifest.units).toHaveLength(6);

    const courseRender = render(MathCoursePage, {
      props: {
        data: {
          ...guestPageData,
          ...courseData,
        },
      },
    });
    expect(courseRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/pre-algebra-expressions"\s*\/?>/,
    );
    expect(courseRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const courseJsonLdMatches = [
      ...courseRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(courseJsonLdMatches).toHaveLength(1);
    const courseJsonLd = JSON.parse(courseJsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    const courseNode = courseJsonLd['@graph'].find((node) => node['@type'] === 'Course');
    expect(courseNode?.['@id']).toBe(
      'https://studytree.org/learn/math/pre-algebra-expressions#course',
    );
    expect(courseNode?.['typicalAgeRange']).toBe('11-14');
    expect(courseRender.body).toContain('Pre-Algebra: Expressions &amp; Early Equations');
    expect(courseRender.body).toContain('What a Variable Really Means');
    expect(courseRender.body).toContain('Combining Like Terms &amp; Distributing');
    expect(courseRender.body).toContain('Equations as Balanced Scales');
    expect(courseRender.body).toContain('Two-Step Equations &amp; Undoing Order');
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/variables-and-structure"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/variables-and-structure/practice"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/like-terms-and-distributing"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/equations-as-balanced-scales"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/two-step-equations-undoing"',
    );
    expect(courseRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice"',
    );
    expect(courseRender.body).not.toContain('plausible.quaintstudios.com');
    expect(courseRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Lesson overview renders SSR KaTeX prose and plain-text LearningResource JSON-LD.
    const lessonData = await lessonLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'variables-and-structure',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(lessonData.lesson.progressLessonId).toBe('math-s3-16-u1-variables-and-structure');
    expect(lessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(lessonData.renderedMath.excerptHtml).toContain('<math');
    expect(lessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain('<span class="katex">');
    expect(lessonData.renderedMath.parentGuideParagraphsHtml[0]).toContain('<span class="katex">');
    expect(lessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const lessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...lessonData,
        },
      },
    });
    expect(lessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/pre-algebra-expressions\/variables-and-structure"\s*\/?>/,
    );
    expect(lessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const lessonJsonLdMatches = [
      ...lessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(lessonJsonLdMatches).toHaveLength(1);
    expect(lessonJsonLdMatches[0][1]).not.toContain('$');
    const parsedLessonJsonLd = JSON.parse(lessonJsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    const serializedParsedLessonJsonLd = JSON.stringify(parsedLessonJsonLd);
    expect(serializedParsedLessonJsonLd).not.toContain('$');
    expect(serializedParsedLessonJsonLd).not.toContain('\\');
    expect(
      parsedLessonJsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.general.url);
    expect(lessonRender.body).toContain('What a Variable Really Means');
    expect(lessonRender.body).toContain('<span class="katex">');
    expect(lessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/variables-and-structure/practice"',
    );
    expect(lessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/like-terms-and-distributing"',
    );
    expect(lessonRender.body).toContain('Enters Unit 4');
    expect(lessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(lessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Practice server loader loads validated preAlgebraSpec + pre-rendered KaTeX map and hands off to Unit 4 Lesson 1.
    const practiceData = await practiceLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'variables-and-structure',
      },
      url: new URL(
        'https://studytree.org/learn/math/pre-algebra-expressions/variables-and-structure/practice?from=course',
      ),
    });
    expect(practiceData.courseSlug).toBe('pre-algebra-expressions');
    expect(practiceData.courseTitle).toBe('Pre-Algebra: Expressions & Early Equations');
    expect(practiceData.lesson.engine).toBe('prealgebra');
    expect(practiceData.lessonSpec).toBeNull();
    expect(practiceData.fractionsSpec).toBeNull();
    expect(practiceData.preAlgebraSpec).not.toBeNull();
    expect(practiceData.preAlgebraSpec?.id).toBe('math-s3-16-u1-variables-and-structure');
    expect(practiceData.preAlgebraSpec?.puzzles).toHaveLength(6);
    expect(practiceData.preAlgebraSpec?.isCourseFinale).toBe(false);
    expect(practiceData.priorCourseLessonsCompleted).toBe(false);
    expect(practiceData.nextLesson).toEqual({
      title: 'Combining Like Terms & Distributing',
      href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
    });
    expect(practiceData.exitHref).toBe('/learn/math/pre-algebra-expressions');

    const u1PracticeFromLearn = await practiceLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'variables-and-structure',
      },
      url: new URL(
        'https://studytree.org/learn/math/pre-algebra-expressions/variables-and-structure/practice?from=learn',
      ),
    });
    expect(u1PracticeFromLearn.nextLesson).toEqual({
      title: 'Combining Like Terms & Distributing',
      href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice?from=learn',
    });

    for (const key of [
      '2x+3',
      'x=5',
      'x=3',
      '3x',
      'x=4',
      'chk_l1_p1',
      'x+5',
      '2x',
      '2x+1',
      'chk_l1_p3_10',
      '3x+2',
      'x+10',
      '2x+6',
      '4x-2',
      '3(4)+2=14',
      'x+x+x',
      'x+2x',
      '30+x',
    ]) {
      expect(Object.hasOwn(practiceData.renderedMathMap, key), `missing key ${key}`).toBe(true);
      expect(practiceData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(practiceData.renderedMathMap[key], key).toContain('<math');
      expect(practiceData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    // Unit 4 Lesson 1 overview renders SSR KaTeX prose, Back to Unit 1 link, and plain-text JSON-LD.
    const u4LessonData = await lessonLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'like-terms-and-distributing',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(u4LessonData.lesson.progressLessonId).toBe('math-s3-16-u4-like-terms-and-distributing');
    expect(u4LessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(u4LessonData.renderedMath.excerptHtml).toContain('<math');
    expect(u4LessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(u4LessonData.renderedMath.parentGuideParagraphsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(u4LessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const u4LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...u4LessonData,
        },
      },
    });
    expect(u4LessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/pre-algebra-expressions\/like-terms-and-distributing"\s*\/?>/,
    );
    expect(u4LessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const u4JsonLdMatches = [
      ...u4LessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(u4JsonLdMatches).toHaveLength(1);
    const parsedU4JsonLd = JSON.parse(u4JsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    const serializedU4JsonLd = JSON.stringify(parsedU4JsonLd);
    expect(serializedU4JsonLd).not.toContain('$');
    expect(serializedU4JsonLd).not.toContain('\\');
    expect(
      parsedU4JsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.general.url);
    expect(u4LessonRender.body).toContain('Combining Like Terms &amp; Distributing');
    expect(u4LessonRender.body).toContain('<span class="katex">');
    expect(u4LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice"',
    );
    expect(u4LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/variables-and-structure"',
    );
    expect(u4LessonRender.body).toContain('Back to Unit 1');
    expect(u4LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/equations-as-balanced-scales"',
    );
    expect(u4LessonRender.body).toContain('Enters Unit 5');
    expect(u4LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(u4LessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 4 Lesson 1 practice loads validated preAlgebraSpec + SSR KaTeX map and hands off to Unit 5 Lesson 1.
    const u4PracticeData = await practiceLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'like-terms-and-distributing',
      },
      url: new URL(
        'https://studytree.org/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice?from=course',
      ),
    });
    expect(u4PracticeData.courseSlug).toBe('pre-algebra-expressions');
    expect(u4PracticeData.courseTitle).toBe('Pre-Algebra: Expressions & Early Equations');
    expect(u4PracticeData.lesson.engine).toBe('prealgebra');
    expect(u4PracticeData.lessonSpec).toBeNull();
    expect(u4PracticeData.fractionsSpec).toBeNull();
    expect(u4PracticeData.preAlgebraSpec).not.toBeNull();
    expect(u4PracticeData.preAlgebraSpec?.id).toBe('math-s3-16-u4-like-terms-and-distributing');
    expect(u4PracticeData.preAlgebraSpec?.puzzles).toHaveLength(6);
    expect(u4PracticeData.preAlgebraSpec?.isCourseFinale).toBe(false);
    expect(u4PracticeData.priorCourseLessonsCompleted).toBe(false);
    expect(u4PracticeData.nextLesson).toEqual({
      title: 'Equations as Balanced Scales',
      href: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice',
    });
    expect(u4PracticeData.exitHref).toBe('/learn/math/pre-algebra-expressions');

    const u4PracticeFromLearn = await practiceLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'like-terms-and-distributing',
      },
      url: new URL(
        'https://studytree.org/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice?from=learn',
      ),
    });
    expect(u4PracticeFromLearn.nextLesson).toEqual({
      title: 'Equations as Balanced Scales',
      href: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice?from=learn',
    });

    for (const key of [
      '2(x+1)=2x+2',
      '2x+3+x',
      '3x+3',
      '6x',
      '2x+4',
      '3x+5',
      '8x',
      'chk_l2_p2_a',
      'chk_l2_p2_b',
      '11!=16',
      '3(x+2)',
      '3x+6',
      '-2(x-5)',
      '-2x+10',
      '4x-x+2+5',
      '3x+7',
      '2(x+3)+x',
      '2x+6+x',
      'x=2',
      '-x',
    ]) {
      expect(Object.hasOwn(u4PracticeData.renderedMathMap, key), `missing U4 key ${key}`).toBe(
        true,
      );
      expect(u4PracticeData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(u4PracticeData.renderedMathMap[key], key).toContain('<math');
      expect(u4PracticeData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    // Unit 5 Lesson 1 overview renders SSR KaTeX prose, Back to Unit 4 link, and plain-text JSON-LD.
    const u5LessonData = await lessonLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'equations-as-balanced-scales',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(u5LessonData.lesson.progressLessonId).toBe('math-s3-16-u5-equations-as-balanced-scales');
    expect(u5LessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(u5LessonData.renderedMath.excerptHtml).toContain('<math');
    expect(u5LessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(u5LessonData.renderedMath.parentGuideParagraphsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(u5LessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const u5LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...u5LessonData,
        },
      },
    });
    expect(u5LessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/pre-algebra-expressions\/equations-as-balanced-scales"\s*\/?>/,
    );
    expect(u5LessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const u5JsonLdMatches = [
      ...u5LessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(u5JsonLdMatches).toHaveLength(1);
    const parsedU5JsonLd = JSON.parse(u5JsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    const serializedU5JsonLd = JSON.stringify(parsedU5JsonLd);
    expect(serializedU5JsonLd).not.toContain('$');
    expect(serializedU5JsonLd).not.toContain('\\');
    expect(
      parsedU5JsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.general.url);
    expect(u5LessonRender.body).toContain('Equations as Balanced Scales');
    expect(u5LessonRender.body).toContain('<span class="katex">');
    expect(u5LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice"',
    );
    expect(u5LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/like-terms-and-distributing"',
    );
    expect(u5LessonRender.body).toContain('Back to Unit 4');
    expect(u5LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/two-step-equations-undoing"',
    );
    expect(u5LessonRender.body).toContain('Two-Step Equations &amp; Undoing Order');
    expect(u5LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(u5LessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 5 Lesson 1 practice loads validated preAlgebraSpec + SSR KaTeX map and hands off to Unit 5 Lesson 2.
    const u5PracticeData = await practiceLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'equations-as-balanced-scales',
      },
      url: new URL(
        'https://studytree.org/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice?from=course',
      ),
    });
    expect(u5PracticeData.courseSlug).toBe('pre-algebra-expressions');
    expect(u5PracticeData.courseTitle).toBe('Pre-Algebra: Expressions & Early Equations');
    expect(u5PracticeData.lesson.engine).toBe('prealgebra');
    expect(u5PracticeData.lessonSpec).toBeNull();
    expect(u5PracticeData.fractionsSpec).toBeNull();
    expect(u5PracticeData.preAlgebraSpec).not.toBeNull();
    expect(u5PracticeData.preAlgebraSpec?.id).toBe('math-s3-16-u5-equations-as-balanced-scales');
    expect(u5PracticeData.preAlgebraSpec?.puzzles).toHaveLength(6);
    expect(u5PracticeData.preAlgebraSpec?.isCourseFinale).toBe(false);
    expect(u5PracticeData.priorCourseLessonsCompleted).toBe(false);
    expect(u5PracticeData.nextLesson).toEqual({
      title: 'Two-Step Equations & Undoing Order',
      href: '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice',
    });
    expect(u5PracticeData.exitHref).toBe('/learn/math/pre-algebra-expressions');

    const u5PracticeFromLearn = await practiceLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'equations-as-balanced-scales',
      },
      url: new URL(
        'https://studytree.org/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice?from=learn',
      ),
    });
    expect(u5PracticeFromLearn.nextLesson).toEqual({
      title: 'Two-Step Equations & Undoing Order',
      href: '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice?from=learn',
    });

    for (const key of [
      'x+2=6',
      '7+5=?+3',
      '7+5=9+3',
      '7+5',
      '?+3',
      '9+3',
      '12',
      'x+3=10',
      'x+4=11',
      'x+4',
      '11',
      'x+3',
      '10',
      'x+2=9',
      'x+2',
      '9',
      'x+1=8',
      'x+1',
      '8',
      'x=7',
      'x',
      '7',
      'chk_l3_p3',
      '3x=12',
      '3x',
      'x=4',
      '4',
      'chk_l3_p4',
      '2x+3=x+8',
      '2x+3',
      'x+8',
      'x+3=8',
      '2x=x+5',
      '2x',
      'x+5',
      'x=5',
      '5',
      'chk_l3_p5',
      '3x+2=x+10',
      '3x+2',
      'x+10',
      '2x=8',
      'x=2',
      'x=6',
      'x=8',
      'chk_l3_p6',
    ]) {
      expect(Object.hasOwn(u5PracticeData.renderedMathMap, key), `missing U5 key ${key}`).toBe(
        true,
      );
      expect(u5PracticeData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(u5PracticeData.renderedMathMap[key], key).toContain('<math');
      expect(u5PracticeData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    // Unit 5 Lesson 2 overview renders SSR KaTeX prose, Unit 5 back-link, and plain-text JSON-LD.
    const u5L2LessonData = await lessonLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'two-step-equations-undoing',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(u5L2LessonData.lesson.progressLessonId).toBe('math-s3-16-u5-two-step-equations-undoing');
    expect(u5L2LessonData.renderedMath.excerptHtml).toContain('<span class="katex">');
    expect(u5L2LessonData.renderedMath.excerptHtml).toContain('<math');
    expect(u5L2LessonData.renderedMath.roundGroupDescriptionsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(u5L2LessonData.renderedMath.parentGuideParagraphsHtml[0]).toContain(
      '<span class="katex">',
    );
    expect(u5L2LessonData.renderedMath.faqAnswersHtml[0]).toContain('<span class="katex">');

    const u5L2LessonRender = render(MathLessonPage, {
      props: {
        data: {
          ...guestPageData,
          ...u5L2LessonData,
        },
      },
    });
    expect(u5L2LessonRender.head).toMatch(
      /<link\s+rel="canonical"\s+href="https:\/\/studytree\.org\/learn\/math\/pre-algebra-expressions\/two-step-equations-undoing"\s*\/?>/,
    );
    expect(u5L2LessonRender.head).toMatch(/<meta\s+name="robots"\s+content="index, follow"\s*\/?>/);
    const u5L2JsonLdMatches = [
      ...u5L2LessonRender.head.matchAll(
        /<script\b[^>]*\btype="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
      ),
    ];
    expect(u5L2JsonLdMatches).toHaveLength(1);
    const parsedU5L2JsonLd = JSON.parse(u5L2JsonLdMatches[0][1]) as {
      '@graph': Record<string, unknown>[];
    };
    const serializedU5L2JsonLd = JSON.stringify(parsedU5L2JsonLd);
    expect(serializedU5L2JsonLd).not.toContain('$');
    expect(serializedU5L2JsonLd).not.toContain('\\');
    expect(
      parsedU5L2JsonLd['@graph'].find((node) => node['@type'] === 'LearningResource')?.['image'],
    ).toBe(OG_IMAGES.general.url);
    expect(u5L2LessonRender.body).toContain('Two-Step Equations &amp; Undoing Order');
    expect(u5L2LessonRender.body).toContain('<span class="katex">');
    expect(u5L2LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice"',
    );
    expect(u5L2LessonRender.body).toContain(
      'href="/learn/math/pre-algebra-expressions/equations-as-balanced-scales"',
    );
    expect(u5L2LessonRender.body).toContain('Equations as Balanced Scales');
    expect(u5L2LessonRender.body).not.toContain('plausible.quaintstudios.com');
    expect(u5L2LessonRender.body).not.toMatch(/<[a-z][^>]*\son[a-z]+\s*=/i);

    // Unit 5 Lesson 2 practice loads validated finale preAlgebraSpec + full SSR KaTeX map with nextLesson: null.
    const u5L2PracticeData = await practiceLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'two-step-equations-undoing',
      },
      url: new URL(
        'https://studytree.org/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice?from=course',
      ),
    });
    expect(u5L2PracticeData.courseSlug).toBe('pre-algebra-expressions');
    expect(u5L2PracticeData.courseTitle).toBe('Pre-Algebra: Expressions & Early Equations');
    expect(u5L2PracticeData.lesson.engine).toBe('prealgebra');
    expect(u5L2PracticeData.lessonSpec).toBeNull();
    expect(u5L2PracticeData.fractionsSpec).toBeNull();
    expect(u5L2PracticeData.preAlgebraSpec).not.toBeNull();
    expect(u5L2PracticeData.preAlgebraSpec?.id).toBe('math-s3-16-u5-two-step-equations-undoing');
    expect(u5L2PracticeData.preAlgebraSpec?.puzzles).toHaveLength(6);
    expect(u5L2PracticeData.preAlgebraSpec?.isCourseFinale).toBe(true);
    expect(u5L2PracticeData.priorCourseLessonsCompleted).toBe(false);
    expect(u5L2PracticeData.nextLesson).toBeNull();
    expect(u5L2PracticeData.exitHref).toBe('/learn/math/pre-algebra-expressions');

    for (const key of [
      '2x+1=9',
      '2x=8',
      'x=4',
      '2x+1',
      '9',
      '2x',
      '8',
      'x',
      '4',
      'chk_intro_l4',
      '2x+3=11',
      '2x+3',
      '11',
      'chk_l4_p1',
      '2x+6=14',
      'x+6=7',
      'x+3=7',
      'x=1',
      '2x+6',
      '14',
      'x+6',
      '7',
      'x+3',
      '1',
      'chk_l4_p2_bad',
      'chk_l4_p2_ok',
      '3(x+2)=15',
      'x+2=5',
      '3x+6=15',
      '3x=9',
      'x=3',
      '3(x+2)',
      '15',
      'x+2',
      '5',
      '3x+6',
      '3x',
      '3',
      'chk_l4_p3',
      '2x-5=9',
      '2x=14',
      'x=7',
      '2x-5',
      '+5',
      '-5',
      'chk_l4_p4',
      '-3x+4=13',
      '-3x=9',
      'x=-3',
      '-3x+4',
      '13',
      '-3x',
      '-3',
      'chk_l4_p5',
      '5x-7=2x+8',
      '3x-7=8',
      '5x=2x+15',
      '3x=15',
      'x=5',
      '5x-7',
      '2x+8',
      '3x-7',
      '5x',
      '2x+15',
      'chk_l4_p6',
      'x-2',
      '6',
    ]) {
      expect(Object.hasOwn(u5L2PracticeData.renderedMathMap, key), `missing U5 L2 key ${key}`).toBe(
        true,
      );
      expect(u5L2PracticeData.renderedMathMap[key], key).toContain('<span class="katex">');
      expect(u5L2PracticeData.renderedMathMap[key], key).toContain('<math');
      expect(u5L2PracticeData.renderedMathMap[key], key).not.toMatch(/\son[a-z]+\s*=/i);
    }

    // Missing prealgebra spec fails closed with 404.
    const failClosedPracticeLoad = _createMathPracticeLoad({
      loadPreAlgebraSpec: async () => null,
    });
    await expectHttp404(() =>
      failClosedPracticeLoad({
        params: {
          course: 'pre-algebra-expressions',
          lesson: 'two-step-equations-undoing',
        },
      }),
    );

    // Verified Pre-Algebra finale gating on live two-step-equations-undoing:
    // guest fails closed with zero Tenant DB reads; signed-in requires all 3 prior lessons completed.
    const preAlgebraManifest = await loadMathCourseManifest('pre-algebra-expressions');
    expect(preAlgebraManifest).not.toBeNull();
    if (preAlgebraManifest) {
      const makeSummary = (
        lessonId: string,
        status: 'completed' | 'mastered' = 'completed',
      ): LessonProgressSummary => ({
        profileId: 'self',
        lessonId,
        status,
        sessionsCompleted: 1,
        bestTier: status === 'mastered' ? 'strong' : 'growing',
        lastTier: status === 'mastered' ? 'strong' : 'growing',
        lastMode: 'standard',
        lastCompletedAt: '2026-12-30T12:00:00.000Z',
        updatedAt: '2026-12-30T12:00:00.000Z',
      });

      expect(
        _hasCompletedPriorCourseLessons(
          preAlgebraManifest,
          'math-s3-16-u5-two-step-equations-undoing',
          {},
        ),
      ).toBe(false);
      expect(
        _hasCompletedPriorCourseLessons(
          preAlgebraManifest,
          'math-s3-16-u5-two-step-equations-undoing',
          {
            'math-s3-16-u1-variables-and-structure': makeSummary(
              'math-s3-16-u1-variables-and-structure',
              'mastered',
            ),
            'math-s3-16-u4-like-terms-and-distributing': makeSummary(
              'math-s3-16-u4-like-terms-and-distributing',
            ),
          },
        ),
      ).toBe(false);
      expect(
        _hasCompletedPriorCourseLessons(
          preAlgebraManifest,
          'math-s3-16-u5-two-step-equations-undoing',
          {
            'math-s3-16-u1-variables-and-structure': makeSummary(
              'math-s3-16-u1-variables-and-structure',
              'mastered',
            ),
            'math-s3-16-u4-like-terms-and-distributing': makeSummary(
              'math-s3-16-u4-like-terms-and-distributing',
            ),
            'math-s3-16-u5-equations-as-balanced-scales': makeSummary(
              'math-s3-16-u5-equations-as-balanced-scales',
              'mastered',
            ),
          },
        ),
      ).toBe(true);
    }

    const signedInUser = {
      id: 'usr_maya',
      name: 'Maya Chen',
      email: 'maya@studytree.example',
      emailVerified: true,
      createdAt: new Date('2026-12-01T00:00:00.000Z'),
      updatedAt: new Date('2026-12-01T00:00:00.000Z'),
    };
    const makeStubTenantDb = (lessonIds: readonly string[]): TenantDb => {
      const now = new Date('2026-12-30T12:00:00.000Z');
      const rows: LessonProgressRow[] = lessonIds.map((lessonId) => ({
        profileId: 'self',
        lessonId,
        status: 'completed',
        sessionsCompleted: 1,
        bestTier: 'growing',
        lastTier: 'growing',
        lastMode: 'standard',
        lastCompletedAt: now,
        createdAt: now,
        updatedAt: now,
      }));
      return {
        select: () => ({
          from: () => ({
            where: () => ({
              orderBy: async () => rows,
            }),
          }),
        }),
      } as unknown as TenantDb;
    };

    let tenantReadCount = 0;
    let activeTenantDb: TenantDb | null = null;
    const finalePreAlgebraLoad = _createMathPracticeLoad({
      progressDeps: {
        tenantRouter: {
          getExistingTenantDb: async () => {
            tenantReadCount += 1;
            return activeTenantDb;
          },
        },
      },
    });

    // Guest session: fails closed to false with ZERO Tenant DB reads.
    const guestFinale = await finalePreAlgebraLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'two-step-equations-undoing',
      },
      locals: { user: undefined },
      cookies: makeEmptyCookies(),
    });
    expect(tenantReadCount).toBe(0);
    expect(guestFinale.priorCourseLessonsCompleted).toBe(false);

    // Signed-in user with no existing tenant DB: fails closed to false without provisioning.
    const signedInFinaleNoTenant = await finalePreAlgebraLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'two-step-equations-undoing',
      },
      locals: { user: signedInUser },
      cookies: makeEmptyCookies(),
    });
    expect(tenantReadCount).toBe(1);
    expect(signedInFinaleNoTenant.priorCourseLessonsCompleted).toBe(false);

    // Signed-in user with only 2 of 3 prior lessons completed: fails closed to false.
    activeTenantDb = makeStubTenantDb([
      'math-s3-16-u1-variables-and-structure',
      'math-s3-16-u4-like-terms-and-distributing',
    ]);
    const signedInTwoOfThree = await finalePreAlgebraLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'two-step-equations-undoing',
      },
      locals: { user: signedInUser },
      cookies: makeEmptyCookies(),
    });
    expect(tenantReadCount).toBe(2);
    expect(signedInTwoOfThree.priorCourseLessonsCompleted).toBe(false);

    // Signed-in user with all 3 prior lessons completed: verified true!
    activeTenantDb = makeStubTenantDb([
      'math-s3-16-u1-variables-and-structure',
      'math-s3-16-u4-like-terms-and-distributing',
      'math-s3-16-u5-equations-as-balanced-scales',
    ]);
    const signedInAllThree = await finalePreAlgebraLoad({
      params: {
        course: 'pre-algebra-expressions',
        lesson: 'two-step-equations-undoing',
      },
      locals: { user: signedInUser },
      cookies: makeEmptyCookies(),
    });
    expect(tenantReadCount).toBe(3);
    expect(signedInAllThree.priorCourseLessonsCompleted).toBe(true);
  });
});
