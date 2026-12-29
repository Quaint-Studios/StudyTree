import type { PressAdReelId, PressTheme } from '#lib/domain/media/press-kit-plan.ts';
import type { PressChannelBannerId, PressOgCardId } from '#lib/domain/press/press-kit-data.ts';

export type AdStaticVariant =
  | 'ad-link-card-google'
  | 'ad-link-card-social'
  | 'ad-square-google'
  | 'ad-square-social'
  | 'ad-vertical-9x16'
  | 'ad-landscape-16x9';

export type DeviceOrientation = 'portrait' | 'landscape';

interface ThemePalette {
  readonly bg: string;
  readonly surface: string;
  readonly surfaceSubtle: string;
  readonly border: string;
  readonly borderSubtle: string;
  readonly text: string;
  readonly textSecondary: string;
  readonly textMuted: string;
  readonly brand: string;
  readonly brandSubtle: string;
  readonly brandSubtleBorder: string;
  readonly brandSubtleFg: string;
  readonly infoSubtle: string;
  readonly infoBorder: string;
  readonly infoFg: string;
  readonly studyBg: string;
  readonly studySurface: string;
  readonly studySubtle: string;
  readonly studyBorder: string;
  readonly studyDot: string;
  readonly studyText: string;
  readonly studyMuted: string;
  readonly trayBg: string;
  readonly trayBorder: string;
  readonly trayLip: string;
  readonly trayInner: string;
  readonly wellFill: string;
  readonly wellBorder: string;
  readonly wellRecess: string;
  readonly manipATop: string;
  readonly manipABot: string;
  readonly manipALip: string;
  readonly manipARim: string;
  readonly manipBTop: string;
  readonly manipBBot: string;
  readonly manipBLip: string;
  readonly manipBRim: string;
  readonly keyBg: string;
  readonly keyBorder: string;
  readonly keyLip: string;
  readonly keySheen: string;
  readonly veilBg: string;
}

const LIGHT_PALETTE: ThemePalette = {
  bg: '#faf9f6',
  surface: '#ffffff',
  surfaceSubtle: '#f3f1ec',
  border: '#e6e3dc',
  borderSubtle: '#efede8',
  text: '#1f1e1b',
  textSecondary: '#57544d',
  textMuted: '#757168',
  brand: '#7ecf58',
  brandSubtle: '#f0faed',
  brandSubtleBorder: '#cbe8c0',
  brandSubtleFg: '#1d500e',
  infoSubtle: '#eff6ff',
  infoBorder: '#bfdbfe',
  infoFg: '#1e40af',
  studyBg: '#ffffff',
  studySurface: '#ffffff',
  studySubtle: '#f5f6f8',
  studyBorder: '#e4e6eb',
  studyDot: 'rgba(23, 24, 28, 0.08)',
  studyText: '#17181c',
  studyMuted: '#6f7380',
  trayBg: '#f3ede0',
  trayBorder: '#dad0bc',
  trayLip: '#c6b89e',
  trayInner: 'rgba(255, 255, 255, 0.85)',
  wellFill: '#fffdf9',
  wellBorder: '#d4c9b2',
  wellRecess: 'rgba(84, 65, 32, 0.14)',
  manipATop: '#76d947',
  manipABot: '#56b828',
  manipALip: '#3d8f18',
  manipARim: '#469e1e',
  manipBTop: '#38c2ff',
  manipBBot: '#1ba3ec',
  manipBLip: '#0e78b8',
  manipBRim: '#148acf',
  keyBg: '#ffffff',
  keyBorder: '#cfd6e2',
  keyLip: '#e2e7f0',
  keySheen: 'rgba(255, 255, 255, 0.96)',
  veilBg: 'rgba(245, 246, 248, 0.9)',
};

const DARK_PALETTE: ThemePalette = {
  bg: '#121210',
  surface: '#1b1a17',
  surfaceSubtle: '#181815',
  border: '#2e2c26',
  borderSubtle: '#22211c',
  text: '#f5f4f0',
  textSecondary: '#aba79e',
  textMuted: '#918d84',
  brand: '#7ecf58',
  brandSubtle: '#182617',
  brandSubtleBorder: '#284525',
  brandSubtleFg: '#8ede68',
  infoSubtle: '#141e2e',
  infoBorder: '#274066',
  infoFg: '#bfdbfe',
  studyBg: '#0f1115',
  studySurface: '#16181d',
  studySubtle: '#14171d',
  studyBorder: '#262933',
  studyDot: 'rgba(244, 244, 246, 0.08)',
  studyText: '#f4f4f6',
  studyMuted: '#8b8f9c',
  trayBg: '#222733',
  trayBorder: '#374054',
  trayLip: '#11141c',
  trayInner: 'rgba(255, 255, 255, 0.08)',
  wellFill: '#181c26',
  wellBorder: '#2f3749',
  wellRecess: 'rgba(0, 0, 0, 0.52)',
  manipATop: '#8fe864',
  manipABot: '#6bc93f',
  manipALip: '#3c851c',
  manipARim: '#55ad2e',
  manipBTop: '#64d2ff',
  manipBBot: '#34b4f5',
  manipBLip: '#1572a8',
  manipBRim: '#2494d4',
  keyBg: '#1e222b',
  keyBorder: '#434c61',
  keyLip: '#3d4659',
  keySheen: 'rgba(255, 255, 255, 0.08)',
  veilBg: 'rgba(21, 24, 32, 0.94)',
};

const FONT_LINKS = `
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap"
      rel="stylesheet"
    />`;

function getPalette(theme: PressTheme): ThemePalette {
  return theme === 'dark' ? DARK_PALETTE : LIGHT_PALETTE;
}

export function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inlineTreeMarkSvg(sizePx: number, color = '#7ecf58'): string {
  return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="18" cy="7" r="2.5" fill="${color}" />
  </svg>`;
}

function lucidePiSvg(sizePx: number): string {
  return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <line x1="9" x2="9" y1="4" y2="20" />
    <path d="M4 7c0-1.7 1.3-3 3-3h13" />
    <path d="M18 20c-1.7 0-3-1.3-3-3V4" />
  </svg>`;
}

