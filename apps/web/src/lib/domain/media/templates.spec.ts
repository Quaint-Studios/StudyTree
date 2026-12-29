import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PressAdReelId, PressTheme } from '#lib/domain/media/press-kit-plan.ts';
import type { PressChannelBannerId, PressOgCardId } from '#lib/domain/press/press-kit-data.ts';
import {
  escapeHtml,
  renderAdReelHtml,
  renderAdStaticHtml,
  renderAppIconHtml,
  renderBrandMarkHtml,
  renderBrandMarkSvg,
  renderBrowserFrameHtml,
  renderChannelBannerHtml,
  renderDeviceFrameHtml,
  renderFaviconSvg,
  renderOgCardHtml,
  renderSocialAvatarHtml,
  renderWordmarkHtml,
  renderWordmarkSvg,
  type AdStaticVariant,
} from '../../../../scripts/lib/templates.ts';

const SPROUT_PATH_FRAGMENT =
  'M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z';

function extractBodyTextOutsideSvg(html: string): string {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch ? bodyMatch[1] : html;
  const withoutSvg = body.replace(/<svg\b[\s\S]*?<\/svg>/gi, '');
  return withoutSvg
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSvgIds(html: string): string[] {
  const ids: string[] = [];
  const pattern = /\bid="([^"]+)"/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(html)) !== null) {
    ids.push(match[1]);
  }
  return ids;
}

