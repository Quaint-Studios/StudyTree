import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_AUTH_SCREENSHOT_ROUTES,
  PUBLIC_SITEMAP_ROUTES,
  buildSitemapXml,
  normalizeOrigin,
  normalizeRoutePath,
  parseSitemapPaths,
} from '#lib/domain/seo/sitemap.ts';

describe('SEO sitemap domain helpers', () => {
  it('advertises only canonical public content routes and omits private/auth routes', () => {
    const xml = buildSitemapXml('https://studytree.org/');
    expect(xml).toContain('<?xml version="1.0" encoding="UTF-8"?>');
    expect(xml).toContain('<loc>https://studytree.org/</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn</loc>');
    expect(xml).toContain('<loc>https://studytree.org/learn/math/subitizing</loc>');
    expect(xml).toContain('<loc>https://studytree.org/press</loc>');
    expect(xml).not.toContain('/admin');
    expect(xml).not.toContain('/account');
    expect(xml).not.toContain('/logout');
    expect(xml).not.toContain('/login');
    expect(xml).not.toContain('/signup');
    expect(PUBLIC_AUTH_SCREENSHOT_ROUTES).toEqual(['/login', '/signup']);
  });

  it('normalizes origins and falls back safely on invalid or non-http values', () => {
    expect(normalizeOrigin('https://studytree.org/extra/path?q=1')).toBe('https://studytree.org');
    expect(normalizeOrigin('http://localhost:5173/')).toBe('http://localhost:5173');
    expect(normalizeOrigin('javascript:alert(1)')).toBe(DEFAULT_PUBLIC_ORIGIN);
    expect(normalizeOrigin('not a url', 'http://localhost:4173/')).toBe('http://localhost:4173');
    expect(normalizeRoutePath('///learn///')).toBe('/learn');
    expect(normalizeRoutePath('learn')).toBe('/learn');
    expect(normalizeRoutePath('')).toBe('/');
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
    expect(parseSitemapPaths(xml, 'https://studytree.org')).toEqual([
      '/',
      '/learn',
      '/learn/math/subitizing',
      '/press',
    ]);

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
