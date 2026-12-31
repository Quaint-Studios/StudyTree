import { describe, expect, it } from 'vitest';
import { getMathCourseBySlug } from '#lib/domain/curriculum/math-courses.ts';
import {
  listBespokeMathCourseSlugs,
  loadMathCourseManifest,
} from '#lib/domain/curriculum/math-manifests.ts';
import {
  READY_MATH_LESSONS,
  getCourseProgressRollup,
  getReadyMathLessonById,
  getReadyMathLessonIdsForCourse,
  getReadyMathLessonsForCourse,
  type CourseProgressStatusRecord,
  type ReadyMathLessonEntry,
} from '#lib/domain/curriculum/ready-lessons.ts';

describe('static ready Mathematics lesson registry', () => {
  it('maintains exact 1:1 parity with every ready lesson across all bespoke course manifests', async () => {
    const bespokeSlugs = listBespokeMathCourseSlugs();
    expect(bespokeSlugs.length).toBeGreaterThan(0);

    const manifestReadyLessons: ReadyMathLessonEntry[] = [];

    for (const courseSlug of bespokeSlugs) {
      const manifest = await loadMathCourseManifest(courseSlug);
      expect(manifest, courseSlug).not.toBeNull();

      const courseReadyIds: string[] = [];
      for (const unit of manifest?.units ?? []) {
        for (const lesson of unit.lessons) {
          if (lesson.status !== 'ready') {
            continue;
          }
          expect(lesson.overviewHref, lesson.id).not.toBeNull();
          expect(lesson.practiceHref, lesson.id).not.toBeNull();

          courseReadyIds.push(lesson.progressLessonId);
          manifestReadyLessons.push({
            id: lesson.progressLessonId,
            courseSlug: lesson.courseSlug,
            lessonSlug: lesson.slug,
            title: lesson.title,
            overviewHref: lesson.overviewHref!,
            practiceHref: lesson.practiceHref!,
          });
        }
      }

      expect(getReadyMathLessonIdsForCourse(courseSlug)).toEqual(courseReadyIds);
      const courseSummary = getMathCourseBySlug(courseSlug);
      expect(courseSummary?.readyLessonIds).toEqual(courseReadyIds);
    }

    expect(READY_MATH_LESSONS).toHaveLength(manifestReadyLessons.length);
    expect(READY_MATH_LESSONS).toEqual(manifestReadyLessons);
  });

  it('performs prototype-safe lookups by lesson ID and course slug', () => {
    const subitizingLesson = getReadyMathLessonById('math-s1-01-subitizing');
    expect(subitizingLesson).toEqual({
      id: 'math-s1-01-subitizing',
      courseSlug: 'subitizing',
      lessonSlug: 'flash-and-five-frames',
      title: 'Flash & Five-Frames (2 to 8)',
      overviewHref: '/learn/math/subitizing/flash-and-five-frames',
      practiceHref: '/learn/math/subitizing/flash-and-five-frames/practice',
    });

    const seeingFiveLesson = getReadyMathLessonById('math-s1-01-u2-seeing-five-as-parts');
    expect(seeingFiveLesson).toEqual({
      id: 'math-s1-01-u2-seeing-five-as-parts',
      courseSlug: 'subitizing',
      lessonSlug: 'seeing-five-as-parts',
      title: 'Seeing 5 as Parts',
      overviewHref: '/learn/math/subitizing/seeing-five-as-parts',
      practiceHref: '/learn/math/subitizing/seeing-five-as-parts/practice',
    });

    const sixToTenLesson = getReadyMathLessonById('math-s1-01-u2-building-six-to-ten-ten-frame');
    expect(sixToTenLesson).toEqual({
      id: 'math-s1-01-u2-building-six-to-ten-ten-frame',
      courseSlug: 'subitizing',
      lessonSlug: 'building-six-to-ten-ten-frame',
      title: 'Building 6 to 10 on a Ten-Frame',
      overviewHref: '/learn/math/subitizing/building-six-to-ten-ten-frame',
      practiceHref: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
    });

    const partsSameWholeLesson = getReadyMathLessonById(
      'math-s1-01-u4-parts-that-make-the-same-whole',
    );
    expect(partsSameWholeLesson).toEqual({
      id: 'math-s1-01-u4-parts-that-make-the-same-whole',
      courseSlug: 'subitizing',
      lessonSlug: 'parts-that-make-the-same-whole',
      title: 'Parts That Make the Same Whole',
      overviewHref: '/learn/math/subitizing/parts-that-make-the-same-whole',
      practiceHref: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
    });

    expect(getReadyMathLessonsForCourse('subitizing')).toEqual([
      subitizingLesson,
      seeingFiveLesson,
      sixToTenLesson,
      partsSameWholeLesson,
    ]);
    expect(getReadyMathLessonIdsForCourse('subitizing')).toEqual([
      'math-s1-01-subitizing',
      'math-s1-01-u2-seeing-five-as-parts',
      'math-s1-01-u2-building-six-to-ten-ten-frame',
      'math-s1-01-u4-parts-that-make-the-same-whole',
    ]);

    const moreCutsLesson = getReadyMathLessonById('math-s2-09-u1-more-cuts-make-smaller-pieces');
    expect(moreCutsLesson).toEqual({
      id: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      courseSlug: 'fractions-decimals-percentages',
      lessonSlug: 'more-cuts-make-smaller-pieces',
      title: 'Why More Cuts Shrink Each Piece',
      overviewHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      practiceHref:
        '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
    });
    const numberLineLesson = getReadyMathLessonById('math-s2-09-u1-fractions-on-the-number-line');
    expect(numberLineLesson).toEqual({
      id: 'math-s2-09-u1-fractions-on-the-number-line',
      courseSlug: 'fractions-decimals-percentages',
      lessonSlug: 'fractions-on-the-number-line',
      title: 'Fractions on the Number Line',
      overviewHref: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
      practiceHref:
        '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
    });
    const sameSizeLesson = getReadyMathLessonById('math-s2-09-u2-same-size-different-cuts');
    expect(sameSizeLesson).toEqual({
      id: 'math-s2-09-u2-same-size-different-cuts',
      courseSlug: 'fractions-decimals-percentages',
      lessonSlug: 'same-size-different-cuts',
      title: 'Same Size, Different Cuts',
      overviewHref: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
      practiceHref: '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
    });
    const benchmarkLesson = getReadyMathLessonById('math-s2-09-u2-benchmark-comparing');
    expect(benchmarkLesson).toEqual({
      id: 'math-s2-09-u2-benchmark-comparing',
      courseSlug: 'fractions-decimals-percentages',
      lessonSlug: 'benchmark-comparing',
      title: 'Smart Comparing and Benchmarks',
      overviewHref: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
      practiceHref: '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
    });
    expect(getReadyMathLessonsForCourse('fractions-decimals-percentages')).toEqual([
      moreCutsLesson,
      numberLineLesson,
      sameSizeLesson,
      benchmarkLesson,
    ]);
    expect(getReadyMathLessonIdsForCourse('fractions-decimals-percentages')).toEqual([
      'math-s2-09-u1-more-cuts-make-smaller-pieces',
      'math-s2-09-u1-fractions-on-the-number-line',
      'math-s2-09-u2-same-size-different-cuts',
      'math-s2-09-u2-benchmark-comparing',
    ]);
    const variablesLesson = getReadyMathLessonById('math-s3-16-u1-variables-and-structure');
    expect(variablesLesson).toEqual({
      id: 'math-s3-16-u1-variables-and-structure',
      courseSlug: 'pre-algebra-expressions',
      lessonSlug: 'variables-and-structure',
      title: 'What a Variable Really Means',
      overviewHref: '/learn/math/pre-algebra-expressions/variables-and-structure',
      practiceHref: '/learn/math/pre-algebra-expressions/variables-and-structure/practice',
    });
    const likeTermsLesson = getReadyMathLessonById('math-s3-16-u4-like-terms-and-distributing');
    expect(likeTermsLesson).toEqual({
      id: 'math-s3-16-u4-like-terms-and-distributing',
      courseSlug: 'pre-algebra-expressions',
      lessonSlug: 'like-terms-and-distributing',
      title: 'Combining Like Terms & Distributing',
      overviewHref: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
      practiceHref: '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
    });
    const balancedScalesLesson = getReadyMathLessonById(
      'math-s3-16-u5-equations-as-balanced-scales',
    );
    expect(balancedScalesLesson).toEqual({
      id: 'math-s3-16-u5-equations-as-balanced-scales',
      courseSlug: 'pre-algebra-expressions',
      lessonSlug: 'equations-as-balanced-scales',
      title: 'Equations as Balanced Scales',
      overviewHref: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
      practiceHref: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice',
    });
    const twoStepLesson = getReadyMathLessonById('math-s3-16-u5-two-step-equations-undoing');
    expect(twoStepLesson).toEqual({
      id: 'math-s3-16-u5-two-step-equations-undoing',
      courseSlug: 'pre-algebra-expressions',
      lessonSlug: 'two-step-equations-undoing',
      title: 'Two-Step Equations & Undoing Order',
      overviewHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
      practiceHref: '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice',
    });
    expect(getReadyMathLessonsForCourse('pre-algebra-expressions')).toEqual([
      variablesLesson,
      likeTermsLesson,
      balancedScalesLesson,
      twoStepLesson,
    ]);
    expect(getReadyMathLessonIdsForCourse('pre-algebra-expressions')).toEqual([
      'math-s3-16-u1-variables-and-structure',
      'math-s3-16-u4-like-terms-and-distributing',
      'math-s3-16-u5-equations-as-balanced-scales',
      'math-s3-16-u5-two-step-equations-undoing',
    ]);
    expect(READY_MATH_LESSONS).toHaveLength(12);

    for (const missingKey of [
      '',
      'unknown-lesson',
      'algebra-i',
      '__proto__',
      'constructor',
      'prototype',
      'toString',
      'valueOf',
      'hasOwnProperty',
    ]) {
      expect(getReadyMathLessonById(missingKey), missingKey).toBeNull();
      expect(getReadyMathLessonsForCourse(missingKey), missingKey).toEqual([]);
      expect(getReadyMathLessonIdsForCourse(missingKey), missingKey).toEqual([]);
    }
  });

  it('computes accurate multi-lesson course progress rollups across all status combinations', () => {
    const twoLessonIds = ['math-s1-01-a', 'math-s1-01-b'] as const;

    // 0/0 ready lessons
    expect(getCourseProgressRollup([], {})).toEqual({
      totalReadyCount: 0,
      completedCount: 0,
      masteredCount: 0,
      status: 'none',
    });

    // 0/2 completed (null, undefined, empty, or keyed only by unrelated course ID)
    expect(getCourseProgressRollup(twoLessonIds, null)).toEqual({
      totalReadyCount: 2,
      completedCount: 0,
      masteredCount: 0,
      status: 'none',
    });
    expect(getCourseProgressRollup(twoLessonIds, undefined)).toEqual({
      totalReadyCount: 2,
      completedCount: 0,
      masteredCount: 0,
      status: 'none',
    });
    expect(
      getCourseProgressRollup(twoLessonIds, {
        'math-c01-subitizing': { status: 'mastered' },
      }),
    ).toEqual({
      totalReadyCount: 2,
      completedCount: 0,
      masteredCount: 0,
      status: 'none',
    });

    // 1/2 completed
    expect(
      getCourseProgressRollup(twoLessonIds, {
        'math-s1-01-a': { status: 'completed' },
      }),
    ).toEqual({
      totalReadyCount: 2,
      completedCount: 1,
      masteredCount: 0,
      status: 'in_progress',
    });

    // 1/2 mastered still counts as in_progress until all ready lessons are done
    expect(
      getCourseProgressRollup(twoLessonIds, {
        'math-s1-01-a': { status: 'mastered' },
      }),
    ).toEqual({
      totalReadyCount: 2,
      completedCount: 1,
      masteredCount: 1,
      status: 'in_progress',
    });

    // 2/2 completed
    expect(
      getCourseProgressRollup(twoLessonIds, {
        'math-s1-01-a': { status: 'completed' },
        'math-s1-01-b': { status: 'completed' },
      }),
    ).toEqual({
      totalReadyCount: 2,
      completedCount: 2,
      masteredCount: 0,
      status: 'completed',
    });

    // 2/2 mastered
    expect(
      getCourseProgressRollup(twoLessonIds, {
        'math-s1-01-a': { status: 'mastered' },
        'math-s1-01-b': { status: 'mastered' },
      }),
    ).toEqual({
      totalReadyCount: 2,
      completedCount: 2,
      masteredCount: 2,
      status: 'mastered',
    });

    // Mixed completed + mastered across all 2 ready lessons
    expect(
      getCourseProgressRollup(twoLessonIds, {
        'math-s1-01-a': { status: 'completed' },
        'math-s1-01-b': { status: 'mastered' },
      }),
    ).toEqual({
      totalReadyCount: 2,
      completedCount: 2,
      masteredCount: 1,
      status: 'completed',
    });

    // Deduplicates repeated lesson IDs and supports null-prototype progress records safely
    const nullProtoMap = Object.assign(
      Object.create(null) as Record<string, CourseProgressStatusRecord>,
      {
        'math-s1-01-subitizing': { status: 'mastered' as const },
      },
    );
    expect(
      getCourseProgressRollup(['math-s1-01-subitizing', 'math-s1-01-subitizing'], nullProtoMap),
    ).toEqual({
      totalReadyCount: 1,
      completedCount: 1,
      masteredCount: 1,
      status: 'mastered',
    });

    // Never reads inherited Object.prototype properties
    expect(getCourseProgressRollup(['__proto__', 'constructor', 'toString'], {})).toEqual({
      totalReadyCount: 3,
      completedCount: 0,
      masteredCount: 0,
      status: 'none',
    });
  });
});
