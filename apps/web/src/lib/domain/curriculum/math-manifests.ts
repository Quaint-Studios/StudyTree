/**
 * Lazy per-course manifest loader for StudyTree Mathematics.
 * Bespoke course manifests and authored Open Syllabus definitions are
 * dynamically imported on demand so /learn/math stays lightweight.
 */

import type { LessonOverviewContent } from '#lib/domain/curriculum/catalog.ts';
import { isValidCurriculumSlug } from '#lib/domain/curriculum/dag.ts';
import {
  getMathCourseBySlug,
  getMathCourseHref,
  type CurriculumCourseSummary,
  type MathCourseReviewStatus,
  type MathStageNumber,
} from '#lib/domain/curriculum/math-courses.ts';
import {
  hasMathCourseSyllabus,
  loadMathCourseSyllabus,
} from '#lib/domain/curriculum/syllabi/index.ts';
import type {
  CourseMisconception,
  CourseSyllabusFaq,
  MathCourseSyllabus,
} from '#lib/domain/curriculum/syllabi/types.ts';
import type { OgImageKey } from '#lib/domain/seo/metadata.ts';

export type CurriculumPracticeEngine = 'subitizing' | 'fractions' | 'prealgebra' | null;

export interface CurriculumLessonDetail {
  readonly id: string;
  readonly progressLessonId: string;
  readonly slug: string;
  readonly courseSlug: string;
  readonly unitNumber: number;
  readonly lessonNumber: number;
  readonly title: string;
  readonly subtitle: string;
  readonly description: string;
  readonly status: 'ready' | 'upcoming';
  readonly engine: CurriculumPracticeEngine;
  readonly specId?: string;
  readonly overviewHref: string | null;
  readonly practiceHref: string | null;
  readonly updatedAt?: string;
  readonly ogImageKey?: OgImageKey;
  readonly timeRequired?: string;
  readonly reviewStatus?: MathCourseReviewStatus;
  readonly reviewUrl?: string;
  readonly educationalLevel?: string;
  readonly teaches?: readonly string[];
  readonly overviewContent?: LessonOverviewContent;
}

export interface CurriculumUnit {
  readonly id: string;
  readonly unitNumber: number;
  readonly label: string;
  readonly title: string;
  readonly description: string;
  readonly status: 'ready' | 'upcoming';
  readonly lessons: readonly CurriculumLessonDetail[];
}

export interface CurriculumCourseManifest {
  readonly course: CurriculumCourseSummary;
  readonly isSynthesized: boolean;
  readonly hasRichSyllabus: boolean;
  readonly updatedAt?: string;
  readonly ogImageKey: OgImageKey;
  readonly typicalAgeRange: string;
  readonly courseWorkload?: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly excerpt: string;
  readonly educationalLevel: string;
  readonly courseHref: string;
  readonly featuredLessonSlug: string | null;
  readonly readyLessonCount: number;
  readonly totalLessonCount: number;
  readonly units: readonly CurriculumUnit[];
  readonly prerequisiteBridgeNotes?: Readonly<Record<string, string>>;
  readonly milestones?: readonly string[];
  readonly misconceptions?: readonly CourseMisconception[];
  readonly faqs?: readonly CourseSyllabusFaq[];
}

export interface LoadedMathLessonDetail {
  readonly manifest: CurriculumCourseManifest;
  readonly unit: CurriculumUnit;
  readonly lesson: CurriculumLessonDetail;
}

export interface LiveMathLessonSeoEntry {
  readonly lessonSlug: string;
  readonly path: string;
  readonly updatedAt: string;
}

export interface LiveMathCourseSeoEntry {
  readonly courseSlug: string;
  readonly path: string;
  readonly updatedAt: string;
  readonly readyLessons: readonly LiveMathLessonSeoEntry[];
}

type BespokeCourseManifestModule = {
  readonly default: CurriculumCourseManifest;
};

type CourseManifestLoader = () => Promise<BespokeCourseManifestModule>;

const BESPOKE_MANIFEST_LOADERS: ReadonlyMap<string, CourseManifestLoader> = new Map<
  string,
  CourseManifestLoader
>([
  ['subitizing', () => import('./manifests/subitizing.ts')],
  ['fractions-decimals-percentages', () => import('./manifests/fractions-decimals-percentages.ts')],
  ['pre-algebra-expressions', () => import('./manifests/pre-algebra-expressions.ts')],
]);

