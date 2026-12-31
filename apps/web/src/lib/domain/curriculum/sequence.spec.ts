import { describe, expect, it } from 'vitest';
import { MATH_COURSES } from '#lib/domain/curriculum/math-courses.ts';
import {
  loadMathCourseManifest,
  type CurriculumCourseManifest,
} from '#lib/domain/curriculum/math-manifests.ts';
import { getAdjacentMathCourses, getAdjacentMathLessons } from '#lib/domain/curriculum/sequence.ts';

describe('getAdjacentMathCourses', () => {
  it('returns next-only navigation for the first course and omits live status labels', () => {
    const nav = getAdjacentMathCourses('subitizing');
    expect(nav).not.toBeNull();
    expect(nav?.prev).toBeNull();
    expect(nav?.next).toEqual({
      href: '/learn/math/counting-cardinality',
      title: '02. Counting & Cardinality',
      meta: 'Stage 1',
      statusLabel: 'Open syllabus',
      badge: null,
    });
  });

  it('omits statusLabel when an adjacent course is ready', () => {
    const nav = getAdjacentMathCourses('counting-cardinality');
    expect(nav).not.toBeNull();
    expect(nav?.prev).toEqual({
      href: '/learn/math/subitizing',
      title: '01. Subitizing',
      meta: 'Stage 1',
      statusLabel: null,
      badge: null,
    });
    expect(nav?.next?.href).toBe('/learn/math/pattern-recognition');
    expect(nav?.next?.statusLabel).toBe('Open syllabus');
  });

  it('marks stage boundaries cleanly in both directions and labels Stage 2 to 6 neighbors as Open syllabus', () => {
    const endOfStage1 = getAdjacentMathCourses('comparative-measurement');
    expect(endOfStage1?.next?.href).toBe('/learn/math/number-sense-place-value');
    expect(endOfStage1?.next?.badge).toBe('Enters Stage 2');
    expect(endOfStage1?.next?.statusLabel).toBe('Open syllabus');

    const startOfStage2 = getAdjacentMathCourses('number-sense-place-value');
    expect(startOfStage2?.prev?.href).toBe('/learn/math/comparative-measurement');
    expect(startOfStage2?.prev?.badge).toBe('Back to Stage 1');
    expect(startOfStage2?.prev?.statusLabel).toBe('Open syllabus');
    expect(startOfStage2?.next?.statusLabel).toBe('Open syllabus');

    const liveCourseHrefs = new Set([
      '/learn/math/subitizing',
      '/learn/math/fractions-decimals-percentages',
      '/learn/math/pre-algebra-expressions',
    ]);

    for (const course of MATH_COURSES) {
      const nav = getAdjacentMathCourses(course.slug);
      expect(nav, course.slug).not.toBeNull();
      if (!nav) continue;

      if (nav.prev) {
        if (liveCourseHrefs.has(nav.prev.href)) {
          expect(nav.prev.statusLabel).toBeNull();
        } else {
          expect(nav.prev.statusLabel, `${course.slug} prev`).toBe('Open syllabus');
        }
        expect(nav.prev.statusLabel).not.toBe('Live');
      }

      if (nav.next) {
        if (liveCourseHrefs.has(nav.next.href)) {
          expect(nav.next.statusLabel).toBeNull();
        } else {
          expect(nav.next.statusLabel, `${course.slug} next`).toBe('Open syllabus');
        }
        expect(nav.next.statusLabel).not.toBe('Live');
      }
    }

    const arithmeticNav = getAdjacentMathCourses('arithmetic');
    expect(arithmeticNav?.next).toEqual({
      href: '/learn/math/fractions-decimals-percentages',
      title: '09. Fractions, Decimals & Percentages',
      meta: 'Stage 2',
      statusLabel: null,
      badge: null,
    });
    const orderOfOpsNav = getAdjacentMathCourses('order-of-operations');
    expect(orderOfOpsNav?.prev).toEqual({
      href: '/learn/math/fractions-decimals-percentages',
      title: '09. Fractions, Decimals & Percentages',
      meta: 'Stage 2',
      statusLabel: null,
      badge: null,
    });

    const ratiosNav = getAdjacentMathCourses('ratios-rates-proportions');
    expect(ratiosNav?.next).toEqual({
      href: '/learn/math/pre-algebra-expressions',
      title: '16. Pre-Algebra: Expressions & Early Equations',
      meta: 'Stage 3',
      statusLabel: null,
      badge: null,
    });
    const linearNav = getAdjacentMathCourses('linear-equations-inequalities');
    expect(linearNav?.prev).toEqual({
      href: '/learn/math/pre-algebra-expressions',
      title: '16. Pre-Algebra: Expressions & Early Equations',
      meta: 'Stage 3',
      statusLabel: null,
      badge: null,
    });
  });

  it('returns prev-only navigation for the final catalog course and null for unknown or prototype slugs', () => {
    const lastCourse = MATH_COURSES[MATH_COURSES.length - 1];
    expect(lastCourse).toBeDefined();
    if (!lastCourse) return;

    const lastNav = getAdjacentMathCourses(lastCourse.slug);
    expect(lastNav?.prev).not.toBeNull();
    expect(lastNav?.next).toBeNull();

    for (const badSlug of ['', 'unknown-course', '__proto__', 'constructor', 'toString']) {
      expect(getAdjacentMathCourses(badSlug)).toBeNull();
    }
  });
});

