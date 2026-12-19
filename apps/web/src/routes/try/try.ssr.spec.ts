import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import { TRY_OBSERVATION_PROMPTS, TRY_VOICEMAIL_NOTE } from '#lib/domain/playtest/index.ts';
import { PUBLIC_SITEMAP_ROUTES } from '#lib/domain/seo/sitemap.ts';
import { _createTryLoad, _TRY_ROBOTS_HEADER } from './+page.server.ts';
import TryPage from './+page.svelte';

const ROBOTS_TXT = readFileSync(new URL('../../../static/robots.txt', import.meta.url), 'utf8');
const NAVBAR_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/Navbar.svelte', import.meta.url),
  'utf8',
);
const FOOTER_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/Footer.svelte', import.meta.url),
  'utf8',
);
const DRAWER_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/NavDrawer.svelte', import.meta.url),
  'utf8',
);
const LEARN_SOURCE = readFileSync(new URL('../learn/+page.svelte', import.meta.url), 'utf8');

describe('unlisted /try parent playtest route contracts', () => {
  it('emits strict noindex X-Robots-Tag and same-origin Referrer-Policy headers from +page.server.ts', () => {
    const captured: Record<string, string> = {};
    const load = _createTryLoad();
    load({
      setHeaders: (headers) => {
        Object.assign(captured, headers);
      },
    });
    expect(captured['X-Robots-Tag']).toBe(_TRY_ROBOTS_HEADER);
    expect(captured['Referrer-Policy']).toBe('same-origin');
  });

  it('renders noindex meta, inline SVG QR, modular checklist, and zero JSON-LD', () => {
    const { head, body } = render(TryPage);

    expect(head).toMatch(
      /<meta\s+name="robots"\s+content="noindex, nofollow, noarchive, nosnippet"\s*\/?>/,
    );
    expect(head).not.toContain('application/ld+json');

    expect(body).toContain('studytree.org/try');
    expect(body).toContain('<svg');
    expect(body).toContain('role="img"');
    expect(body).toContain('QR code for https://studytree.org/try');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice"');
    expect(body).toContain('mailto:contact@studytree.org');
    expect(body).toContain(TRY_VOICEMAIL_NOTE);
    expect(body).toContain('30-day pause');
    for (const prompt of TRY_OBSERVATION_PROMPTS) {
      expect(body).toContain(prompt.title.replaceAll('&', '&amp;'));
    }
  });

  it('stays completely unlinked across navigation, /learn, robots.txt, and sitemap.xml', () => {
    expect(PUBLIC_SITEMAP_ROUTES.some((route) => route.path === '/try')).toBe(false);
    expect(ROBOTS_TXT).not.toContain('/try');
    expect(NAVBAR_SOURCE).not.toContain("'/try'");
    expect(FOOTER_SOURCE).not.toContain("'/try'");
    expect(DRAWER_SOURCE).not.toContain("'/try'");
    expect(LEARN_SOURCE).not.toContain("'/try'");
  });
});
