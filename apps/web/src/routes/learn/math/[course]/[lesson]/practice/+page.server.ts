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
  readonly url?: URL;
}

export interface PracticeExitTargets {
  readonly lessonHref: string;
  readonly courseHref: string;
}

/**
 * Resolves an untrusted `?from=` query parameter against a strict return-route allowlist.
 * Any missing, unknown, or external-looking value fails closed to `lessonHref`.
 */
export function _resolvePracticeExitHref(
  fromParam: string | null | undefined,
  targets: PracticeExitTargets,
): string {
  switch (fromParam) {
    case 'learn':
      return '/learn';
    case 'math':
      return '/learn/math';
    case 'course':
      return targets.courseHref;
    case 'try':
      return '/try?returned=1';
    default:
      return targets.lessonHref;
  }
}

export function _createMathPracticeLoad() {
  return async ({ params, url }: MathPracticeLoadEvent) => {
    const loaded = await loadMathLessonDetail(params.course, params.lesson);
    if (!loaded || loaded.lesson.status !== 'ready' || !loaded.lesson.engine) {
      error(404, 'Practice workspace not found');
    }

    const courseSlug = loaded.manifest.course.slug;
    const lessonSlug = loaded.lesson.slug;
    const lessonHref = getMathLessonHref(courseSlug, lessonSlug);
    const practiceHref = getMathLessonPracticeHref(courseSlug, lessonSlug);
    const fromParam = url ? url.searchParams.get('from') : null;
    const exitHref = _resolvePracticeExitHref(fromParam, {
      lessonHref,
      courseHref: loaded.manifest.courseHref,
    });

    return {
      courseSlug,
      courseTitle: loaded.manifest.course.title,
      lesson: loaded.lesson,
      lessonHref,
      practiceHref,
      exitHref,
    };
  };
}

export const load: PageServerLoad = _createMathPracticeLoad();
