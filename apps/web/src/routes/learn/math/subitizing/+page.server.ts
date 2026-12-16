import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import {
  defaultLearnProgressLoadDeps,
  getLessonProgressById,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import type { PageServerLoad } from './$types';

export function _createSubitizingOverviewLoad(
  deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps,
) {
  return async ({ locals, cookies }: LearnProgressLoadEvent) => {
    const tenantData = await loadLearnerTenantData(
      deps,
      { locals, cookies },
      { includeProfile: false, logPrefix: '[SubitizingOverview]' },
    );

    return {
      lessonProgress: getLessonProgressById(
        tenantData.lessonProgressById,
        SUBITIZING_DEFAULT_SPEC.id,
      ),
    };
  };
}

export const load: PageServerLoad = _createSubitizingOverviewLoad();