/**
 * Lightweight synchronous SEO registry of live Mathematics courses and ready lessons.
 * Keeps /sitemap.xml fast on Cloudflare Workers without importing full course manifests.
 */
export const LIVE_MATH_SEO_ENTRIES: readonly LiveMathCourseSeoEntry[] = [
  {
    courseSlug: 'subitizing',
    path: '/learn/math/subitizing',
    updatedAt: '2026-12-25',
    readyLessons: [
      {
        lessonSlug: 'flash-and-five-frames',
        path: '/learn/math/subitizing/flash-and-five-frames',
        updatedAt: '2026-12-20',
      },
      {
        lessonSlug: 'seeing-five-as-parts',
        path: '/learn/math/subitizing/seeing-five-as-parts',
        updatedAt: '2026-12-25',
      },
      {
        lessonSlug: 'building-six-to-ten-ten-frame',
        path: '/learn/math/subitizing/building-six-to-ten-ten-frame',
        updatedAt: '2026-12-25',
      },
      {
        lessonSlug: 'parts-that-make-the-same-whole',
        path: '/learn/math/subitizing/parts-that-make-the-same-whole',
        updatedAt: '2026-12-25',
      },
    ],
  },
  {
    courseSlug: 'fractions-decimals-percentages',
    path: '/learn/math/fractions-decimals-percentages',
    updatedAt: '2026-12-28',
    readyLessons: [
      {
        lessonSlug: 'more-cuts-make-smaller-pieces',
        path: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
        updatedAt: '2026-12-28',
      },
      {
        lessonSlug: 'fractions-on-the-number-line',
        path: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
        updatedAt: '2026-12-28',
      },
      {
        lessonSlug: 'same-size-different-cuts',
        path: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
        updatedAt: '2026-12-28',
      },
      {
        lessonSlug: 'benchmark-comparing',
        path: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
        updatedAt: '2026-12-28',
      },
    ],
  },
  {
    courseSlug: 'pre-algebra-expressions',
    path: '/learn/math/pre-algebra-expressions',
    updatedAt: '2026-12-30',
    readyLessons: [
      {
        lessonSlug: 'variables-and-structure',
        path: '/learn/math/pre-algebra-expressions/variables-and-structure',
        updatedAt: '2026-12-30',
      },
      {
        lessonSlug: 'like-terms-and-distributing',
        path: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
        updatedAt: '2026-12-30',
      },
      {
        lessonSlug: 'equations-as-balanced-scales',
        path: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
        updatedAt: '2026-12-30',
      },
      {
        lessonSlug: 'two-step-equations-undoing',
        path: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
        updatedAt: '2026-12-30',
      },
    ],
  },
];

const STAGE_EDUCATIONAL_LEVEL: Readonly<Record<MathStageNumber, string>> = {
  1: 'Early Childhood (Ages 2 to 6)',
  2: 'Elementary School (Ages 6 to 11)',
  3: 'Middle School (Ages 11 to 14)',
  4: 'High School (Ages 14 to 18)',
  5: 'Undergraduate',
  6: 'Graduate',
};

export const STAGE_TYPICAL_AGE_RANGE: Readonly<Record<MathStageNumber, string>> = {
  1: '2-6',
  2: '6-11',
  3: '11-14',
  4: '14-18',
  5: '18-22',
  6: '22-',
};

function buildSyllabusCourseManifest(
  course: CurriculumCourseSummary,
  syllabus: MathCourseSyllabus,
): CurriculumCourseManifest {
  const units: CurriculumUnit[] = syllabus.units.map((unit) => ({
    id: `${course.id}-u${unit.unitNumber}`,
    unitNumber: unit.unitNumber,
    label: `Unit ${unit.unitNumber}`,
    title: unit.title,
    description: unit.description,
    status: 'upcoming',
    lessons: [],
  }));

  return {
    course,
    isSynthesized: false,
    hasRichSyllabus: true,
    updatedAt: syllabus.updatedAt,
    ogImageKey: syllabus.ogImageKey ?? 'general',
    typicalAgeRange: syllabus.typicalAgeRange,
    seoTitle: syllabus.seoTitle,
    seoDescription: syllabus.seoDescription,
    excerpt: syllabus.excerpt,
    educationalLevel: STAGE_EDUCATIONAL_LEVEL[course.stageNumber],
    courseHref: getMathCourseHref(course.slug),
    featuredLessonSlug: course.featuredLessonSlug ?? null,
    readyLessonCount: 0,
    totalLessonCount: 0,
    units,
    milestones: syllabus.milestones,
    misconceptions: syllabus.misconceptions,
    faqs: syllabus.faqs,
  };
}

