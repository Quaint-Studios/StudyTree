/**
 * Shared TypeScript contracts for authored Open Syllabus math course pages.
 */

import type { MathStageNumber } from '#lib/domain/curriculum/math-courses.ts';
import type { OgImageKey } from '#lib/domain/seo/metadata.ts';

export type CourseMisconception = {
  readonly title: string;
  readonly explanation: string;
};

export type CourseSyllabusUnit = {
  readonly unitNumber: number;
  readonly title: string;
  readonly description: string;
};

export type CourseSyllabusFaq = {
  readonly question: string;
  readonly answer: string;
};

export type MathCourseSyllabus = {
  readonly courseSlug: string;
  readonly updatedAt: string;
  readonly seoTitle: string;
  readonly seoDescription: string;
  readonly excerpt: string;
  readonly typicalAgeRange: string;
  readonly ogImageKey?: OgImageKey;
  readonly units: readonly CourseSyllabusUnit[];
  readonly milestones: readonly string[];
  readonly misconceptions: readonly CourseMisconception[];
  readonly faqs: readonly CourseSyllabusFaq[];
};

export type IndexableSyllabusMeta = {
  readonly courseSlug: string;
  readonly stageNumber: MathStageNumber;
  readonly updatedAt: string;
};
