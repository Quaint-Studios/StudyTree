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
const TRY_PAGE_SOURCE = readFileSync(new URL('./+page.svelte', import.meta.url), 'utf8');
const QR_SHARE_CARD_SOURCE = readFileSync(
  new URL('../../lib/components/molecules/QrShareCard.svelte', import.meta.url),
  'utf8',
);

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
    expect(body).toMatch(/<a\s+class="inline-link\b[^"]*"\s+href="\/privacy"/);
    expect(body).toMatch(/<a\s+class="inline-link\b[^"]*"\s+href="tel:\+18137733339"/);
    for (const prompt of TRY_OBSERVATION_PROMPTS) {
      expect(body).toContain(prompt.title.replaceAll('&', '&amp;'));
    }
  });

  it('defines mobile overflow guards, focus-visible styling, and single-page letter print rules', () => {
    expect(TRY_PAGE_SOURCE).toContain('.inline-link:focus-visible');
    expect(TRY_PAGE_SOURCE).toContain('grid-template-columns: minmax(0, 1fr) 228px;');
    expect(TRY_PAGE_SOURCE).toContain('@media (max-width: 520px)');
    expect(TRY_PAGE_SOURCE).toContain('white-space: normal;');

    const mobileMediaIndex = TRY_PAGE_SOURCE.indexOf('@media (max-width: 720px)');
    const printMediaIndex = TRY_PAGE_SOURCE.indexOf('@media print');
    expect(mobileMediaIndex).toBeGreaterThan(-1);
    expect(printMediaIndex).toBeGreaterThan(mobileMediaIndex);

    expect(TRY_PAGE_SOURCE).toContain('size: letter portrait;');
    expect(TRY_PAGE_SOURCE).toContain(':global(.app-shell)');
    expect(TRY_PAGE_SOURCE).toContain('min-height: 0 !important;');
    expect(TRY_PAGE_SOURCE).toContain('grid-template-columns: minmax(0, 1fr) 144px !important;');

    expect(QR_SHARE_CARD_SOURCE).toContain('max-width: 100%;');
    expect(QR_SHARE_CARD_SOURCE).toContain('min-width: 0;');
    expect(QR_SHARE_CARD_SOURCE).toContain('width: 106px !important;');
    expect(QR_SHARE_CARD_SOURCE).toContain('height: 106px !important;');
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
