import { describe, expect, it } from 'vitest';
import {
  MATH_COURSES,
  getDirectMathCoursePrerequisites,
  getMathCourseBySlug,
  getMathCourseHref,
  getMathLessonHref,
  type MathStageNumber,
} from '#lib/domain/curriculum/math-courses.ts';
import {
  LIVE_MATH_SEO_ENTRIES,
  isMathCourseIndexable,
  listBespokeMathCourseSlugs,
  loadMathCourseManifest,
  type CurriculumCourseManifest,
} from '#lib/domain/curriculum/math-manifests.ts';
import {
  INDEXABLE_MATH_SYLLABUS_META,
  STAGE_SYLLABUS_LOADERS,
  hasMathCourseSyllabus,
} from '#lib/domain/curriculum/syllabi/index.ts';
import type { MathCourseSyllabus } from '#lib/domain/curriculum/syllabi/types.ts';
import { OG_IMAGES, SITE_ORIGIN } from '#lib/domain/seo/metadata.ts';
import { PUBLIC_SITEMAP_ROUTES, getPublicSitemapRoutes } from '#lib/domain/seo/sitemap.ts';
import {
  buildMathCourseJsonLd,
  buildMathLessonJsonLd,
  buildMathSubjectJsonLd,
  buildMathSyllabusJsonLd,
} from '#lib/domain/seo/structured-data.ts';
import { renderMathProseToHtml, stripLatexForPlainText } from '#lib/server/math/katex.ts';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DURATION_PATTERN = /^PT\d+[HM]$/;
const FORBIDDEN_PROSE_LEAKS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: 'internal platform name Flutter', pattern: /\bFlutter\b/i },
  { label: 'internal tool name NotebookLM', pattern: /\bNotebookLM\b/i },
  { label: 'placeholder Coming soon', pattern: /\bComing soon\b/i },
  { label: 'standards code K.CC', pattern: /\bK\.CC\b/ },
];
const FORBIDDEN_PLAIN_TEXT_LEAKS: readonly { readonly label: string; readonly pattern: RegExp }[] =
  [
    { label: 'raw LaTeX dollar delimiter', pattern: /\$/ },
    { label: 'raw LaTeX \\mathbb', pattern: /\\mathbb\b/ },
    { label: 'raw LaTeX \\mathfrak', pattern: /\\mathfrak\b/ },
    ...FORBIDDEN_PROSE_LEAKS,
  ];

const PRIVATE_OR_DISALLOWED_PREFIXES: readonly string[] = [
  '/try',
  '/login',
  '/signup',
  '/logout',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
  '/account',
  '/admin',
  '/family',
  '/feedback',
  '/api',
  '/learn/progress',
];

