/**
 * Pure sequential navigation helpers for adjacent Mathematics courses and lessons.
 * Follows the canonical catalog order in MATH_COURSES and flattened unit order in
 * each course manifest without coupling to SvelteKit or DOM state.
 */

import {
  MATH_COURSES,
  getMathCourseHref,
  type CurriculumCourseSummary,
} from '#lib/domain/curriculum/math-courses.ts';
import type {
  CurriculumCourseManifest,
  CurriculumLessonDetail,
  CurriculumUnit,
} from '#lib/domain/curriculum/math-manifests.ts';
import { hasMathCourseSyllabus } from '#lib/domain/curriculum/syllabi/index.ts';

export interface SequencePagerItem {
  readonly href: string;
  readonly title: string;
  readonly meta: string;
  readonly statusLabel: string | null;
  readonly badge: string | null;
}

export interface SequenceNavigation {
  readonly prev: SequencePagerItem | null;
  readonly next: SequencePagerItem | null;
}

const COURSE_INDEX_BY_SLUG: ReadonlyMap<string, number> = new Map(
  MATH_COURSES.map((course, index) => [course.slug, index]),
);

function buildCoursePagerItem(
  neighbor: CurriculumCourseSummary,
  currentStageNumber: number,
  direction: 'prev' | 'next',
): SequencePagerItem {
  const statusLabel =
    neighbor.status === 'ready'
      ? null
      : hasMathCourseSyllabus(neighbor.slug)
        ? 'Open syllabus'
        : 'Planned';

  let badge: string | null = null;
  if (neighbor.stageNumber !== currentStageNumber) {
    badge =
      direction === 'next'
        ? `Enters Stage ${neighbor.stageNumber}`
        : `Back to Stage ${neighbor.stageNumber}`;
  }

  return {
    href: getMathCourseHref(neighbor.slug),
    title: `${neighbor.num}. ${neighbor.title}`,
    meta: `Stage ${neighbor.stageNumber}`,
    statusLabel,
    badge,
  };
}

/**
 * Returns the immediate previous and next courses in the canonical Mathematics catalog order.
 * Returns null for unknown slugs.
 */
export function getAdjacentMathCourses(courseSlug: string): SequenceNavigation | null {
  const index = COURSE_INDEX_BY_SLUG.get(courseSlug);
  if (index === undefined) {
    return null;
  }

  const current = MATH_COURSES[index];
  if (!current) {
    return null;
  }

  const prevCourse = index > 0 ? (MATH_COURSES[index - 1] ?? null) : null;
  const nextCourse = index + 1 < MATH_COURSES.length ? (MATH_COURSES[index + 1] ?? null) : null;

  return {
    prev: prevCourse ? buildCoursePagerItem(prevCourse, current.stageNumber, 'prev') : null,
    next: nextCourse ? buildCoursePagerItem(nextCourse, current.stageNumber, 'next') : null,
  };
}

interface FlattenedLessonEntry {
  readonly unit: CurriculumUnit;
  readonly lesson: CurriculumLessonDetail;
}

function buildLessonPagerItem(
  entry: FlattenedLessonEntry,
  currentUnitNumber: number,
  direction: 'prev' | 'next',
): SequencePagerItem | null {
  if (!entry.lesson.overviewHref) {
    return null;
  }

  const isUnitTransition = entry.unit.unitNumber !== currentUnitNumber;
  const badge = isUnitTransition
    ? direction === 'next'
      ? `Enters Unit ${entry.unit.unitNumber}`
      : `Back to Unit ${entry.unit.unitNumber}`
    : null;

  return {
    href: entry.lesson.overviewHref,
    title: entry.lesson.title,
    meta: isUnitTransition ? '' : `Unit ${entry.unit.unitNumber}`,
    statusLabel: entry.lesson.status === 'ready' ? null : 'Planned',
    badge,
  };
}

/**
 * Returns the immediate previous and next navigable lessons within a course manifest.
 * Returns null when the lesson is unknown or has no navigable sibling overview pages.
 */
export function getAdjacentMathLessons(
  manifest: CurriculumCourseManifest,
  lessonSlug: string,
): SequenceNavigation | null {
  const navigableEntries: FlattenedLessonEntry[] = [];
  for (const unit of manifest.units) {
    for (const lesson of unit.lessons) {
      if (lesson.overviewHref) {
        navigableEntries.push({ unit, lesson });
      }
    }
  }

  const index = navigableEntries.findIndex((entry) => entry.lesson.slug === lessonSlug);
  if (index === -1) {
    return null;
  }

  const current = navigableEntries[index];
  if (!current) {
    return null;
  }

  const prevEntry = index > 0 ? (navigableEntries[index - 1] ?? null) : null;
  const nextEntry =
    index + 1 < navigableEntries.length ? (navigableEntries[index + 1] ?? null) : null;

  const prev = prevEntry ? buildLessonPagerItem(prevEntry, current.unit.unitNumber, 'prev') : null;
  const next = nextEntry ? buildLessonPagerItem(nextEntry, current.unit.unitNumber, 'next') : null;

  if (!prev && !next) {
    return null;
  }

  return { prev, next };
}
