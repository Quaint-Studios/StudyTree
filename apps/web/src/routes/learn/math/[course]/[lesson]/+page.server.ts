import { error, redirect } from '@sveltejs/kit';
import { getMathLessonPracticeHref } from '#lib/domain/curriculum/math-courses.ts';
import {
  loadMathCourseManifest,
  loadMathLessonDetail,
} from '#lib/domain/curriculum/math-manifests.ts';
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
  readonly url?: URL;
}

export function _createMathLessonLoad(deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps) {
  return async ({ params, locals, cookies, url }: MathLessonLoadEvent) => {
    if (params.lesson === 'practice') {
      const manifest = await loadMathCourseManifest(params.course);
      if (manifest?.featuredLessonSlug) {
        const baseTarget = getMathLessonPracticeHref(
          manifest.course.slug,
          manifest.featuredLessonSlug,
        );
        const fromParam = url?.searchParams.get('from');
        const target = fromParam === 'learn' ? `${baseTarget}?from=learn` : baseTarget;
        redirect(308, target);
      }
      error(404, 'Lesson not found');
    }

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
