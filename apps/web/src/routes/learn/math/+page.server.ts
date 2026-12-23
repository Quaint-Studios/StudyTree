import { parseMathStageParam } from '#lib/domain/curriculum/math-courses.ts';
import {
  defaultLearnProgressLoadDeps,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import type { PageServerLoad } from './$types';

type MathSubjectLoadEvent = LearnProgressLoadEvent & {
  readonly url?: URL;
};

export function _createMathSubjectLoad(deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps) {
  return async ({ locals, cookies, url }: MathSubjectLoadEvent) => {
    const tenantData = await loadLearnerTenantData(
      deps,
      { locals, cookies },
      { includeProfile: false, logPrefix: '[LearnMath]' },
    );

    return {
      lessonProgressById: tenantData.lessonProgressById,
      initialStageFilter: parseMathStageParam(url?.searchParams.get('stage')),
    };
  };
}

export const load: PageServerLoad = _createMathSubjectLoad();
