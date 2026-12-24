import { readFileSync } from 'node:fs';
import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import TryFeedbackModal from '#lib/components/organisms/try/TryFeedbackModal.svelte';
import {
  TRY_CONTACT_EMAIL,
  TRY_OBSERVATION_PROMPTS,
  TRY_PREVIEW_CARDS,
  TRY_THANK_YOU_OPTIONS,
  TRY_VOICEMAIL_NOTE,
} from '#lib/domain/playtest/index.ts';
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
const TRY_FEEDBACK_MODAL_SOURCE = readFileSync(
  new URL('../../lib/components/organisms/try/TryFeedbackModal.svelte', import.meta.url),
  'utf8',
);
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

  it('renders noindex meta, guided links, WebP preview strip, plain-English checklist, and zero JSON-LD', () => {
    const { head, body } = render(TryPage);

    expect(head).toMatch(
      /<meta\s+name="robots"\s+content="noindex, nofollow, noarchive, nosnippet"\s*\/?>/,
    );
    expect(head).not.toContain('application/ld+json');

    expect(body).toContain('studytree.org/try');
    expect(body).toContain('<svg');
    expect(body).toContain('role="img"');
    expect(body).toContain('QR code for https://studytree.org/try');
    expect(body).toContain('href="/learn/math/subitizing/flash-and-five-frames/practice?from=try"');
    expect(body).toContain('href="/learn/math"');
    expect(body).toContain('href="/signup"');
    expect(body).toContain('href="/login"');
    expect(body).toContain(TRY_CONTACT_EMAIL);
    expect(body).toContain(TRY_VOICEMAIL_NOTE);
    expect(body).toContain('Send Notes to Kris');
    expect(body).toMatch(/<a\s+class="inline-link\b[^"]*"\s+href="\/privacy"/);
    expect(body).toMatch(/<a\s+class="inline-link\b[^"]*"\s+href="tel:\+18137733339"/);

    expect(TRY_PREVIEW_CARDS).toHaveLength(3);
    for (const card of TRY_PREVIEW_CARDS) {
      expect(body).toContain(card.url);
      expect(body).toContain(card.title);
      expect(body).toContain(`width="${card.width}"`);
      expect(body).toContain(`height="${card.height}"`);
    }
    expect(body).toContain('preview-subitizing-720w.webp');
    expect(body).toContain('preview-math-catalog-720w.webp');
    expect(body).toContain('preview-family-720w.webp');
    expect(body).toContain('loading="lazy"');
    expect(body).toContain('decoding="async"');
    expect(body).not.toContain('onerror=');
    expect(body).not.toContain('onload=');
    expect(body).not.toMatch(/\son[a-z]+\s*=/i);
    expect(body).toContain('id="step-send-notes"');
    expect(body).toContain('tabindex="-1"');
    expect(body).not.toContain('step-card--returned');

    for (const prompt of TRY_OBSERVATION_PROMPTS) {
      expect(body).toContain(prompt.title.replaceAll('&', '&amp;'));
    }
    expect(body).not.toContain('1,200 ms');
    expect(body).not.toContain('Compressed WebP');
    expect(body).not.toContain('Save-Data');
    expect(body).not.toContain('browser memory');
  });

  it('renders TryFeedbackModal with 4 browser-RAM inputs, mailto/copy actions, and zero persistence or analytics', () => {
    const { body } = render(TryFeedbackModal, {
      props: {
        open: true,
        onclose: () => {},
      },
    });

    expect(body).toContain('Send notes to Kris');
    expect(body).toContain('age or grade');
    expect(body).toContain('Who invited you? (optional)');
    expect(body).toContain('Would you like the ~$35 thank-you?');
    expect(body).toContain('What did you notice, or what topic would help next?');
    for (const option of TRY_THANK_YOU_OPTIONS) {
      expect(body).toContain(option);
    }
    expect(body).toContain('Open in Email App');
    expect(body).toContain(`mailto:${TRY_CONTACT_EMAIL}?subject=`);
    expect(body).toContain('Copy Message');
    expect(body).toContain('Copy Email');
    expect(body).toContain('aria-live="polite"');
    expect(body).not.toContain('<form');

    expect(TRY_FEEDBACK_MODAL_SOURCE).not.toContain('localStorage');
    expect(TRY_FEEDBACK_MODAL_SOURCE).not.toContain('sessionStorage');
    expect(TRY_FEEDBACK_MODAL_SOURCE).not.toContain('document.cookie');
    expect(TRY_FEEDBACK_MODAL_SOURCE).not.toContain('fetch(');
    expect(TRY_FEEDBACK_MODAL_SOURCE).not.toContain('#lib/client/analytics');
    expect(TRY_FEEDBACK_MODAL_SOURCE).not.toContain('analytics.track');
    expect(TRY_FEEDBACK_MODAL_SOURCE).not.toContain('plausible');
    expect(TRY_PAGE_SOURCE).not.toContain('localStorage');
    expect(TRY_PAGE_SOURCE).not.toContain('sessionStorage');
    expect(TRY_PAGE_SOURCE).not.toContain('document.cookie');
    expect(TRY_PAGE_SOURCE).not.toContain('fetch(');
    expect(TRY_PAGE_SOURCE).not.toContain('#lib/client/analytics');
    expect(TRY_PAGE_SOURCE).not.toContain('analytics.track');
    expect(TRY_PAGE_SOURCE).not.toContain('plausible');
    expect(TRY_PAGE_SOURCE).toContain("params.get('returned') !== '1'");
    expect(TRY_PAGE_SOURCE).toContain('prefers-reduced-motion: reduce');
    expect(TRY_PAGE_SOURCE).toContain('focus({ preventScroll: true })');
    expect(TRY_PAGE_SOURCE).toContain('.step-card--returned');
  });

  it('defines desktop/mobile QR layout, fullscreen mobile modal, focus-visible, and single-page letter print rules', () => {
    expect(TRY_PAGE_SOURCE).toContain('.inline-link:focus-visible');
    expect(TRY_PAGE_SOURCE).toContain('grid-template-columns: minmax(0, 1fr) 228px;');
    expect(TRY_PAGE_SOURCE).toContain('@media (max-width: 720px)');
    expect(TRY_PAGE_SOURCE).toContain('.hero-qr');
    expect(TRY_PAGE_SOURCE).toContain('.mobile-qr-card');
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
    expect(TRY_PAGE_SOURCE).toContain('.no-print');

    expect(TRY_FEEDBACK_MODAL_SOURCE).toContain('@media (max-width: 640px)');
    expect(TRY_FEEDBACK_MODAL_SOURCE).toContain('max-width: 100% !important;');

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