describe('getAdjacentMathLessons', () => {
  it('links live Subitizing lessons across units and returns null when a course has only one navigable lesson overview', async () => {
    const subitizing = await loadMathCourseManifest('subitizing');
    expect(subitizing).not.toBeNull();
    if (!subitizing) return;

    expect(getAdjacentMathLessons(subitizing, 'flash-and-five-frames')).toEqual({
      prev: null,
      next: {
        href: '/learn/math/subitizing/seeing-five-as-parts',
        title: 'Seeing 5 as Parts',
        meta: '',
        statusLabel: null,
        badge: 'Enters Unit 2',
      },
    });
    expect(getAdjacentMathLessons(subitizing, 'seeing-five-as-parts')).toEqual({
      prev: {
        href: '/learn/math/subitizing/flash-and-five-frames',
        title: 'Flash & Five-Frames (2 to 8)',
        meta: '',
        statusLabel: null,
        badge: 'Back to Unit 1',
      },
      next: {
        href: '/learn/math/subitizing/building-six-to-ten-ten-frame',
        title: 'Building 6 to 10 on a Ten-Frame',
        meta: 'Unit 2',
        statusLabel: null,
        badge: null,
      },
    });
    expect(getAdjacentMathLessons(subitizing, 'building-six-to-ten-ten-frame')).toEqual({
      prev: {
        href: '/learn/math/subitizing/seeing-five-as-parts',
        title: 'Seeing 5 as Parts',
        meta: 'Unit 2',
        statusLabel: null,
        badge: null,
      },
      next: {
        href: '/learn/math/subitizing/parts-that-make-the-same-whole',
        title: 'Parts That Make the Same Whole',
        meta: '',
        statusLabel: null,
        badge: 'Enters Unit 4',
      },
    });
    expect(getAdjacentMathLessons(subitizing, 'parts-that-make-the-same-whole')).toEqual({
      prev: {
        href: '/learn/math/subitizing/building-six-to-ten-ten-frame',
        title: 'Building 6 to 10 on a Ten-Frame',
        meta: '',
        statusLabel: null,
        badge: 'Back to Unit 2',
      },
      next: null,
    });

    const singleLessonManifest: CurriculumCourseManifest = {
      ...subitizing,
      readyLessonCount: 1,
      units: [
        {
          ...subitizing.units[0]!,
          lessons: [subitizing.units[0]!.lessons[0]!],
        },
      ],
    };
    expect(getAdjacentMathLessons(singleLessonManifest, 'flash-and-five-frames')).toBeNull();

    const fractions = await loadMathCourseManifest('fractions-decimals-percentages');
    expect(fractions).not.toBeNull();
    if (!fractions) return;
    expect(getAdjacentMathLessons(fractions, 'more-cuts-make-smaller-pieces')).toEqual({
      prev: null,
      next: {
        href: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
        title: 'Fractions on the Number Line',
        meta: 'Unit 1',
        statusLabel: null,
        badge: null,
      },
    });
    expect(getAdjacentMathLessons(fractions, 'fractions-on-the-number-line')).toEqual({
      prev: {
        href: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
        title: 'Why More Cuts Shrink Each Piece',
        meta: 'Unit 1',
        statusLabel: null,
        badge: null,
      },
      next: {
        href: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
        title: 'Same Size, Different Cuts',
        meta: '',
        statusLabel: null,
        badge: 'Enters Unit 2',
      },
    });
    expect(getAdjacentMathLessons(fractions, 'same-size-different-cuts')).toEqual({
      prev: {
        href: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
        title: 'Fractions on the Number Line',
        meta: '',
        statusLabel: null,
        badge: 'Back to Unit 1',
      },
      next: {
        href: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
        title: 'Smart Comparing and Benchmarks',
        meta: 'Unit 2',
        statusLabel: null,
        badge: null,
      },
    });
    expect(getAdjacentMathLessons(fractions, 'benchmark-comparing')).toEqual({
      prev: {
        href: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
        title: 'Same Size, Different Cuts',
        meta: 'Unit 2',
        statusLabel: null,
        badge: null,
      },
      next: null,
    });

    const preAlgebra = await loadMathCourseManifest('pre-algebra-expressions');
    expect(preAlgebra).not.toBeNull();
    if (!preAlgebra) return;
    expect(getAdjacentMathLessons(preAlgebra, 'variables-and-structure')).toEqual({
      prev: null,
      next: {
        href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
        title: 'Combining Like Terms & Distributing',
        meta: '',
        statusLabel: null,
        badge: 'Enters Unit 4',
      },
    });
    expect(getAdjacentMathLessons(preAlgebra, 'like-terms-and-distributing')).toEqual({
      prev: {
        href: '/learn/math/pre-algebra-expressions/variables-and-structure',
        title: 'What a Variable Really Means',
        meta: '',
        statusLabel: null,
        badge: 'Back to Unit 1',
      },
      next: {
        href: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
        title: 'Equations as Balanced Scales',
        meta: '',
        statusLabel: null,
        badge: 'Enters Unit 5',
      },
    });
    expect(getAdjacentMathLessons(preAlgebra, 'equations-as-balanced-scales')).toEqual({
      prev: {
        href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
        title: 'Combining Like Terms & Distributing',
        meta: '',
        statusLabel: null,
        badge: 'Back to Unit 4',
      },
      next: {
        href: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
        title: 'Two-Step Equations & Undoing Order',
        meta: 'Unit 5',
        statusLabel: null,
        badge: null,
      },
    });
    expect(getAdjacentMathLessons(preAlgebra, 'two-step-equations-undoing')).toEqual({
      prev: {
        href: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
        title: 'Equations as Balanced Scales',
        meta: 'Unit 5',
        statusLabel: null,
        badge: null,
      },
      next: null,
    });
  });

  it('links adjacent navigable lessons across units and omits live status labels', async () => {
    const base = await loadMathCourseManifest('subitizing');
    expect(base).not.toBeNull();
    if (!base) return;

    const sampleLesson = base.units[0]?.lessons[0];
    expect(sampleLesson).toBeDefined();
    if (!sampleLesson) return;

    const multiLessonManifest: CurriculumCourseManifest = {
      ...base,
      readyLessonCount: 2,
      totalLessonCount: 3,
      units: [
        {
          id: 'u1',
          unitNumber: 1,
          label: 'Unit 1',
          title: 'Foundations',
          description: 'Unit 1 overview.',
          status: 'ready',
          lessons: [
            {
              ...sampleLesson,
              slug: 'lesson-one',
              title: 'Flash & Five-Frames',
              status: 'ready',
              overviewHref: '/learn/math/subitizing/lesson-one',
            },
            {
              ...sampleLesson,
              id: 'l2',
              progressLessonId: 'l2',
              slug: 'lesson-two',
              lessonNumber: 2,
              title: 'Dice & Split Dot Patterns',
              status: 'ready',
              overviewHref: '/learn/math/subitizing/lesson-two',
            },
          ],
        },
        {
          id: 'u2',
          unitNumber: 2,
          label: 'Unit 2',
          title: 'Ten-Frames',
          description: 'Unit 2 overview.',
          status: 'upcoming',
          lessons: [
            {
              ...sampleLesson,
              id: 'l3',
              progressLessonId: 'l3',
              slug: 'lesson-three',
              unitNumber: 2,
              lessonNumber: 1,
              title: 'Structured Ten-Frames',
              status: 'upcoming',
              overviewHref: '/learn/math/subitizing/lesson-three',
              practiceHref: null,
            },
          ],
        },
      ],
    };

    const first = getAdjacentMathLessons(multiLessonManifest, 'lesson-one');
    expect(first?.prev).toBeNull();
    expect(first?.next).toEqual({
      href: '/learn/math/subitizing/lesson-two',
      title: 'Dice & Split Dot Patterns',
      meta: 'Unit 1',
      statusLabel: null,
      badge: null,
    });

    const middle = getAdjacentMathLessons(multiLessonManifest, 'lesson-two');
    expect(middle?.prev).toEqual({
      href: '/learn/math/subitizing/lesson-one',
      title: 'Flash & Five-Frames',
      meta: 'Unit 1',
      statusLabel: null,
      badge: null,
    });
    expect(middle?.next).toEqual({
      href: '/learn/math/subitizing/lesson-three',
      title: 'Structured Ten-Frames',
      meta: '',
      statusLabel: 'Planned',
      badge: 'Enters Unit 2',
    });

    expect(getAdjacentMathLessons(multiLessonManifest, 'missing-lesson')).toBeNull();
  });
});