function lucideFlaskConicalSvg(sizePx: number): string {
  return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2" />
    <path d="M6.453 15h11.094" />
    <path d="M8.5 2h7" />
  </svg>`;
}

function lucideBookOpenSvg(sizePx: number): string {
  return `<svg width="${sizePx}" height="${sizePx}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M12 5v16" />
    <path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z" />
  </svg>`;
}

function renderFiveFrameSvg(options: {
  readonly idPrefix: string;
  readonly theme: PressTheme;
  readonly widthPx?: number;
  readonly showBars?: boolean;
  readonly showTokens?: boolean;
}): string {
  const palette = getPalette(options.theme);
  const showBars = options.showBars ?? true;
  const showTokens = options.showTokens ?? true;
  const groups: readonly ('A' | 'B')[] = ['A', 'A', 'A', 'B', 'B'];
  const cellX0 = 21;
  const cellY0 = 22;
  const cellSize = 50;
  const cellGap = 7;
  const tokenSize = 30;
  const widthAttr = options.widthPx ? `width="${options.widthPx}"` : 'width="100%"';

  const clipDefs = groups
    .map((_, idx) => {
      const wx = cellX0 + idx * (cellSize + cellGap);
      return `<clipPath id="${options.idPrefix}-well-${idx}"><rect x="${wx + 0.5}" y="${cellY0 + 0.5}" width="${cellSize - 1}" height="${cellSize - 1}" rx="14" /></clipPath>`;
    })
    .join('');

  const wells = groups
    .map((_, idx) => {
      const wx = cellX0 + idx * (cellSize + cellGap);
      return `<g>
        <rect x="${wx + 0.5}" y="${cellY0 + 0.5}" width="${cellSize - 1}" height="${cellSize - 1}" rx="14" fill="${palette.wellFill}" />
        <g clip-path="url(#${options.idPrefix}-well-${idx})">
          <rect x="${wx - 0.5}" y="${cellY0 + 2.4}" width="${cellSize + 1}" height="${cellSize + 1}" rx="14" fill="none" stroke="${palette.wellRecess}" stroke-width="4" />
        </g>
        <rect x="${wx + 0.5}" y="${cellY0 + 0.5}" width="${cellSize - 1}" height="${cellSize - 1}" rx="14" fill="none" stroke="${palette.wellBorder}" stroke-width="1.25" />
      </g>`;
    })
    .join('');

  const tokens = showTokens
    ? groups
        .map((group, idx) => {
          const wx = cellX0 + idx * (cellSize + cellGap);
          const cx = wx + cellSize / 2;
          const cy = cellY0 + cellSize / 2 - 1;
          const isB = group === 'B';
          const lip = isB ? palette.manipBLip : palette.manipALip;
          const top = isB ? palette.manipBTop : palette.manipATop;
          const rim = isB ? palette.manipBRim : palette.manipARim;
          const dualCue = isB
            ? `<path d="M ${cx - 6} ${cy + 2.5} Q ${cx} ${cy + 8.5} ${cx + 6} ${cy + 2.5}" fill="none" stroke="rgba(255, 255, 255, 0.92)" stroke-width="2.2" stroke-linecap="round" />`
            : '';
          return `<g>
            <rect x="${cx - tokenSize / 2}" y="${cy - tokenSize / 2 + 3.4}" width="${tokenSize}" height="${tokenSize}" rx="11" fill="${lip}" />
            <rect x="${cx - tokenSize / 2}" y="${cy - tokenSize / 2}" width="${tokenSize}" height="${tokenSize}" rx="11" fill="${top}" stroke="${rim}" stroke-width="1.3" />
            <ellipse cx="${cx - 3}" cy="${cy - 7}" rx="6.2" ry="2.2" fill="rgba(255, 255, 255, 0.44)" transform="rotate(-12 ${cx - 3} ${cy - 7})" />
            ${dualCue}
          </g>`;
        })
        .join('')
    : '';

  const bars = showBars
    ? `<rect x="21" y="88" width="164" height="4" rx="2" fill="${palette.manipABot}" />
       <rect x="192" y="88" width="107" height="4" rx="2" fill="${palette.manipBBot}" />`
    : '';

  return `<svg ${widthAttr} viewBox="0 0 320 104" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Five-frame showing 3 green and 2 blue tokens">
    <defs>
      <clipPath id="${options.idPrefix}-tray"><rect x="12" y="12" width="296" height="70" rx="20" /></clipPath>
      ${clipDefs}
    </defs>
    <rect x="12" y="15.5" width="296" height="70" rx="20" fill="${palette.trayLip}" />
    <rect x="12" y="12" width="296" height="70" rx="20" fill="${palette.trayBg}" />
    <g clip-path="url(#${options.idPrefix}-tray)">
      <rect x="12" y="13.5" width="296" height="70" rx="20" fill="none" stroke="${palette.trayInner}" stroke-width="2" />
    </g>
    <rect x="12" y="12" width="296" height="70" rx="20" fill="none" stroke="${palette.trayBorder}" stroke-width="1.35" />
    ${wells}
    ${tokens}
    ${bars}
  </svg>`;
}

function renderFractionsBarProofSvg(options: {
  readonly idPrefix: string;
  readonly theme: PressTheme;
}): string {
  const palette = getPalette(options.theme);
  const isDark = options.theme === 'dark';
  const hatchStroke = isDark ? 'rgba(8, 38, 64, 0.38)' : 'rgba(10, 68, 110, 0.3)';
  const cutLine = isDark ? 'rgba(244, 244, 246, 0.24)' : 'rgba(23, 24, 28, 0.3)';
  const cutLineLeaf = isDark ? 'rgba(13, 40, 6, 0.44)' : 'rgba(13, 40, 6, 0.38)';
  const cutLineSky = isDark ? 'rgba(8, 38, 64, 0.46)' : 'rgba(10, 56, 92, 0.42)';
  const alignStroke = isDark ? '#fbbf24' : '#d97706';

  const barX = 8;
  const barW = 340;
  const barH = 56;
  const row1Y = 58;
  const row2Y = 136;
  const quarterW = barW / 4;
  const eighthW = barW / 8;
  const alignX = barX + quarterW;
  const badgeX = 360;
  const badgeW = 72;

  const quarterSeams = [1, 2, 3]
    .map((idx) => {
      const x = barX + idx * quarterW;
      const stroke = idx === 1 ? cutLineLeaf : cutLine;
      return `<line x1="${x}" y1="${row1Y}" x2="${x}" y2="${row1Y + barH}" stroke="${stroke}" stroke-width="2" />`;
    })
    .join('');

  const eighthSeams = [1, 2, 3, 4, 5, 6, 7]
    .map((idx) => {
      const x = barX + idx * eighthW;
      const stroke = idx <= 2 ? cutLineSky : cutLine;
      return `<line x1="${x}" y1="${row2Y}" x2="${x}" y2="${row2Y + barH}" stroke="${stroke}" stroke-width="2" />`;
    })
    .join('');

  return `<svg width="100%" viewBox="0 0 440 218" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Aligned fraction bars comparing 1/4 in green above two 1/8 pieces in hatched sky blue">
    <defs>
      <linearGradient id="${options.idPrefix}-leaf-grad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${palette.manipATop}" />
        <stop offset="100%" stop-color="${palette.manipABot}" />
      </linearGradient>
      <linearGradient id="${options.idPrefix}-sky-grad" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${palette.manipBTop}" />
        <stop offset="100%" stop-color="${palette.manipBBot}" />
      </linearGradient>
      <pattern id="${options.idPrefix}-sky-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="10" stroke="${hatchStroke}" stroke-width="3" />
      </pattern>
      <clipPath id="${options.idPrefix}-bar-top">
        <rect x="${barX}" y="${row1Y}" width="${barW}" height="${barH}" rx="12" />
      </clipPath>
      <clipPath id="${options.idPrefix}-bar-bot">
        <rect x="${barX}" y="${row2Y}" width="${barW}" height="${barH}" rx="12" />
      </clipPath>
    </defs>

    <rect x="${barX}" y="4" width="214" height="32" rx="16" fill="${palette.brandSubtle}" stroke="${palette.brandSubtleBorder}" stroke-width="1.5" />
    <text x="${barX + 107}" y="25" text-anchor="middle" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="14" font-weight="700" fill="${palette.brandSubtleFg}">2 pieces of 1/8 = 1/4</text>

    <rect x="${barX}" y="${row1Y}" width="${barW}" height="${barH}" rx="12" fill="${palette.studySurface}" />
    <g clip-path="url(#${options.idPrefix}-bar-top)">
      <rect x="${barX}" y="${row1Y}" width="${quarterW}" height="${barH}" fill="url(#${options.idPrefix}-leaf-grad)" />
      <rect x="${barX}" y="${row1Y}" width="${quarterW}" height="2" fill="rgba(255, 255, 255, 0.38)" />
      <rect x="${barX}" y="${row1Y + barH - 4}" width="${quarterW}" height="4" fill="${palette.manipALip}" />
      ${quarterSeams}
    </g>
    <rect x="${barX}" y="${row1Y}" width="${barW}" height="${barH}" rx="12" fill="none" stroke="${palette.studyBorder}" stroke-width="1.5" />

    <rect x="${badgeX}" y="${row1Y}" width="${badgeW}" height="${barH}" rx="12" fill="${palette.brandSubtle}" stroke="${palette.manipARim}" stroke-width="1.5" />
    <text x="${badgeX + badgeW / 2}" y="${row1Y + 21}" text-anchor="middle" font-family="'Outfit', system-ui, sans-serif" font-size="17" font-weight="700" fill="${palette.brandSubtleFg}">1</text>
    <line x1="${badgeX + 26}" y1="${row1Y + 28}" x2="${badgeX + 46}" y2="${row1Y + 28}" stroke="${palette.brandSubtleFg}" stroke-width="2" stroke-linecap="round" />
    <text x="${badgeX + badgeW / 2}" y="${row1Y + 46}" text-anchor="middle" font-family="'Outfit', system-ui, sans-serif" font-size="17" font-weight="700" fill="${palette.brandSubtleFg}">4</text>

    <rect x="${barX}" y="${row2Y}" width="${barW}" height="${barH}" rx="12" fill="${palette.studySurface}" />
    <g clip-path="url(#${options.idPrefix}-bar-bot)">
      <rect x="${barX}" y="${row2Y}" width="${eighthW}" height="${barH}" fill="url(#${options.idPrefix}-sky-grad)" />
      <rect x="${barX}" y="${row2Y}" width="${eighthW}" height="${barH}" fill="url(#${options.idPrefix}-sky-hatch)" />
      <rect x="${barX}" y="${row2Y}" width="${eighthW}" height="2" fill="rgba(255, 255, 255, 0.36)" />
      <rect x="${barX}" y="${row2Y + barH - 4}" width="${eighthW}" height="4" fill="${palette.manipBLip}" />

      <rect x="${barX + eighthW}" y="${row2Y}" width="${eighthW}" height="${barH}" fill="url(#${options.idPrefix}-sky-grad)" opacity="0.84" />
      <rect x="${barX + eighthW}" y="${row2Y}" width="${eighthW}" height="${barH}" fill="url(#${options.idPrefix}-sky-hatch)" />
      <rect x="${barX + eighthW + 1}" y="${row2Y + 1}" width="${eighthW - 2}" height="${barH - 2}" rx="4" fill="none" stroke="${palette.manipBLip}" stroke-width="2" stroke-dasharray="5 3" />
      ${eighthSeams}
    </g>
    <rect x="${barX}" y="${row2Y}" width="${barW}" height="${barH}" rx="12" fill="none" stroke="${palette.studyBorder}" stroke-width="1.5" />

    <rect x="${badgeX}" y="${row2Y}" width="${badgeW}" height="${barH}" rx="12" fill="${palette.infoSubtle}" stroke="${palette.manipBRim}" stroke-width="1.5" />
    <text x="${badgeX + badgeW / 2}" y="${row2Y + 21}" text-anchor="middle" font-family="'Outfit', system-ui, sans-serif" font-size="17" font-weight="700" fill="${palette.infoFg}">1</text>
    <line x1="${badgeX + 26}" y1="${row2Y + 28}" x2="${badgeX + 46}" y2="${row2Y + 28}" stroke="${palette.infoFg}" stroke-width="2" stroke-linecap="round" />
    <text x="${badgeX + badgeW / 2}" y="${row2Y + 46}" text-anchor="middle" font-family="'Outfit', system-ui, sans-serif" font-size="17" font-weight="700" fill="${palette.infoFg}">8</text>

    <line x1="${alignX}" y1="44" x2="${alignX}" y2="202" stroke="${alignStroke}" stroke-width="2.5" stroke-dasharray="5 4" stroke-linecap="round" />
    <circle cx="${alignX}" cy="44" r="3.5" fill="${alignStroke}" />

    <text x="${barX}" y="213" text-anchor="start" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13" font-weight="600" fill="${palette.studyMuted}">0</text>
    <text x="${barX + barW}" y="213" text-anchor="end" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13" font-weight="600" fill="${palette.studyMuted}">1</text>
  </svg>`;
}

function renderBrandLockupHtml(
  theme: PressTheme,
  iconPx: number,
  fontPx: number,
  showTm = true,
): string {
  const palette = getPalette(theme);
  const tmSize = Math.max(10, Math.round(fontPx * 0.36));
  const tmLift = Math.round(fontPx * 0.47);
  const tmGap = Math.max(2, Math.round(fontPx * 0.06));
  const tmHtml = showTm
    ? `<span style="font-size:${tmSize}px;font-weight:600;line-height:1;color:${palette.textMuted};margin-left:${tmGap}px;position:relative;top:-${tmLift}px;">TM</span>`
    : '';
  return `<span style="display:inline-flex;align-items:center;gap:${Math.max(8, Math.round(iconPx * 0.34))}px;font-family:'Outfit',system-ui,sans-serif;font-size:${fontPx}px;line-height:1;letter-spacing:-0.025em;color:${palette.text};">
    ${inlineTreeMarkSvg(iconPx)}
    <span style="display:inline-flex;align-items:baseline;">
      <span style="font-weight:500;">Study</span><span style="font-weight:700;color:#7ecf58;">Tree</span>${tmHtml}
    </span>
  </span>`;
}

function renderKeypadStripHtml(theme: PressTheme, activeKey = 5, keySizePx = 46): string {
  const palette = getPalette(theme);
  const keys = [1, 2, 3, 4, 5]
    .map((num) => {
      const isHit = num === activeKey;
      const bg = isHit ? '#7ecf58' : palette.keyBg;
      const fg = isHit ? '#0d2806' : palette.studyText;
      const border = isHit ? '#4d962e' : palette.keyBorder;
      const lip = isHit ? '#55a333' : palette.keyLip;
      const sheen = isHit ? 'rgba(255, 255, 255, 0.28)' : palette.keySheen;
      return `<span style="display:inline-flex;align-items:center;justify-content:center;width:${keySizePx}px;height:${keySizePx}px;border-radius:12px;background:${bg};color:${fg};border:1px solid ${border};box-shadow:inset 0 1px 0 ${sheen},inset 0 -3px 0 ${lip};font-family:'Outfit',system-ui,sans-serif;font-size:${Math.round(keySizePx * 0.44)}px;font-weight:700;">${num}</span>`;
    })
    .join('');
  return `<div style="display:inline-flex;align-items:center;gap:10px;">${keys}</div>`;
}

function wrapHtmlDocument(options: {
  readonly width: number;
  readonly height: number;
  readonly theme: PressTheme;
  readonly background?: string;
  readonly bodyStyle?: string;
  readonly extraCss?: string;
  readonly body: string;
}): string {
  const palette = getPalette(options.theme);
  const canvasBackground = options.background ?? palette.bg;
  return `<!doctype html>
<html lang="en" data-theme="${options.theme}">
  <head>
    <meta charset="utf-8" />${FONT_LINKS}
    <style>
      *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: ${options.width}px;
        height: ${options.height}px;
        overflow: hidden;
        background: ${canvasBackground};
        color: ${palette.text};
        font-family: 'Plus Jakarta Sans', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
        -webkit-font-smoothing: antialiased;
      }
      ${options.extraCss ?? ''}
    </style>
  </head>
  <body${options.bodyStyle ? ` style="${options.bodyStyle}"` : ''}>
    ${options.body}
  </body>
