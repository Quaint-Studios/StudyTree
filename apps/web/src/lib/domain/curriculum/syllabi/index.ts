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
  { courseSlug: 'counting-cardinality', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'pattern-recognition', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'spatial-sense', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'shape-identification', stageNumber: 1, updatedAt: '2026-12-20' },
  { courseSlug: 'comparative-measurement', stageNumber: 1, updatedAt: '2026-12-20' },
];

export const STAGE_SYLLABUS_LOADERS: ReadonlyMap<MathStageNumber, StageSyllabusLoader> = new Map([
  [1, () => import('./stage-1.ts')],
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
