import { describe, expect, it } from 'vitest';
import {
  buildCapturePlan,
  mergeDiscoveredRoutes,
  parseScreenshotArgs,
  routeToSlug,
} from '../../../../scripts/capture-screenshots.ts';

describe('capture-screenshots CLI helpers', () => {
  it('parses default arguments cleanly', () => {
    const parsed = parseScreenshotArgs([], '/tmp/shots');
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.url).toBe('https://studytree.org');
    expect(parsed.outDir).toBe('/tmp/shots');
    expect(parsed.interactive).toBe(false);
    expect(parsed.routes).toBeNull();
    expect(parsed.devices).toBeNull();
    expect(parsed.themes).toEqual(['light', 'dark']);
    expect(parsed.includeSocial).toBe(true);
    expect(parsed.browser).toBe('auto');
  });

  it('parses custom url, routes, devices, themes, interactive, and no-social flags', () => {
    const parsed = parseScreenshotArgs([
      '--url=http://localhost:5173/',
      '--routes=/,/learn,/login',
      '--devices=desktop,tablet',
      '--themes=dark',
      '--no-social',
      '--interactive',
      '--browser=msedge',
    ]);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.url).toBe('http://localhost:5173');
    expect(parsed.routes).toEqual(['/', '/learn', '/login']);
    expect(parsed.devices).toEqual(['desktop', 'tablet']);
    expect(parsed.themes).toEqual(['dark']);
    expect(parsed.includeSocial).toBe(false);
    expect(parsed.interactive).toBe(true);
    expect(parsed.browser).toBe('msedge');
  });

  it('rejects invalid URLs, unknown devices, unknown themes, and unknown flags', () => {
    expect(parseScreenshotArgs(['--url=ftp://untrusted.example']).ok).toBe(false);
    expect(parseScreenshotArgs(['--devices=watch']).ok).toBe(false);
    expect(parseScreenshotArgs(['--themes=sepia']).ok).toBe(false);
    expect(parseScreenshotArgs(['--browser=safari']).ok).toBe(false);
    expect(parseScreenshotArgs(['--bogus']).ok).toBe(false);
  });

  it('builds the default 12 viewport shots plus composed social preview', () => {
    const plan = buildCapturePlan({
      routes: null,
      devices: null,
      themes: ['light', 'dark'],
      includeSocial: true,
      discoveredRoutes: ['/', '/learn'],
    });
    expect(plan.includeSocial).toBe(true);
    expect(plan.jobs.map((job) => job.filename)).toEqual([
      'landing-desktop-light.png',
      'landing-desktop-dark.png',
      'landing-mobile-light.png',
      'landing-mobile-dark.png',
      'learn-desktop-light.png',
      'learn-desktop-dark.png',
      'learn-mobile-light.png',
      'learn-mobile-dark.png',
      'login-desktop-light.png',
      'login-desktop-dark.png',
      'signup-desktop-light.png',
      'signup-desktop-dark.png',
    ]);
  });

  it('sanitizes route slugs safely and merges discovered sitemap routes with auth routes', () => {
    expect(routeToSlug('/')).toBe('landing');
    expect(routeToSlug('/learn')).toBe('learn');
    expect(routeToSlug('/learn/math/01-subitizing')).toBe('learn-math-01-subitizing');
    expect(routeToSlug('/../../etc/passwd')).toBe('etc-passwd');
    expect(mergeDiscoveredRoutes(['/', '/learn', '/about'])).toEqual([
      '/',
      '/learn',
      '/about',
      '/login',
      '/signup',
    ]);
  });
});