</html>`;
}

/**
 * Renders the borderless transparent vector StudyTree sprout mark SVG using
 * the canonical 36x36 viewBox.
 */
export function renderBrandMarkSvg(theme: PressTheme = 'light'): string {
  const palette = getPalette(theme);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="512" height="512" fill="none">
  <path d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z" stroke="${palette.brand}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
  <circle cx="18" cy="7" r="2.5" fill="${palette.brand}" />
</svg>
`;
}

/**
 * Renders the borderless transparent horizontal StudyTree wordmark lockup SVG
 * (4:1 aspect) in Outfit with dark ink for light surfaces or light ink for
 * dark surfaces.
 */
export function renderWordmarkSvg(theme: PressTheme): string {
  const palette = getPalette(theme);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 150" width="1200" height="300" fill="none">
  <g transform="translate(88 39) scale(2)">
    <path d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z" stroke="${palette.brand}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
    <circle cx="18" cy="7" r="2.5" fill="${palette.brand}" />
  </g>
  <text x="182" y="96" font-family="Outfit, Plus Jakarta Sans, system-ui, sans-serif" font-size="60" letter-spacing="-1.5">
    <tspan font-weight="500" fill="${palette.text}">Study</tspan><tspan font-weight="700" fill="${palette.brand}">Tree</tspan><tspan font-size="22" font-weight="600" dy="-28" dx="4" fill="${palette.textMuted}">TM</tspan>
  </text>
</svg>
`;
}

/**
 * Renders the canonical rounded brand-green favicon SVG for StudyTree using
 * the 36x36 viewBox.
 */
export function renderFaviconSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="64" height="64" fill="none">
  <rect x="0" y="0" width="36" height="36" rx="9" fill="#7ecf58" />
  <g transform="translate(3.6 3.6) scale(0.8)">
    <path
      d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z"
      stroke="#0d2806"
      stroke-width="3.3"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle cx="18" cy="7" r="2.6" fill="#0d2806" />
  </g>
</svg>
`;
}

/**
 * Wraps a captured desktop or tablet screenshot inside a clean editorial browser
 * window frame displaying the target URL label.
 */
export function renderBrowserFrameHtml(
  dataUri: string,
  theme: PressTheme,
  urlLabel: string,
  canvasWidth = 1600,
  canvasHeight = 1040,
): string {
  const palette = getPalette(theme);
  const chromeBg = theme === 'dark' ? '#1b1a17' : '#f3f1ec';
  const dotStroke = theme === 'dark' ? '#3a3830' : '#d8d3c8';
  const shadow =
    theme === 'dark'
      ? '0 28px 72px rgba(0, 0, 0, 0.56), 0 4px 16px rgba(0, 0, 0, 0.32)'
      : '0 24px 64px rgba(28, 27, 24, 0.14), 0 4px 14px rgba(28, 27, 24, 0.06)';

  const body = `
    <div style="width:100%;height:100%;padding:56px 72px;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 86% 12%, ${theme === 'dark' ? 'rgba(126, 207, 88, 0.08)' : 'rgba(126, 207, 88, 0.12)'}, transparent 48%), ${palette.bg};">
      <div style="width:100%;height:100%;border-radius:18px;overflow:hidden;border:1px solid ${palette.border};background:${palette.surface};box-shadow:${shadow};display:flex;flex-direction:column;">
        <div style="height:46px;flex-shrink:0;padding:0 18px;background:${chromeBg};border-bottom:1px solid ${palette.border};display:grid;grid-template-columns:72px 1fr 72px;align-items:center;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span style="width:12px;height:12px;border-radius:999px;background:${palette.surface};border:1px solid ${dotStroke};"></span>
            <span style="width:12px;height:12px;border-radius:999px;background:${palette.surface};border:1px solid ${dotStroke};"></span>
            <span style="width:12px;height:12px;border-radius:999px;background:${palette.surface};border:1px solid ${dotStroke};"></span>
          </div>
          <div style="justify-self:center;padding:5px 18px;border-radius:999px;background:${palette.surface};border:1px solid ${palette.border};font-family:'JetBrains Mono',ui-monospace,monospace;font-size:12.5px;font-weight:500;color:${palette.textSecondary};max-width:520px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
            ${escapeHtml(urlLabel)}
          </div>
          <div></div>
        </div>
        <div style="flex:1;min-height:0;overflow:hidden;background:${palette.surface};">
          <img src="${escapeHtml(dataUri)}" alt="StudyTree browser capture" style="display:block;width:100%;height:100%;object-fit:cover;object-position:top center;" />
        </div>
      </div>
    </div>`;

  return wrapHtmlDocument({ width: canvasWidth, height: canvasHeight, theme, body });
}

/**
 * Wraps a captured mobile screenshot inside a minimalist matte-titanium
 * smartphone frame with concentric corner radii, low-profile hardware buttons,
 * and theme-matched non-overlapping Dynamic Island status chrome.
 */
