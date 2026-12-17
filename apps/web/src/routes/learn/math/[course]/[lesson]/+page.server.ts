import { error } from '@sveltejs/kit';
import { loadMathLessonDetail } from '#lib/domain/curriculum/math-manifests.ts';
import {
  defaultLearnProgressLoadDeps,
  getLessonProgressById,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import type { PageServerLoad } from './$types';

export interface MathLessonLoadEvent extends LearnProgressLoadEvent {
  readonly params: {
    readonly course: string;
    readonly lesson: string;
  };
}

export function _createMathLessonLoad(deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps) {
  return async ({ params, locals, cookies }: MathLessonLoadEvent) => {
    const loaded = await loadMathLessonDetail(params.course, params.lesson);
    if (!loaded) {
      error(404, 'Lesson not found');
    }

    const tenantData = await loadLearnerTenantData(
      deps,
      { locals, cookies },
      { includeProfile: false, logPrefix: '[MathLesson]' },
    );

    return {
      manifest: loaded.manifest,
      unit: loaded.unit,
      lesson: loaded.lesson,
      lessonProgress: getLessonProgressById(
        tenantData.lessonProgressById,
        loaded.lesson.progressLessonId,
      ),
    };
  };
}

export const load: PageServerLoad = _createMathLessonLoad();
