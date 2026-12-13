import { describe, expect, it } from 'vitest';
import type { PressAdReelId, PressTheme } from '#lib/domain/media/press-kit-plan.ts';
import type { PressChannelBannerId } from '#lib/domain/press/press-kit-data.ts';
import {
  escapeHtml,
  renderAdReelHtml,
  renderAdStaticHtml,
  renderBrandMarkSvg,
  renderBrowserFrameHtml,
  renderChannelBannerHtml,
  renderDeviceFrameHtml,
  renderFaviconSvg,
  renderOgCardHtml,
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

describe('press-kit HTML and SVG template policies', () => {
  it('renders canonical 36x36 viewBox brand mark, favicon, and wordmark SVGs in Light and Dark themes', () => {
    const lightMark = renderBrandMarkSvg('light');
    const darkMark = renderBrandMarkSvg('dark');
    const favicon = renderFaviconSvg();
    const lightWordmark = renderWordmarkSvg('light');
    const darkWordmark = renderWordmarkSvg('dark');

    for (const svg of [lightMark, darkMark, favicon]) {
      expect(svg).toContain('viewBox="0 0 36 36"');
      expect(svg).toContain(SPROUT_PATH_FRAGMENT);
      expect(svg).toContain('#7ecf58');
    }

    expect(lightMark).toContain('#faf9f6');
    expect(darkMark).toContain('#121210');

    for (const svg of [lightWordmark, darkWordmark]) {
      expect(svg).toContain('viewBox="0 0 600 150"');
      expect(svg).toContain(SPROUT_PATH_FRAGMENT);
      expect(svg).toContain('Study');
      expect(svg).toContain('Tree');
    }

    // Wordmark HTML rasterization lifts TM by pixel cap-height offset matching the vector SVG
    for (const theme of ['light', 'dark'] as const) {
      const wordmarkHtml = renderWordmarkHtml(theme);
      expect(wordmarkHtml).toContain('width: 1200px;');
      expect(wordmarkHtml).toContain('height: 300px;');
      expect(wordmarkHtml).toContain('font-size:33px;');
      expect(wordmarkHtml).toContain('top:-43px;');
      expect(wordmarkHtml).toContain('margin-left:6px;');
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

    for (const cardId of ['og-subitizing', 'og-press'] as const) {
      const html = renderOgCardHtml(cardId, 'light');
      expect(html).toContain('width: 1200px;');
      expect(html).toContain('height: 630px;');
      expect(html).toContain('padding:56px 64px;');
      expect(html).not.toMatch(/AGPLv3|CC BY-SA/i);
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
      }
    }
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
