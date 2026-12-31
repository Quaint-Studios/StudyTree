/**
 * Static registry of ready interactive Mathematics lessons and pure course-progress
 * rollup helpers. Keeps synchronous lesson-ID validation, guest claim title lookup,
 * and course catalog progress summaries decoupled from lazy course manifests.
 */

export interface ReadyMathLessonEntry {
  readonly id: string;
  readonly courseSlug: string;
  readonly lessonSlug: string;
  readonly title: string;
  readonly overviewHref: string;
  readonly practiceHref: string;
}

export type CourseProgressRollupStatus = 'none' | 'in_progress' | 'completed' | 'mastered';

export interface CourseProgressRollup {
  readonly totalReadyCount: number;
  readonly completedCount: number;
  readonly masteredCount: number;
  readonly status: CourseProgressRollupStatus;
}

export interface CourseProgressStatusRecord {
  readonly status: 'completed' | 'mastered';
}

export const READY_MATH_LESSONS: readonly ReadyMathLessonEntry[] = Object.freeze([
  Object.freeze({
    id: 'math-s1-01-subitizing',
    courseSlug: 'subitizing',
    lessonSlug: 'flash-and-five-frames',
    title: 'Flash & Five-Frames (2 to 8)',
    overviewHref: '/learn/math/subitizing/flash-and-five-frames',
    practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
  }),
  Object.freeze({
    id: 'math-s1-01-u2-seeing-five-as-parts',
    courseSlug: 'subitizing',
    lessonSlug: 'seeing-five-as-parts',
    title: 'Seeing 5 as Parts',
    overviewHref: '/learn/math/subitizing/seeing-five-as-parts',
    practiceHref: '/learn/math/subitizing/seeing-five-as-parts/practice',
  }),
  Object.freeze({
    id: 'math-s1-01-u2-building-six-to-ten-ten-frame',
    courseSlug: 'subitizing',
    lessonSlug: 'building-six-to-ten-ten-frame',
    title: 'Building 6 to 10 on a Ten-Frame',
    overviewHref: '/learn/math/subitizing/building-six-to-ten-ten-frame',
    practiceHref: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
  }),
  Object.freeze({
    id: 'math-s1-01-u4-parts-that-make-the-same-whole',
    courseSlug: 'subitizing',
    lessonSlug: 'parts-that-make-the-same-whole',
    title: 'Parts That Make the Same Whole',
    overviewHref: '/learn/math/subitizing/parts-that-make-the-same-whole',
    practiceHref: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
  }),
  Object.freeze({
    id: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
    courseSlug: 'fractions-decimals-percentages',
    lessonSlug: 'more-cuts-make-smaller-pieces',
    title: 'Why More Cuts Shrink Each Piece',
    overviewHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
    practiceHref:
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
  }),
  Object.freeze({
    id: 'math-s2-09-u1-fractions-on-the-number-line',
    courseSlug: 'fractions-decimals-percentages',
    lessonSlug: 'fractions-on-the-number-line',
    title: 'Fractions on the Number Line',
    overviewHref: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
    practiceHref:
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
  }),
  Object.freeze({
    id: 'math-s2-09-u2-same-size-different-cuts',
    courseSlug: 'fractions-decimals-percentages',
    lessonSlug: 'same-size-different-cuts',
    title: 'Same Size, Different Cuts',
    overviewHref: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
    practiceHref: '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
  }),
  Object.freeze({
    id: 'math-s2-09-u2-benchmark-comparing',
    courseSlug: 'fractions-decimals-percentages',
    lessonSlug: 'benchmark-comparing',
    title: 'Smart Comparing and Benchmarks',
    overviewHref: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
    practiceHref: '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
  }),
  Object.freeze({
    id: 'math-s3-16-u1-variables-and-structure',
    courseSlug: 'pre-algebra-expressions',
    lessonSlug: 'variables-and-structure',
    title: 'What a Variable Really Means',
    overviewHref: '/learn/math/pre-algebra-expressions/variables-and-structure',
    practiceHref: '/learn/math/pre-algebra-expressions/variables-and-structure/practice',
  }),
  Object.freeze({
    id: 'math-s3-16-u4-like-terms-and-distributing',
    courseSlug: 'pre-algebra-expressions',
    lessonSlug: 'like-terms-and-distributing',
    title: 'Combining Like Terms & Distributing',
    overviewHref: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
    practiceHref: '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
  }),
  Object.freeze({
    id: 'math-s3-16-u5-equations-as-balanced-scales',
    courseSlug: 'pre-algebra-expressions',
    lessonSlug: 'equations-as-balanced-scales',
    title: 'Equations as Balanced Scales',
    overviewHref: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
    practiceHref: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice',
  }),
  Object.freeze({
    id: 'math-s3-16-u5-two-step-equations-undoing',
    courseSlug: 'pre-algebra-expressions',
    lessonSlug: 'two-step-equations-undoing',
    title: 'Two-Step Equations & Undoing Order',
    overviewHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
    practiceHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice',
  }),
]);