export function renderDeviceFrameHtml(
  dataUri: string,
  theme: PressTheme,
  orientation: DeviceOrientation,
): string {
  const palette = getPalette(theme);
  const isPortrait = orientation === 'portrait';
  const canvasWidth = isPortrait ? 640 : 1120;
  const canvasHeight = isPortrait ? 1040 : 640;
  const shellWidth = isPortrait ? 420 : 910;
  const shellHeight = isPortrait ? 930 : 434;
  const railGradient =
    theme === 'dark'
      ? 'linear-gradient(145deg, #5c5e63 0%, #34353a 28%, #212226 56%, #45474d 84%, #2b2c30 100%)'
      : 'linear-gradient(145deg, #74726d 0%, #464542 28%, #2d2c2a 56%, #5d5b57 84%, #383734 100%)';
  const buttonFill =
    theme === 'dark'
      ? 'linear-gradient(180deg, #56585e 0%, #2f3035 100%)'
      : 'linear-gradient(180deg, #686661 0%, #3c3b38 100%)';
  const buttonFillHoriz =
    theme === 'dark'
      ? 'linear-gradient(90deg, #56585e 0%, #2f3035 100%)'
      : 'linear-gradient(90deg, #686661 0%, #3c3b38 100%)';
  const shellShadow =
    theme === 'dark'
      ? 'inset 0 1px 1px rgba(255, 255, 255, 0.28), inset 0 -1px 1px rgba(0, 0, 0, 0.5), 0 36px 84px rgba(0, 0, 0, 0.66), 0 12px 26px rgba(0, 0, 0, 0.44), 0 2px 6px rgba(0, 0, 0, 0.34)'
      : 'inset 0 1px 1px rgba(255, 255, 255, 0.28), inset 0 -1px 1px rgba(0, 0, 0, 0.5), 0 32px 72px rgba(24, 23, 20, 0.2), 0 10px 22px rgba(24, 23, 20, 0.11), 0 2px 5px rgba(24, 23, 20, 0.08)';
  const indicatorBg = theme === 'dark' ? 'rgba(245, 244, 240, 0.34)' : 'rgba(31, 30, 27, 0.28)';
  const antennaTick = 'rgba(255, 255, 255, 0.16)';
  const opticalLens =
    '<span style="width:9px;height:9px;border-radius:999px;background:radial-gradient(circle at 35% 35%, #2b4782 0%, #101a30 58%, #05070c 100%);box-shadow:inset 0 0 0 1px rgba(132, 168, 255, 0.22);"></span>';

  const sideButtons = isPortrait
    ? `
        <span style="position:absolute;left:-3px;top:148px;width:3px;height:28px;border-radius:2px 0 0 2px;background:${buttonFill};box-shadow:inset 1px 0 0 rgba(255,255,255,0.22);"></span>
        <span style="position:absolute;left:-3px;top:196px;width:3px;height:54px;border-radius:2px 0 0 2px;background:${buttonFill};box-shadow:inset 1px 0 0 rgba(255,255,255,0.22);"></span>
        <span style="position:absolute;left:-3px;top:262px;width:3px;height:54px;border-radius:2px 0 0 2px;background:${buttonFill};box-shadow:inset 1px 0 0 rgba(255,255,255,0.22);"></span>
        <span style="position:absolute;right:-3px;top:216px;width:3px;height:78px;border-radius:0 2px 2px 0;background:${buttonFill};box-shadow:inset -1px 0 0 rgba(255,255,255,0.18);"></span>
        <span style="position:absolute;left:0;top:74px;width:4px;height:2px;background:${antennaTick};"></span>
        <span style="position:absolute;right:0;top:74px;width:4px;height:2px;background:${antennaTick};"></span>
        <span style="position:absolute;left:0;bottom:74px;width:4px;height:2px;background:${antennaTick};"></span>
        <span style="position:absolute;right:0;bottom:74px;width:4px;height:2px;background:${antennaTick};"></span>`
    : `
        <span style="position:absolute;top:-3px;left:148px;height:3px;width:28px;border-radius:2px 2px 0 0;background:${buttonFillHoriz};box-shadow:inset 0 1px 0 rgba(255,255,255,0.22);"></span>
        <span style="position:absolute;top:-3px;left:196px;height:3px;width:54px;border-radius:2px 2px 0 0;background:${buttonFillHoriz};box-shadow:inset 0 1px 0 rgba(255,255,255,0.22);"></span>
        <span style="position:absolute;top:-3px;left:262px;height:3px;width:54px;border-radius:2px 2px 0 0;background:${buttonFillHoriz};box-shadow:inset 0 1px 0 rgba(255,255,255,0.22);"></span>
        <span style="position:absolute;bottom:-3px;left:216px;height:3px;width:78px;border-radius:0 0 2px 2px;background:${buttonFillHoriz};box-shadow:inset 0 -1px 0 rgba(255,255,255,0.18);"></span>
        <span style="position:absolute;top:0;left:74px;height:4px;width:2px;background:${antennaTick};"></span>
        <span style="position:absolute;bottom:0;left:74px;height:4px;width:2px;background:${antennaTick};"></span>
        <span style="position:absolute;top:0;right:74px;height:4px;width:2px;background:${antennaTick};"></span>
        <span style="position:absolute;bottom:0;right:74px;height:4px;width:2px;background:${antennaTick};"></span>`;

  const statusIcons = `<span style="display:inline-flex;align-items:center;gap:5px;color:${palette.text};">
    <svg width="14" height="10" viewBox="0 0 14 10" fill="currentColor" aria-hidden="true">
      <rect x="0" y="6.5" width="2.4" height="3.5" rx="0.8" />
      <rect x="3.8" y="4.5" width="2.4" height="5.5" rx="0.8" />
      <rect x="7.6" y="2.2" width="2.4" height="7.8" rx="0.8" />
      <rect x="11.4" y="0" width="2.4" height="10" rx="0.8" />
    </svg>
    <svg width="13" height="10" viewBox="0 0 14 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
      <path d="M1.2 3.2C4.4 0.4 9.6 0.4 12.8 3.2" />
      <path d="M3.6 5.6C5.6 3.9 8.4 3.9 10.4 5.6" />
      <circle cx="7" cy="8.4" r="1.1" fill="currentColor" stroke="none" />
    </svg>
    <svg width="20" height="10" viewBox="0 0 22 10" fill="none" aria-hidden="true">
      <rect x="0.75" y="0.75" width="18" height="8.5" rx="2.4" stroke="currentColor" stroke-width="1.3" opacity="0.55" />
      <rect x="2.4" y="2.4" width="14.7" height="5.2" rx="1.2" fill="currentColor" />
      <rect x="20" y="3.2" width="1.5" height="3.6" rx="0.7" fill="currentColor" opacity="0.55" />
    </svg>
  </span>`;

  const screenInnerHtml = isPortrait
    ? `
      <div style="height:38px;flex-shrink:0;padding:0 22px;background:${palette.bg};display:grid;grid-template-columns:1fr auto 1fr;align-items:center;">
        <span style="font-family:'Outfit',system-ui,sans-serif;font-size:13px;font-weight:600;letter-spacing:-0.01em;color:${palette.text};">9:41</span>
        <div style="width:96px;height:24px;border-radius:999px;background:#050507;border:1px solid rgba(255, 255, 255, 0.09);display:flex;align-items:center;justify-content:flex-end;padding-right:8px;">
          ${opticalLens}
        </div>
        <div style="justify-self:end;display:flex;align-items:center;">${statusIcons}</div>
      </div>
      <div style="flex:1;min-height:0;overflow:hidden;background:${palette.bg};">
        <img src="${escapeHtml(dataUri)}" alt="StudyTree mobile capture" style="display:block;width:100%;height:100%;object-fit:cover;object-position:top center;" />
      </div>
      <div style="height:18px;flex-shrink:0;background:${palette.bg};display:flex;align-items:center;justify-content:center;">
        <span style="width:116px;height:4.5px;border-radius:999px;background:${indicatorBg};"></span>
      </div>`
    : `
      <div style="flex:1;min-height:0;display:flex;flex-direction:row;background:${palette.bg};">
        <div style="width:36px;flex-shrink:0;background:${palette.bg};display:flex;align-items:center;justify-content:center;">
          <div style="width:24px;height:96px;border-radius:999px;background:#050507;border:1px solid rgba(255, 255, 255, 0.09);display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:8px;">
            ${opticalLens}
          </div>
        </div>
        <div style="flex:1;min-width:0;overflow:hidden;background:${palette.bg};">
          <img src="${escapeHtml(dataUri)}" alt="StudyTree mobile capture" style="display:block;width:100%;height:100%;object-fit:cover;object-position:top center;" />
        </div>
      </div>
      <div style="height:14px;flex-shrink:0;background:${palette.bg};display:flex;align-items:center;justify-content:center;">
        <span style="width:140px;height:4px;border-radius:999px;background:${indicatorBg};"></span>
      </div>`;

  const body = `
    <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 80% 18%, ${theme === 'dark' ? 'rgba(126, 207, 88, 0.08)' : 'rgba(126, 207, 88, 0.14)'}, transparent 52%), ${palette.bg};">
      <div style="position:relative;width:${shellWidth}px;height:${shellHeight}px;padding:4px;border-radius:56px;background:${railGradient};box-shadow:${shellShadow};display:flex;align-items:stretch;justify-content:stretch;">
        ${sideButtons}
        <div style="width:100%;height:100%;padding:11px;border-radius:52px;background:#09090b;box-shadow:inset 0 0 0 1px rgba(255, 255, 255, 0.08);display:flex;">
          <div style="width:100%;height:100%;border-radius:41px;overflow:hidden;background:${palette.bg};display:flex;flex-direction:column;">
            ${screenInnerHtml}
          </div>
        </div>
      </div>
    </div>`;

  return wrapHtmlDocument({ width: canvasWidth, height: canvasHeight, theme, body });
}

