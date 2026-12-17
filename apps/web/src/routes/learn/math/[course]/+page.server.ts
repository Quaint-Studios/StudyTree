import { error } from '@sveltejs/kit';
import { loadMathCourseManifest } from '#lib/domain/curriculum/math-manifests.ts';
import {
  defaultLearnProgressLoadDeps,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import type { PageServerLoad } from './$types';

export interface MathCourseLoadEvent extends LearnProgressLoadEvent {
  readonly params: {
    readonly course: string;
  };
}

export function _createMathCourseLoad(deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps) {
  return async ({ params, locals, cookies }: MathCourseLoadEvent) => {
    const manifest = await loadMathCourseManifest(params.course);
    if (!manifest) {
      error(404, 'Course not found');
    }

    const tenantData = await loadLearnerTenantData(
      deps,
      { locals, cookies },
      { includeProfile: false, logPrefix: '[MathCourse]' },
    );

    return {
      manifest,
      lessonProgressById: tenantData.lessonProgressById,
    };
  };
}

export const load: PageServerLoad = _createMathCourseLoad();
