import {
  defaultLearnProgressLoadDeps,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import type { PageServerLoad } from './$types';

export function _createMathSubjectLoad(deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps) {
  return async ({ locals, cookies }: LearnProgressLoadEvent) => {
    const tenantData = await loadLearnerTenantData(
      deps,
      { locals, cookies },
      { includeProfile: false, logPrefix: '[LearnMath]' },
    );

    return {
      lessonProgressById: tenantData.lessonProgressById,
    };
  };
}

export const load: PageServerLoad = _createMathSubjectLoad();