/**
 * Renders HTML for high-resolution transparent brand mark PNG rasterization.
 */
export function renderBrandMarkHtml(theme: PressTheme = 'light', sizePx = 512): string {
  const palette = getPalette(theme);
  const body = `
    <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:transparent;">
      ${inlineTreeMarkSvg(sizePx, palette.brand)}
    </div>`;
  return wrapHtmlDocument({
    width: sizePx,
    height: sizePx,
    theme,
    background: 'transparent',
    body,
  });
}

/**
 * Renders HTML for high-resolution transparent horizontal wordmark PNG rasterization (1200x300).
 */
export function renderWordmarkHtml(theme: PressTheme): string {
  const body = `
    <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:transparent;">
      ${renderBrandLockupHtml(theme, 108, 92, true)}
    </div>`;
  return wrapHtmlDocument({
    width: 1200,
    height: 300,
    theme,
    background: 'transparent',
    body,
  });
}

/**
 * Renders a square social avatar framed strictly inside an 80% circular crop safe zone.
 */
export function renderSocialAvatarHtml(sizePx: number, theme: PressTheme = 'light'): string {
  const palette = getPalette(theme);
  const markPx = Math.round(sizePx * 0.52);
  const body = `
    <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 42%, ${palette.brandSubtle}, ${palette.bg} 72%);">
      ${inlineTreeMarkSvg(markPx)}
    </div>`;
  return wrapHtmlDocument({ width: sizePx, height: sizePx, theme, body });
}

/**
 * Renders full-bleed square app and PWA icons (512px, 192px, 180px) with the
 * brand green canvas and dark-forest sprout centered in a 75% safe zone so
 * platform squircle and circular masks crop cleanly.
 */
export function renderAppIconHtml(sizePx: number, theme: PressTheme = 'light'): string {
  const body = `
    <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:#7ecf58;">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="${sizePx}" height="${sizePx}" fill="none" aria-hidden="true">
        <rect x="0" y="0" width="36" height="36" fill="#7ecf58" />
        <g transform="translate(4.5 4.5) scale(0.75)">
          <path d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z" stroke="#0d2806" stroke-width="3.3" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="18" cy="7" r="2.6" fill="#0d2806" />
        </g>
      </svg>
    </div>`;
  return wrapHtmlDocument({
    width: sizePx,
    height: sizePx,
    theme,
    background: '#7ecf58',
    body,
  });
}

/**
 * Renders any of the 5 OpenGraph and GitHub social preview cards with every
 * text block, pill, and visual strictly inside a >= 48px outer margin safe box.
 */
export function renderOgCardHtml(cardId: PressOgCardId, theme: PressTheme = 'light'): string {
  const palette = getPalette(theme);
  const isGithub = cardId === 'github-social';
  const width = isGithub ? 1280 : 1200;
  const height = isGithub ? 640 : 630;
  const padY = 56;
  const padX = 64;

  const pillBase = `display:inline-flex;align-items:center;padding:8px 16px;border-radius:999px;font-size:16px;font-weight:600;border:1px solid ${palette.border};background:${palette.surfaceSubtle};color:${palette.textSecondary};`;
  const pillBrand = `display:inline-flex;align-items:center;padding:8px 16px;border-radius:999px;font-size:16px;font-weight:600;border:1px solid ${palette.brandSubtleBorder};background:${palette.brandSubtle};color:${palette.brandSubtleFg};`;
  const pillInfo = `display:inline-flex;align-items:center;padding:8px 16px;border-radius:999px;font-size:16px;font-weight:600;border:1px solid ${palette.infoBorder};background:${palette.infoSubtle};color:${palette.infoFg};`;

  let leftHtml: string;
  let rightHtml: string;

  if (cardId === 'og-general') {
    leftHtml = `
      <div style="display:flex;flex-direction:column;gap:20px;">
        ${renderBrandLockupHtml(theme, 40, 34, true)}
        <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:48px;font-weight:700;line-height:1.08;letter-spacing:-0.025em;color:${palette.text};">
          Master STEM, languages, and art.
        </h1>
        <p style="font-size:21px;line-height:1.45;color:${palette.textSecondary};">
          Free, interactive lessons from early childhood to graduate level, built to help you fill knowledge gaps.
        </p>
      </div>`;

    rightHtml = `
      <div style="background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:24px;padding:28px;display:flex;flex-direction:column;gap:22px;box-shadow:0 16px 38px rgba(28, 27, 24, 0.08);">
        <div style="display:flex;align-items:center;justify-content:center;gap:18px;font-size:18px;font-weight:700;color:${palette.studyText};">
          <span style="display:inline-flex;align-items:center;gap:7px;">${lucidePiSvg(20)}<span>Math</span></span>
          <span style="color:${palette.studyBorder};">|</span>
          <span style="display:inline-flex;align-items:center;gap:7px;">${lucideFlaskConicalSvg(20)}<span>Science</span></span>
          <span style="color:${palette.studyBorder};">|</span>
          <span style="display:inline-flex;align-items:center;gap:7px;">${lucideBookOpenSvg(20)}<span>Reading</span></span>
        </div>
        <div>
          ${renderFiveFrameSvg({ idPrefix: 'og-gen', theme, showBars: true })}
        </div>
        <div style="text-align:center;font-family:'JetBrains Mono',ui-monospace,monospace;font-size:15px;font-weight:500;color:${palette.studyMuted};">
          studytree.org | Free | Open Source
        </div>
      </div>`;
  } else if (cardId === 'github-social') {
    leftHtml = `
      <div style="display:flex;flex-direction:column;gap:18px;">
        ${renderBrandLockupHtml(theme, 40, 34, false)}
        <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;line-height:1.1;letter-spacing:-0.025em;color:${palette.text};">
          Open-source interactive learning from Pre-K to graduate study.
        </h1>
        <p style="font-size:20px;line-height:1.45;color:${palette.textSecondary};">
          Visual exercises, prerequisite maps, and zero ads.
        </p>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:4px;">
          <span style="${pillBrand}">GNU AGPLv3</span>
          <span style="${pillInfo}">CC BY-SA 4.0</span>
        </div>
      </div>`;

    rightHtml = `
      <div style="display:flex;flex-direction:column;gap:18px;">
        <div style="border:1px solid #e6e3dc;border-radius:20px;padding:18px 22px;background:#faf9f6;box-shadow:0 12px 28px rgba(28, 27, 24, 0.08);">
          ${renderFiveFrameSvg({ idPrefix: 'gh-light', theme: 'light', showBars: true })}
        </div>
        <div style="border:1px solid #262933;border-radius:20px;padding:18px 22px;background:#0f1115;box-shadow:0 16px 34px rgba(0, 0, 0, 0.28);">
          ${renderFiveFrameSvg({ idPrefix: 'gh-dark', theme: 'dark', showBars: true })}
        </div>
      </div>`;
  } else if (cardId === 'og-subitizing') {
    leftHtml = `
      <div style="display:flex;flex-direction:column;gap:20px;">
        <span style="${pillBrand}width:fit-content;">Stage 1 | Course 01</span>
        <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:46px;font-weight:700;line-height:1.08;letter-spacing:-0.025em;color:${palette.text};">
          Subitizing: Spot small groups at a glance.
        </h1>
        <p style="font-size:20px;line-height:1.45;color:${palette.textSecondary};">
          Stage 1 Foundations of Mathematics. Try the interactive five-frame and ten-frame lesson right away as a guest.
        </p>
      </div>`;

    rightHtml = `
      <div style="background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:24px;padding:28px;display:flex;flex-direction:column;align-items:center;gap:22px;box-shadow:0 16px 38px rgba(28, 27, 24, 0.08);">
        <div style="width:100%;">
          ${renderFiveFrameSvg({ idPrefix: 'og-sub', theme, showBars: true })}
        </div>
        ${renderKeypadStripHtml(theme, 5, 52)}
      </div>`;
  } else if (cardId === 'og-fractions') {
    const cardShadow =
      theme === 'dark' ? '0 18px 42px rgba(0, 0, 0, 0.36)' : '0 16px 38px rgba(28, 27, 24, 0.08)';
    leftHtml = `
      <div style="display:flex;flex-direction:column;gap:18px;">
        <span style="${pillBrand}width:fit-content;">Stage 2 | Course 09</span>
        <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:45px;font-weight:700;line-height:1.08;letter-spacing:-0.025em;color:${palette.text};">
          Fractions: See why more cuts shrink each piece.
        </h1>
        <p style="font-size:19.5px;line-height:1.45;color:${palette.textSecondary};">
          Stage 2 Elementary Mathematics. Explore fraction bars, bare number lines, equivalence, and benchmarks right away as a guest.
        </p>
        <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:15px;font-weight:500;color:${palette.textMuted};margin-top:2px;">
          studytree.org | Free | Open Source
        </div>
      </div>`;

    rightHtml = `
      <div style="background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:24px;padding:26px 24px 20px;display:flex;flex-direction:column;gap:12px;box-shadow:${cardShadow};">
        ${renderFractionsBarProofSvg({ idPrefix: `og-frac-${theme}`, theme })}
      </div>`;
  } else if (cardId === 'og-press') {
    leftHtml = `
      <div style="display:flex;flex-direction:column;gap:20px;">
        ${renderBrandLockupHtml(theme, 40, 34, true)}
        <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:48px;font-weight:700;line-height:1.08;letter-spacing:-0.025em;color:${palette.text};">
          StudyTree Press &amp; Media Kit
        </h1>
        <p style="font-size:21px;line-height:1.45;color:${palette.textSecondary};">
          Brand marks, product screenshots, silent UI loops, and project facts for journalists and creators.
        </p>
      </div>`;

    rightHtml = `
      <div style="background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:24px;padding:30px;display:flex;flex-direction:column;gap:24px;box-shadow:0 16px 38px rgba(28, 27, 24, 0.08);">
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px;height:112px;">
          <span style="border-radius:14px;background:#7ecf58;"></span>
          <span style="border-radius:14px;background:#38c2ff;"></span>
          <span style="border-radius:14px;background:#f3ede0;border:1px solid #dad0bc;"></span>
          <span style="border-radius:14px;background:#121210;border:1px solid #2e2c26;"></span>
        </div>
        <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:18px;font-weight:600;color:${palette.studyMuted};">
          studytree.org/press
        </div>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <span style="${pillBrand}">SVG + 2x PNG</span>
          <span style="${pillBase}">Silent MP4</span>
        </div>
      </div>`;
  } else {
    const exhaustive: never = cardId;
    throw new Error(`Unsupported OpenGraph card id: ${String(exhaustive)}`);
  }

  const body = `
    <div style="width:100%;height:100%;padding:${padY}px ${padX}px;display:grid;grid-template-columns:1.06fr 0.94fr;gap:48px;align-items:center;background:radial-gradient(circle at 86% 14%, ${theme === 'dark' ? 'rgba(126, 207, 88, 0.1)' : 'rgba(126, 207, 88, 0.14)'}, transparent 46%), ${palette.bg};">
      ${leftHtml}
      ${rightHtml}
    </div>`;

  return wrapHtmlDocument({ width, height, theme, body });
}