const EMPTY_READY_LESSONS: readonly ReadyMathLessonEntry[] = Object.freeze([]);
const EMPTY_READY_LESSON_IDS: readonly string[] = Object.freeze([]);

const READY_MATH_LESSON_BY_ID: ReadonlyMap<string, ReadyMathLessonEntry> = new Map(
  READY_MATH_LESSONS.map((entry) => [entry.id, entry]),
);

const READY_MATH_LESSONS_BY_COURSE_SLUG: ReadonlyMap<string, readonly ReadyMathLessonEntry[]> =
  (() => {
    const grouped = new Map<string, ReadyMathLessonEntry[]>();
    for (const entry of READY_MATH_LESSONS) {
      const bucket = grouped.get(entry.courseSlug);
      if (bucket) {
        bucket.push(entry);
      } else {
        grouped.set(entry.courseSlug, [entry]);
      }
    }
    return new Map(
      Array.from(grouped.entries(), ([courseSlug, entries]) => [
        courseSlug,
        Object.freeze(entries),
      ]),
    );
  })();

const READY_MATH_LESSON_IDS_BY_COURSE_SLUG: ReadonlyMap<string, readonly string[]> = new Map(
  Array.from(READY_MATH_LESSONS_BY_COURSE_SLUG.entries(), ([courseSlug, entries]) => [
    courseSlug,
    Object.freeze(entries.map((entry) => entry.id)),
  ]),
);

/**
 * Looks up a ready Mathematics lesson entry by canonical lesson ID using a prototype-safe map.
 */
export function getReadyMathLessonById(lessonId: string): ReadyMathLessonEntry | null {
  if (typeof lessonId !== 'string' || lessonId.length === 0) {
    return null;
  }
  return READY_MATH_LESSON_BY_ID.get(lessonId) ?? null;
}

/**
 * Lists all ready Mathematics lessons belonging to a given course slug in curriculum order.
 */
export function getReadyMathLessonsForCourse(courseSlug: string): readonly ReadyMathLessonEntry[] {
  if (typeof courseSlug !== 'string' || courseSlug.length === 0) {
    return EMPTY_READY_LESSONS;
  }
  return READY_MATH_LESSONS_BY_COURSE_SLUG.get(courseSlug) ?? EMPTY_READY_LESSONS;
}

/**
 * Lists canonical ready lesson IDs belonging to a given course slug in curriculum order.
 */
export function getReadyMathLessonIdsForCourse(courseSlug: string): readonly string[] {
  if (typeof courseSlug !== 'string' || courseSlug.length === 0) {
    return EMPTY_READY_LESSON_IDS;
  }
  return READY_MATH_LESSON_IDS_BY_COURSE_SLUG.get(courseSlug) ?? EMPTY_READY_LESSON_IDS;
}

/**
 * Aggregates course-level completion and mastery counts across a course's ready lesson IDs.
 * Uses Object.hasOwn so progress lookups remain prototype-safe and never fall back to course IDs.
 */
export function getCourseProgressRollup(
  readyLessonIds: readonly string[],
  progressByLessonId: Readonly<Record<string, CourseProgressStatusRecord>> | null | undefined,
): CourseProgressRollup {
  const uniqueIds = new Set<string>();
  for (const lessonId of readyLessonIds) {
    if (typeof lessonId === 'string' && lessonId.length > 0) {
      uniqueIds.add(lessonId);
    }
  }

  const totalReadyCount = uniqueIds.size;
  if (totalReadyCount === 0) {
    return {
      totalReadyCount: 0,
      completedCount: 0,
      masteredCount: 0,
      status: 'none',
    };
  }

  let completedCount = 0;
  let masteredCount = 0;

  if (progressByLessonId && typeof progressByLessonId === 'object') {
    for (const lessonId of uniqueIds) {
      if (!Object.hasOwn(progressByLessonId, lessonId)) {
        continue;
      }
      const record = progressByLessonId[lessonId];
      if (!record || typeof record !== 'object') {
        continue;
      }
      if (record.status === 'mastered') {
        completedCount += 1;
        masteredCount += 1;
      } else if (record.status === 'completed') {
        completedCount += 1;
      }
    }
  }

  let status: CourseProgressRollupStatus;
  if (completedCount === 0) {
    status = 'none';
  } else if (masteredCount === totalReadyCount) {
    status = 'mastered';
  } else if (completedCount === totalReadyCount) {
    status = 'completed';
  } else {
    status = 'in_progress';
  }

  return {
    totalReadyCount,
    completedCount,
    masteredCount,
    status,
  };
}
