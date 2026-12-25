import { error } from '@sveltejs/kit';
import { isValidCurriculumSlug } from '#lib/domain/curriculum/dag.ts';
import {
  getMathLessonHref,
  getMathLessonPracticeHref,
} from '#lib/domain/curriculum/math-courses.ts';
import {
  loadMathLessonDetail,
  type CurriculumCourseManifest,
  type CurriculumLessonDetail,
} from '#lib/domain/curriculum/math-manifests.ts';
import { getAdjacentMathLessons } from '#lib/domain/curriculum/sequence.ts';
import { loadSubitizingLessonSpec } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import type { SubitizingLessonSpec } from '#lib/domain/exercises/subitizing/types.ts';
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

export interface NextPracticeLesson {
  readonly title: string;
  readonly href: string;
}

export interface MathPracticeLoadDeps {
  readonly loadDetail?: typeof loadMathLessonDetail;
  readonly loadSpec?: typeof loadSubitizingLessonSpec;
}

const SAFE_MATH_PRACTICE_HREF_PATTERN =
  /^\/learn\/math\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\/practice$/;

function isSafeMathPracticeHref(href: string | null | undefined): href is string {
  if (typeof href !== 'string' || !SAFE_MATH_PRACTICE_HREF_PATTERN.test(href)) {
    return false;
  }
  const segments = href.split('/');
  return (
    segments.length === 6 &&
    isValidCurriculumSlug(segments[3], 'course') &&
    isValidCurriculumSlug(segments[4], 'lesson')
  );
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

/**
 * Resolves the immediate next ready practice lesson in course sequence, returning null
 * when no ready successor exists or its practice path fails strict internal validation.
 * Forwards `?from=learn` only when the current session explicitly originated from `/learn`.
 */
export function _resolveNextReadyPracticeLesson(
  manifest: CurriculumCourseManifest,
  lessonSlug: string,
  fromParam?: string | null,
): NextPracticeLesson | null {
  const adjacent = getAdjacentMathLessons(manifest, lessonSlug);
  if (!adjacent?.next || adjacent.next.statusLabel !== null) {
    return null;
  }

  let nextLessonDetail: CurriculumLessonDetail | null = null;
  for (const unit of manifest.units) {
    for (const candidate of unit.lessons) {
      if (candidate.overviewHref === adjacent.next.href) {
        nextLessonDetail = candidate;
        break;
      }
    }
    if (nextLessonDetail) {
      break;
    }
  }

  if (
    !nextLessonDetail ||
    nextLessonDetail.status !== 'ready' ||
    !nextLessonDetail.engine ||
    !isSafeMathPracticeHref(nextLessonDetail.practiceHref)
  ) {
    return null;
  }

  const href =
    fromParam === 'learn'
      ? `${nextLessonDetail.practiceHref}?from=learn`
      : nextLessonDetail.practiceHref;

  return {
    title: nextLessonDetail.title,
    href,
  };
}

export function _createMathPracticeLoad(deps: MathPracticeLoadDeps = {}) {
  const loadDetail = deps.loadDetail ?? loadMathLessonDetail;
  const loadSpec = deps.loadSpec ?? loadSubitizingLessonSpec;

  return async ({ params, url }: MathPracticeLoadEvent) => {
    const loaded = await loadDetail(params.course, params.lesson);
    if (!loaded || loaded.lesson.status !== 'ready' || !loaded.lesson.engine) {
      error(404, 'Practice workspace not found');
    }

    let lessonSpec: SubitizingLessonSpec | null = null;
    if (loaded.lesson.engine === 'subitizing') {
      const resolvedSpec = await loadSpec(loaded.lesson.specId ?? loaded.lesson.slug);
      if (!resolvedSpec) {
        error(404, 'Practice workspace not found');
      }
      lessonSpec = resolvedSpec;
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
    const nextLesson = _resolveNextReadyPracticeLesson(loaded.manifest, lessonSlug, fromParam);

    return {
      courseSlug,
      courseTitle: loaded.manifest.course.title,
      lesson: loaded.lesson,
      lessonSpec,
      nextLesson,
      lessonHref,
      practiceHref,
      exitHref,
    };
  };
}

export const load: PageServerLoad = _createMathPracticeLoad();
