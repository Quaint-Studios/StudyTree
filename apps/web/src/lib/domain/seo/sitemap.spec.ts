import { describe, expect, it } from 'vitest';
import { MATH_COURSES, getMathCourseHref } from '#lib/domain/curriculum/math-courses.ts';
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
  it('advertises all 77 math courses, live lessons, and 6 core pages (84 unique URLs) while omitting private, auth, practice, and unauthored routes', () => {
    const xml = buildSitemapXml('https://studytree.org/');
    const paths = parseSitemapPaths(xml, 'https://studytree.org');
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(paths).toHaveLength(84);
    expect(PUBLIC_SITEMAP_ROUTES).toHaveLength(84);
    expect(new Set(paths).size).toBe(84);

    expect(xml).toContain('<loc>https://studytree.org/</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn/math</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn/math/subitizing</loc>');
    expect(xml).toContain(
      '<loc>https://studytree.org/learn/math/subitizing/flash-and-five-frames</loc>',
    );
    expect(xml).toContain('<loc>https://studytree.org/press</loc>');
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
    expect(xml).not.toContain('/try');
    expect(xml).not.toContain('/admin');
    expect(xml).not.toContain('/account');
    expect(xml).not.toContain('/family');
    expect(xml).not.toContain('/feedback');
    expect(xml).not.toContain('/logout');
    expect(xml).not.toContain('/login');
    expect(xml).not.toContain('/signup');
    expect(xml).not.toContain('/verify-email');
    expect(xml).not.toContain('/forgot-password');
    expect(xml).not.toContain('/reset-password');
    expect(PUBLIC_AUTH_SCREENSHOT_ROUTES).toEqual(['/login', '/signup']);
    expect(PUBLIC_SITEMAP_ROUTES).toEqual(getPublicSitemapRoutes());
    expect(CORE_PUBLIC_SITEMAP_ROUTES).toHaveLength(6);
    expect(CORE_PUBLIC_SITEMAP_ROUTES.find((r) => r.path === '/privacy')?.lastmod).toBe(
      '2026-12-20',
    );
    expect(CORE_PUBLIC_SITEMAP_ROUTES.find((r) => r.path === '/terms')?.lastmod).toBe('2026-12-20');
  });

  it('derives live curriculum and Open Syllabus routes with expected priority and changefreq and enforces fail-closed filtering', () => {
    const curriculumRoutes = buildCurriculumSitemapRoutes();
    expect(curriculumRoutes).toHaveLength(78);

    const subitizingCourse = curriculumRoutes.find((r) => r.path === '/learn/math/subitizing');
    const subitizingLesson = curriculumRoutes.find(
      (r) => r.path === '/learn/math/subitizing/flash-and-five-frames',
    );
    const algebraSyllabus = curriculumRoutes.find((r) => r.path === '/learn/math/algebra-i');
    const measureSyllabus = curriculumRoutes.find((r) => r.path === '/learn/math/measure-theory');

    expect(subitizingCourse).toEqual({
      path: '/learn/math/subitizing',
      lastmod: '2026-12-20',
      changefreq: 'weekly',
      priority: '0.8',
    });
    expect(subitizingLesson).toEqual({
      path: '/learn/math/subitizing/flash-and-five-frames',
      lastmod: '2026-12-20',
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
});