/**
 * Renders all 5 social channel banners (X, LinkedIn, YouTube, Discord, Bluesky)
 * in Light or Dark themes while strictly obeying platform HUD and avatar safe zones.
 */
export function renderChannelBannerHtml(bannerId: PressChannelBannerId, theme: PressTheme): string {
  const palette = getPalette(theme);

  if (bannerId === 'banner-x') {
    const body = `
      <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:80px 260px;background:radial-gradient(circle at 82% 20%, ${theme === 'dark' ? 'rgba(126, 207, 88, 0.1)' : 'rgba(126, 207, 88, 0.14)'}, transparent 48%), ${palette.bg};">
        <div style="display:flex;align-items:center;gap:34px;max-width:980px;">
          ${inlineTreeMarkSvg(104)}
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:56px;font-weight:700;letter-spacing:-0.025em;line-height:1.05;color:${palette.text};">
              <span style="font-weight:500;">Study</span><span style="color:#7ecf58;">Tree</span>
            </div>
            <div style="font-size:24px;line-height:1.35;color:${palette.textSecondary};">
              Structured, open-source learning from early basics to graduate depth.
            </div>
            <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:18px;font-weight:500;color:${palette.textMuted};margin-top:4px;">
              Free forever | Zero ads | studytree.org
            </div>
          </div>
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1500, height: 500, theme, body });
  }

  if (bannerId === 'banner-linkedin') {
    const body = `
      <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:space-between;padding:48px 96px 48px 496px;background:radial-gradient(circle at 88% 20%, ${theme === 'dark' ? 'rgba(126, 207, 88, 0.1)' : 'rgba(126, 207, 88, 0.14)'}, transparent 50%), ${palette.bg};">
        <div style="display:flex;align-items:center;gap:28px;">
          ${inlineTreeMarkSvg(86)}
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;letter-spacing:-0.025em;line-height:1.1;color:${palette.text};">
              <span style="font-weight:500;">Study</span><span style="color:#7ecf58;">Tree</span> | Open-Source Curriculum
            </div>
            <div style="font-size:24px;line-height:1.35;color:${palette.textSecondary};">
              Structured, open-source learning from early basics to graduate depth.
            </div>
          </div>
        </div>
        <span style="display:inline-flex;align-items:center;padding:12px 24px;border-radius:999px;background:${palette.brandSubtle};border:1px solid ${palette.brandSubtleBorder};color:${palette.brandSubtleFg};font-family:'JetBrains Mono',ui-monospace,monospace;font-size:22px;font-weight:600;white-space:nowrap;">
          studytree.org
        </span>
      </div>`;
    return wrapHtmlDocument({ width: 2256, height: 382, theme, body });
  }

  if (bannerId === 'banner-youtube') {
    const body = `
      <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 50%, ${palette.brandSubtle}, ${palette.bg} 66%);">
        <div style="width:1420px;height:360px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;text-align:center;padding:0 48px;">
          ${renderBrandLockupHtml(theme, 84, 72, false)}
          <div style="font-size:32px;line-height:1.3;color:${palette.textSecondary};max-width:1180px;">
            Structured, open-source learning from early basics to graduate depth.
          </div>
          <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:24px;font-weight:500;color:${palette.textMuted};">
            Free forever | Zero ads | studytree.org
          </div>
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 2560, height: 1440, theme, body });
  }

  if (bannerId === 'banner-bluesky') {
    const body = `
      <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:80px 250px 80px 280px;background:radial-gradient(circle at 84% 20%, ${theme === 'dark' ? 'rgba(126, 207, 88, 0.1)' : 'rgba(126, 207, 88, 0.14)'}, transparent 48%), ${palette.bg};">
        <div style="display:flex;align-items:center;gap:34px;max-width:970px;">
          ${inlineTreeMarkSvg(104)}
          <div style="display:flex;flex-direction:column;gap:10px;">
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:56px;font-weight:700;letter-spacing:-0.025em;line-height:1.05;color:${palette.text};">
              <span style="font-weight:500;">Study</span><span style="color:#7ecf58;">Tree</span>
            </div>
            <div style="font-size:24px;line-height:1.35;color:${palette.textSecondary};">
              Structured, open-source learning from early basics to graduate depth.
            </div>
            <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:18px;font-weight:500;color:${palette.textMuted};margin-top:4px;">
              Free forever | Zero ads | studytree.org
            </div>
          </div>
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1500, height: 500, theme, body });
  }

  if (bannerId === 'banner-discord') {
    const body = `
      <div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;padding:240px 288px 162px;background:radial-gradient(circle at 50% 42%, ${palette.brandSubtle}, ${palette.bg} 68%);">
        <div style="display:flex;flex-direction:column;align-items:center;gap:24px;text-align:center;max-width:1160px;">
          ${inlineTreeMarkSvg(120)}
          <div style="font-family:'Outfit',system-ui,sans-serif;font-size:66px;font-weight:700;letter-spacing:-0.025em;line-height:1.08;color:${palette.text};">
            <span style="font-weight:500;">Study</span><span style="color:#7ecf58;">Tree</span> Community
          </div>
          <div style="font-size:30px;line-height:1.4;color:${palette.textSecondary};">
            Open-source curriculum contributors, educators, and self-learners.
          </div>
          <div style="width:520px;margin-top:8px;">
            ${renderFiveFrameSvg({ idPrefix: 'banner-dc', theme, showBars: true })}
          </div>
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1920, height: 1080, theme, body });
  }

  const exhaustive: never = bannerId;
  throw new Error(`Unsupported channel banner id: ${String(exhaustive)}`);
}

/**
 * Renders all 6 static ad campaign creative variants across Google Responsive
 * Display (pure-clean mode: zero baked-in text, zero fake buttons/cursors,
 * zero overlaid logos) and social feed/vertical/landscape placements with
 * strict HUD safe zones and audience-aware license restraint.
 */