describe('press-kit HTML and SVG template policies', () => {
  it('renders borderless transparent brand mark and Outfit wordmark SVGs with zero baked rects', () => {
    const lightMark = renderBrandMarkSvg('light');
    const darkMark = renderBrandMarkSvg('dark');
    const lightWordmark = renderWordmarkSvg('light');
    const darkWordmark = renderWordmarkSvg('dark');

    for (const svg of [lightMark, darkMark]) {
      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.trimEnd().endsWith('</svg>')).toBe(true);
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('viewBox="0 0 36 36"');
      expect(svg).toContain('width="512" height="512"');
      expect(svg).toContain('fill="none"');
      expect(svg).toContain(SPROUT_PATH_FRAGMENT);
      expect(svg).toContain('stroke="#7ecf58"');
      expect(svg).toContain('fill="#7ecf58"');
      expect(svg).not.toContain('<rect');
      expect(svg).not.toContain('#faf9f6');
      expect(svg).not.toContain('#121210');
      expect(svg).not.toContain('#e6e3dc');
      expect(svg).not.toContain('#2e2c26');
    }

    for (const svg of [lightWordmark, darkWordmark]) {
      expect(svg.startsWith('<svg ')).toBe(true);
      expect(svg.trimEnd().endsWith('</svg>')).toBe(true);
      expect(svg).toContain('xmlns="http://www.w3.org/2000/svg"');
      expect(svg).toContain('viewBox="0 0 600 150"');
      expect(svg).toContain('width="1200" height="300"');
      expect(svg).toContain('fill="none"');
      expect(svg).toContain('transform="translate(88 39) scale(2)"');
      expect(svg).toContain('font-family="Outfit, Plus Jakarta Sans, system-ui, sans-serif"');
      expect(svg).toContain(SPROUT_PATH_FRAGMENT);
      expect(svg).toContain('Study');
      expect(svg).toContain('Tree');
      expect(svg).toContain('TM');
      expect(svg).not.toContain('<rect');
      expect(svg).not.toContain('#faf9f6');
      expect(svg).not.toContain('#121210');
    }

    expect(lightWordmark).toContain('fill="#1f1e1b"');
    expect(lightWordmark).toContain('fill="#757168"');
    expect(darkWordmark).toContain('fill="#f5f4f0"');
    expect(darkWordmark).toContain('fill="#918d84"');
  });

  it('renders transparent HTML canvases for brand mark and wordmark PNG rasterization', () => {
    for (const theme of ['light', 'dark'] as const) {
      const markHtml = renderBrandMarkHtml(theme);
      expect(markHtml).toContain('<!doctype html>');
      expect(markHtml.trimEnd().endsWith('</html>')).toBe(true);
      expect(markHtml).toContain('width: 512px;');
      expect(markHtml).toContain('height: 512px;');
      expect(markHtml).toContain('background: transparent;');
      expect(markHtml).toContain('background:transparent;');
      expect(markHtml).toContain(SPROUT_PATH_FRAGMENT);
      expect(markHtml).not.toContain('background: #faf9f6;');
      expect(markHtml).not.toContain('background: #121210;');
      expect(markHtml).not.toContain('<rect');

      const wordmarkHtml = renderWordmarkHtml(theme);
      expect(wordmarkHtml).toContain('<!doctype html>');
      expect(wordmarkHtml.trimEnd().endsWith('</html>')).toBe(true);
      expect(wordmarkHtml).toContain('width: 1200px;');
      expect(wordmarkHtml).toContain('height: 300px;');
      expect(wordmarkHtml).toContain('background: transparent;');
      expect(wordmarkHtml).toContain('background:transparent;');
      expect(wordmarkHtml).toContain("font-family:'Outfit',system-ui,sans-serif;");
      expect(wordmarkHtml).toContain('font-size:33px;');
      expect(wordmarkHtml).toContain('top:-43px;');
      expect(wordmarkHtml).toContain('margin-left:6px;');
      expect(wordmarkHtml).not.toContain('background: #faf9f6;');
      expect(wordmarkHtml).not.toContain('background: #121210;');
    }

    const customSizeMarkHtml = renderBrandMarkHtml('light', 256);
    expect(customSizeMarkHtml).toContain('width: 256px;');
    expect(customSizeMarkHtml).toContain('height: 256px;');
    expect(customSizeMarkHtml).toContain('width="256" height="256"');
  });

  it('keeps renderFaviconSvg aligned with static/favicon.svg and renders full-bleed app icons', () => {
    const staticFaviconSvg = readFileSync(
      new URL('../../../../static/favicon.svg', import.meta.url),
      'utf8',
    ).replace(/\r\n/g, '\n');
    const favicon = renderFaviconSvg();

    expect(favicon).toBe(staticFaviconSvg);
    expect(favicon).toContain('viewBox="0 0 36 36"');
    expect(favicon).toContain('<rect x="0" y="0" width="36" height="36" rx="9" fill="#7ecf58" />');
    expect(favicon).toContain('stroke="#0d2806"');
    expect(favicon).toContain('fill="#0d2806"');
    expect(favicon).not.toContain('#e6e3dc');
    expect(favicon).not.toContain('#faf9f6');

    for (const size of [180, 192, 512] as const) {
      const iconHtml = renderAppIconHtml(size);
      expect(iconHtml).toContain('<!doctype html>');
      expect(iconHtml.trimEnd().endsWith('</html>')).toBe(true);
      expect(iconHtml).toContain(`width: ${size}px;`);
      expect(iconHtml).toContain(`height: ${size}px;`);
      expect(iconHtml).toContain('background: #7ecf58;');
      expect(iconHtml).toContain('background:#7ecf58;');
      expect(iconHtml).toContain('<rect x="0" y="0" width="36" height="36" fill="#7ecf58" />');
      expect(iconHtml).toContain('transform="translate(4.5 4.5) scale(0.75)"');
      expect(iconHtml).toContain(SPROUT_PATH_FRAGMENT);
      expect(iconHtml).toContain('stroke="#0d2806"');
      expect(iconHtml).toContain('fill="#0d2806"');
      expect(iconHtml).not.toContain('rx=');
      expect(iconHtml).not.toContain('border:');
      expect(iconHtml).not.toContain('background: #faf9f6;');
      expect(iconHtml).not.toContain('background: #121210;');

      // Explicit dark theme argument stays unified on the brand green canvas
      const iconWithDarkArg = renderAppIconHtml(size, 'dark');
      expect(iconWithDarkArg).toContain('background: #7ecf58;');
      expect(iconWithDarkArg).toContain('stroke="#0d2806"');
    }

    for (const size of [400, 1024] as const) {
      const avatarHtml = renderSocialAvatarHtml(size, 'light');
      expect(avatarHtml).toContain(`width: ${size}px;`);
      expect(avatarHtml).toContain(`height: ${size}px;`);
      expect(avatarHtml).toContain(SPROUT_PATH_FRAGMENT);
      expect(avatarHtml).not.toContain('border:');
    }
  });

  it('uses Math, Science, and Reading on og-general and omits /learn strip on github-social', () => {
    const ogGeneral = renderOgCardHtml('og-general', 'light');
    expect(ogGeneral).toContain('width: 1200px;');
    expect(ogGeneral).toContain('height: 630px;');
    expect(ogGeneral).toContain('padding:56px 64px;');
    expect(ogGeneral).toContain('>Math<');
    expect(ogGeneral).toContain('>Science<');
    expect(ogGeneral).toContain('>Reading<');
    expect(ogGeneral).not.toContain('Subitizing');
    expect(ogGeneral).not.toMatch(/AGPLv3|CC BY-SA/i);

    const githubSocial = renderOgCardHtml('github-social', 'light');
    expect(githubSocial).toContain('width: 1280px;');
    expect(githubSocial).toContain('height: 640px;');
    expect(githubSocial).toContain('GNU AGPLv3');
    expect(githubSocial).toContain('CC BY-SA 4.0');
    expect(githubSocial).toContain('gh-light-tray');
    expect(githubSocial).toContain('gh-dark-tray');
    expect(githubSocial).not.toContain('/learn');

    const ogSubitizing = renderOgCardHtml('og-subitizing', 'light');
    expect(ogSubitizing).toContain('width: 1200px;');
    expect(ogSubitizing).toContain('height: 630px;');
    expect(ogSubitizing).toContain('padding:56px 64px;');
    expect(ogSubitizing).toContain('Stage 1 | Course 01');
    expect(ogSubitizing).not.toContain('Stage 1 | Lesson 1');
    expect(ogSubitizing).not.toMatch(/AGPLv3|CC BY-SA/i);

    for (const theme of ['light', 'dark'] as const) {
      const ogFractions = renderOgCardHtml('og-fractions', theme);
      expect(ogFractions).toContain('<!doctype html>');
      expect(ogFractions.trimEnd().endsWith('</html>')).toBe(true);
      expect(ogFractions).toContain('width: 1200px;');
      expect(ogFractions).toContain('height: 630px;');
      expect(ogFractions).toContain('padding:56px 64px;');
      expect(ogFractions).toContain('Stage 2 | Course 09');
      expect(ogFractions).toContain('Fractions: See why more cuts shrink each piece.');
      expect(ogFractions).toContain('studytree.org | Free | Open Source');
      expect(ogFractions).toContain('2 pieces of 1/8 = 1/4');
      expect(ogFractions).toContain(`id="og-frac-${theme}-leaf-grad"`);
      expect(ogFractions).toContain(`id="og-frac-${theme}-sky-grad"`);
      expect(ogFractions).toContain(`id="og-frac-${theme}-sky-hatch"`);
      expect(ogFractions).toContain(`url(#og-frac-${theme}-sky-hatch)`);
      expect(ogFractions).not.toMatch(/AGPLv3|CC BY-SA/i);
      expect(ogFractions).not.toContain('<script');

      const svgIds = extractSvgIds(ogFractions);
      expect(svgIds.length).toBeGreaterThanOrEqual(5);
      expect(new Set(svgIds).size).toBe(svgIds.length);
    }

    const ogFractionsLight = renderOgCardHtml('og-fractions', 'light');
    const ogFractionsDark = renderOgCardHtml('og-fractions', 'dark');
    expect(ogFractionsLight).toContain('#faf9f6');
    expect(ogFractionsLight).toContain('#d97706');
    expect(ogFractionsDark).toContain('#121210');
    expect(ogFractionsDark).toContain('#fbbf24');

    const allOgCardIds: readonly PressOgCardId[] = [
      'og-general',
      'github-social',
      'og-subitizing',
      'og-fractions',
      'og-press',
    ];
    for (const cardId of allOgCardIds) {
      const html = renderOgCardHtml(cardId, 'light');
      expect(html).toContain('padding:56px 64px;');
      const ids = extractSvgIds(html);
      expect(new Set(ids).size).toBe(ids.length);
      if (cardId !== 'github-social') {
        expect(html).toContain('width: 1200px;');
        expect(html).toContain('height: 630px;');
        expect(html).not.toMatch(/AGPLv3|CC BY-SA/i);
      }
    }
  });

  it('keeps Google Responsive Display static ads purely visual with zero baked-in text, buttons, or logos', () => {
    const googleVariants: readonly {
      readonly variant: AdStaticVariant;
      readonly width: number;
      readonly height: number;
    }[] = [
      { variant: 'ad-link-card-google', width: 1200, height: 628 },
      { variant: 'ad-square-google', width: 1200, height: 1200 },
    ];

    for (const { variant, width, height } of googleVariants) {
      for (const theme of ['light', 'dark'] as const) {
        const html = renderAdStaticHtml(variant, theme);
        expect(html).toContain(`width: ${width}px;`);
        expect(html).toContain(`height: ${height}px;`);
        expect(extractBodyTextOutsideSvg(html)).toBe('');
        expect(html).not.toContain('<button');
        expect(html).not.toContain('<h1');
        expect(html).not.toContain('StudyTree');
        expect(html).not.toContain(SPROUT_PATH_FRAGMENT);
        expect(html).not.toMatch(/AGPLv3|CC BY-SA/i);
      }
    }
  });

  it('enforces audience-aware license restraint across all consumer ads, reels, and channel banners', () => {
    const consumerAdVariants: readonly AdStaticVariant[] = [
      'ad-link-card-social',
      'ad-square-social',
      'ad-vertical-9x16',
      'ad-landscape-16x9',
    ];
    const adReels: readonly PressAdReelId[] = [
      'ad-reel-vertical-9x16',
      'ad-reel-square-1x1',
      'ad-reel-landscape-16x9',
    ];
    const banners: readonly {
      readonly id: PressChannelBannerId;
      readonly width: number;
      readonly height: number;
    }[] = [
      { id: 'banner-x', width: 1500, height: 500 },
      { id: 'banner-linkedin', width: 2256, height: 382 },
      { id: 'banner-youtube', width: 2560, height: 1440 },
      { id: 'banner-discord', width: 1920, height: 1080 },
      { id: 'banner-bluesky', width: 1500, height: 500 },
    ];
    const themes: readonly PressTheme[] = ['light', 'dark'];

    for (const variant of consumerAdVariants) {
      for (const theme of themes) {
        const html = renderAdStaticHtml(variant, theme);
        expect(html).not.toMatch(/AGPLv3|CC BY-SA/i);
      }
    }

    const verticalStatic = renderAdStaticHtml('ad-vertical-9x16', 'light');
    expect(verticalStatic).toContain('left:65px;top:288px;width:821px;height:960px;');

    for (const reelId of adReels) {
      for (const theme of themes) {
        const html = renderAdReelHtml(reelId, theme);
        expect(html).not.toMatch(/AGPLv3|CC BY-SA/i);
      }
    }

    const verticalReel = renderAdReelHtml('ad-reel-vertical-9x16', 'light');
    expect(verticalReel).toContain('left:65px;top:288px;width:821px;height:960px;');
    expect(verticalReel).toContain('body.reel-playing .beat-hook');
    expect(verticalReel).toContain('body.reel-playing .yt-b1');
    expect(verticalReel).toContain('.beat-hook,\n    .yt-b1 {\n      opacity: 1;');
    expect(verticalReel).toContain('.veil-overlay {\n      opacity: 0;');

    for (const { id, width, height } of banners) {
      for (const theme of themes) {
        const html = renderChannelBannerHtml(id, theme);
        expect(html).toContain(`width: ${width}px;`);
        expect(html).toContain(`height: ${height}px;`);
        expect(html).not.toMatch(/AGPLv3|CC BY-SA/i);
        expect(html).not.toContain('<script');
        const ids = extractSvgIds(html);
        expect(new Set(ids).size).toBe(ids.length);
      }
    }

    const blueskyLight = renderChannelBannerHtml('banner-bluesky', 'light');
    const blueskyDark = renderChannelBannerHtml('banner-bluesky', 'dark');
    for (const html of [blueskyLight, blueskyDark]) {
      expect(html).toContain('width: 1500px;');
      expect(html).toContain('height: 500px;');
      expect(html).toContain('padding:80px 250px 80px 280px;');
      expect(html).toContain('width="104" height="104"');
      expect(html).toContain(SPROUT_PATH_FRAGMENT);
      expect(html).toContain('Study</span><span style="color:#7ecf58;">Tree</span>');
      expect(html).toContain(
        'Structured, open-source learning from early basics to graduate depth.',
      );
      expect(html).toContain('Free forever | Zero ads | studytree.org');
    }
    expect(blueskyLight).toContain('background: #faf9f6;');
    expect(blueskyDark).toContain('background: #121210;');
  });

  it('escapes HTML metacharacters safely in browser and device framing wrappers', () => {
    expect(escapeHtml('<script>"test"&\'1\'</script>')).toBe(
      '&lt;script&gt;&quot;test&quot;&amp;&#39;1&#39;&lt;/script&gt;',
    );

    const browserHtml = renderBrowserFrameHtml(
      'data:image/png;base64,AAAA',
      'light',
      'https://studytree.org/<press>?a=1&b=2',
    );
    expect(browserHtml).toContain('https://studytree.org/&lt;press&gt;?a=1&amp;b=2');
    expect(browserHtml).not.toContain('<press>');

    const portraitHtml = renderDeviceFrameHtml('data:image/png;base64,AAAA', 'dark', 'portrait');
    const landscapeHtml = renderDeviceFrameHtml('data:image/png;base64,AAAA', 'light', 'landscape');
    expect(portraitHtml).toContain('width: 640px;');
    expect(portraitHtml).toContain('height: 1040px;');
    expect(portraitHtml).toContain('border-radius:56px;');
    expect(portraitHtml).toContain('border-radius:52px;');
    expect(portraitHtml).toContain('border-radius:41px;');
    expect(portraitHtml).toContain('>9:41<');
    expect(portraitHtml).toContain('width:96px;height:24px;');
    expect(portraitHtml).toContain('#2b4782');
    expect(portraitHtml).toContain('left:-3px;');
    expect(portraitHtml).toContain('flex:1;min-height:0;overflow:hidden;');

    expect(landscapeHtml).toContain('width: 1120px;');
    expect(landscapeHtml).toContain('height: 640px;');
    expect(landscapeHtml).toContain('border-radius:56px;');
    expect(landscapeHtml).toContain('border-radius:52px;');
    expect(landscapeHtml).toContain('border-radius:41px;');
    expect(landscapeHtml).toContain('width:24px;height:96px;');
    expect(landscapeHtml).toContain('#2b4782');
    expect(landscapeHtml).toContain('top:-3px;');
    expect(landscapeHtml).toContain('flex:1;min-width:0;overflow:hidden;');
  });
});
