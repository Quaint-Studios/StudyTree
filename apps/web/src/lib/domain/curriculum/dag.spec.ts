import { describe, expect, it } from 'vitest';
import { MATH_CURRICULUM_LESSONS, MATH_STAGE_DEFINITIONS } from '#lib/domain/curriculum/catalog.ts';
import {
  RESERVED_COURSE_SLUGS,
  RESERVED_LESSON_SLUGS,
  createCurriculumDagIndex,
  getDirectDependents,
  getDirectPrerequisites,
  getUpstreamFoundations,
  groupLessonsByStage,
  isValidCurriculumSlug,
  validateCurriculumDag,
  validateCurriculumSlugDag,
  type CurriculumDagNode,
  type CurriculumSlugDagNode,
} from '#lib/domain/curriculum/dag.ts';

describe('curriculum DAG validation and traversal', () => {
  it('validates the live MATH_CURRICULUM_LESSONS DAG as acyclic with zero dangling references', () => {
    const result = validateCurriculumDag(MATH_CURRICULUM_LESSONS);

    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.topologicalOrder).toHaveLength(MATH_CURRICULUM_LESSONS.length);

    const indexById = new Map<string, number>(
      result.topologicalOrder.map((id, index) => [id, index]),
    );
    for (const lesson of MATH_CURRICULUM_LESSONS) {
      const lessonPos = indexById.get(lesson.id);
      expect(lessonPos).toBeDefined();
      for (const prereqId of lesson.prerequisiteIds) {
        const prereqPos = indexById.get(prereqId);
        expect(prereqPos).toBeDefined();
        expect(prereqPos!).toBeLessThan(lessonPos!);
      }
    }
  });

  it('detects self-loops, 2-node cycles, and 3-node cycles deterministically', () => {
    const selfLoop: readonly CurriculumDagNode[] = [{ id: 'unit-a', prerequisiteIds: ['unit-a'] }];
    const selfResult = validateCurriculumDag(selfLoop);
    expect(selfResult.valid).toBe(false);
    expect(selfResult.topologicalOrder).toEqual([]);
    expect(selfResult.errors).toHaveLength(1);
    expect(selfResult.errors[0]?.kind).toBe('self-dependency');
    expect(selfResult.errors[0]?.nodeId).toBe('unit-a');

    const twoNodeCycle: readonly CurriculumDagNode[] = [
      { id: 'unit-a', prerequisiteIds: ['unit-b'] },
      { id: 'unit-b', prerequisiteIds: ['unit-a'] },
    ];
    const twoResult = validateCurriculumDag(twoNodeCycle);
    expect(twoResult.valid).toBe(false);
    expect(twoResult.topologicalOrder).toEqual([]);
    expect(twoResult.errors.map((e) => [e.kind, e.nodeId])).toEqual([
      ['cycle', 'unit-a'],
      ['cycle', 'unit-b'],
    ]);

    const threeNodeCycleWithBranch: readonly CurriculumDagNode[] = [
      { id: 'root', prerequisiteIds: [] },
      { id: 'cycle-1', prerequisiteIds: ['cycle-3', 'root'] },
      { id: 'cycle-2', prerequisiteIds: ['cycle-1'] },
      { id: 'cycle-3', prerequisiteIds: ['cycle-2'] },
      { id: 'downstream', prerequisiteIds: ['cycle-3'] },
    ];
    const threeResult = validateCurriculumDag(threeNodeCycleWithBranch);
    expect(threeResult.valid).toBe(false);
    expect(threeResult.topologicalOrder).toEqual(['root']);
    expect(threeResult.errors.map((e) => [e.kind, e.nodeId])).toEqual([
      ['cycle', 'cycle-1'],
      ['cycle', 'cycle-2'],
      ['cycle', 'cycle-3'],
    ]);
  });

  it('detects duplicate IDs and unknown prerequisite IDs', () => {
    const nodes: readonly CurriculumDagNode[] = [
      { id: 'unit-a', prerequisiteIds: [] },
      { id: 'unit-a', prerequisiteIds: [] },
      { id: 'unit-b', prerequisiteIds: ['unit-a', 'missing-unit'] },
    ];

    const result = validateCurriculumDag(nodes);
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => [e.kind, e.nodeId, e.prerequisiteId])).toEqual([
      ['duplicate-id', 'unit-a', undefined],
      ['unknown-prerequisite', 'unit-b', 'missing-unit'],
    ]);
    expect(result.topologicalOrder).toEqual(['unit-a', 'unit-b']);
  });

  it('resolves direct prerequisites and direct dependents accurately on live Math lessons', () => {
    expect(getDirectPrerequisites(MATH_CURRICULUM_LESSONS, 'math-s1-01-subitizing')).toEqual([]);

    expect(
      getDirectDependents(MATH_CURRICULUM_LESSONS, 'math-s1-01-subitizing').map((l) => l.id),
    ).toEqual([
      'math-s1-03-counting-cardinality',
      'math-s1-04-pattern-recognition',
      'math-s2-07-number-sense-place-value',
    ]);

    expect(
      getDirectPrerequisites(MATH_CURRICULUM_LESSONS, 'math-s2-07-number-sense-place-value').map(
        (l) => l.id,
      ),
    ).toEqual([
      'math-s1-01-subitizing',
      'math-s1-03-counting-cardinality',
      'math-s1-04-pattern-recognition',
    ]);

    expect(
      getDirectPrerequisites(MATH_CURRICULUM_LESSONS, 'math-s2-10-elementary-measurement').map(
        (l) => l.id,
      ),
    ).toEqual(['math-s1-05-comparative-measurement', 'math-s2-07-number-sense-place-value']);

    expect(getDirectPrerequisites(MATH_CURRICULUM_LESSONS, 'nonexistent')).toEqual([]);
    expect(getDirectDependents(MATH_CURRICULUM_LESSONS, 'nonexistent')).toEqual([]);
  });

  it('traces upstream foundations from earliest roots to immediate prerequisites safely', () => {
    const placeValueFoundations = getUpstreamFoundations(
      MATH_CURRICULUM_LESSONS,
      'math-s2-07-number-sense-place-value',
    );
    expect(placeValueFoundations.map((l) => l.id)).toEqual([
      'math-s1-01-subitizing',
      'math-s1-03-counting-cardinality',
      'math-s1-04-pattern-recognition',
    ]);
    expect(placeValueFoundations[0]?.id).toBe('math-s1-01-subitizing');

    const elemMeasurementFoundations = getUpstreamFoundations(
      MATH_CURRICULUM_LESSONS,
      'math-s2-10-elementary-measurement',
    );
    expect(elemMeasurementFoundations.map((l) => l.id)).toEqual([
      'math-s1-01-subitizing',
      'math-s1-02-spatial-sense',
      'math-s1-03-counting-cardinality',
      'math-s1-04-pattern-recognition',
      'math-s1-05-comparative-measurement',
      'math-s2-07-number-sense-place-value',
    ]);

    expect(getUpstreamFoundations(MATH_CURRICULUM_LESSONS, 'math-s1-01-subitizing')).toEqual([]);
    expect(getUpstreamFoundations(MATH_CURRICULUM_LESSONS, 'unknown-id')).toEqual([]);

    // Cycle-safe termination when called on malformed cyclic input.
    const cyclicGraph: readonly CurriculumDagNode[] = [
      { id: 'a', prerequisiteIds: ['b'] },
      { id: 'b', prerequisiteIds: ['c'] },
      { id: 'c', prerequisiteIds: ['a'] },
    ];
    expect(getUpstreamFoundations(cyclicGraph, 'a').map((n) => n.id)).toEqual(['c', 'b']);

    const cyclicAncestors: readonly CurriculumDagNode[] = [
      { id: 'a', prerequisiteIds: ['b'] },
      { id: 'b', prerequisiteIds: ['c'] },
      { id: 'c', prerequisiteIds: ['b'] },
    ];
    expect(getUpstreamFoundations(cyclicAncestors, 'a').map((n) => n.id)).toEqual(['b', 'c']);
  });

  it('groups Math lessons by stage with accurate ready and planned counts', () => {
    const groups = groupLessonsByStage(MATH_CURRICULUM_LESSONS, MATH_STAGE_DEFINITIONS);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      stageNumber: 1,
      title: 'Stage 1: Early Foundations',
      ageRange: 'Ages 2 to 6',
      readyCount: 1,
      plannedCount: 5,
    });
    expect(groups[0]?.lessons).toHaveLength(6);

    expect(groups[1]).toMatchObject({
      stageNumber: 2,
      title: 'Stage 2: Elementary Foundations',
      ageRange: 'Ages 6 to 11',
      readyCount: 0,
      plannedCount: 3,
    });
    expect(groups[1]?.lessons).toHaveLength(3);

    const withEmptyStage = groupLessonsByStage(MATH_CURRICULUM_LESSONS, [
      ...MATH_STAGE_DEFINITIONS,
      { stageNumber: 3, title: 'Stage 3: Middle Foundations', ageRange: 'Ages 11 to 14' },
    ]);
    expect(withEmptyStage[2]).toEqual({
      stageNumber: 3,
      title: 'Stage 3: Middle Foundations',
      ageRange: 'Ages 11 to 14',
      lessons: [],
      readyCount: 0,
      plannedCount: 0,
    });
  });

  it('remains prototype-safe when node IDs collide with Object.prototype properties', () => {
    const protoNodes: readonly CurriculumDagNode[] = [
      { id: '__proto__', prerequisiteIds: [] },
      { id: 'constructor', prerequisiteIds: ['__proto__'] },
      { id: 'toString', prerequisiteIds: ['constructor'] },
      { id: 'hasOwnProperty', prerequisiteIds: ['toString'] },
    ];

    const validation = validateCurriculumDag(protoNodes);
    expect(validation.valid).toBe(true);
    expect(validation.errors).toEqual([]);
    expect(validation.topologicalOrder).toEqual([
      '__proto__',
      'constructor',
      'toString',
      'hasOwnProperty',
    ]);

    expect(getDirectPrerequisites(protoNodes, 'constructor').map((n) => n.id)).toEqual([
      '__proto__',
    ]);
    expect(getDirectDependents(protoNodes, '__proto__').map((n) => n.id)).toEqual(['constructor']);
    expect(getUpstreamFoundations(protoNodes, 'hasOwnProperty').map((n) => n.id)).toEqual([
      '__proto__',
      'constructor',
      'toString',
    ]);

    // Missing prototype-named lookup must never match inherited Object.prototype properties.
    expect(getDirectPrerequisites(MATH_CURRICULUM_LESSONS, 'toString')).toEqual([]);
    expect(getDirectDependents(MATH_CURRICULUM_LESSONS, 'constructor')).toEqual([]);
    expect(getUpstreamFoundations(MATH_CURRICULUM_LESSONS, '__proto__')).toEqual([]);
  });

  it('validates curriculum slugs strictly against reserved slugs, traversal, and prototype keys', () => {
    expect(RESERVED_COURSE_SLUGS).toEqual(['placement', 'progress']);
    expect(RESERVED_LESSON_SLUGS).toEqual(['practice']);

    expect(isValidCurriculumSlug('subitizing', 'course')).toBe(true);
    expect(isValidCurriculumSlug('algebra-i', 'course')).toBe(true);
    expect(isValidCurriculumSlug('flash-and-five-frames', 'lesson')).toBe(true);
    expect(isValidCurriculumSlug('practice', 'course')).toBe(true);
    expect(isValidCurriculumSlug('placement', 'lesson')).toBe(true);

    const invalidForBoth: unknown[] = [
      '',
      ' ',
      'Subitizing',
      'algebra_i',
      'algebra--i',
      '-algebra',
      'algebra-',
      '../etc/passwd',
      'a/b',
      'a\\b',
      'subitizing\u0000',
      '__proto__',
      'constructor',
      'prototype',
      'a'.repeat(97),
      null,
      undefined,
      42,
    ];

    for (const candidate of invalidForBoth) {
      expect(isValidCurriculumSlug(candidate, 'course'), String(candidate)).toBe(false);
      expect(isValidCurriculumSlug(candidate, 'lesson'), String(candidate)).toBe(false);
    }

    for (const reserved of RESERVED_COURSE_SLUGS) {
      expect(isValidCurriculumSlug(reserved, 'course')).toBe(false);
    }
    for (const reserved of RESERVED_LESSON_SLUGS) {
      expect(isValidCurriculumSlug(reserved, 'lesson')).toBe(false);
    }

    const malformedCatalog: readonly CurriculumSlugDagNode[] = [
      { id: 'n1', slug: 'placement', prerequisiteIds: [] },
      { id: 'n2', slug: 'constructor', prerequisiteIds: [] },
      { id: 'n3', slug: 'valid-course', prerequisiteIds: [] },
      { id: 'n4', slug: 'valid-course', prerequisiteIds: ['n3'] },
    ];
    const slugResult = validateCurriculumSlugDag(malformedCatalog, 'course');
    expect(slugResult.valid).toBe(false);
    expect(slugResult.errors.map((error) => [error.kind, error.nodeId, error.slug])).toEqual([
      ['reserved-slug', 'n1', 'placement'],
      ['invalid-slug', 'n2', 'constructor'],
      ['duplicate-slug', 'n4', 'valid-course'],
    ]);

    const lessonWithReservedSlug: readonly CurriculumSlugDagNode[] = [
      { id: 'l1', slug: 'practice', prerequisiteIds: [] },
    ];
    const lessonResult = validateCurriculumSlugDag(lessonWithReservedSlug, 'lesson');
    expect(lessonResult.valid).toBe(false);
    expect(lessonResult.errors[0]?.kind).toBe('reserved-slug');
  });

  it('pre-indexes DAG lookups via createCurriculumDagIndex with exact parity and prototype safety', () => {
    const index = createCurriculumDagIndex(MATH_CURRICULUM_LESSONS);

    expect(index.uniqueNodes).toHaveLength(MATH_CURRICULUM_LESSONS.length);
    expect(index.nodeById.size).toBe(MATH_CURRICULUM_LESSONS.length);

    for (const lesson of MATH_CURRICULUM_LESSONS) {
      expect(index.getDirectPrerequisites(lesson.id)).toEqual(
        getDirectPrerequisites(MATH_CURRICULUM_LESSONS, lesson.id),
      );
      expect(index.getDirectDependents(lesson.id)).toEqual(
        getDirectDependents(MATH_CURRICULUM_LESSONS, lesson.id),
      );
      expect(index.getUpstreamFoundations(lesson.id)).toEqual(
        getUpstreamFoundations(MATH_CURRICULUM_LESSONS, lesson.id),
      );
    }

    expect(index.getDirectPrerequisites('__proto__')).toEqual([]);
    expect(index.getDirectDependents('constructor')).toEqual([]);
    expect(index.getUpstreamFoundations('toString')).toEqual([]);

    const withDuplicatesAndCycle: readonly CurriculumDagNode[] = [
      { id: 'a', prerequisiteIds: ['b', 'b', 'a'] },
      { id: 'a', prerequisiteIds: ['ignored'] },
      { id: 'b', prerequisiteIds: ['c'] },
      { id: 'c', prerequisiteIds: ['b'] },
    ];
    const cyclicIndex = createCurriculumDagIndex(withDuplicatesAndCycle);
    expect(cyclicIndex.uniqueNodes.map((n) => n.id)).toEqual(['a', 'b', 'c']);
    expect(cyclicIndex.getDirectPrerequisites('a').map((n) => n.id)).toEqual(['b']);
    expect(cyclicIndex.getDirectDependents('b').map((n) => n.id)).toEqual(['a', 'c']);
    expect(cyclicIndex.getUpstreamFoundations('a').map((n) => n.id)).toEqual(['b', 'c']);
  });
});
