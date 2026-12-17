import { error } from '@sveltejs/kit';
import {
  getMathLessonHref,
  getMathLessonPracticeHref,
} from '#lib/domain/curriculum/math-courses.ts';
import { loadMathLessonDetail } from '#lib/domain/curriculum/math-manifests.ts';
import type { PageServerLoad } from './$types';

export interface MathPracticeLoadEvent {
  readonly params: {
    readonly course: string;
    readonly lesson: string;
  };
}

export function _createMathPracticeLoad() {
  return async ({ params }: MathPracticeLoadEvent) => {
    const loaded = await loadMathLessonDetail(params.course, params.lesson);
    if (!loaded || loaded.lesson.status !== 'ready' || !loaded.lesson.engine) {
      error(404, 'Practice workspace not found');
    }

    const courseSlug = loaded.manifest.course.slug;
    const lessonSlug = loaded.lesson.slug;

    return {
      courseSlug,
      courseTitle: loaded.manifest.course.title,
      lesson: loaded.lesson,
      lessonHref: getMathLessonHref(courseSlug, lessonSlug),
      practiceHref: getMathLessonPracticeHref(courseSlug, lessonSlug),
    };
  };
}

export const load: PageServerLoad = _createMathPracticeLoad();