function synthesizeUpcomingCourseManifest(
  course: CurriculumCourseSummary,
): CurriculumCourseManifest {
  const units: CurriculumUnit[] = [];
  for (let unitNumber = 1; unitNumber <= course.unitCount; unitNumber += 1) {
    units.push({
      id: `${course.id}-u${unitNumber}`,
      unitNumber,
      label: `Unit ${unitNumber}`,
      title: `Unit ${unitNumber}`,
      description: 'Coming soon.',
      status: 'upcoming',
      lessons: [],
    });
  }

  return {
    course,
    isSynthesized: true,
    hasRichSyllabus: false,
    ogImageKey: 'general',
    typicalAgeRange: STAGE_TYPICAL_AGE_RANGE[course.stageNumber],
    seoTitle: `${course.title} (Stage ${course.stageNumber} Math) | StudyTree`,
    seoDescription: course.description,
    excerpt: course.description,
    educationalLevel: STAGE_EDUCATIONAL_LEVEL[course.stageNumber],
    courseHref: getMathCourseHref(course.slug),
    featuredLessonSlug: course.featuredLessonSlug ?? null,
    readyLessonCount: 0,
    totalLessonCount: 0,
    units,
  };
}

/**
 * Returns the registered bespoke Mathematics course slugs in registry order.
 */
export function listBespokeMathCourseSlugs(): readonly string[] {
  return Array.from(BESPOKE_MANIFEST_LOADERS.keys());
}

/**
 * Returns true when a course slug has a bespoke manifest module registered for lazy loading.
 */
export function hasBespokeMathCourseManifest(courseSlug: string): boolean {
  if (!isValidCurriculumSlug(courseSlug, 'course')) {
    return false;
  }
  return BESPOKE_MANIFEST_LOADERS.has(courseSlug);
}

/**
 * Returns true when a Mathematics course page is backed by either a live bespoke
 * manifest or an authored Open Syllabus and should be advertised for indexing.
 */
export function isMathCourseIndexable(courseSlug: string): boolean {
  return hasBespokeMathCourseManifest(courseSlug) || hasMathCourseSyllabus(courseSlug);
}

/**
 * Loads the full Course -> Unit -> Lesson manifest for a Mathematics course slug.
 * Checks live bespoke manifests first, then authored Open Syllabi, and falls back
 * to a synthesized upcoming preview for unauthored courses.
 * Returns null for invalid, reserved, or unknown course slugs.
 */
export async function loadMathCourseManifest(
  courseSlug: string,
): Promise<CurriculumCourseManifest | null> {
  if (!isValidCurriculumSlug(courseSlug, 'course')) {
    return null;
  }

  const course = getMathCourseBySlug(courseSlug);
  if (!course) {
    return null;
  }

  const loader = BESPOKE_MANIFEST_LOADERS.get(course.slug);
  if (loader) {
    const manifestModule = await loader();
    return manifestModule.default;
  }

  const syllabus = await loadMathCourseSyllabus(course.slug, course.stageNumber);
  if (syllabus) {
    return buildSyllabusCourseManifest(course, syllabus);
  }

  return synthesizeUpcomingCourseManifest(course);
}

/**
 * Loads a specific lesson detail inside a Mathematics course manifest.
 * Rejects reserved slugs (including "practice") and unknown course/lesson pairs with null.
 */
export async function loadMathLessonDetail(
  courseSlug: string,
  lessonSlug: string,
): Promise<LoadedMathLessonDetail | null> {
  if (
    !isValidCurriculumSlug(courseSlug, 'course') ||
    !isValidCurriculumSlug(lessonSlug, 'lesson')
  ) {
    return null;
  }

  const manifest = await loadMathCourseManifest(courseSlug);
  if (!manifest) {
    return null;
  }

  for (const unit of manifest.units) {
    for (const lesson of unit.lessons) {
      if (lesson.slug === lessonSlug) {
        return { manifest, unit, lesson };
      }
    }
  }

  return null;
}
