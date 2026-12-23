import { error } from '@sveltejs/kit';
import {
  loadMathCourseManifest,
  type CurriculumCourseManifest,
} from '#lib/domain/curriculum/math-manifests.ts';
import type { FaqItemInput } from '#lib/domain/seo/structured-data.ts';
import {
  defaultLearnProgressLoadDeps,
  loadLearnerTenantData,
  type LearnProgressLoadDeps,
  type LearnProgressLoadEvent,
} from '#lib/server/learn/progress-load.ts';
import { renderMathProseToHtml, stripLatexForPlainText } from '#lib/server/math/katex.ts';
import type { PageServerLoad } from './$types';

export interface RenderedCourseMath {
  readonly excerptHtml: string;
  readonly unitDescriptionsHtml: Readonly<Record<string, string>>;
  readonly milestonesHtml: readonly string[];
  readonly misconceptionExplanationsHtml: readonly string[];
  readonly faqAnswersHtml: readonly string[];
  readonly seoFaqs: readonly FaqItemInput[];
}

export interface MathCourseLoadEvent extends LearnProgressLoadEvent {
  readonly params: {
    readonly course: string;
  };
}

export function _renderCourseManifestMath(manifest: CurriculumCourseManifest): RenderedCourseMath {
  const unitDescriptionsHtml: Record<string, string> = {};
  for (const unit of manifest.units) {
    unitDescriptionsHtml[unit.id] = renderMathProseToHtml(unit.description);
  }

  const faqs = manifest.faqs ?? [];

  return {
    excerptHtml: renderMathProseToHtml(manifest.excerpt),
    unitDescriptionsHtml,
    milestonesHtml: (manifest.milestones ?? []).map((milestone) =>
      renderMathProseToHtml(milestone),
    ),
    misconceptionExplanationsHtml: (manifest.misconceptions ?? []).map((item) =>
      renderMathProseToHtml(item.explanation),
    ),
    faqAnswersHtml: faqs.map((faq) => renderMathProseToHtml(faq.answer)),
    seoFaqs: faqs.map((faq) => ({
      question: faq.question,
      answer: stripLatexForPlainText(faq.answer),
    })),
  };
}

export function _createMathCourseLoad(deps: LearnProgressLoadDeps = defaultLearnProgressLoadDeps) {
  return async ({ params, locals, cookies }: MathCourseLoadEvent) => {
    const manifest = await loadMathCourseManifest(params.course);
    if (!manifest) {
      error(404, 'Course not found');
    }

    const tenantData = await loadLearnerTenantData(
      deps,
      { locals, cookies },
      { includeProfile: false, logPrefix: '[MathCourse]' },
    );

    return {
      manifest,
      renderedMath: _renderCourseManifestMath(manifest),
      lessonProgressById: tenantData.lessonProgressById,
    };
  };
}

export const load: PageServerLoad = _createMathCourseLoad();
