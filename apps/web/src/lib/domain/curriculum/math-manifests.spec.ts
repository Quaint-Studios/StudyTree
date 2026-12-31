import { describe, expect, it } from 'vitest';
import {
  BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT,
  PARTS_SAME_WHOLE_OVERVIEW_CONTENT,
  SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT,
  SUBITIZING_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/catalog.ts';
import { isValidCurriculumSlug } from '#lib/domain/curriculum/dag.ts';
import { MATH_COURSES } from '#lib/domain/curriculum/math-courses.ts';
import {
  BENCHMARK_COMPARING_OVERVIEW_CONTENT,
  MORE_CUTS_OVERVIEW_CONTENT,
  NUMBER_LINE_OVERVIEW_CONTENT,
  SAME_SIZE_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/manifests/fractions-decimals-percentages.ts';
import {
  EQUATIONS_AS_BALANCED_SCALES_OVERVIEW_CONTENT,
  LIKE_TERMS_AND_DISTRIBUTING_OVERVIEW_CONTENT,
  TWO_STEP_EQUATIONS_OVERVIEW_CONTENT,
  VARIABLES_AND_STRUCTURE_OVERVIEW_CONTENT,
} from '#lib/domain/curriculum/manifests/pre-algebra-expressions.ts';
import {
  hasBespokeMathCourseManifest,
  loadMathCourseManifest,
  loadMathLessonDetail,
} from '#lib/domain/curriculum/math-manifests.ts';
import { getAdjacentMathLessons } from '#lib/domain/curriculum/sequence.ts';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';

describe('lazy per-course Mathematics manifests', () => {
  it('lazy-loads the bespoke Subitizing manifest with 4 units and canonical progress ID preservation', async () => {
    expect(hasBespokeMathCourseManifest('subitizing')).toBe(true);
    expect(hasBespokeMathCourseManifest('algebra-i')).toBe(false);
    expect(hasBespokeMathCourseManifest('placement')).toBe(false);
    expect(hasBespokeMathCourseManifest('__proto__')).toBe(false);

    const manifest = await loadMathCourseManifest('subitizing');
    expect(manifest).not.toBeNull();
    expect(manifest?.isSynthesized).toBe(false);
    expect(manifest?.course.slug).toBe('subitizing');
    expect(manifest?.courseHref).toBe('/learn/math/subitizing');
    expect(manifest?.featuredLessonSlug).toBe('flash-and-five-frames');
    expect(manifest?.units).toHaveLength(4);
    expect(manifest?.readyLessonCount).toBe(4);
    expect(manifest?.totalLessonCount).toBe(6);
    expect(manifest?.units[0]?.status).toBe('ready');
    expect(manifest?.units[1]?.status).toBe('ready');
    expect(manifest?.units[2]?.status).toBe('upcoming');
    expect(manifest?.units[3]?.status).toBe('ready');

    const seenLessonSlugs = new Set<string>();
    const seenLessonIds = new Set<string>();
    for (const unit of manifest?.units ?? []) {
      for (const lesson of unit.lessons) {
        expect(isValidCurriculumSlug(lesson.slug, 'lesson')).toBe(true);
        expect(seenLessonSlugs.has(lesson.slug)).toBe(false);
        expect(seenLessonIds.has(lesson.id)).toBe(false);
        seenLessonSlugs.add(lesson.slug);
        seenLessonIds.add(lesson.id);
      }
    }

    const loaded = await loadMathLessonDetail('subitizing', 'flash-and-five-frames');
    expect(loaded).not.toBeNull();
    expect(loaded?.unit.unitNumber).toBe(1);
    expect(loaded?.lesson.id).toBe(SUBITIZING_DEFAULT_SPEC.id);
    expect(loaded?.lesson.progressLessonId).toBe('math-s1-01-subitizing');
    expect(loaded?.lesson.engine).toBe('subitizing');
    expect(loaded?.lesson.status).toBe('ready');
    expect(loaded?.lesson.overviewHref).toBe('/learn/math/subitizing/flash-and-five-frames');
    expect(loaded?.lesson.practiceHref).toBe(
      '/learn/math/subitizing/flash-and-five-frames/practice',
    );
    expect(loaded?.lesson.overviewContent).toEqual(SUBITIZING_OVERVIEW_CONTENT);

    const seeingFive = await loadMathLessonDetail('subitizing', 'seeing-five-as-parts');
    expect(seeingFive).not.toBeNull();
    expect(seeingFive?.unit.unitNumber).toBe(2);
    expect(seeingFive?.lesson.id).toBe('math-s1-01-u2-seeing-five-as-parts');
    expect(seeingFive?.lesson.progressLessonId).toBe('math-s1-01-u2-seeing-five-as-parts');
    expect(seeingFive?.lesson.title).toBe('Seeing 5 as Parts');
    expect(seeingFive?.lesson.engine).toBe('subitizing');
    expect(seeingFive?.lesson.specId).toBe('seeing-five-as-parts');
    expect(seeingFive?.lesson.status).toBe('ready');
    expect(seeingFive?.lesson.overviewHref).toBe('/learn/math/subitizing/seeing-five-as-parts');
    expect(seeingFive?.lesson.practiceHref).toBe(
      '/learn/math/subitizing/seeing-five-as-parts/practice',
    );
    expect(seeingFive?.lesson.overviewContent).toEqual(SEEING_FIVE_AS_PARTS_OVERVIEW_CONTENT);

    const u2l2 = await loadMathLessonDetail('subitizing', 'building-six-to-ten-ten-frame');
    expect(u2l2).not.toBeNull();
    expect(u2l2?.unit.unitNumber).toBe(2);
    expect(u2l2?.lesson.id).toBe('math-s1-01-u2-building-six-to-ten-ten-frame');
    expect(u2l2?.lesson.progressLessonId).toBe('math-s1-01-u2-building-six-to-ten-ten-frame');
    expect(u2l2?.lesson.title).toBe('Building 6 to 10 on a Ten-Frame');
    expect(u2l2?.lesson.subtitle).toBe('8 untimed rounds');
    expect(u2l2?.lesson.engine).toBe('subitizing');
    expect(u2l2?.lesson.specId).toBe('building-six-to-ten-ten-frame');
    expect(u2l2?.lesson.status).toBe('ready');
    expect(u2l2?.lesson.overviewHref).toBe('/learn/math/subitizing/building-six-to-ten-ten-frame');
    expect(u2l2?.lesson.practiceHref).toBe(
      '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
    );
    expect(u2l2?.lesson.overviewContent).toEqual(BUILDING_SIX_TO_TEN_OVERVIEW_CONTENT);

    const u4l1 = await loadMathLessonDetail('subitizing', 'parts-that-make-the-same-whole');
    expect(u4l1).not.toBeNull();
    expect(u4l1?.unit.unitNumber).toBe(4);
    expect(u4l1?.lesson.id).toBe('math-s1-01-u4-parts-that-make-the-same-whole');
    expect(u4l1?.lesson.progressLessonId).toBe('math-s1-01-u4-parts-that-make-the-same-whole');
    expect(u4l1?.lesson.title).toBe('Parts That Make the Same Whole');
    expect(u4l1?.lesson.subtitle).toBe('8 untimed rounds');
    expect(u4l1?.lesson.engine).toBe('subitizing');
    expect(u4l1?.lesson.specId).toBe('parts-that-make-the-same-whole');
    expect(u4l1?.lesson.status).toBe('ready');
    expect(u4l1?.lesson.overviewHref).toBe('/learn/math/subitizing/parts-that-make-the-same-whole');
    expect(u4l1?.lesson.practiceHref).toBe(
      '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
    );
    expect(u4l1?.lesson.overviewContent).toEqual(PARTS_SAME_WHOLE_OVERVIEW_CONTENT);

    const adjacentFromL1 = manifest
      ? getAdjacentMathLessons(manifest, 'flash-and-five-frames')
      : null;
    expect(adjacentFromL1?.prev).toBeNull();
    expect(adjacentFromL1?.next).toEqual({
      href: '/learn/math/subitizing/seeing-five-as-parts',
      title: 'Seeing 5 as Parts',
      meta: '',
      statusLabel: null,
      badge: 'Enters Unit 2',
    });

    const adjacentFromU2L1 = manifest
      ? getAdjacentMathLessons(manifest, 'seeing-five-as-parts')
      : null;
    expect(adjacentFromU2L1?.next).toEqual({
      href: '/learn/math/subitizing/building-six-to-ten-ten-frame',
      title: 'Building 6 to 10 on a Ten-Frame',
      meta: 'Unit 2',
      statusLabel: null,
      badge: null,
    });

    const adjacentFromU2L2 = manifest
      ? getAdjacentMathLessons(manifest, 'building-six-to-ten-ten-frame')
      : null;
    expect(adjacentFromU2L2?.next).toEqual({
      href: '/learn/math/subitizing/parts-that-make-the-same-whole',
      title: 'Parts That Make the Same Whole',
      meta: '',
      statusLabel: null,
      badge: 'Enters Unit 4',
    });
  });

  it('lazy-loads the bespoke Fractions, Decimals & Percentages manifest with Unit 1 and Unit 2 ready and Units 3..6 upcoming', async () => {
    expect(hasBespokeMathCourseManifest('fractions-decimals-percentages')).toBe(true);

    const manifest = await loadMathCourseManifest('fractions-decimals-percentages');
    expect(manifest).not.toBeNull();
    expect(manifest?.isSynthesized).toBe(false);
    expect(manifest?.hasRichSyllabus).toBe(false);
    expect(manifest?.course.slug).toBe('fractions-decimals-percentages');
    expect(manifest?.courseHref).toBe('/learn/math/fractions-decimals-percentages');
    expect(manifest?.featuredLessonSlug).toBe('more-cuts-make-smaller-pieces');
    expect(manifest?.courseWorkload).toBe('PT24M');
    expect(manifest?.units).toHaveLength(6);
    expect(manifest?.readyLessonCount).toBe(4);
    expect(manifest?.totalLessonCount).toBe(4);
    expect(manifest?.units[0]?.status).toBe('ready');
    expect(manifest?.units[1]?.status).toBe('ready');
    for (let idx = 2; idx < 6; idx += 1) {
      expect(manifest?.units[idx]?.status, `Unit ${idx + 1}`).toBe('upcoming');
    }

    const l1 = await loadMathLessonDetail(
      'fractions-decimals-percentages',
      'more-cuts-make-smaller-pieces',
    );
    expect(l1).not.toBeNull();
    expect(l1?.unit.unitNumber).toBe(1);
    expect(l1?.lesson.id).toBe('math-s2-09-u1-more-cuts-make-smaller-pieces');
    expect(l1?.lesson.progressLessonId).toBe('math-s2-09-u1-more-cuts-make-smaller-pieces');
    expect(l1?.lesson.title).toBe('Why More Cuts Shrink Each Piece');
    expect(l1?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l1?.lesson.engine).toBe('fractions');
    expect(l1?.lesson.specId).toBe('more-cuts-make-smaller-pieces');
    expect(l1?.lesson.status).toBe('ready');
    expect(l1?.lesson.timeRequired).toBe('PT6M');
    expect(l1?.lesson.educationalLevel).toBe('Grades 3 to 5 (UK KS2)');
    expect(l1?.lesson.overviewHref).toBe(
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
    );
    expect(l1?.lesson.practiceHref).toBe(
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
    );
    expect(l1?.lesson.overviewContent).toEqual(MORE_CUTS_OVERVIEW_CONTENT);

    const l2 = await loadMathLessonDetail(
      'fractions-decimals-percentages',
      'fractions-on-the-number-line',
    );
    expect(l2).not.toBeNull();
    expect(l2?.unit.unitNumber).toBe(1);
    expect(l2?.lesson.id).toBe('math-s2-09-u1-fractions-on-the-number-line');
    expect(l2?.lesson.progressLessonId).toBe('math-s2-09-u1-fractions-on-the-number-line');
    expect(l2?.lesson.title).toBe('Fractions on the Number Line');
    expect(l2?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l2?.lesson.engine).toBe('fractions');
    expect(l2?.lesson.specId).toBe('fractions-on-the-number-line');
    expect(l2?.lesson.status).toBe('ready');
    expect(l2?.lesson.timeRequired).toBe('PT6M');
    expect(l2?.lesson.educationalLevel).toBe('Grades 3 to 5 (UK KS2)');
    expect(l2?.lesson.overviewHref).toBe(
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
    );
    expect(l2?.lesson.practiceHref).toBe(
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
    );
    expect(l2?.lesson.overviewContent).toEqual(NUMBER_LINE_OVERVIEW_CONTENT);

    const l3 = await loadMathLessonDetail(
      'fractions-decimals-percentages',
      'same-size-different-cuts',
    );
    expect(l3).not.toBeNull();
    expect(l3?.unit.unitNumber).toBe(2);
    expect(l3?.lesson.id).toBe('math-s2-09-u2-same-size-different-cuts');
    expect(l3?.lesson.progressLessonId).toBe('math-s2-09-u2-same-size-different-cuts');
    expect(l3?.lesson.title).toBe('Same Size, Different Cuts');
    expect(l3?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l3?.lesson.engine).toBe('fractions');
    expect(l3?.lesson.specId).toBe('same-size-different-cuts');
    expect(l3?.lesson.status).toBe('ready');
    expect(l3?.lesson.timeRequired).toBe('PT6M');
    expect(l3?.lesson.educationalLevel).toBe('Grades 3 to 5 (UK KS2)');
    expect(l3?.lesson.overviewHref).toBe(
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
    );
    expect(l3?.lesson.practiceHref).toBe(
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
    );
    expect(l3?.lesson.overviewContent).toEqual(SAME_SIZE_OVERVIEW_CONTENT);

    const l4 = await loadMathLessonDetail('fractions-decimals-percentages', 'benchmark-comparing');
    expect(l4).not.toBeNull();
    expect(l4?.unit.unitNumber).toBe(2);
    expect(l4?.lesson.id).toBe('math-s2-09-u2-benchmark-comparing');
    expect(l4?.lesson.progressLessonId).toBe('math-s2-09-u2-benchmark-comparing');
    expect(l4?.lesson.title).toBe('Smart Comparing and Benchmarks');
    expect(l4?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l4?.lesson.engine).toBe('fractions');
    expect(l4?.lesson.specId).toBe('benchmark-comparing');
    expect(l4?.lesson.status).toBe('ready');
    expect(l4?.lesson.timeRequired).toBe('PT6M');
    expect(l4?.lesson.educationalLevel).toBe('Grades 3 to 5 (UK KS2)');
    expect(l4?.lesson.overviewHref).toBe(
      '/learn/math/fractions-decimals-percentages/benchmark-comparing',
    );
    expect(l4?.lesson.practiceHref).toBe(
      '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
    );
    expect(l4?.lesson.overviewContent).toEqual(BENCHMARK_COMPARING_OVERVIEW_CONTENT);

    expect(
      manifest ? getAdjacentMathLessons(manifest, 'more-cuts-make-smaller-pieces') : null,
    ).toEqual({
      prev: null,
      next: {
        href: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
        title: 'Fractions on the Number Line',
        meta: 'Unit 1',
        statusLabel: null,
        badge: null,
      },
    });

    expect(
      manifest ? getAdjacentMathLessons(manifest, 'fractions-on-the-number-line') : null,
    ).toEqual({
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

    expect(manifest ? getAdjacentMathLessons(manifest, 'same-size-different-cuts') : null).toEqual({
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

    expect(manifest ? getAdjacentMathLessons(manifest, 'benchmark-comparing') : null).toEqual({
      prev: {
        href: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
        title: 'Same Size, Different Cuts',
        meta: 'Unit 2',
        statusLabel: null,
        badge: null,
      },
      next: null,
    });
  });

  it('lazy-loads the bespoke Pre-Algebra manifest with Units 1, 4, and 5 ready and Units 2, 3, and 6 upcoming', async () => {
    expect(hasBespokeMathCourseManifest('pre-algebra-expressions')).toBe(true);

    const manifest = await loadMathCourseManifest('pre-algebra-expressions');
    expect(manifest).not.toBeNull();
    expect(manifest?.isSynthesized).toBe(false);
    expect(manifest?.hasRichSyllabus).toBe(false);
    expect(manifest?.course.slug).toBe('pre-algebra-expressions');
    expect(manifest?.courseHref).toBe('/learn/math/pre-algebra-expressions');
    expect(manifest?.featuredLessonSlug).toBe('variables-and-structure');
    expect(manifest?.courseWorkload).toBe('PT24M');
    expect(manifest?.typicalAgeRange).toBe('11-14');
    expect(manifest?.ogImageKey).toBe('general');
    expect(manifest?.updatedAt).toBe('2026-12-30');
    expect(manifest?.units).toHaveLength(6);
    expect(manifest?.readyLessonCount).toBe(4);
    expect(manifest?.totalLessonCount).toBe(4);
    expect(manifest?.units[0]?.status).toBe('ready');
    expect(manifest?.units[3]?.status).toBe('ready');
    expect(manifest?.units[4]?.status).toBe('ready');
    for (const idx of [1, 2, 5]) {
      expect(manifest?.units[idx]?.status, `Unit ${idx + 1}`).toBe('upcoming');
      expect(manifest?.units[idx]?.lessons, `Unit ${idx + 1} lessons`).toEqual([]);
    }

    const l1 = await loadMathLessonDetail('pre-algebra-expressions', 'variables-and-structure');
    expect(l1).not.toBeNull();
    expect(l1?.unit.unitNumber).toBe(1);
    expect(l1?.lesson.id).toBe('math-s3-16-u1-variables-and-structure');
    expect(l1?.lesson.progressLessonId).toBe('math-s3-16-u1-variables-and-structure');
    expect(l1?.lesson.title).toBe('What a Variable Really Means');
    expect(l1?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l1?.lesson.engine).toBe('prealgebra');
    expect(l1?.lesson.specId).toBe('variables-and-structure');
    expect(l1?.lesson.status).toBe('ready');
    expect(l1?.lesson.timeRequired).toBe('PT6M');
    expect(l1?.lesson.educationalLevel).toBe('Grades 6 to 8 (UK KS3)');
    expect(l1?.lesson.overviewHref).toBe(
      '/learn/math/pre-algebra-expressions/variables-and-structure',
    );
    expect(l1?.lesson.practiceHref).toBe(
      '/learn/math/pre-algebra-expressions/variables-and-structure/practice',
    );
    expect(l1?.lesson.overviewContent).toEqual(VARIABLES_AND_STRUCTURE_OVERVIEW_CONTENT);

    const l2 = await loadMathLessonDetail('pre-algebra-expressions', 'like-terms-and-distributing');
    expect(l2).not.toBeNull();
    expect(l2?.unit.unitNumber).toBe(4);
    expect(l2?.lesson.lessonNumber).toBe(1);
    expect(l2?.lesson.id).toBe('math-s3-16-u4-like-terms-and-distributing');
    expect(l2?.lesson.progressLessonId).toBe('math-s3-16-u4-like-terms-and-distributing');
    expect(l2?.lesson.title).toBe('Combining Like Terms & Distributing');
    expect(l2?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l2?.lesson.engine).toBe('prealgebra');
    expect(l2?.lesson.specId).toBe('like-terms-and-distributing');
    expect(l2?.lesson.status).toBe('ready');
    expect(l2?.lesson.timeRequired).toBe('PT6M');
    expect(l2?.lesson.educationalLevel).toBe('Grades 6 to 8 (UK KS3)');
    expect(l2?.lesson.overviewHref).toBe(
      '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
    );
    expect(l2?.lesson.practiceHref).toBe(
      '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
    );
    expect(l2?.lesson.overviewContent).toEqual(LIKE_TERMS_AND_DISTRIBUTING_OVERVIEW_CONTENT);

    const l3 = await loadMathLessonDetail(
      'pre-algebra-expressions',
      'equations-as-balanced-scales',
    );
    expect(l3).not.toBeNull();
    expect(l3?.unit.unitNumber).toBe(5);
    expect(l3?.lesson.lessonNumber).toBe(1);
    expect(l3?.lesson.id).toBe('math-s3-16-u5-equations-as-balanced-scales');
    expect(l3?.lesson.progressLessonId).toBe('math-s3-16-u5-equations-as-balanced-scales');
    expect(l3?.lesson.title).toBe('Equations as Balanced Scales');
    expect(l3?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l3?.lesson.engine).toBe('prealgebra');
    expect(l3?.lesson.specId).toBe('equations-as-balanced-scales');
    expect(l3?.lesson.status).toBe('ready');
    expect(l3?.lesson.timeRequired).toBe('PT6M');
    expect(l3?.lesson.educationalLevel).toBe('Grades 6 to 8 (UK KS3)');
    expect(l3?.lesson.overviewHref).toBe(
      '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
    );
    expect(l3?.lesson.practiceHref).toBe(
      '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice',
    );
    expect(l3?.lesson.overviewContent).toEqual(EQUATIONS_AS_BALANCED_SCALES_OVERVIEW_CONTENT);

    const l4 = await loadMathLessonDetail('pre-algebra-expressions', 'two-step-equations-undoing');
    expect(l4).not.toBeNull();
    expect(l4?.unit.unitNumber).toBe(5);
    expect(l4?.lesson.lessonNumber).toBe(2);
    expect(l4?.lesson.id).toBe('math-s3-16-u5-two-step-equations-undoing');
    expect(l4?.lesson.progressLessonId).toBe('math-s3-16-u5-two-step-equations-undoing');
    expect(l4?.lesson.title).toBe('Two-Step Equations & Undoing Order');
    expect(l4?.lesson.subtitle).toBe('6 untimed puzzles');
    expect(l4?.lesson.engine).toBe('prealgebra');
    expect(l4?.lesson.specId).toBe('two-step-equations-undoing');
    expect(l4?.lesson.status).toBe('ready');
    expect(l4?.lesson.timeRequired).toBe('PT6M');
    expect(l4?.lesson.educationalLevel).toBe('Grades 6 to 8 (UK KS3)');
    expect(l4?.lesson.overviewHref).toBe(
      '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
    );
    expect(l4?.lesson.practiceHref).toBe(
      '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice',
    );
    expect(l4?.lesson.overviewContent).toEqual(TWO_STEP_EQUATIONS_OVERVIEW_CONTENT);

    expect(manifest ? getAdjacentMathLessons(manifest, 'variables-and-structure') : null).toEqual({
      prev: null,
      next: {
        href: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
        title: 'Combining Like Terms & Distributing',
        meta: '',
        statusLabel: null,
        badge: 'Enters Unit 4',
      },
    });

    expect(
      manifest ? getAdjacentMathLessons(manifest, 'like-terms-and-distributing') : null,
    ).toEqual({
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

    expect(
      manifest ? getAdjacentMathLessons(manifest, 'equations-as-balanced-scales') : null,
    ).toEqual({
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

    expect(
      manifest ? getAdjacentMathLessons(manifest, 'two-step-equations-undoing') : null,
    ).toEqual({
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

  it('lazy-loads authored Open Syllabus manifests across Stages 1 to 6 for all non-bespoke courses', async () => {
    const algebraManifest = await loadMathCourseManifest('algebra-i');
    expect(algebraManifest).not.toBeNull();
    expect(algebraManifest?.isSynthesized).toBe(false);
    expect(algebraManifest?.hasRichSyllabus).toBe(true);
    expect(algebraManifest?.course.slug).toBe('algebra-i');
    expect(algebraManifest?.courseHref).toBe('/learn/math/algebra-i');
    expect(algebraManifest?.units).toHaveLength(5);
    expect(algebraManifest?.readyLessonCount).toBe(0);
    expect(algebraManifest?.units.every((u) => u.status === 'upcoming')).toBe(true);
    expect(algebraManifest?.educationalLevel).toBe('High School (Ages 14 to 18)');
    expect(algebraManifest?.milestones?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(algebraManifest?.misconceptions?.length ?? 0).toBeGreaterThanOrEqual(2);
    expect(algebraManifest?.faqs?.length ?? 0).toBeGreaterThanOrEqual(3);

    const calc2Manifest = await loadMathCourseManifest('integral-calculus');
    expect(calc2Manifest).not.toBeNull();
    expect(calc2Manifest?.isSynthesized).toBe(false);
    expect(calc2Manifest?.hasRichSyllabus).toBe(true);
    expect(calc2Manifest?.units).toHaveLength(6);

    const measureManifest = await loadMathCourseManifest('measure-theory');
    expect(measureManifest).not.toBeNull();
    expect(measureManifest?.isSynthesized).toBe(false);
    expect(measureManifest?.hasRichSyllabus).toBe(true);
    expect(measureManifest?.educationalLevel).toBe('Graduate');

    // Every one of the 77 courses resolves to a non-synthesized manifest.
    for (const course of MATH_COURSES) {
      const manifest = await loadMathCourseManifest(course.slug);
      expect(manifest, course.slug).not.toBeNull();
      expect(manifest?.isSynthesized, course.slug).toBe(false);
      expect(manifest?.hasRichSyllabus, course.slug).toBe(
        !hasBespokeMathCourseManifest(course.slug),
      );
      expect(manifest?.units).toHaveLength(course.unitCount);
    }
  });

  it('returns null for reserved slugs, unknown slugs, path traversal, and prototype keys', async () => {
    const rejectedCourseSlugs = [
      '',
      'placement',
      'progress',
      'unknown-course',
      'Subitizing',
      '../subitizing',
      'subitizing/practice',
      '__proto__',
      'constructor',
      'prototype',
    ];

    for (const slug of rejectedCourseSlugs) {
      expect(await loadMathCourseManifest(slug), slug).toBeNull();
    }

    const rejectedLessonSlugs = [
      '',
      'practice',
      'unknown-lesson',
      '../flash-and-five-frames',
      'Flash-And-Five-Frames',
      '__proto__',
      'constructor',
      'prototype',
    ];

    for (const lessonSlug of rejectedLessonSlugs) {
      expect(await loadMathLessonDetail('subitizing', lessonSlug), lessonSlug).toBeNull();
    }

    expect(await loadMathLessonDetail('algebra-i', 'factoring-quadratics')).toBeNull();
  });
});
