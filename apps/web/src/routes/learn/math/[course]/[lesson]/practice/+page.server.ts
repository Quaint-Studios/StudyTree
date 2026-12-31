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
import {
  collectFractionsSpecLatexKeys,
  loadFractionsLessonSpec,
} from '#lib/domain/exercises/fractions/lesson-spec.ts';
import type { FractionsLessonSpec } from '#lib/domain/exercises/fractions/types.ts';
import {
  collectPreAlgebraSpecLatexKeys,
  loadPreAlgebraLessonSpec,
} from '#lib/domain/exercises/prealgebra/lesson-spec.ts';
import type { PreAlgebraLessonSpec } from '#lib/domain/exercises/prealgebra/types.ts';
import { loadSubitizingLessonSpec } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import type { SubitizingLessonSpec } from '#lib/domain/exercises/subitizing/types.ts';
import type { LessonProgressSummary } from '#lib/domain/progress/index.ts';
import {
  defaultLearnProgressLoadDeps,
  getLessonProgressById,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import { renderLatexToHtml } from '#lib/server/math/katex.ts';
import type { PageServerLoad } from './$types';

export interface MathPracticeLoadEvent {
  readonly params: {
    readonly course: string;
    readonly lesson: string;
  };
  readonly url?: URL;
  readonly locals?: LearnProgressLoadEvent['locals'];
  readonly cookies?: LearnProgressLoadEvent['cookies'];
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
  readonly loadFractionsSpec?: typeof loadFractionsLessonSpec;
  readonly loadPreAlgebraSpec?: typeof loadPreAlgebraLessonSpec;
  readonly progressDeps?: LearnProgressLoadDeps;
}

const SAFE_MATH_PRACTICE_HREF_PATTERN =
  /^\/learn\/math\/[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*\/practice$/;

const FORBIDDEN_MATH_MAP_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

function isPlainExpressionRecord(value: unknown): value is Readonly<Record<string, string>> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/**
 * Pre-renders a map of expression keys to hardened SSR KaTeX HTML+MathML strings.
 * Rejects non-plain inputs, prototype-pollution keys, empty keys, and untrusted LaTeX
 * so the returned plain object serializes safely with zero client-side KaTeX JS.
 */
export function _preRenderPracticeMathMap(
  expressions?: Readonly<Record<string, string>>,
): Readonly<Record<string, string>> {
  if (expressions === undefined) {
    return {};
  }
  if (!isPlainExpressionRecord(expressions)) {
    throw new Error('Practice math expression map must be a plain object.');
  }

  for (const ownKey of Object.getOwnPropertyNames(expressions)) {
    if (FORBIDDEN_MATH_MAP_KEYS.has(ownKey)) {
      throw new Error(`Forbidden practice math expression key: ${ownKey}`);
    }
  }

  if (Object.getOwnPropertySymbols(expressions).length > 0) {
    throw new Error('Practice math expression map must not contain symbol keys.');
  }

  const rendered: Record<string, string> = {};
  for (const key of Object.keys(expressions)) {
    if (FORBIDDEN_MATH_MAP_KEYS.has(key) || key.trim().length === 0) {
      throw new Error('Practice math expression key must be a non-empty safe string.');
    }
    const latex = expressions[key];
    if (typeof latex !== 'string') {
      throw new Error(`Practice math expression for key "${key}" must be a string.`);
    }
    Object.defineProperty(rendered, key, {
      value: renderLatexToHtml(latex),
      enumerable: true,
      writable: false,
      configurable: false,
    });
  }

  return rendered;
}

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

/**
 * Returns true only when every other ready lesson in the same course has a verified saved
 * completion record for the active signed-in learner profile.
 */
export function _hasCompletedPriorCourseLessons(
  manifest: CurriculumCourseManifest,
  currentProgressLessonId: string,
  lessonProgressById: Readonly<Record<string, LessonProgressSummary>>,
): boolean {
  const priorReadyLessonIds: string[] = [];
  for (const unit of manifest.units) {
    for (const candidate of unit.lessons) {
      if (candidate.status === 'ready' && candidate.progressLessonId !== currentProgressLessonId) {
        priorReadyLessonIds.push(candidate.progressLessonId);
      }
    }
  }
  if (priorReadyLessonIds.length === 0) {
    return false;
  }
  return priorReadyLessonIds.every((lessonId) => {
    const entry = getLessonProgressById(lessonProgressById, lessonId);
    return (
      entry !== null &&
      (entry.status === 'completed' || entry.status === 'mastered') &&
      entry.sessionsCompleted >= 1
    );
  });
}

export function _createMathPracticeLoad(deps: MathPracticeLoadDeps = {}) {
  const loadDetail = deps.loadDetail ?? loadMathLessonDetail;
  const loadSpec = deps.loadSpec ?? loadSubitizingLessonSpec;
  const loadFractionsSpec = deps.loadFractionsSpec ?? loadFractionsLessonSpec;
  const loadPreAlgebraSpec = deps.loadPreAlgebraSpec ?? loadPreAlgebraLessonSpec;
  const progressDeps = deps.progressDeps ?? defaultLearnProgressLoadDeps;

  return async ({ params, url, locals, cookies }: MathPracticeLoadEvent) => {
    const loaded = await loadDetail(params.course, params.lesson);
    if (!loaded || loaded.lesson.status !== 'ready' || !loaded.lesson.engine) {
      error(404, 'Practice workspace not found');
    }

    let lessonSpec: SubitizingLessonSpec | null = null;
    let fractionsSpec: FractionsLessonSpec | null = null;
    let preAlgebraSpec: PreAlgebraLessonSpec | null = null;
    let renderedMathMap: Readonly<Record<string, string>> = _preRenderPracticeMathMap();

    if (loaded.lesson.engine === 'subitizing') {
      const resolvedSpec = await loadSpec(loaded.lesson.specId ?? loaded.lesson.slug);
      if (!resolvedSpec) {
        error(404, 'Practice workspace not found');
      }
      lessonSpec = resolvedSpec;
    } else if (loaded.lesson.engine === 'fractions') {
      const resolvedFractionsSpec = await loadFractionsSpec(
        loaded.lesson.specId ?? loaded.lesson.slug,
      );
      if (!resolvedFractionsSpec) {
        error(404, 'Practice workspace not found');
      }
      fractionsSpec = resolvedFractionsSpec;
      renderedMathMap = _preRenderPracticeMathMap(
        collectFractionsSpecLatexKeys(resolvedFractionsSpec),
      );
    } else if (loaded.lesson.engine === 'prealgebra') {
      const resolvedPreAlgebraSpec = await loadPreAlgebraSpec(
        loaded.lesson.specId ?? loaded.lesson.slug,
      );
      if (!resolvedPreAlgebraSpec) {
        error(404, 'Practice workspace not found');
      }
      preAlgebraSpec = resolvedPreAlgebraSpec;
      renderedMathMap = _preRenderPracticeMathMap(
        collectPreAlgebraSpecLatexKeys(resolvedPreAlgebraSpec),
      );
    }

    let priorCourseLessonsCompleted = false;
    if ((fractionsSpec?.isCourseFinale || preAlgebraSpec?.isCourseFinale) && locals?.user) {
      const tenantData = await loadLearnerTenantData(
        progressDeps,
        {
          locals,
          cookies: cookies ?? { get: () => undefined },
        },
        { includeProfile: false, logPrefix: '[MathPractice]' },
      );
      priorCourseLessonsCompleted = _hasCompletedPriorCourseLessons(
        loaded.manifest,
        loaded.lesson.progressLessonId,
        tenantData.lessonProgressById,
      );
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
      fractionsSpec,
      preAlgebraSpec,
      renderedMathMap,
      priorCourseLessonsCompleted,
      nextLesson,
      lessonHref,
      practiceHref,
      exitHref,
    };
  };
}

export const load: PageServerLoad = _createMathPracticeLoad();