export function renderAdStaticHtml(variant: AdStaticVariant, theme: PressTheme = 'light'): string {
  const palette = getPalette(theme);

  if (variant === 'ad-link-card-google') {
    const body = `
      <div style="width:100%;height:100%;padding:64px 120px;display:flex;align-items:center;justify-content:center;background-color:${palette.studyBg};background-image:radial-gradient(${palette.studyDot} 1.5px, transparent 1.5px);background-size:24px 24px;">
        <div style="width:760px;background:${palette.studySurface};border:1px solid ${palette.studyBorder};border-radius:28px;padding:40px 44px;box-shadow:0 20px 50px rgba(23, 24, 28, 0.08);display:flex;align-items:center;justify-content:center;">
          ${renderFiveFrameSvg({ idPrefix: 'ad-link-g', theme, showBars: true })}
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1200, height: 628, theme, body });
  }

  if (variant === 'ad-link-card-social') {
    const body = `
      <div style="width:100%;height:100%;padding:64px 96px;display:grid;grid-template-columns:1fr 1.05fr;gap:48px;align-items:center;background:${palette.bg};">
        <div style="display:flex;flex-direction:column;gap:18px;">
          ${renderBrandLockupHtml(theme, 36, 30, false)}
          <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;line-height:1.12;letter-spacing:-0.025em;color:${palette.text};">
            Free, Ad-Free Visual Learning
          </h1>
          <p style="font-size:22px;line-height:1.45;color:${palette.textSecondary};">
            Interactive math built on prerequisites.
          </p>
          <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:16px;font-weight:600;color:${palette.brandSubtleFg};">
            studytree.org
          </div>
        </div>
        <div style="background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:24px;padding:30px;box-shadow:0 16px 38px rgba(28, 27, 24, 0.08);">
          ${renderFiveFrameSvg({ idPrefix: 'ad-link-s', theme, showBars: true })}
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1200, height: 628, theme, body });
  }

  if (variant === 'ad-square-google') {
    const body = `
      <div style="width:100%;height:100%;padding:120px;display:flex;align-items:center;justify-content:center;background-color:${palette.studyBg};background-image:radial-gradient(${palette.studyDot} 1.5px, transparent 1.5px);background-size:28px 28px;">
        <div style="width:860px;background:${palette.studySurface};border:1px solid ${palette.studyBorder};border-radius:36px;padding:64px 56px;box-shadow:0 24px 60px rgba(23, 24, 28, 0.08);display:flex;align-items:center;justify-content:center;">
          ${renderFiveFrameSvg({ idPrefix: 'ad-sq-g', theme, showBars: true })}
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1200, height: 1200, theme, body });
  }

  if (variant === 'ad-square-social') {
    const body = `
      <div style="width:100%;height:100%;padding:96px 96px 140px;display:flex;flex-direction:column;justify-content:space-between;background:${palette.bg};">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          ${renderBrandLockupHtml(theme, 40, 34, false)}
          <span style="padding:10px 18px;border-radius:999px;background:${palette.brandSubtle};border:1px solid ${palette.brandSubtleBorder};color:${palette.brandSubtleFg};font-size:18px;font-weight:700;">
            Free &amp; Open Source
          </span>
        </div>
        <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:56px;font-weight:700;line-height:1.12;letter-spacing:-0.025em;color:${palette.text};">
          Spot math patterns before memorizing.
        </h1>
        <div style="background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:28px;padding:36px;display:flex;flex-direction:column;align-items:center;gap:20px;box-shadow:0 18px 44px rgba(28, 27, 24, 0.08);">
          <div style="width:100%;">
            ${renderFiveFrameSvg({ idPrefix: 'ad-sq-s', theme, showBars: true })}
          </div>
          <div style="font-family:'Outfit',system-ui,sans-serif;font-size:28px;font-weight:700;color:${palette.brandSubtleFg};">
            Yes, 5! 3 and 2 make 5.
          </div>
        </div>
        <div style="font-size:24px;line-height:1.4;color:${palette.textSecondary};">
          Find missing prerequisites and build forward. <strong style="color:${palette.text};">studytree.org</strong>
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1080, height: 1080, theme, body });
  }

  if (variant === 'ad-vertical-9x16') {
    const body = `
      <div style="position:relative;width:1080px;height:1920px;background:${palette.bg};">
        <div style="position:absolute;left:65px;top:288px;width:821px;height:960px;padding:24px 12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:30px;text-align:center;">
          ${renderBrandLockupHtml(theme, 44, 38, false)}
          <div style="background:${palette.surface};border:1px solid ${palette.border};border-radius:22px;padding:22px 28px;font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;line-height:1.18;color:${palette.text};">
            How fast can you spot 5 without counting?
          </div>
          <div style="width:100%;background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:28px;padding:34px 28px;display:flex;flex-direction:column;align-items:center;gap:24px;box-shadow:0 18px 42px rgba(28, 27, 24, 0.08);">
            <div style="width:100%;">
              ${renderFiveFrameSvg({ idPrefix: 'ad-vert', theme, showBars: true })}
            </div>
            ${renderKeypadStripHtml(theme, 5, 64)}
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:30px;font-weight:700;color:${palette.brandSubtleFg};">
              Yes, 5! 3 and 2 make 5.
            </div>
          </div>
          <div style="font-size:24px;font-weight:600;color:${palette.textSecondary};">
            Free, open-source learning. No ads. studytree.org
          </div>
        </div>
      </div>`;
    return wrapHtmlDocument({ width: 1080, height: 1920, theme, body });
  }

  const body = `
    <div style="position:relative;width:1920px;height:1080px;background:${palette.bg};">
      <div style="position:absolute;top:120px;left:96px;right:96px;bottom:232px;display:grid;grid-template-columns:0.94fr 1.06fr;gap:64px;align-items:center;">
        <div style="display:flex;flex-direction:column;gap:24px;">
          ${renderBrandLockupHtml(theme, 46, 40, false)}
          <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:64px;font-weight:700;line-height:1.1;letter-spacing:-0.025em;color:${palette.text};">
            Visual understanding first. No paywalls or ads.
          </h1>
          <p style="font-size:28px;line-height:1.42;color:${palette.textSecondary};">
            One prerequisite roadmap from early basics to graduate study. Try a lesson right away at studytree.org.
          </p>
        </div>
        <div style="background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:30px;padding:44px;display:flex;flex-direction:column;align-items:center;gap:28px;box-shadow:0 22px 54px rgba(28, 27, 24, 0.08);">
          <div style="width:100%;">
            ${renderFiveFrameSvg({ idPrefix: 'ad-land', theme, showBars: true })}
          </div>
          ${renderKeypadStripHtml(theme, 5, 68)}
          <div style="font-family:'Outfit',system-ui,sans-serif;font-size:32px;font-weight:700;color:${palette.brandSubtleFg};">
            Yes, 5! 3 and 2 make 5.
          </div>
        </div>
      </div>
    </div>`;
  return wrapHtmlDocument({ width: 1920, height: 1080, theme, body });
}

/**
 * Renders deterministic 10-second self-playing CSS-keyframe ad reels engineered
 * for silent autoplay, frame-0 visual action, platform HUD safe boxes, and
 * pre-skip payoff timing before the 5.0s YouTube skip threshold.
 */
