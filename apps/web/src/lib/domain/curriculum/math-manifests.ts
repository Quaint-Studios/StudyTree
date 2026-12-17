/**
 * Lazy per-course manifest loader for StudyTree Mathematics.
 * Bespoke course manifests (with full unit breakdowns, lesson details, and FAQs)
 * are dynamically imported on demand so /learn/math stays lightweight.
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

export type CurriculumPracticeEngine = 'subitizing' | null;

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
  readonly overviewHref: string | null;
  readonly practiceHref: string | null;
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
}

export interface LoadedMathLessonDetail {
  readonly manifest: CurriculumCourseManifest;
  readonly unit: CurriculumUnit;
  readonly lesson: CurriculumLessonDetail;
}

type BespokeCourseManifestModule = {
  readonly default: CurriculumCourseManifest;
};

type CourseManifestLoader = () => Promise<BespokeCourseManifestModule>;

const BESPOKE_MANIFEST_LOADERS: ReadonlyMap<string, CourseManifestLoader> = new Map([
  ['subitizing', () => import('./manifests/subitizing.ts')],
]);

const STAGE_EDUCATIONAL_LEVEL: Readonly<Record<MathStageNumber, string>> = {
  1: 'Early Childhood (Ages 2 to 6)',
  2: 'Elementary School (Ages 6 to 11)',
  3: 'Middle School (Ages 11 to 14)',
  4: 'High School (Ages 14 to 18)',
  5: 'Undergraduate',
  6: 'Graduate',
};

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
 * Returns true when a course slug has a bespoke manifest module registered for lazy loading.
 */
export function hasBespokeMathCourseManifest(courseSlug: string): boolean {
  if (!isValidCurriculumSlug(courseSlug, 'course')) {
    return false;
  }
  return BESPOKE_MANIFEST_LOADERS.has(courseSlug);
}

/**
 * Loads the full Course -> Unit -> Lesson manifest for a Mathematics course slug.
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
