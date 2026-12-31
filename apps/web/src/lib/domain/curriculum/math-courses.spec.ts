import { describe, expect, it } from 'vitest';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import { validateCurriculumSlugDag } from '#lib/domain/curriculum/dag.ts';
import { getReadyMathLessonIdsForCourse } from '#lib/domain/curriculum/ready-lessons.ts';
import {
  MATH_ALL_STAGE_DEFINITIONS,
  MATH_COURSES,
  MATH_STAGE_QUICK_JUMP_ITEMS,
  STAGE_1_MATH_COURSES,
  STAGE_1_MATH_COURSE_SLUGS,
  filterMathCourses,
  getDirectMathCourseDependents,
  getDirectMathCoursePrerequisites,
  getMathCourseById,
  getMathCourseBySlug,
  getMathCourseHref,
  getMathCoursesByStage,
  getMathLessonHref,
  getMathLessonPracticeHref,
  getMathStageDefinition,
  getMathStageQuickJumpItems,
  getUpstreamMathCourseFoundations,
  parseMathStageParam,
} from '#lib/domain/curriculum/math-courses.ts';

describe('77-course Mathematics subject index', () => {
  it('contains all 77 courses across Stages 1 to 6 with exact stage counts and unique numbers 01..77', () => {
    expect(MATH_COURSES).toHaveLength(77);
    expect(MATH_ALL_STAGE_DEFINITIONS).toHaveLength(6);

    expect(getMathCoursesByStage(1)).toHaveLength(6);
    expect(getMathCoursesByStage(2)).toHaveLength(7);
    expect(getMathCoursesByStage(3)).toHaveLength(6);
    expect(getMathCoursesByStage(4)).toHaveLength(10);
    expect(getMathCoursesByStage(5)).toHaveLength(17);
    expect(getMathCoursesByStage(6)).toHaveLength(31);

    expect(STAGE_1_MATH_COURSES).toHaveLength(6);
    expect(STAGE_1_MATH_COURSE_SLUGS).toEqual([
      'subitizing',
      'counting-cardinality',
      'pattern-recognition',
      'spatial-sense',
      'shape-identification',
      'comparative-measurement',
    ]);

    const sortedNums = [...MATH_COURSES.map((course) => course.num)].sort();
    const expectedNums = Array.from({ length: 77 }, (_, idx) => String(idx + 1).padStart(2, '0'));
    expect(sortedNums).toEqual(expectedNums);

    const stage4Courses = getMathCoursesByStage(4);
    expect(stage4Courses.filter((c) => c.group === 'Core courses')).toHaveLength(7);
    expect(stage4Courses.filter((c) => c.group === 'Electives')).toHaveLength(3);

    const stage5Courses = getMathCoursesByStage(5);
    expect(stage5Courses.filter((c) => c.group === 'Core courses')).toHaveLength(4);
    expect(stage5Courses.filter((c) => c.group === 'Analysis & Geometry')).toHaveLength(5);
    expect(stage5Courses.filter((c) => c.group === 'Algebra & Number Theory')).toHaveLength(2);
    expect(stage5Courses.filter((c) => c.group === 'Discrete & Computing')).toHaveLength(3);
    expect(stage5Courses.filter((c) => c.group === 'Probability & Applied Math')).toHaveLength(3);

    const stage6Courses = getMathCoursesByStage(6);
    expect(stage6Courses.filter((c) => c.group === 'Analysis & PDEs')).toHaveLength(7);
    expect(
      stage6Courses.filter((c) => c.group === 'Algebra, Representation & Number Theory'),
    ).toHaveLength(7);
    expect(stage6Courses.filter((c) => c.group === 'Topology & Geometry')).toHaveLength(8);
    expect(
      stage6Courses.filter((c) => c.group === 'Dynamics, Probability & Information'),
    ).toHaveLength(5);
    expect(
      stage6Courses.filter((c) => c.group === 'Foundations & Mathematical Physics'),
    ).toHaveLength(4);
  });

  it('passes full slug, reserved-slug, uniqueness, and acyclic DAG validation across all 77 courses', () => {
    const result = validateCurriculumSlugDag(MATH_COURSES, 'course');
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.topologicalOrder).toHaveLength(77);

    const indexById = new Map<string, number>(result.topologicalOrder.map((id, idx) => [id, idx]));
    for (const course of MATH_COURSES) {
      const coursePos = indexById.get(course.id);
      expect(coursePos).toBeDefined();
      for (const prereqId of course.prerequisiteIds) {
        const prereqPos = indexById.get(prereqId);
        expect(prereqPos).toBeDefined();
        expect(prereqPos!).toBeLessThan(coursePos!);
      }
    }

    // Verify key cross-stage and graduate prerequisite invariants.
    const euclideanGeomPrereqs = getDirectMathCoursePrerequisites('math-c21-euclidean-geometry');
    expect(euclideanGeomPrereqs.map((c) => [c.num, c.slug])).toEqual([
      ['12', 'elementary-geometry'],
      ['18', 'coordinate-geometry'],
      ['20', 'algebra-i'],
    ]);

    const repTheoryPrereqs = getDirectMathCoursePrerequisites('math-c51-representation-theory');
    expect(repTheoryPrereqs.map((c) => c.num)).toEqual(['31', '36', '52']);

    const lieGroupsPrereqs = getDirectMathCoursePrerequisites('math-c52-lie-groups-algebras');
    expect(lieGroupsPrereqs.map((c) => c.num)).toEqual(['31', '36', '55']);

    const stochasticPrereqs = getDirectMathCoursePrerequisites('math-c64-stochastic-calculus');
    expect(stochasticPrereqs.map((c) => c.num)).toEqual(['33', '74']);

    // Stage 4 electives 27 and 28 must not hard-block Stage 5 core or upper-division courses.
    const stage5BlockedByElectives = getMathCoursesByStage(5).filter(
      (c) =>
        c.prerequisiteIds.includes('math-c27-introductory-statistics') ||
        c.prerequisiteIds.includes('math-c28-discrete-mathematics'),
    );
    expect(stage5BlockedByElectives).toEqual([]);
  });

  it('uses plain-human labels with zero internal architecture jargon and keeps Subitizing review metadata in sync', () => {
    const forbiddenJargon =
      /\b(linear trunk|vertical spine|spine|branching pillars|knowledge frontier|encompassing credit)\b/i;

    for (const stage of MATH_ALL_STAGE_DEFINITIONS) {
      expect(stage.title).not.toMatch(forbiddenJargon);
      expect(stage.layoutLabel).not.toMatch(forbiddenJargon);
      for (const group of stage.groups) {
        expect(group).not.toMatch(forbiddenJargon);
      }
    }

    for (const course of MATH_COURSES) {
      expect(course.group).not.toMatch(forbiddenJargon);
      expect(course.title).not.toMatch(/^\d+[\s.:-]/);
      expect(course.description).not.toMatch(forbiddenJargon);
      expect(course.unitCount).toBeGreaterThanOrEqual(3);
      expect(course.aliases.length).toBeGreaterThanOrEqual(2);

      const stageDef = getMathStageDefinition(course.stageNumber);
      expect(stageDef.groups).toContain(course.group);
    }

    const subitizing = getMathCourseBySlug('subitizing');
    expect(subitizing).not.toBeNull();
    expect(subitizing?.status).toBe('ready');
    expect(subitizing?.featuredLessonSlug).toBe('flash-and-five-frames');
    expect(subitizing?.readyLessonIds).toEqual([
      'math-s1-01-subitizing',
      'math-s1-01-u2-seeing-five-as-parts',
      'math-s1-01-u2-building-six-to-ten-ten-frame',
      'math-s1-01-u4-parts-that-make-the-same-whole',
    ]);
    expect(subitizing?.readyLessonIds).toEqual(getReadyMathLessonIdsForCourse('subitizing'));
    expect(getMathCourseBySlug('algebra-i')?.readyLessonIds).toBeUndefined();
    expect(subitizing?.reviewStatus).toBe(
      SUBITIZING_DEFAULT_SPEC.reviewStatus === 'in-review' ? 'in-review' : 'reviewed',
    );
    expect(subitizing?.reviewUrl).toBe(SUBITIZING_DEFAULT_SPEC.reviewUrl);

    const fractions = getMathCourseBySlug('fractions-decimals-percentages');
    expect(fractions).not.toBeNull();
    expect(fractions?.status).toBe('ready');
    expect(fractions?.featuredLessonSlug).toBe('more-cuts-make-smaller-pieces');
    expect(fractions?.readyLessonIds).toEqual([
      'math-s2-09-u1-more-cuts-make-smaller-pieces',
      'math-s2-09-u1-fractions-on-the-number-line',
      'math-s2-09-u2-same-size-different-cuts',
      'math-s2-09-u2-benchmark-comparing',
    ]);
    expect(fractions?.readyLessonIds).toEqual(
      getReadyMathLessonIdsForCourse('fractions-decimals-percentages'),
    );
    expect(fractions?.reviewStatus).toBe('in-review');
    expect(fractions?.reviewUrl).toBe(
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-2/09-fractions-decimals-percentages/README.md',
    );

    const preAlgebra = getMathCourseBySlug('pre-algebra-expressions');
    expect(preAlgebra).not.toBeNull();
    expect(preAlgebra?.status).toBe('ready');
    expect(preAlgebra?.featuredLessonSlug).toBe('variables-and-structure');
    expect(preAlgebra?.readyLessonIds).toEqual([
      'math-s3-16-u1-variables-and-structure',
      'math-s3-16-u4-like-terms-and-distributing',
      'math-s3-16-u5-equations-as-balanced-scales',
      'math-s3-16-u5-two-step-equations-undoing',
    ]);
    expect(preAlgebra?.readyLessonIds).toEqual(
      getReadyMathLessonIdsForCourse('pre-algebra-expressions'),
    );
    expect(preAlgebra?.reviewStatus).toBe('in-review');
    expect(preAlgebra?.reviewUrl).toBe(
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-3/16-pre-algebra-expressions/README.md',
    );
  });

  it('resolves prototype-safe lookups, URL helpers, and course DAG traversals', () => {
    expect(getMathCourseHref('subitizing')).toBe('/learn/math/subitizing');
    expect(getMathLessonHref('subitizing', 'flash-and-five-frames')).toBe(
      '/learn/math/subitizing/flash-and-five-frames',
    );
    expect(getMathLessonPracticeHref('subitizing', 'flash-and-five-frames')).toBe(
      '/learn/math/subitizing/flash-and-five-frames/practice',
    );

    expect(getMathCourseBySlug('algebra-i')?.id).toBe('math-c20-algebra-i');
    expect(getMathCourseById('math-c20-algebra-i')?.slug).toBe('algebra-i');
    expect(getMathCourseBySlug('placement')).toBeNull();
    expect(getMathCourseBySlug('progress')).toBeNull();
    expect(getMathCourseBySlug('__proto__')).toBeNull();
    expect(getMathCourseBySlug('constructor')).toBeNull();
    expect(getMathCourseBySlug('../subitizing')).toBeNull();
    expect(getMathCourseById('__proto__')).toBeNull();
    expect(getMathCourseById('toString')).toBeNull();

    const subitizingDependents = getDirectMathCourseDependents('math-c01-subitizing');
    expect(subitizingDependents.map((c) => c.slug)).toEqual([
      'counting-cardinality',
      'pattern-recognition',
      'number-sense-place-value',
    ]);

    const calc2Prereqs = getDirectMathCoursePrerequisites('math-c26-integral-calculus');
    expect(calc2Prereqs.map((c) => c.slug)).toEqual(['differential-calculus']);

    const algebraUpstream = getUpstreamMathCourseFoundations('math-c20-algebra-i');
    expect(algebraUpstream.some((c) => c.slug === 'subitizing')).toBe(true);
    expect(algebraUpstream.some((c) => c.slug === 'arithmetic')).toBe(true);
    expect(algebraUpstream.some((c) => c.slug === 'order-of-operations')).toBe(true);
  });

  it('filters courses by query across titles, numbers, school equivalents, aliases, and stage filter', () => {
    expect(filterMathCourses(MATH_COURSES, '', 'all')).toHaveLength(77);
    expect(filterMathCourses(MATH_COURSES, '   ', 4)).toHaveLength(10);

    const calc1Matches = filterMathCourses(MATH_COURSES, 'calc 1');
    expect(calc1Matches.map((m) => m.course.slug)).toEqual([
      'differential-calculus',
      'integral-calculus',
    ]);
    expect(calc1Matches[0]?.matchedAlias).toBe('calc 1');

    const apCalcBcMatches = filterMathCourses(MATH_COURSES, 'AP Calc BC');
    expect(apCalcBcMatches.map((m) => m.course.slug)).toEqual(['integral-calculus']);
    expect(apCalcBcMatches[0]?.matchedAlias).toBe('ap calc bc');

    const calc3Matches = filterMathCourses(MATH_COURSES, 'Calculus 3');
    expect(calc3Matches.map((m) => m.course.slug)).toEqual(['multivariable-calculus']);
    expect(calc3Matches[0]?.matchedAlias).toBe('calculus 3');

    const pemdasMatches = filterMathCourses(MATH_COURSES, 'PEMDAS');
    expect(pemdasMatches.map((m) => m.course.slug)).toEqual(['order-of-operations']);
    expect(pemdasMatches[0]?.matchedAlias).toBe('pemdas');

    const ibMathMatches = filterMathCourses(MATH_COURSES, 'IB Math');
    expect(ibMathMatches.map((m) => m.course.slug)).toEqual([
      'algebra-ii',
      'trigonometry',
      'precalculus',
      'differential-calculus',
      'integral-calculus',
      'introductory-statistics',
    ]);

    const gcseHigherMatches = filterMathCourses(MATH_COURSES, 'gcse higher');
    expect(gcseHigherMatches.map((m) => m.course.slug)).toContain('algebra-i');
    expect(gcseHigherMatches.find((m) => m.course.slug === 'algebra-i')?.matchedAlias).toBe(
      'gcse higher',
    );

    const apPrecalcMatches = filterMathCourses(MATH_COURSES, 'ap precalculus');
    expect(apPrecalcMatches.map((m) => m.course.slug)).toEqual(['precalculus']);

    const soaFamMatches = filterMathCourses(MATH_COURSES, 'soa fam');
    expect(soaFamMatches.map((m) => m.course.slug)).toEqual(['actuarial-mathematics']);

    const riemannSurfacesMatches = filterMathCourses(MATH_COURSES, 'riemann surfaces');
    expect(riemannSurfacesMatches.map((m) => m.course.slug)).toContain('graduate-complex-analysis');

    const highDimProbMatches = filterMathCourses(MATH_COURSES, 'high dimensional probability');
    expect(highDimProbMatches.map((m) => m.course.slug)).toContain('measure-theoretic-probability');

    const shapesStage1Matches = filterMathCourses(MATH_COURSES, 'shapes', 1);
    expect(shapesStage1Matches.map((m) => m.course.slug)).toContain('shape-identification');
    expect(shapesStage1Matches.map((m) => m.course.slug)).not.toContain('spatial-sense');

    const harmonic = getMathCourseBySlug('harmonic-analysis');
    expect(harmonic?.aliases).not.toContain('wavelets');
    expect(harmonic?.description.toLowerCase()).not.toContain('groups');

    const dynamical = getMathCourseBySlug('dynamical-systems-ergodic-theory');
    expect(dynamical?.aliases).not.toContain('bifurcations');

    const byNumberMatches = filterMathCourses(MATH_COURSES, '47');
    expect(byNumberMatches.map((m) => m.course.slug)).toEqual(['measure-theory']);

    const stageScopedMatches = filterMathCourses(MATH_COURSES, 'algebra', 4);
    expect(stageScopedMatches.every((m) => m.course.stageNumber === 4)).toBe(true);
    expect(stageScopedMatches.map((m) => m.course.slug)).toContain('algebra-i');
    expect(stageScopedMatches.map((m) => m.course.slug)).toContain('algebra-ii');

    const directTitleMatch = filterMathCourses(MATH_COURSES, 'Subitizing');
    expect(directTitleMatch).toHaveLength(1);
    expect(directTitleMatch[0]?.matchedAlias).toBeNull();

    const mit18100Matches = filterMathCourses(MATH_COURSES, '18.100');
    expect(mit18100Matches.map((m) => m.course.slug)).toEqual(['real-analysis']);
    expect(mit18100Matches[0]?.matchedAlias).toBe('18.100');

    const mit18701Matches = filterMathCourses(MATH_COURSES, '18.701');
    expect(mit18701Matches.map((m) => m.course.slug)).toEqual(['abstract-algebra']);
    expect(mit18701Matches[0]?.matchedAlias).toBe('18.701');

    const knotTheoryMatches = filterMathCourses(MATH_COURSES, 'knot theory');
    expect(knotTheoryMatches.map((m) => m.course.slug)).toEqual(['low-dimensional-topology']);

    const soaExamFmMatches = filterMathCourses(MATH_COURSES, 'soa exam fm');
    expect(soaExamFmMatches.map((m) => m.course.slug)).toEqual(['actuarial-mathematics']);

    const theoryOfInterestMatches = filterMathCourses(MATH_COURSES, 'theory of interest');
    expect(theoryOfInterestMatches.map((m) => m.course.slug)).toEqual(['actuarial-mathematics']);
    expect(theoryOfInterestMatches[0]?.matchedAlias).toBe('theory of interest');

    const mit18404Matches = filterMathCourses(MATH_COURSES, '18.404');
    expect(mit18404Matches.map((m) => m.course.slug)).toEqual(['computability-complexity']);
    expect(mit18404Matches[0]?.matchedAlias).toBe('18.404');
  });

  it('provides clean, trimmed, pure-ASCII school equivalents and aliases across all 77 courses', () => {
    const printableAscii = /^[\x20-\x7e]+$/;

    for (const course of MATH_COURSES) {
      expect(typeof course.schoolEquivalents, course.slug).toBe('string');
      const equivalents = course.schoolEquivalents ?? '';
      expect(equivalents.length, course.slug).toBeGreaterThan(0);
      expect(equivalents.trim(), course.slug).toBe(equivalents);
      expect(equivalents, course.slug).not.toMatch(/^often called/i);
      expect(equivalents, course.slug).not.toMatch(
        /\b(Ahlfors|Forster|Boyd|Nesterov|Hatcher|Durrett|Alon-Spencer)\b/i,
      );
      expect(equivalents, course.slug).toMatch(printableAscii);

      const seenAliases = new Set<string>();
      for (const alias of course.aliases) {
        expect(alias.length, `${course.slug}:${alias}`).toBeGreaterThan(0);
        expect(alias.trim(), `${course.slug}:${alias}`).toBe(alias);
        expect(alias, `${course.slug}:${alias}`).toMatch(printableAscii);
        expect(seenAliases.has(alias), `${course.slug}: duplicate alias ${alias}`).toBe(false);
        seenAliases.add(alias);
      }
    }
  });

  it('parses stage query parameters against the strict 1..6 allowlist and fails closed to all', () => {
    expect(parseMathStageParam('1')).toBe(1);
    expect(parseMathStageParam('2')).toBe(2);
    expect(parseMathStageParam('3')).toBe(3);
    expect(parseMathStageParam('4')).toBe(4);
    expect(parseMathStageParam('5')).toBe(5);
    expect(parseMathStageParam('6')).toBe(6);

    const invalidInputs: unknown[] = [
      null,
      undefined,
      '',
      ' ',
      '0',
      '7',
      '-1',
      '01',
      '1.0',
      ' 1 ',
      '1 ',
      ' 1',
      '1e0',
      'all',
      'ALL',
      '__proto__',
      'constructor',
      'prototype',
      'toString',
      '1\u0000',
      '1\r\n',
      '1\u007f',
      1,
      {},
      ['1'],
    ];

    for (const raw of invalidInputs) {
      expect(parseMathStageParam(raw as string | null | undefined), String(raw)).toBe('all');
    }
  });

  it('derives 6-stage quick-jump items dynamically with exact counts and approved topic copy', () => {
    expect(MATH_STAGE_QUICK_JUMP_ITEMS).toHaveLength(6);
    expect(MATH_STAGE_QUICK_JUMP_ITEMS).toEqual([
      {
        stageNumber: 1,
        shortTitle: 'Early Childhood',
        courseCount: 6,
        liveCount: 1,
        ageLabel: 'Ages 2-6',
        topicSummary: 'Counting, shapes & patterns',
      },
      {
        stageNumber: 2,
        shortTitle: 'Elementary School',
        courseCount: 7,
        liveCount: 1,
        ageLabel: 'Ages 6-11',
        topicSummary: 'Arithmetic, fractions & geometry',
      },
      {
        stageNumber: 3,
        shortTitle: 'Middle School',
        courseCount: 6,
        liveCount: 1,
        ageLabel: 'Ages 11-14',
        topicSummary: 'Ratios, integers & pre-algebra',
      },
      {
        stageNumber: 4,
        shortTitle: 'High School',
        courseCount: 10,
        liveCount: 0,
        ageLabel: 'Ages 14-18',
        topicSummary: 'Algebra I & II, geometry & calculus',
      },
      {
        stageNumber: 5,
        shortTitle: 'Undergraduate',
        courseCount: 17,
        liveCount: 0,
        ageLabel: null,
        topicSummary: 'Linear algebra, proofs & probability',
      },
      {
        stageNumber: 6,
        shortTitle: 'Graduate & Beyond',
        courseCount: 31,
        liveCount: 0,
        ageLabel: null,
        topicSummary: 'Topology, measure theory & PDEs',
      },
    ]);

    const totalCourses = MATH_STAGE_QUICK_JUMP_ITEMS.reduce(
      (sum, item) => sum + item.courseCount,
      0,
    );
    const totalLive = MATH_STAGE_QUICK_JUMP_ITEMS.reduce((sum, item) => sum + item.liveCount, 0);
    expect(totalCourses).toBe(77);
    expect(totalCourses).toBe(MATH_COURSES.length);
    expect(totalLive).toBe(3);

    const customSubset = getMathStageQuickJumpItems(
      MATH_COURSES.filter((course) => course.stageNumber === 4).map((course, idx) =>
        idx === 0 ? { ...course, status: 'ready' as const } : course,
      ),
    );
    expect(customSubset.find((item) => item.stageNumber === 4)).toMatchObject({
      courseCount: 10,
      liveCount: 1,
    });
    expect(customSubset.find((item) => item.stageNumber === 1)).toMatchObject({
      courseCount: 0,
      liveCount: 0,
    });
  });
});