export function renderAdReelHtml(reelId: PressAdReelId, theme: PressTheme = 'light'): string {
  const palette = getPalette(theme);

  const sharedAnimCss = `
    .scene {
      position: absolute;
      inset: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      opacity: 0;
    }
    @keyframes beatHook {
      0%, 23% { opacity: 1; transform: translateY(0); }
      25%, 100% { opacity: 0; transform: translateY(-6px); }
    }
    @keyframes beatProof {
      0%, 24% { opacity: 0; transform: translateY(6px); }
      26%, 73% { opacity: 1; transform: translateY(0); }
      75%, 100% { opacity: 0; transform: translateY(-6px); }
    }
    @keyframes beatEnd {
      0%, 74% { opacity: 0; transform: translateY(6px); }
      76%, 100% { opacity: 1; transform: translateY(0); }
    }
    @keyframes veilFade {
      0%, 40% { opacity: 0; }
      48%, 100% { opacity: 1; }
    }
    @keyframes keyHitPop {
      0%, 10% { transform: scale(1); }
      20% { transform: scale(1.1); }
      32%, 100% { transform: scale(1); }
    }
    @keyframes ytBeat1 {
      0%, 23% { opacity: 1; }
      25%, 100% { opacity: 0; }
    }
    @keyframes ytBeat2 {
      0%, 24% { opacity: 0; }
      26%, 48% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
    @keyframes ytBeat3 {
      0%, 49% { opacity: 0; }
      51%, 73% { opacity: 1; }
      75%, 100% { opacity: 0; }
    }
    @keyframes ytBeat4 {
      0%, 74% { opacity: 0; }
      76%, 100% { opacity: 1; }
    }
    .beat-hook,
    .yt-b1 {
      opacity: 1;
      transform: translateY(0);
    }
    .veil-overlay {
      opacity: 0;
    }
    body.reel-playing .beat-hook { animation: beatHook 10s linear 1 forwards; }
    body.reel-playing .beat-proof { animation: beatProof 10s linear 1 forwards; }
    body.reel-playing .beat-end { animation: beatEnd 10s linear 1 forwards; }
    body.reel-playing .veil-overlay { animation: veilFade 2.5s ease-in-out 1 forwards; }
    body.reel-playing .key-pop { animation: keyHitPop 2.4s ease-out 2.6s 1 forwards; }
    body.reel-playing .yt-b1 { animation: ytBeat1 10s linear 1 forwards; }
    body.reel-playing .yt-b2 { animation: ytBeat2 10s linear 1 forwards; }
    body.reel-playing .yt-b3 { animation: ytBeat3 10s linear 1 forwards; }
    body.reel-playing .yt-b4 { animation: ytBeat4 10s linear 1 forwards; }
  `;

  if (reelId === 'ad-reel-vertical-9x16') {
    const body = `
      <div style="position:relative;width:1080px;height:1920px;background:${palette.bg};">
        <div style="position:absolute;left:65px;top:288px;width:821px;height:960px;">
          <div class="scene beat-hook" style="gap:28px;text-align:center;">
            <div style="background:${palette.surface};border:1px solid ${palette.border};border-radius:20px;padding:22px 28px;font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;line-height:1.18;color:${palette.text};">
              How fast can you spot 5 without counting?
            </div>
            <div style="position:relative;width:100%;background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:28px;padding:42px 30px;box-shadow:0 18px 42px rgba(28, 27, 24, 0.08);">
              ${renderFiveFrameSvg({ idPrefix: 'reel-v1', theme, showBars: false })}
              <div class="veil-overlay" style="position:absolute;inset:18px;border-radius:20px;background:${palette.veilBg};display:flex;align-items:center;justify-content:center;font-family:'Outfit',system-ui,sans-serif;font-size:32px;font-weight:700;color:${palette.studyText};">
                How many dots did you see?
              </div>
            </div>
          </div>

          <div class="scene beat-proof" style="gap:24px;text-align:center;">
            <div style="background:${palette.surface};border:1px solid ${palette.border};border-radius:20px;padding:20px 26px;font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;line-height:1.18;color:${palette.text};">
              Interactive math built on prerequisites.
            </div>
            <div style="width:100%;background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:28px;padding:34px 28px;display:flex;flex-direction:column;align-items:center;gap:24px;box-shadow:0 18px 42px rgba(28, 27, 24, 0.08);">
              <div style="width:100%;">${renderFiveFrameSvg({ idPrefix: 'reel-v2', theme, showBars: true })}</div>
              <div class="key-pop">${renderKeypadStripHtml(theme, 5, 64)}</div>
              <div style="font-family:'Outfit',system-ui,sans-serif;font-size:32px;font-weight:700;color:${palette.brandSubtleFg};">
                Yes, 5! 3 and 2 make 5.
              </div>
            </div>
          </div>

          <div class="scene beat-end" style="gap:26px;text-align:center;padding:32px;background:${palette.surface};border:1px solid ${palette.border};border-radius:30px;">
            ${renderBrandLockupHtml(theme, 64, 54, false)}
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;line-height:1.18;color:${palette.text};">
              Free, open-source learning. Pre-K to graduate.
            </div>
            <div style="font-size:28px;font-weight:600;color:${palette.textSecondary};">
              No ads. No paywalls.
            </div>
            <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:32px;font-weight:600;color:${palette.brandSubtleFg};">
              studytree.org
            </div>
          </div>
        </div>
      </div>`;
    return wrapHtmlDocument({
      width: 1080,
      height: 1920,
      theme,
      extraCss: sharedAnimCss,
      body,
    });
  }

  if (reelId === 'ad-reel-square-1x1') {
    const body = `
      <div style="position:relative;width:1080px;height:1080px;background:${palette.bg};">
        <div style="position:absolute;top:88px;left:88px;right:88px;bottom:136px;">
          <div class="scene beat-hook" style="gap:28px;text-align:center;">
            ${renderBrandLockupHtml(theme, 44, 36, false)}
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:46px;font-weight:700;line-height:1.15;color:${palette.text};">
              Spot math patterns before memorizing.
            </div>
            <div style="position:relative;width:100%;background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:28px;padding:40px 36px;box-shadow:0 18px 42px rgba(28, 27, 24, 0.08);">
              ${renderFiveFrameSvg({ idPrefix: 'reel-s1', theme, showBars: false })}
              <div class="veil-overlay" style="position:absolute;inset:16px;border-radius:20px;background:${palette.veilBg};display:flex;align-items:center;justify-content:center;font-family:'Outfit',system-ui,sans-serif;font-size:32px;font-weight:700;color:${palette.studyText};">
                How many dots did you see?
              </div>
            </div>
          </div>

          <div class="scene beat-proof" style="gap:24px;text-align:center;">
            <div style="padding:14px 26px;border-radius:999px;background:${palette.surface};border:1px solid ${palette.border};font-size:28px;font-weight:600;color:${palette.text};">
              Find missing prerequisites and build forward.
            </div>
            <div style="width:100%;background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:28px;padding:36px;display:flex;flex-direction:column;align-items:center;gap:22px;box-shadow:0 18px 42px rgba(28, 27, 24, 0.08);">
              <div style="width:100%;">${renderFiveFrameSvg({ idPrefix: 'reel-s2', theme, showBars: true })}</div>
              <div class="key-pop">${renderKeypadStripHtml(theme, 5, 62)}</div>
              <div style="font-family:'Outfit',system-ui,sans-serif;font-size:32px;font-weight:700;color:${palette.brandSubtleFg};">
                Yes, 5! 3 and 2 make 5.
              </div>
            </div>
          </div>

          <div class="scene beat-end" style="gap:26px;text-align:center;padding:48px;background:${palette.surface};border:1px solid ${palette.border};border-radius:30px;">
            ${renderBrandLockupHtml(theme, 64, 56, false)}
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:44px;font-weight:700;line-height:1.18;color:${palette.text};">
              Free forever. Zero ads or paywalls.
            </div>
            <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:32px;font-weight:600;color:${palette.brandSubtleFg};">
              studytree.org
            </div>
          </div>
        </div>
      </div>`;
    return wrapHtmlDocument({
      width: 1080,
      height: 1080,
      theme,
      extraCss: sharedAnimCss,
      body,
    });
  }

  const body = `
    <div style="position:relative;width:1920px;height:1080px;background:${palette.bg};">
      <div style="position:absolute;top:116px;left:96px;right:96px;bottom:230px;">
        <div class="scene yt-b1" style="flex-direction:row;gap:64px;align-items:center;">
          <div style="flex:0 0 42%;display:flex;flex-direction:column;gap:22px;">
            ${renderBrandLockupHtml(theme, 44, 38, false)}
            <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:60px;font-weight:700;line-height:1.1;color:${palette.text};">
              Free, open-source interactive lessons.
            </h1>
          </div>
          <div style="flex:1;background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:30px;padding:48px;box-shadow:0 22px 52px rgba(28, 27, 24, 0.08);">
            ${renderFiveFrameSvg({ idPrefix: 'reel-l1', theme, showBars: false })}
          </div>
        </div>

        <div class="scene yt-b2" style="flex-direction:row;gap:64px;align-items:center;">
          <div style="flex:0 0 42%;display:flex;flex-direction:column;gap:22px;">
            ${renderBrandLockupHtml(theme, 44, 38, false)}
            <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:56px;font-weight:700;line-height:1.12;color:${palette.text};">
              Visual understanding first. No paywalls or ads.
            </h1>
          </div>
          <div style="flex:1;background:${palette.studyBg};border:1px solid ${palette.studyBorder};border-radius:30px;padding:42px;display:flex;flex-direction:column;align-items:center;gap:24px;box-shadow:0 22px 52px rgba(28, 27, 24, 0.08);">
            <div style="width:100%;">${renderFiveFrameSvg({ idPrefix: 'reel-l2', theme, showBars: true })}</div>
            <div class="key-pop">${renderKeypadStripHtml(theme, 5, 64)}</div>
            <div style="font-family:'Outfit',system-ui,sans-serif;font-size:32px;font-weight:700;color:${palette.brandSubtleFg};">
              Yes, 5! 3 and 2 make 5.
            </div>
          </div>
        </div>

        <div class="scene yt-b3" style="flex-direction:row;gap:64px;align-items:center;">
          <div style="flex:0 0 44%;display:flex;flex-direction:column;gap:22px;">
            ${renderBrandLockupHtml(theme, 44, 38, false)}
            <h1 style="font-family:'Outfit',system-ui,sans-serif;font-size:52px;font-weight:700;line-height:1.14;color:${palette.text};">
              One prerequisite roadmap from early basics to graduate study.
            </h1>
          </div>
          <div style="flex:1;display:flex;flex-direction:column;gap:18px;">
            <div style="padding:26px 30px;border-radius:20px;background:${palette.brandSubtle};border:1px solid ${palette.brandSubtleBorder};color:${palette.brandSubtleFg};font-family:'Outfit',system-ui,sans-serif;font-size:28px;font-weight:700;">
              Early Foundations: Math, Science &amp; Reading
            </div>
            <div style="padding:26px 30px;border-radius:20px;background:${palette.surface};border:1px solid ${palette.border};color:${palette.text};font-size:26px;font-weight:600;">
              Core Secondary: Algebra, Physics &amp; Languages
            </div>
            <div style="padding:26px 30px;border-radius:20px;background:${palette.surface};border:1px solid ${palette.border};color:${palette.text};font-size:26px;font-weight:600;">
              University &amp; Graduate Depth: Proof-Based Tracks
            </div>
          </div>
        </div>

        <div class="scene yt-b4" style="gap:24px;text-align:center;">
          ${renderBrandLockupHtml(theme, 72, 64, false)}
          <div style="font-family:'Outfit',system-ui,sans-serif;font-size:48px;font-weight:700;color:${palette.text};">
            Try a lesson right away. No account required.
          </div>
          <div style="font-family:'JetBrains Mono',ui-monospace,monospace;font-size:36px;font-weight:600;color:${palette.brandSubtleFg};">
            studytree.org
          </div>
        </div>
      </div>
    </div>`;

  return wrapHtmlDocument({
    width: 1920,
    height: 1080,
    theme,
    extraCss: sharedAnimCss,
    body,
  });
}
