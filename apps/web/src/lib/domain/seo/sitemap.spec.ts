import { describe, expect, it } from 'vitest';
import { MATH_COURSES, getMathCourseHref } from '#lib/domain/curriculum/math-courses.ts';
import {
  PRESS_BRAND_MARKS,
  PRESS_CHANNEL_BANNERS,
  PRESS_OG_CARDS,
  PRESS_SCREENSHOTS,
  PRESS_VIDEO_LOOPS,
} from '#lib/domain/press/press-kit-data.ts';
import { OG_IMAGES } from '#lib/domain/seo/metadata.ts';
import {
  CORE_PUBLIC_SITEMAP_ROUTES,
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_AUTH_SCREENSHOT_ROUTES,
  PUBLIC_SITEMAP_ROUTES,
  buildCurriculumSitemapRoutes,
  buildSitemapXml,
  getPublicSitemapRoutes,
  normalizeOrigin,
  normalizeRoutePath,
  parseSitemapPaths,
} from '#lib/domain/seo/sitemap.ts';

describe('SEO sitemap domain helpers', () => {
  it('advertises all 77 math courses, live lessons, and 8 core pages (97 unique URLs) while omitting private, auth, practice, and unauthored routes', () => {
    const xml = buildSitemapXml('https://studytree.org/');
    const paths = parseSitemapPaths(xml, 'https://studytree.org');
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(paths).toHaveLength(97);
    expect(PUBLIC_SITEMAP_ROUTES).toHaveLength(97);
    expect(new Set(paths).size).toBe(97);

    expect(xml).toContain('<loc>https://studytree.org/</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn/math</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn/math/subitizing</loc>');
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/subitizing/flash-and-five-frames</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/subitizing/seeing-five-as-parts</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/subitizing/building-six-to-ten-ten-frame</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/subitizing/parts-that-make-the-same-whole</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/fractions-decimals-percentages</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/fractions-decimals-percentages/fractions-on-the-number-line</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/fractions-decimals-percentages/same-size-different-cuts</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/fractions-decimals-percentages/benchmark-comparing</loc>',
    );
    expect(xml).toContain('<loc>https://studytree.org/learn/math/pre-algebra-expressions</loc>');
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/pre-algebra-expressions/variables-and-structure</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/pre-algebra-expressions/like-terms-and-distributing</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/pre-algebra-expressions/equations-as-balanced-scales</loc>',
    );
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/pre-algebra-expressions/two-step-equations-undoing</loc>',
    );
    expect(xml).toContain('<loc>https://studytree.org/press</loc>');
    expect(xml).toContain('<loc>https://studytree.org/press/media</loc>');
    expect(xml).toContain('<loc>https://studytree.org/press/social</loc>');
    expect(xml).toContain('<loc>https://studytree.org/privacy</loc>');
    expect(xml).toContain('<loc>https://studytree.org/terms</loc>');

    for (const course of MATH_COURSES) {
      const coursePath = getMathCourseHref(course.slug);
      expect(xml, `missing sitemap URL for ${coursePath}`).toContain(
        `<loc>https://studytree.org${coursePath}</loc>`,
      );
    }

    expect(xml).not.toContain('/practice');
    expect(xml).not.toContain('/learn/math/subitizing/practice');
    expect(xml).not.toContain('/learn/math/subitizing/flash-and-five-frames/practice');
    expect(xml).not.toContain('/learn/math/subitizing/seeing-five-as-parts/practice');
    expect(xml).not.toContain('/learn/math/subitizing/building-six-to-ten-ten-frame/practice');
    expect(xml).not.toContain('/learn/math/subitizing/parts-that-make-the-same-whole/practice');
    expect(xml).not.toContain('/learn/math/fractions-decimals-percentages/practice');
    expect(xml).not.toContain(
      '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces/practice',
    );
    expect(xml).not.toContain(
      '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
    );
    expect(xml).not.toContain(
      '/learn/math/fractions-decimals-percentages/same-size-different-cuts/practice',
    );
    expect(xml).not.toContain(
      '/learn/math/fractions-decimals-percentages/benchmark-comparing/practice',
    );
    expect(xml).not.toContain('/learn/math/pre-algebra-expressions/practice');
    expect(xml).not.toContain(
      '/learn/math/pre-algebra-expressions/variables-and-structure/practice',
    );
    expect(xml).not.toContain(
      '/learn/math/pre-algebra-expressions/like-terms-and-distributing/practice',
    );
    expect(xml).not.toContain(
      '/learn/math/pre-algebra-expressions/equations-as-balanced-scales/practice',
    );
    expect(xml).not.toContain(
      '/learn/math/pre-algebra-expressions/two-step-equations-undoing/practice',
    );
    expect(xml).not.toContain('/try');
    expect(xml).not.toContain('?tab=');
    for (const forbiddenPrefix of [
      '/try',
      '/admin',
      '/account',
      '/family',
      '/feedback',
      '/logout',
      '/login',
      '/signup',
      '/verify-email',
      '/forgot-password',
      '/reset-password',
    ]) {
      expect(xml, `forbidden <loc> prefix ${forbiddenPrefix}`).not.toContain(
        `<loc>https://studytree.org${forbiddenPrefix}`,
      );
      expect(
        paths.some((p) => p === forbiddenPrefix || p.startsWith(`${forbiddenPrefix}/`)),
        `forbidden parsed path ${forbiddenPrefix}`,
      ).toBe(false);
    }
    expect(PUBLIC_AUTH_SCREENSHOT_ROUTES).toEqual(['/login', '/signup']);
    expect(PUBLIC_SITEMAP_ROUTES).toEqual(getPublicSitemapRoutes());
    expect(CORE_PUBLIC_SITEMAP_ROUTES).toHaveLength(8);
    expect(CORE_PUBLIC_SITEMAP_ROUTES.find((r) => r.path === '/press')?.lastmod).toBe('2026-12-28');
    expect(CORE_PUBLIC_SITEMAP_ROUTES.find((r) => r.path === '/press/media')?.lastmod).toBe(
      '2026-12-28',
    );
    expect(CORE_PUBLIC_SITEMAP_ROUTES.find((r) => r.path === '/press/social')?.lastmod).toBe(
      '2026-12-28',
    );
    expect(CORE_PUBLIC_SITEMAP_ROUTES.find((r) => r.path === '/privacy')?.lastmod).toBe(
      '2026-12-20',
    );
    expect(CORE_PUBLIC_SITEMAP_ROUTES.find((r) => r.path === '/terms')?.lastmod).toBe('2026-12-20');
  });

  it('derives live curriculum and Open Syllabus routes with expected priority and changefreq and enforces fail-closed filtering', () => {
    const curriculumRoutes = buildCurriculumSitemapRoutes();
    expect(curriculumRoutes).toHaveLength(89);

    const subitizingCourse = curriculumRoutes.find((r) => r.path === '/learn/math/subitizing');
    const subitizingLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/subitizing/flash-and-five-frames',
    );
    const seeingFiveLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/subitizing/seeing-five-as-parts',
    );
    const sixToTenLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/subitizing/building-six-to-ten-ten-frame',
    );
    const partsSameWholeLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/subitizing/parts-that-make-the-same-whole',
    );
    const fractionsCourse = curriculumRoutes.find(
      (r) => r.path === '/learn/math/fractions-decimals-percentages',
    );
    const moreCutsLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
    );
    const numberLineLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
    );
    const sameSizeLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
    );
    const benchmarkLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/fractions-decimals-percentages/benchmark-comparing',
    );
    const preAlgebraCourse = curriculumRoutes.find(
      (r) => r.path === '/learn/math/pre-algebra-expressions',
    );
    const preAlgebraLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/pre-algebra-expressions/variables-and-structure',
    );
    const preAlgebraU4L1Lesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
    );
    const preAlgebraU5L1Lesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
    );
    const preAlgebraU5L2Lesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
    );
    const algebraSyllabus = curriculumRoutes.find((r) => r.path === '/learn/math/algebra-i');
    const measureSyllabus = curriculumRoutes.find((r) => r.path === '/learn/math/measure-theory');

    expect(subitizingCourse).toEqual({
      path: '/learn/math/subitizing',
      lastmod: '2026-12-25',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.subitizing.url }],
    });
    expect(subitizingLesson).toEqual({
      path: '/learn/math/subitizing/flash-and-five-frames',
      lastmod: '2026-12-20',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.subitizing.url }],
    });
    expect(seeingFiveLesson).toEqual({
      path: '/learn/math/subitizing/seeing-five-as-parts',
      lastmod: '2026-12-25',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.subitizing.url }],
    });
    expect(sixToTenLesson).toEqual({
      path: '/learn/math/subitizing/building-six-to-ten-ten-frame',
      lastmod: '2026-12-25',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.subitizing.url }],
    });
    expect(partsSameWholeLesson).toEqual({
      path: '/learn/math/subitizing/parts-that-make-the-same-whole',
      lastmod: '2026-12-25',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.subitizing.url }],
    });
    expect(fractionsCourse).toEqual({
      path: '/learn/math/fractions-decimals-percentages',
      lastmod: '2026-12-28',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.fractions.url }],
    });
    expect(moreCutsLesson).toEqual({
      path: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      lastmod: '2026-12-28',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.fractions.url }],
    });
    expect(numberLineLesson).toEqual({
      path: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line',
      lastmod: '2026-12-28',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.fractions.url }],
    });
    expect(sameSizeLesson).toEqual({
      path: '/learn/math/fractions-decimals-percentages/same-size-different-cuts',
      lastmod: '2026-12-28',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.fractions.url }],
    });
    expect(benchmarkLesson).toEqual({
      path: '/learn/math/fractions-decimals-percentages/benchmark-comparing',
      lastmod: '2026-12-28',
      changefreq: 'weekly',
      priority: '0.8',
      images: [{ loc: OG_IMAGES.fractions.url }],
    });
    expect(preAlgebraCourse).toEqual({
      path: '/learn/math/pre-algebra-expressions',
      lastmod: '2026-12-30',
      changefreq: 'weekly',
      priority: '0.8',
    });
    expect(preAlgebraLesson).toEqual({
      path: '/learn/math/pre-algebra-expressions/variables-and-structure',
      lastmod: '2026-12-30',
      changefreq: 'weekly',
      priority: '0.8',
    });
    expect(preAlgebraU4L1Lesson).toEqual({
      path: '/learn/math/pre-algebra-expressions/like-terms-and-distributing',
      lastmod: '2026-12-30',
      changefreq: 'weekly',
      priority: '0.8',
    });
    expect(preAlgebraU5L1Lesson).toEqual({
      path: '/learn/math/pre-algebra-expressions/equations-as-balanced-scales',
      lastmod: '2026-12-30',
      changefreq: 'weekly',
      priority: '0.8',
    });
    expect(preAlgebraU5L2Lesson).toEqual({
      path: '/learn/math/pre-algebra-expressions/two-step-equations-undoing',
      lastmod: '2026-12-30',
      changefreq: 'weekly',
      priority: '0.8',
    });
    expect(algebraSyllabus).toEqual({
      path: '/learn/math/algebra-i',
      lastmod: '2026-12-21',
      changefreq: 'monthly',
      priority: '0.6',
    });
    expect(measureSyllabus).toEqual({
      path: '/learn/math/measure-theory',
      lastmod: '2026-12-21',
      changefreq: 'monthly',
      priority: '0.6',
    });

    const filteredXml = buildSitemapXml('https://studytree.org', [
      { path: '/', lastmod: '2026-12-20' },
      { path: '/try', lastmod: '2026-12-20' },
      { path: '/try/feedback', lastmod: '2026-12-20' },
      { path: '/login', lastmod: '2026-12-20' },
      { path: '/signup', lastmod: '2026-12-20' },
      { path: '/account', lastmod: '2026-12-20' },
      { path: '/admin/feedback', lastmod: '2026-12-20' },
      { path: '/family/consent', lastmod: '2026-12-20' },
      { path: '/feedback/unsubscribe', lastmod: '2026-12-20' },
      { path: '/learn/math/subitizing/flash-and-five-frames/practice', lastmod: '2026-12-20' },
      { path: '/learn/math/algebra-i/practice', lastmod: '2026-12-21' },
      { path: '/learn/math/algebra-i/unbuilt-lesson', lastmod: '2026-12-21' },
      { path: '/learn/math/unauthored-course', lastmod: '2026-12-21' },
    ]);
    expect(parseSitemapPaths(filteredXml, 'https://studytree.org')).toEqual(['/']);
  });

  it('normalizes origins and falls back safely on invalid or non-http values', () => {
    expect(normalizeOrigin('https://studytree.org/extra/path?q=1')).toBe('https://studytree.org');
    expect(normalizeOrigin('http://localhost:5173/')).toBe('http://localhost:5173');
    expect(normalizeOrigin('javascript:alert(1)')).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(normalizeOrigin('not a url', 'http://localhost:4173/')).toBe('http://localhost:4173');
    expect(normalizeRoutePath('///learn///')).toBe('/learn');
    expect(normalizeRoutePath('learn')).toBe('/learn');
    expect(normalizeRoutePath('/press/?v=2#media')).toBe('/press');
    expect(normalizeRoutePath('/?utm_source=test')).toBe('/');
    expect(normalizeRoutePath('')).toBe('/');
  });

  it('emits <lastmod> only for valid YYYY-MM-DD calendar dates and never fabricates dates', () => {
    const defaultXml = buildSitemapXml('https://studytree.org', PUBLIC_SITEMAP_ROUTES);
    expect(defaultXml.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)?.length).toBe(
      PUBLIC_SITEMAP_ROUTES.length,
    );

    const xmlWithDates = buildSitemapXml('https://studytree.org', [
      { path: '/', lastmod: '2026-04-15', changefreq: 'weekly', priority: '1.0' },
      { path: '/leap', lastmod: '2024-02-29' },
      { path: '/invalid-leap', lastmod: '2025-02-29' },
      { path: '/invalid-month', lastmod: '2026-13-01' },
      { path: '/invalid-day', lastmod: '2026-04-31' },
      { path: '/timestamp', lastmod: '2026-04-15T10:00:00Z' },
      { path: '/hostile', lastmod: '2026-04-15</lastmod><script>' },
      { path: '/omitted' },
    ]);

    expect(xmlWithDates).toContain('<lastmod>2026-04-15</lastmod>');
    expect(xmlWithDates).toContain('<lastmod>2024-02-29</lastmod>');
    expect(xmlWithDates.match(/<lastmod>/g)?.length).toBe(2);
    expect(xmlWithDates).not.toContain('2025-02-29');
    expect(xmlWithDates).not.toContain('2026-13-01');
    expect(xmlWithDates).not.toContain('2026-04-31');
    expect(xmlWithDates).not.toContain('<script>');
  });

  it('deduplicates routes and escapes XML special characters safely', () => {
    const xml = buildSitemapXml('https://studytree.org', [
      { path: '/learn', changefreq: 'weekly', priority: '0.9' },
      { path: '/learn/', changefreq: 'daily', priority: '0.5' },
      { path: '/topic/a&b', changefreq: 'monthly', priority: '0.7' },
    ]);
    expect(xml.match(/<url>/g)?.length).toBe(2);
    expect(xml).toContain('<loc>https://studytree.org/topic/a&amp;b</loc>');
  });

  it('round-trips sitemap XML paths and rejects untrusted origins when filtered', () => {
    const xml = buildSitemapXml('https://studytree.org', PUBLIC_SITEMAP_ROUTES);
    expect(parseSitemapPaths(xml, 'https://studytree.org')).toEqual(
      PUBLIC_SITEMAP_ROUTES.map((route) => route.path),
    );
    expect(parseSitemapPaths(xml)).toEqual(PUBLIC_SITEMAP_ROUTES.map((route) => route.path));

    const mixedXml = [
      '<urlset>',
      '  <url><loc>https://studytree.org/</loc></url>',
      '  <url><loc>https://untrusted.example/phish</loc></url>',
      '  <url><loc>not-a-url</loc></url>',
      '  <url><loc>https://studytree.org/learn/</loc></url>',
      '  <url><loc>https://studytree.org/learn</loc></url>',
      '</urlset>',
    ].join('\n');
    expect(parseSitemapPaths(mixedXml, 'https://studytree.org')).toEqual(['/', '/learn']);
  });

  it('emits Google image and video sitemap namespaces across /press, /press/media, and /press/social while keeping 97 page URLs', () => {
    const xml = buildSitemapXml('https://studytree.org');

    expect(xml).toContain(
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">',
    );
    expect(xml).not.toContain('<image:title>');
    expect(xml).not.toContain('<image:caption>');
    expect(xml).not.toContain('/try');
    expect(xml).not.toContain('?tab=');

    const urlBlocks = xml.match(/<url>[\s\S]*?<\/url>/g) ?? [];
    expect(urlBlocks).toHaveLength(97);

    const homeBlock = urlBlocks.find((block) =>
      block.includes('<loc>https://studytree.org/</loc>'),
    );
    expect(homeBlock).toContain(`<image:loc>${OG_IMAGES.general.url}</image:loc>`);

    const subitizingCourseBlock = urlBlocks.find((block) =>
      block.includes('<loc>https://studytree.org/learn/math/subitizing</loc>'),
    );
    expect(subitizingCourseBlock).toContain(`<image:loc>${OG_IMAGES.subitizing.url}</image:loc>`);

    const subitizingLessonBlock = urlBlocks.find((block) =>
      block.includes(
        '<loc>https://studytree.org/learn/math/subitizing/flash-and-five-frames</loc>',
      ),
    );
    expect(subitizingLessonBlock).toContain(`<image:loc>${OG_IMAGES.subitizing.url}</image:loc>`);

    const fractionsCourseBlock = urlBlocks.find((block) =>
      block.includes('<loc>https://studytree.org/learn/math/fractions-decimals-percentages</loc>'),
    );
    expect(fractionsCourseBlock).toContain(`<image:loc>${OG_IMAGES.fractions.url}</image:loc>`);

    const fractionsLessonBlock = urlBlocks.find((block) =>
      block.includes(
        '<loc>https://studytree.org/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces</loc>',
      ),
    );
    expect(fractionsLessonBlock).toContain(`<image:loc>${OG_IMAGES.fractions.url}</image:loc>`);

    const pressBlock = urlBlocks.find((block) =>
      block.includes('<loc>https://studytree.org/press</loc>'),
    );
    expect(pressBlock).toBeDefined();
    expect(pressBlock).toContain('<lastmod>2026-12-28</lastmod>');

    const expectedPressKitImageUrls = PRESS_BRAND_MARKS.map((mark) => mark.pngUrl);
    expect(expectedPressKitImageUrls).toHaveLength(4);
    expect(pressBlock?.match(/<image:image>/g)).toHaveLength(4);
    for (const imageUrl of expectedPressKitImageUrls) {
      expect(pressBlock, `missing /press image ${imageUrl}`).toContain(
        `<image:loc>${imageUrl}</image:loc>`,
      );
    }
    expect(pressBlock).not.toContain('<video:video>');

    const pressSocialBlock = urlBlocks.find((block) =>
      block.includes('<loc>https://studytree.org/press/social</loc>'),
    );
    expect(pressSocialBlock).toBeDefined();
    expect(pressSocialBlock).toContain('<lastmod>2026-12-28</lastmod>');

    const expectedPressSocialImageUrls = [
      ...PRESS_OG_CARDS.map((card) => card.pngUrl),
      ...PRESS_CHANNEL_BANNERS.flatMap((banner) => [banner.lightUrl, banner.darkUrl]),
    ];
    expect(expectedPressSocialImageUrls).toHaveLength(15);
    expect(pressSocialBlock?.match(/<image:image>/g)).toHaveLength(15);
    for (const imageUrl of expectedPressSocialImageUrls) {
      expect(pressSocialBlock, `missing /press/social image ${imageUrl}`).toContain(
        `<image:loc>${imageUrl}</image:loc>`,
      );
    }
    expect(pressSocialBlock).not.toContain('<video:video>');

    const pressMediaBlock = urlBlocks.find((block) =>
      block.includes('<loc>https://studytree.org/press/media</loc>'),
    );
    expect(pressMediaBlock).toBeDefined();
    expect(pressMediaBlock).toContain('<lastmod>2026-12-28</lastmod>');

    const expectedPressMediaImageUrls = PRESS_SCREENSHOTS.map((shot) => shot.url);
    expect(expectedPressMediaImageUrls).toHaveLength(22);
    expect(pressMediaBlock?.match(/<image:image>/g)).toHaveLength(22);
    for (const imageUrl of expectedPressMediaImageUrls) {
      expect(pressMediaBlock, `missing /press/media screenshot ${imageUrl}`).toContain(
        `<image:loc>${imageUrl}</image:loc>`,
      );
    }

    expect(pressMediaBlock?.match(/<video:video>/g)).toHaveLength(PRESS_VIDEO_LOOPS.length);
    for (const loop of PRESS_VIDEO_LOOPS) {
      expect(pressMediaBlock, `missing video poster ${loop.posterUrl}`).toContain(
        `<video:thumbnail_loc>${loop.posterUrl}</video:thumbnail_loc>`,
      );
      expect(pressMediaBlock, `missing video content ${loop.url}`).toContain(
        `<video:content_loc>${loop.url}</video:content_loc>`,
      );
      const expectedSeconds = Number.parseInt(loop.durationLabel, 10);
      expect(pressMediaBlock, `missing video duration for ${loop.id}`).toContain(
        `<video:duration>${expectedSeconds}</video:duration>`,
      );
    }
    expect(
      pressMediaBlock?.match(/<video:publication_date>2026-12-21<\/video:publication_date>/g),
    ).toHaveLength(PRESS_VIDEO_LOOPS.length);
    expect(
      pressMediaBlock?.match(/<video:family_friendly>yes<\/video:family_friendly>/g),
    ).toHaveLength(PRESS_VIDEO_LOOPS.length);

    expect(parseSitemapPaths(xml, 'https://studytree.org')).toHaveLength(97);
    expect(parseSitemapPaths(xml)).toHaveLength(97);
  });

  it('omits media XML namespaces when no valid media entries are emitted and rejects hostile media URLs', () => {
    const plainXml = buildSitemapXml('https://studytree.org', [
      { path: '/', lastmod: '2026-12-20' },
    ]);
    expect(plainXml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(plainXml).not.toContain('xmlns:image');
    expect(plainXml).not.toContain('xmlns:video');

    const hostileXml = buildSitemapXml('https://studytree.org', [
      {
        path: '/press',
        images: [
          { loc: 'http://assets.studytree.org/press/insecure.png' },
          { loc: 'javascript:alert(1)' },
          { loc: 'data:image/png;base64,AAAA' },
          { loc: 'https://evil.example/press/phish.png' },
          { loc: 'https://assets.studytree.org.evil.example/press/phish.png' },
          { loc: 'https://user:pass@assets.studytree.org/press/creds.png' },
          { loc: 'https://assets.studytree.org:8443/press/port.png' },
          { loc: 'https://assets.studytree.org/press/bad\nline.png' },
          { loc: 'https://assets.studytree.org/press/../secret.png' },
          { loc: 'https://assets.studytree.org/try/preview.webp' },
          { loc: 'https://assets.studytree.org/%74ry/preview.webp' },
          { loc: 'https://studytree.org/learn/math/subitizing/practice/card.png' },
        ],
        videos: [
          {
            thumbnailLoc: 'https://evil.example/poster.webp',
            title: 'Untrusted thumbnail',
            description: 'Must be rejected.',
            contentLoc: 'https://assets.studytree.org/press/reels/hover-waves.mp4',
          },
          {
            thumbnailLoc: 'https://assets.studytree.org/press/reels/hover-waves-poster.webp',
            title: 'Untrusted content',
            description: 'Must be rejected.',
            contentLoc: 'javascript:alert(1)',
          },
          {
            thumbnailLoc: 'https://assets.studytree.org/try/poster.webp',
            title: 'Try preview video',
            description: 'Must be rejected.',
            contentLoc: 'https://assets.studytree.org/try/preview.mp4',
          },
          {
            thumbnailLoc: 'https://assets.studytree.org/press/reels/hover-waves-poster.webp',
            title: '   ',
            description: 'Empty title must be rejected.',
            contentLoc: 'https://assets.studytree.org/press/reels/hover-waves.mp4',
          },
        ],
      },
    ]);

    expect(hostileXml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
    expect(hostileXml).not.toContain('<image:image>');
    expect(hostileXml).not.toContain('<video:video>');
    expect(hostileXml).not.toContain('javascript:');
    expect(hostileXml).not.toContain('evil.example');
    expect(hostileXml).not.toContain('/try');
    expect(hostileXml).not.toContain('/practice');

    const dedupAndEscapeXml = buildSitemapXml('https://studytree.org', [
      {
        path: '/press',
        images: [
          { loc: 'https://assets.studytree.org/press/stills/a&b.png', title: 'Ignored title' },
          { loc: 'https://assets.studytree.org/press/stills/a&b.png' },
        ],
        videos: [
          {
            thumbnailLoc: 'https://assets.studytree.org/press/reels/poster.webp',
            title: 'Flash & <Five-Frames>',
            description: 'Says "Yes, 5!" & confirms 3 + 2.',
            contentLoc: 'https://assets.studytree.org/press/reels/demo.mp4',
            durationSeconds: 0,
            publicationDate: '2025-02-29',
          },
          {
            thumbnailLoc: 'https://assets.studytree.org/press/reels/poster.webp',
            title: 'Duplicate video contentLoc',
            description: 'Should be deduplicated.',
            contentLoc: 'https://assets.studytree.org/press/reels/demo.mp4',
            durationSeconds: 9,
            publicationDate: '2026-12-21',
          },
        ],
      },
    ]);

    expect(dedupAndEscapeXml.match(/<image:image>/g)).toHaveLength(1);
    expect(dedupAndEscapeXml).toContain(
      '<image:loc>https://assets.studytree.org/press/stills/a&amp;b.png</image:loc>',
    );
    expect(dedupAndEscapeXml).not.toContain('Ignored title');
    expect(dedupAndEscapeXml.match(/<video:video>/g)).toHaveLength(1);
    expect(dedupAndEscapeXml).toContain(
      '<video:title>Flash &amp; &lt;Five-Frames&gt;</video:title>',
    );
    expect(dedupAndEscapeXml).toContain(
      '<video:description>Says &quot;Yes, 5!&quot; &amp; confirms 3 + 2.</video:description>',
    );
    expect(dedupAndEscapeXml).not.toContain('<video:duration>');
    expect(dedupAndEscapeXml).not.toContain('<video:publication_date>');
    expect(dedupAndEscapeXml).toContain('<video:family_friendly>yes</video:family_friendly>');
  });
});
