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

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DURATION_PATTERN = /^PT\d+[HM]$/;
const FORBIDDEN_SYLLABUS_LEAKS: readonly { readonly label: string; readonly pattern: RegExp }[] = [
  { label: 'raw LaTeX dollar delimiter', pattern: /\$/ },
  { label: 'raw LaTeX \\mathbb', pattern: /\\mathbb\b/ },
  { label: 'raw LaTeX \\mathfrak', pattern: /\\mathfrak\b/ },
  { label: 'internal platform name Flutter', pattern: /\bFlutter\b/i },
  { label: 'internal tool name NotebookLM', pattern: /\bNotebookLM\b/i },
  { label: 'placeholder Coming soon', pattern: /\bComing soon\b/i },
  { label: 'standards code K.CC', pattern: /\bK\.CC\b/ },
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

function collectSyllabusStrings(syllabus: MathCourseSyllabus): string[] {
  return [
    syllabus.seoTitle,
    syllabus.seoDescription,
    syllabus.excerpt,
    ...syllabus.units.flatMap((unit) => [unit.title, unit.description]),
    ...syllabus.milestones,
    ...syllabus.misconceptions.flatMap((item) => [item.title, item.explanation]),
    ...syllabus.faqs.flatMap((faq) => [faq.question, faq.answer]),
  ];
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

  for (const text of collectSyllabusStrings(syllabus)) {
    for (const leak of FORBIDDEN_SYLLABUS_LEAKS) {
      expect(leak.pattern.test(text), `${syllabus.courseSlug} leaked ${leak.label}: ${text}`).toBe(
        false,
      );
    }
  }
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
    const bespokeSlugs = listBespokeMathCourseSlugs();
    const liveRegistrySlugs = LIVE_MATH_SEO_ENTRIES.map((entry) => entry.courseSlug);
    expect(liveRegistrySlugs).toEqual(bespokeSlugs);

    const loadedSyllabi = await loadAllRegisteredSyllabi();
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

    expect(INDEXABLE_MATH_SYLLABUS_META).toHaveLength(loadedSyllabi.length);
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

      const courseSitemap = sitemapByPath.get(manifest.courseHref);
      expect(courseSitemap, `missing sitemap entry for ${manifest.courseHref}`).toEqual({
        path: manifest.courseHref,
        lastmod: manifest.updatedAt,
        changefreq: 'weekly',
        priority: '0.8',
      });
      expectedLivePaths.add(manifest.courseHref);

      const readyLessons = manifest.units
        .flatMap((unit) => unit.lessons)
        .filter((lesson) => lesson.status === 'ready');
      expect(entry.readyLessons).toHaveLength(readyLessons.length);

      for (const lesson of readyLessons) {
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

    for (const course of MATH_COURSES) {
      const path = getMathCourseHref(course.slug);
      const indexable = isMathCourseIndexable(course.slug);
      if (indexable) {
        expect(expectedLivePaths.has(path) || expectedSyllabusPaths.has(path), course.slug).toBe(
          true,
        );
      } else {
        expect(sitemapByPath.has(path), `unauthored course leaked into sitemap: ${path}`).toBe(
          false,
        );
      }
    }
  });

  it('validates SEO metadata budgets, ISO dates/durations, OG image keys, and syllabus hygiene across all authored content', async () => {
    const seenFaqQuestions = new Set<string>();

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
          }
        }
      }
    }

    const loadedSyllabi = await loadAllRegisteredSyllabi();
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
    }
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
    const syllabiToVerify: readonly MathCourseSyllabus[] =
      loadedSyllabi.length > 0
        ? loadedSyllabi.map((item) => item.syllabus)
        : [
            {
              courseSlug: 'counting-cardinality',
              updatedAt: '2026-12-20',
              seoTitle: 'Counting & Cardinality Open Syllabus | StudyTree',
              seoDescription:
                'Explore the free Stage 1 Counting and Cardinality syllabus covering one-to-one counting, numerals to 20, and early number bonds.',
              excerpt:
                'Learners move from reciting number names to connecting every counter with one spoken number and understanding total quantity.',
              typicalAgeRange: '2-6',
              ogImageKey: 'general',
              units: [
                {
                  unitNumber: 1,
                  title: 'Stable number sequence',
                  description: 'Practice saying number names in consistent order up to 20.',
                },
                {
                  unitNumber: 2,
                  title: 'One-to-one correspondence',
                  description: 'Pair each object with exactly one count word without skipping.',
                },
                {
                  unitNumber: 3,
                  title: 'Cardinality and conservation',
                  description: 'Recognize that the final count word names the whole set.',
                },
                {
                  unitNumber: 4,
                  title: 'Reading and writing numerals',
                  description: 'Connect spoken counts and quantities to written numerals 0 to 20.',
                },
                {
                  unitNumber: 5,
                  title: 'Comparing sets',
                  description: 'Compare more, fewer, and equal sets using matching and counting.',
                },
                {
                  unitNumber: 6,
                  title: 'Teen numbers and early bonds',
                  description: 'See teen numbers as ten and some more using ten-frames.',
                },
              ],
              milestones: [
                'Counts up to 20 scattered objects accurately without double-counting.',
                'States the total quantity immediately without recounting from one.',
              ],
              misconceptions: [
                {
                  title: 'Recounting the entire set when asked how many',
                  explanation:
                    'Repeating the count instead of naming the final number indicates cardinality is still forming.',
                },
                {
                  title: 'Believing spread-out rows contain more objects',
                  explanation:
                    'Length cues can override quantity until learners test rearranging sets without adding or removing.',
                },
              ],
              faqs: [
                {
                  question: 'When do children usually build one-to-one counting skills?',
                  answer:
                    'Most learners develop reliable one-to-one counting between ages 3 and 5 through hands-on sets.',
                },
                {
                  question: 'Why does cardinality matter before formal addition?',
                  answer:
                    'Knowing a count represents a whole quantity lets learners combine groups instead of starting from one.',
                },
                {
                  question: 'How should parents practice counting at home calmly?',
                  answer:
                    'Count small everyday sets of 3 to 10 objects slowly and pause to ask how many are in the group.',
                },
              ],
            },
          ];

    const fixtureQuestions = new Set<string>();
    for (const syllabus of syllabiToVerify) {
      const course = getMathCourseBySlug(syllabus.courseSlug);
      expect(course).toBeDefined();
      if (!course) continue;
      if (loadedSyllabi.length === 0) {
        assertRichSyllabusInvariants(syllabus, course.unitCount, fixtureQuestions);
      }

      const courseUrl = `${SITE_ORIGIN}${getMathCourseHref(course.slug)}`;
      const prerequisiteTitles = getDirectMathCoursePrerequisites(course.id).map(
        (prereq) => prereq.title,
      );
      const syllabusGraph = buildMathSyllabusJsonLd({
        slug: course.slug,
        title: course.title,
        description: syllabus.seoDescription,
        educationalLevel: 'Early Childhood (Ages 2 to 6)',
        typicalAgeRange: syllabus.typicalAgeRange,
        ogImageKey: syllabus.ogImageKey,
        unitTitles: syllabus.units.map((unit) => unit.title),
        prerequisiteTitles,
        faqs: syllabus.faqs,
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
      const indexableCount = MATH_COURSES.filter((course) =>
        isMathCourseIndexable(course.slug),
      ).length;
      const itemsWithUrl = collection.mainEntity.itemListElement.filter(
        (item) => typeof item.url === 'string',
      );
      expect(itemsWithUrl).toHaveLength(indexableCount);
      for (const item of itemsWithUrl) {
        const slug = item.url?.split('/learn/math/')[1] ?? '';
        expect(isMathCourseIndexable(slug), `non-indexable url leaked: ${item.url}`).toBe(true);
      }
    }
  });
});