function isValidIsoCalendarDate(value: string | undefined): boolean {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function normalizeQuestion(question: string): string {
  return question.trim().toLowerCase().replace(/\s+/g, ' ');
}

function collectSyllabusPlainTextStrings(syllabus: MathCourseSyllabus): string[] {
  return [
    syllabus.seoTitle,
    syllabus.seoDescription,
    ...syllabus.units.map((unit) => unit.title),
    ...syllabus.misconceptions.map((item) => item.title),
    ...syllabus.faqs.map((faq) => faq.question),
  ];
}

function collectSyllabusBodyProseStrings(syllabus: MathCourseSyllabus): string[] {
  return [
    syllabus.excerpt,
    ...syllabus.units.map((unit) => unit.description),
    ...syllabus.milestones,
    ...syllabus.misconceptions.map((item) => item.explanation),
    ...syllabus.faqs.map((faq) => faq.answer),
  ];
}

function collectLiveCoursePlainTextStrings(manifest: CurriculumCourseManifest): string[] {
  return [
    manifest.seoTitle,
    manifest.seoDescription,
    ...manifest.units.flatMap((unit) => [
      unit.title,
      ...unit.lessons.flatMap((lesson) => [
        lesson.title,
        lesson.subtitle,
        ...(lesson.overviewContent
          ? [
              lesson.overviewContent.seoTitle,
              lesson.overviewContent.seoDescription,
              ...lesson.overviewContent.roundGroups.map((group) => group.title),
              ...lesson.overviewContent.faqs.map((faq) => faq.question),
            ]
          : []),
      ]),
    ]),
    ...(manifest.misconceptions ?? []).map((item) => item.title),
    ...(manifest.faqs ?? []).map((faq) => faq.question),
  ];
}

function collectLiveCourseBodyProseStrings(manifest: CurriculumCourseManifest): string[] {
  return [
    manifest.excerpt,
    ...manifest.units.flatMap((unit) => [
      unit.description,
      ...unit.lessons.flatMap((lesson) => [
        lesson.description,
        ...(lesson.overviewContent
          ? [
              lesson.overviewContent.excerpt,
              ...lesson.overviewContent.roundGroups.map((group) => group.description),
              ...lesson.overviewContent.parentGuideParagraphs,
              ...lesson.overviewContent.faqs.map((faq) => faq.answer),
            ]
          : []),
      ]),
    ]),
    ...(manifest.milestones ?? []),
    ...(manifest.misconceptions ?? []).map((item) => item.explanation),
    ...(manifest.faqs ?? []).map((faq) => faq.answer),
  ];
}

function assertCourseMathProseInvariants(
  courseSlug: string,
  plainTextStrings: readonly string[],
  bodyProseStrings: readonly string[],
  faqs: readonly { readonly question: string; readonly answer: string }[],
): void {
  for (const text of plainTextStrings) {
    for (const leak of FORBIDDEN_PLAIN_TEXT_LEAKS) {
      expect(leak.pattern.test(text), `${courseSlug} leaked ${leak.label}: ${text}`).toBe(false);
    }
  }

  for (const text of bodyProseStrings) {
    for (const leak of FORBIDDEN_PROSE_LEAKS) {
      expect(leak.pattern.test(text), `${courseSlug} leaked ${leak.label}: ${text}`).toBe(false);
    }
    const rendered = renderMathProseToHtml(text);
    if (text.trim().length > 0) {
      expect(rendered.length, `${courseSlug} rendered prose`).toBeGreaterThan(0);
    }
    const plain = stripLatexForPlainText(text);
    expect(plain, `${courseSlug} stray backslash in stripped prose: ${text}`).not.toContain('\\');
  }

  for (const faq of faqs) {
    const escapedDollarCount = (faq.answer.match(/\\\$/g) ?? []).length;
    const plainAnswer = stripLatexForPlainText(faq.answer);
    expect(plainAnswer.trim().length, `${courseSlug} stripped FAQ answer`).toBeGreaterThan(0);
    expect(plainAnswer, `${courseSlug} FAQ answer backslash: ${faq.answer}`).not.toContain('\\');
    expect(
      (plainAnswer.match(/\$/g) ?? []).length,
      `${courseSlug} FAQ answer unescaped math delimiter: ${faq.answer}`,
    ).toBe(escapedDollarCount);
  }
}

function assertRichSyllabusInvariants(
  syllabus: MathCourseSyllabus,
  expectedUnitCount: number,
  seenFaqQuestions: Set<string>,
): void {
  expect(syllabus.seoTitle.trim().length, `${syllabus.courseSlug} seoTitle`).toBeGreaterThan(0);
  expect(syllabus.seoTitle.length, `${syllabus.courseSlug} seoTitle <= 65`).toBeLessThanOrEqual(65);
  expect(
    syllabus.seoDescription.length,
    `${syllabus.courseSlug} seoDescription >= 110`,
  ).toBeGreaterThanOrEqual(110);
  expect(
    syllabus.seoDescription.length,
    `${syllabus.courseSlug} seoDescription <= 160`,
  ).toBeLessThanOrEqual(160);
  expect(isValidIsoCalendarDate(syllabus.updatedAt), `${syllabus.courseSlug} updatedAt`).toBe(true);

  const imageKey = syllabus.ogImageKey ?? 'general';
  expect(Object.hasOwn(OG_IMAGES, imageKey), `${syllabus.courseSlug} ogImageKey`).toBe(true);

  expect(syllabus.units, `${syllabus.courseSlug} unitCount`).toHaveLength(expectedUnitCount);
  for (let idx = 0; idx < syllabus.units.length; idx += 1) {
    const unit = syllabus.units[idx];
    expect(unit?.unitNumber, `${syllabus.courseSlug} unit ${idx + 1}`).toBe(idx + 1);
    expect(unit?.title.trim().length).toBeGreaterThan(0);
    expect(unit?.description.trim().length).toBeGreaterThan(0);
  }

  expect(syllabus.milestones.length, `${syllabus.courseSlug} milestones`).toBeGreaterThanOrEqual(2);
  for (const milestone of syllabus.milestones) {
    expect(milestone.trim().length).toBeGreaterThan(0);
  }

  expect(
    syllabus.misconceptions.length,
    `${syllabus.courseSlug} misconceptions`,
  ).toBeGreaterThanOrEqual(2);
  for (const misconception of syllabus.misconceptions) {
    expect(misconception.title.trim().length).toBeGreaterThan(0);
    expect(misconception.explanation.trim().length).toBeGreaterThan(0);
  }

  expect(syllabus.faqs.length, `${syllabus.courseSlug} faqs`).toBeGreaterThanOrEqual(3);
  for (const faq of syllabus.faqs) {
    expect(faq.question.trim().length).toBeGreaterThan(0);
    expect(faq.answer.trim().length).toBeGreaterThan(0);
    const key = normalizeQuestion(faq.question);
    expect(seenFaqQuestions.has(key), `duplicate FAQ question: ${faq.question}`).toBe(false);
    seenFaqQuestions.add(key);
  }

  assertCourseMathProseInvariants(
    syllabus.courseSlug,
    collectSyllabusPlainTextStrings(syllabus),
    collectSyllabusBodyProseStrings(syllabus),
    syllabus.faqs,
  );
}

async function loadAllRegisteredSyllabi(): Promise<
  Array<{ readonly stageNumber: MathStageNumber; readonly syllabus: MathCourseSyllabus }>
> {
  const entries: Array<{
    readonly stageNumber: MathStageNumber;
    readonly syllabus: MathCourseSyllabus;
  }> = [];

  for (const [stageNumber, loader] of STAGE_SYLLABUS_LOADERS.entries()) {
    const stageModule = await loader();
    const record = stageModule.default;
    for (const key of Object.keys(record)) {
      const syllabus = record[key];
      if (!syllabus) continue;
      expect(syllabus.courseSlug, `stage ${stageNumber} key mismatch for ${key}`).toBe(key);
      entries.push({ stageNumber, syllabus });
    }
  }

  return entries;
}

describe('automated curriculum SEO evaluation suite', () => {
  it('enforces exact 1:1 parity across live manifests, Open Syllabi, SEO registries, and sitemap.xml', async () => {
    expect(MATH_COURSES).toHaveLength(77);
    expect(STAGE_SYLLABUS_LOADERS.size).toBe(6);

    const bespokeSlugs = listBespokeMathCourseSlugs();
    expect(bespokeSlugs).toEqual([
      'subitizing',
      'fractions-decimals-percentages',
      'pre-algebra-expressions',
    ]);
    const liveRegistrySlugs = LIVE_MATH_SEO_ENTRIES.map((entry) => entry.courseSlug);
    expect(liveRegistrySlugs).toEqual(bespokeSlugs);

    const loadedSyllabi = await loadAllRegisteredSyllabi();
    expect(loadedSyllabi).toHaveLength(74);
    const loadedSyllabusMap = new Map<
      string,
      { readonly stageNumber: MathStageNumber; readonly syllabus: MathCourseSyllabus }
    >();
    for (const item of loadedSyllabi) {
      expect(
        loadedSyllabusMap.has(item.syllabus.courseSlug),
        `duplicate syllabus slug ${item.syllabus.courseSlug}`,
      ).toBe(false);
      loadedSyllabusMap.set(item.syllabus.courseSlug, item);
    }

    expect(INDEXABLE_MATH_SYLLABUS_META).toHaveLength(74);
    expect(INDEXABLE_MATH_SYLLABUS_META.map((meta) => meta.courseSlug)).toEqual(
      MATH_COURSES.filter((course) => !bespokeSlugs.includes(course.slug)).map(
        (course) => course.slug,
      ),
    );
    for (const meta of INDEXABLE_MATH_SYLLABUS_META) {
      const loaded = loadedSyllabusMap.get(meta.courseSlug);
      expect(loaded, `missing loaded syllabus for meta ${meta.courseSlug}`).toBeDefined();
      expect(loaded?.stageNumber).toBe(meta.stageNumber);
      expect(loaded?.syllabus.updatedAt).toBe(meta.updatedAt);
      expect(bespokeSlugs.includes(meta.courseSlug)).toBe(false);
      expect(hasMathCourseSyllabus(meta.courseSlug)).toBe(true);
      expect(isMathCourseIndexable(meta.courseSlug)).toBe(true);
    }

    const sitemapRoutes = getPublicSitemapRoutes();
    expect(PUBLIC_SITEMAP_ROUTES).toEqual(sitemapRoutes);
    expect(sitemapRoutes).toHaveLength(94);
    const sitemapByPath = new Map(sitemapRoutes.map((route) => [route.path, route]));

    for (const route of sitemapRoutes) {
      const lower = route.path.toLowerCase();
      expect(lower.endsWith('/practice') || lower.includes('/practice/'), route.path).toBe(false);
      for (const prefix of PRIVATE_OR_DISALLOWED_PREFIXES) {
        expect(lower === prefix || lower.startsWith(`${prefix}/`), route.path).toBe(false);
      }
    }

    const expectedLivePaths = new Set<string>();
    for (const entry of LIVE_MATH_SEO_ENTRIES) {
      const manifest = await loadMathCourseManifest(entry.courseSlug);
      expect(manifest, entry.courseSlug).not.toBeNull();
      if (!manifest) continue;

      expect(manifest.isSynthesized).toBe(false);
      expect(manifest.hasRichSyllabus).toBe(false);
      expect(entry.path).toBe(manifest.courseHref);
      expect(entry.updatedAt).toBe(manifest.updatedAt);

      const expectedImages =
        manifest.ogImageKey === 'subitizing' || manifest.ogImageKey === 'fractions'
          ? { images: [{ loc: OG_IMAGES[manifest.ogImageKey].url }] }
          : {};
      if (manifest.course.slug === 'fractions-decimals-percentages') {
        expect(manifest.ogImageKey).toBe('fractions');
      }
      const courseSitemap = sitemapByPath.get(manifest.courseHref);
      expect(courseSitemap, `missing sitemap entry for ${manifest.courseHref}`).toEqual({
        path: manifest.courseHref,
        lastmod: manifest.updatedAt,
        changefreq: 'weekly',
        priority: '0.8',
        ...expectedImages,
      });
      expectedLivePaths.add(manifest.courseHref);

      const readyLessons = manifest.units
        .flatMap((unit) => unit.lessons)
        .filter((lesson) => lesson.status === 'ready');
      expect(entry.readyLessons).toHaveLength(readyLessons.length);

      for (const lesson of readyLessons) {
        if (manifest.course.slug === 'fractions-decimals-percentages') {
          expect(lesson.ogImageKey).toBe('fractions');
        }
        const expectedPath = getMathLessonHref(manifest.course.slug, lesson.slug);
        expect(lesson.overviewHref).toBe(expectedPath);
        const seoLesson = entry.readyLessons.find((item) => item.lessonSlug === lesson.slug);
        expect(seoLesson, `missing LIVE_MATH_SEO_ENTRIES lesson ${lesson.slug}`).toEqual({
          lessonSlug: lesson.slug,
          path: expectedPath,
          updatedAt: lesson.updatedAt,
        });

        const lessonSitemap = sitemapByPath.get(expectedPath);
        expect(lessonSitemap, `missing sitemap entry for ${expectedPath}`).toEqual({
          path: expectedPath,
          lastmod: lesson.updatedAt,
          changefreq: 'weekly',
          priority: '0.8',
          ...expectedImages,
        });
        expectedLivePaths.add(expectedPath);
      }
    }

    const expectedSyllabusPaths = new Set<string>();
    for (const meta of INDEXABLE_MATH_SYLLABUS_META) {
      const path = getMathCourseHref(meta.courseSlug);
      expect(sitemapByPath.get(path), `missing syllabus sitemap entry for ${path}`).toEqual({
        path,
        lastmod: meta.updatedAt,
        changefreq: 'monthly',
        priority: '0.6',
      });
      expectedSyllabusPaths.add(path);
    }

    let unauthoredCount = 0;
    for (const course of MATH_COURSES) {
      const path = getMathCourseHref(course.slug);
      const indexable = isMathCourseIndexable(course.slug);
      if (!indexable) {
        unauthoredCount += 1;
      }
      expect(indexable, `unauthored course remaining in Mathematics: ${course.slug}`).toBe(true);
      expect(expectedLivePaths.has(path) || expectedSyllabusPaths.has(path), course.slug).toBe(
        true,
      );
      expect(sitemapByPath.has(path), `missing course in sitemap: ${path}`).toBe(true);
    }
    expect(unauthoredCount).toBe(0);
    expect(expectedLivePaths.size).toBe(12);
    expect(expectedSyllabusPaths.size).toBe(74);
  });

  it('validates SEO metadata budgets, ISO dates/durations, OG image keys, and syllabus hygiene across all authored content', async () => {
    const seenFaqQuestions = new Set<string>();
    let totalFaqCount = 0;

    for (const courseSlug of listBespokeMathCourseSlugs()) {
      const manifest = await loadMathCourseManifest(courseSlug);
      expect(manifest, courseSlug).not.toBeNull();
      if (!manifest) continue;

      expect(manifest.seoTitle.trim().length, `${courseSlug} seoTitle`).toBeGreaterThan(0);
      expect(manifest.seoTitle.length, `${courseSlug} seoTitle <= 65`).toBeLessThanOrEqual(65);
      expect(
        manifest.seoDescription.length,
        `${courseSlug} seoDescription >= 110`,
      ).toBeGreaterThanOrEqual(110);
      expect(
        manifest.seoDescription.length,
        `${courseSlug} seoDescription <= 160`,
      ).toBeLessThanOrEqual(160);
      expect(isValidIsoCalendarDate(manifest.updatedAt), `${courseSlug} updatedAt`).toBe(true);
      expect(Object.hasOwn(OG_IMAGES, manifest.ogImageKey), `${courseSlug} ogImageKey`).toBe(true);
      expect(manifest.courseWorkload, `${courseSlug} courseWorkload`).toMatch(ISO_DURATION_PATTERN);

      const milestones = manifest.milestones ?? [];
      expect(milestones.length, `${courseSlug} milestones`).toBeGreaterThanOrEqual(2);
      for (const milestone of milestones) {
        expect(milestone.trim().length, `${courseSlug} milestone`).toBeGreaterThan(0);
      }

      const misconceptions = manifest.misconceptions ?? [];
      expect(misconceptions.length, `${courseSlug} misconceptions`).toBeGreaterThanOrEqual(2);
      for (const misconception of misconceptions) {
        expect(
          misconception.title.trim().length,
          `${courseSlug} misconception title`,
        ).toBeGreaterThan(0);
        expect(
          misconception.explanation.trim().length,
          `${courseSlug} misconception explanation`,
        ).toBeGreaterThan(0);
      }

      const courseFaqs = manifest.faqs ?? [];
      expect(courseFaqs.length, `${courseSlug} faqs`).toBeGreaterThanOrEqual(3);
      for (const faq of courseFaqs) {
        expect(faq.question.trim().length, `${courseSlug} faq question`).toBeGreaterThan(0);
        expect(faq.answer.trim().length, `${courseSlug} faq answer`).toBeGreaterThan(0);
        const key = normalizeQuestion(faq.question);
        expect(seenFaqQuestions.has(key), `duplicate FAQ question: ${faq.question}`).toBe(false);
        seenFaqQuestions.add(key);
        totalFaqCount += 1;
      }

      assertCourseMathProseInvariants(
        courseSlug,
        collectLiveCoursePlainTextStrings(manifest),
        collectLiveCourseBodyProseStrings(manifest),
        [
          ...courseFaqs,
          ...manifest.units.flatMap((unit) =>
            unit.lessons.flatMap((lesson) => lesson.overviewContent?.faqs ?? []),
          ),
        ],
      );

      for (const unit of manifest.units) {
        for (const lesson of unit.lessons) {
          if (lesson.status !== 'ready') continue;
          const seoTitle = lesson.overviewContent?.seoTitle ?? '';
          const seoDescription = lesson.overviewContent?.seoDescription ?? '';
          expect(seoTitle.trim().length, `${lesson.slug} seoTitle`).toBeGreaterThan(0);
          expect(seoTitle.length, `${lesson.slug} seoTitle <= 65`).toBeLessThanOrEqual(65);
          expect(
            seoDescription.length,
            `${lesson.slug} seoDescription >= 110`,
          ).toBeGreaterThanOrEqual(110);
          expect(seoDescription.length, `${lesson.slug} seoDescription <= 160`).toBeLessThanOrEqual(
            160,
          );
          expect(isValidIsoCalendarDate(lesson.updatedAt), `${lesson.slug} updatedAt`).toBe(true);
          expect(
            Object.hasOwn(OG_IMAGES, lesson.ogImageKey ?? manifest.ogImageKey),
            `${lesson.slug} ogImageKey`,
          ).toBe(true);
          expect(lesson.timeRequired, `${lesson.slug} timeRequired`).toMatch(ISO_DURATION_PATTERN);

          for (const faq of lesson.overviewContent?.faqs ?? []) {
            const key = normalizeQuestion(faq.question);
            expect(seenFaqQuestions.has(key), `duplicate FAQ question: ${faq.question}`).toBe(
              false,
            );
            seenFaqQuestions.add(key);
            totalFaqCount += 1;
          }
        }
      }
    }

    const loadedSyllabi = await loadAllRegisteredSyllabi();
    expect(loadedSyllabi).toHaveLength(74);

    for (const { stageNumber, syllabus } of loadedSyllabi) {
      const course = getMathCourseBySlug(syllabus.courseSlug);
      expect(course, `unknown course slug in syllabus: ${syllabus.courseSlug}`).toBeDefined();
      if (!course) continue;
      expect(course.stageNumber).toBe(stageNumber);

      const loadedManifest = await loadMathCourseManifest(course.slug);
      expect(loadedManifest?.isSynthesized).toBe(false);
      expect(loadedManifest?.hasRichSyllabus).toBe(true);
      expect(loadedManifest?.readyLessonCount).toBe(0);
      expect(loadedManifest?.totalLessonCount).toBe(0);

      assertRichSyllabusInvariants(syllabus, course.unitCount, seenFaqQuestions);
      totalFaqCount += syllabus.faqs.length;
    }

    expect(seenFaqQuestions.size).toBe(totalFaqCount);
  });

  it('enforces truthful Schema.org rich-results contracts for live courses, live lessons, syllabi, and /learn/math', async () => {
    for (const courseSlug of listBespokeMathCourseSlugs()) {
      const manifest = await loadMathCourseManifest(courseSlug);
      expect(manifest, courseSlug).not.toBeNull();
      if (!manifest) continue;

      const courseUrl = `${SITE_ORIGIN}${manifest.courseHref}`;
      const allLessons = manifest.units.flatMap((unit) => unit.lessons);
      const courseGraph = buildMathCourseJsonLd({
        slug: manifest.course.slug,
        title: manifest.course.title,
        description: manifest.seoDescription,
        educationalLevel: manifest.educationalLevel,
        typicalAgeRange: manifest.typicalAgeRange,
        courseWorkload: manifest.courseWorkload,
        ogImageKey: manifest.ogImageKey,
        lessons: allLessons.map((lesson) => ({
          title: lesson.title,
          description: lesson.description,
          status: lesson.status,
          overviewHref: lesson.overviewHref,
        })),
        faqs: manifest.faqs?.map((faq) => ({
          question: faq.question,
          answer: stripLatexForPlainText(faq.answer),
        })),
      });

      const courseNode = courseGraph['@graph'].find((node) => node['@type'] === 'Course');
      expect(courseNode, `${courseSlug} Course node`).toBeDefined();
      if (courseNode && courseNode['@type'] === 'Course') {
        expect(courseNode['@id']).toBe(`${courseUrl}#course`);
        expect(courseNode.offers.price).toBe(0);
        expect(courseNode.offers.category).toBe('Free');
        expect(courseNode.hasCourseInstance.length).toBeGreaterThanOrEqual(1);
        expect(courseNode.hasCourseInstance[0]?.courseMode).toBe('online');
        expect(courseNode.educationalAudience.educationalRole).toBe('student');
        expect(courseNode.image).toBe(OG_IMAGES[manifest.ogImageKey].url);
        for (const part of courseNode.hasPart ?? []) {
          if (part.url) {
            expect(part.url.toLowerCase()).not.toContain('/practice');
          }
        }
      }

      const courseFaqNode = courseGraph['@graph'].find((node) => node['@type'] === 'FAQPage');
      expect(courseFaqNode, `${courseSlug} FAQPage node`).toBeDefined();
      if (courseFaqNode && courseFaqNode['@type'] === 'FAQPage') {
        expect(courseFaqNode.mainEntity).toHaveLength(manifest.faqs?.length ?? 0);
        expect(courseFaqNode.mainEntity.length).toBeGreaterThanOrEqual(3);
        for (const item of courseFaqNode.mainEntity) {
          expect(item['@type']).toBe('Question');
          expect(item.name.trim().length).toBeGreaterThan(0);
          expect(item.acceptedAnswer['@type']).toBe('Answer');
          expect(item.acceptedAnswer.text.trim().length).toBeGreaterThan(0);
        }
      }

      const prerequisiteTitles = getDirectMathCoursePrerequisites(manifest.course.id).map(
        (prereq) => prereq.title,
      );
      for (const lesson of allLessons) {
        if (lesson.status !== 'ready') continue;
        const lessonUrl = `${SITE_ORIGIN}${getMathLessonHref(manifest.course.slug, lesson.slug)}`;
        const lessonGraph = buildMathLessonJsonLd({
          courseSlug: manifest.course.slug,
          courseTitle: manifest.course.title,
          lessonSlug: lesson.slug,
          title: lesson.title,
          description: lesson.overviewContent?.seoDescription ?? lesson.description,
          educationalLevel: lesson.educationalLevel ?? manifest.educationalLevel,
          typicalAgeRange: manifest.typicalAgeRange,
          timeRequired: lesson.timeRequired,
          ogImageKey: lesson.ogImageKey ?? manifest.ogImageKey,
          teaches: lesson.teaches,
          prerequisiteTitles,
          faqs: lesson.overviewContent?.faqs,
        });

        const resource = lessonGraph['@graph'].find((node) => node['@type'] === 'LearningResource');
        expect(resource, `${lesson.slug} LearningResource node`).toBeDefined();
        if (resource && resource['@type'] === 'LearningResource') {
          expect(resource['@id']).toBe(`${lessonUrl}#learning-resource`);
          expect(resource.isPartOf).toEqual({ '@id': `${courseUrl}#course` });
          expect(resource.timeRequired).toMatch(ISO_DURATION_PATTERN);
          expect(resource.typicalAgeRange).toBe(manifest.typicalAgeRange);
          expect(resource.educationalAudience.educationalRole).toBe('student');
        }
      }
    }

    const loadedSyllabi = await loadAllRegisteredSyllabi();
    expect(loadedSyllabi).toHaveLength(74);

    for (const { syllabus } of loadedSyllabi) {
      const course = getMathCourseBySlug(syllabus.courseSlug);
      expect(course).toBeDefined();
      if (!course) continue;

      const manifest = await loadMathCourseManifest(course.slug);
      expect(manifest, course.slug).not.toBeNull();
      if (!manifest) continue;

      const courseUrl = `${SITE_ORIGIN}${getMathCourseHref(course.slug)}`;
      const prerequisiteTitles = getDirectMathCoursePrerequisites(course.id).map(
        (prereq) => prereq.title,
      );
      const syllabusGraph = buildMathSyllabusJsonLd({
        slug: course.slug,
        title: course.title,
        description: syllabus.seoDescription,
        educationalLevel: manifest.educationalLevel,
        typicalAgeRange: syllabus.typicalAgeRange,
        ogImageKey: syllabus.ogImageKey,
        unitTitles: syllabus.units.map((unit) => unit.title),
        prerequisiteTitles,
        faqs: syllabus.faqs.map((faq) => ({
          question: faq.question,
          answer: stripLatexForPlainText(faq.answer),
        })),
      });

      const types = syllabusGraph['@graph'].map((node) => node['@type']);
      expect(types).toContain('LearningResource');
      expect(types).toContain('FAQPage');
      expect(types).not.toContain('Course');
      expect(JSON.stringify(syllabusGraph)).not.toContain('CourseInstance');

      const syllabusNode = syllabusGraph['@graph'].find(
        (node) => node['@type'] === 'LearningResource',
      );
      if (syllabusNode && syllabusNode['@type'] === 'LearningResource') {
        expect(syllabusNode['@id']).toBe(`${courseUrl}#syllabus`);
        expect(syllabusNode.learningResourceType).toBe('syllabus');
        expect(syllabusNode.interactivityType).toBe('expositive');
      }
    }

    const mathCatalogGraph = buildMathSubjectJsonLd(
      MATH_COURSES.map((course) => ({
        id: course.id,
        title: course.title,
        description: course.description,
        courseHref: getMathCourseHref(course.slug),
        isIndexable: isMathCourseIndexable(course.slug),
        status: course.status,
      })),
    );
    const collection = mathCatalogGraph['@graph'].find(
      (node) => node['@type'] === 'CollectionPage',
    );
    expect(collection).toBeDefined();
    if (collection && collection['@type'] === 'CollectionPage') {
      const itemsWithUrl = collection.mainEntity.itemListElement.filter(
        (item) => typeof item.url === 'string',
      );
      expect(itemsWithUrl).toHaveLength(MATH_COURSES.length);
      for (const item of itemsWithUrl) {
        const slug = item.url?.split('/learn/math/')[1] ?? '';
        expect(isMathCourseIndexable(slug), `non-indexable url leaked: ${item.url}`).toBe(true);
      }
    }
  });
});
