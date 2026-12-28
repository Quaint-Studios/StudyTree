import { error, redirect } from '@sveltejs/kit';
import { getMathLessonPracticeHref } from '#lib/domain/curriculum/math-courses.ts';
import {
  loadMathCourseManifest,
  loadMathLessonDetail,
  type CurriculumLessonDetail,
} from '#lib/domain/curriculum/math-manifests.ts';
import type { FaqItemInput } from '#lib/domain/seo/structured-data.ts';
import {
  defaultLearnProgressLoadDeps,
  getLessonProgressById,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import { renderMathProseToHtml, stripLatexForPlainText } from '#lib/server/math/katex.ts';
import type { PageServerLoad } from './$types';

export interface RenderedLessonOverviewMath {
  readonly excerptHtml: string;
  readonly roundGroupDescriptionsHtml: readonly string[];
  readonly parentGuideParagraphsHtml: readonly string[];
  readonly faqAnswersHtml: readonly string[];
  readonly seoDescription: string;
  readonly seoTeaches?: readonly string[];
  readonly seoFaqs: readonly FaqItemInput[];
}

export interface MathLessonLoadEvent extends LearnProgressLoadEvent {
  readonly params: {
    readonly course: string;
    readonly lesson: string;
  };
  readonly url?: URL;
}

export function _renderLessonOverviewMath(
  lesson: CurriculumLessonDetail,
): RenderedLessonOverviewMath {
  const overviewContent = lesson.overviewContent;
  const roundGroups = overviewContent?.roundGroups ?? [];
  const parentGuideParagraphs = overviewContent?.parentGuideParagraphs ?? [];
  const faqs = overviewContent?.faqs ?? [];

  return {
    excerptHtml: renderMathProseToHtml(overviewContent?.excerpt ?? lesson.description),
    roundGroupDescriptionsHtml: roundGroups.map((group) =>
      renderMathProseToHtml(group.description),
    ),
    parentGuideParagraphsHtml: parentGuideParagraphs.map((paragraph) =>
      renderMathProseToHtml(paragraph),
    ),
    faqAnswersHtml: faqs.map((faq) => renderMathProseToHtml(faq.answer)),
    seoDescription: stripLatexForPlainText(overviewContent?.seoDescription ?? lesson.description),
    ...(lesson.teaches
      ? { seoTeaches: lesson.teaches.map((item) => stripLatexForPlainText(item)) }
      : {}),
    seoFaqs: faqs.map((faq) => ({
      question: stripLatexForPlainText(faq.question),
      answer: stripLatexForPlainText(faq.answer),
    })),
  };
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
      renderedMath: _renderLessonOverviewMath(loaded.lesson),
      lessonProgress: getLessonProgressById(
        tenantData.lessonProgressById,
        loaded.lesson.progressLessonId,
      ),
    };
  };
}

export const load: PageServerLoad = _createMathLessonLoad();
