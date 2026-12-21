/**
 * Registry and lazy per-stage dynamic loader for Open Syllabus math course pages.
 */

import { isValidCurriculumSlug } from '#lib/domain/curriculum/dag.ts';
import type { MathStageNumber } from '#lib/domain/curriculum/math-courses.ts';
import type {
  IndexableSyllabusMeta,
  MathCourseSyllabus,
} from '#lib/domain/curriculum/syllabi/types.ts';

export type {
  CourseMisconception,
  CourseSyllabusFaq,
  CourseSyllabusUnit,
  IndexableSyllabusMeta,
  MathCourseSyllabus,
} from '#lib/domain/curriculum/syllabi/types.ts';

export type StageSyllabusModule = {
  readonly default: Readonly<Record<string, MathCourseSyllabus>>;
};

export type StageSyllabusLoader = () => Promise<StageSyllabusModule>;

export const INDEXABLE_MATH_SYLLABUS_META: readonly IndexableSyllabusMeta[] = [
  // Stage 1: Early Childhood (5 Open Syllabi)
  { courseSlug: 'counting-cardinality', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'pattern-recognition', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'spatial-sense', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'shape-identification', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'comparative-measurement', stageNumber: 1, updatedAt: '2026-12-20' },

  // Stage 2: Elementary School (7 Open Syllabi)
  { courseSlug: 'number-sense-place-value', stageNumber: 2, updatedAt: '2026-12-21' },
  { courseSlug: 'arithmetic', stageNumber: 2, updatedAt: '2026-12-21' },
  { courseSlug: 'fractions-decimals-percentages', stageNumber: 2, updatedAt: '2026-12-21' },
  { courseSlug: 'order-of-operations', stageNumber: 2, updatedAt: '2026-12-21' },
  { courseSlug: 'elementary-measurement', stageNumber: 2, updatedAt: '2026-12-21' },
  { courseSlug: 'elementary-geometry', stageNumber: 2, updatedAt: '2026-12-21' },
  { courseSlug: 'elementary-data-graphing', stageNumber: 2, updatedAt: '2026-12-21' },

  // Stage 3: Middle School (6 Open Syllabi)
  { courseSlug: 'integers-rational-numbers', stageNumber: 3, updatedAt: '2026-12-21' },
  { courseSlug: 'ratios-rates-proportions', stageNumber: 3, updatedAt: '2026-12-21' },
  { courseSlug: 'pre-algebra-expressions', stageNumber: 3, updatedAt: '2026-12-21' },
  { courseSlug: 'linear-equations-inequalities', stageNumber: 3, updatedAt: '2026-12-21' },
  { courseSlug: 'coordinate-geometry', stageNumber: 3, updatedAt: '2026-12-21' },
  { courseSlug: 'basic-probability-statistics', stageNumber: 3, updatedAt: '2026-12-21' },

  // Stage 4: High School (10 Open Syllabi)
  { courseSlug: 'algebra-i', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'euclidean-geometry', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'algebra-ii', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'trigonometry', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'precalculus', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'differential-calculus', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'integral-calculus', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'introductory-statistics', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'discrete-mathematics', stageNumber: 4, updatedAt: '2026-12-21' },
  { courseSlug: 'consumer-financial-math', stageNumber: 4, updatedAt: '2026-12-21' },

  // Stage 5: Undergraduate (17 Open Syllabi)
  { courseSlug: 'multivariable-calculus', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'linear-algebra', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'ordinary-differential-equations', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'mathematical-logic-set-theory', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'partial-differential-equations', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'real-analysis', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'complex-analysis', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'point-set-topology', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'differential-geometry', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'abstract-algebra', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'elementary-number-theory', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'discrete-math-combinatorics', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'numerical-analysis', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'graph-theory', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'probability-mathematical-statistics', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'operations-research-optimization', stageNumber: 5, updatedAt: '2026-12-21' },
  { courseSlug: 'actuarial-mathematics', stageNumber: 5, updatedAt: '2026-12-21' },

  // Stage 6: Graduate & Beyond (31 Open Syllabi)
  { courseSlug: 'measure-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'functional-analysis', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'harmonic-analysis', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'geometric-measure-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'nonlinear-pdes', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'graduate-complex-analysis', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'graduate-optimization', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'commutative-noncommutative-algebra', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'representation-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'lie-groups-algebras', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'category-homological-algebra', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'analytic-number-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'algebraic-number-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'algebraic-k-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'algebraic-topology', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'differential-topology', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'algebraic-geometry', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'arithmetic-geometry', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'geometric-group-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'low-dimensional-topology', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'symplectic-geometry', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'riemannian-geometry', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'dynamical-systems-ergodic-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'measure-theoretic-probability', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'stochastic-calculus', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'information-coding-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'probabilistic-extremal-combinatorics', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'model-proof-theory', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'computability-complexity', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'mathematical-physics', stageNumber: 6, updatedAt: '2026-12-21' },
  { courseSlug: 'quantum-information-theory', stageNumber: 6, updatedAt: '2026-12-21' },
];

export const STAGE_SYLLABUS_LOADERS: ReadonlyMap<MathStageNumber, StageSyllabusLoader> = new Map<
  MathStageNumber,
  StageSyllabusLoader
>([
  [1, () => import('./stage-1.ts')],
  [2, () => import('./stage-2.ts')],
  [3, () => import('./stage-3.ts')],
  [4, () => import('./stage-4.ts')],
  [5, () => import('./stage-5.ts')],
  [6, () => import('./stage-6.ts')],
]);

const INDEXABLE_SYLLABUS_SLUGS: ReadonlySet<string> = new Set(
  INDEXABLE_MATH_SYLLABUS_META.map((entry) => entry.courseSlug),
);

/**
 * Returns true when a course slug has a registered Open Syllabus entry.
 */
export function hasMathCourseSyllabus(courseSlug: string): boolean {
  if (!isValidCurriculumSlug(courseSlug, 'course')) {
    return false;
  }
  return INDEXABLE_SYLLABUS_SLUGS.has(courseSlug);
}

/**
 * Lazily imports the stage syllabus module and returns the matching course syllabus,
 * or null when the slug is invalid, unregistered, or absent as an own property.
 */
export async function loadMathCourseSyllabus(
  courseSlug: string,
  stageNumber: MathStageNumber,
): Promise<MathCourseSyllabus | null> {
  if (!isValidCurriculumSlug(courseSlug, 'course')) {
    return null;
  }
  if (!INDEXABLE_SYLLABUS_SLUGS.has(courseSlug)) {
    return null;
  }

  const loader = STAGE_SYLLABUS_LOADERS.get(stageNumber);
  if (!loader) {
    return null;
  }

  const stageModule = await loader();
  const syllabi = stageModule.default;
  if (!syllabi || !Object.hasOwn(syllabi, courseSlug)) {
    return null;
  }

  return syllabi[courseSlug] ?? null;
}
