/**
 * Combined Open Syllabus registry for Stage 6 (Graduate & Beyond) Mathematics courses.
 */

import { STAGE_6_SYLLABI_PART_A } from './stage-6-part-a.ts';
import { STAGE_6_SYLLABI_PART_B } from './stage-6-part-b.ts';
import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';

export const STAGE_6_SYLLABI: Readonly<Record<string, MathCourseSyllabus>> = {
  ...STAGE_6_SYLLABI_PART_A,
  ...STAGE_6_SYLLABI_PART_B,
};

export default STAGE_6_SYLLABI;
