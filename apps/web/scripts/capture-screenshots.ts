import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium, type Browser } from 'playwright';
import {
  DEFAULT_PUBLIC_ORIGIN,
  PUBLIC_AUTH_SCREENSHOT_ROUTES,
  PUBLIC_SITEMAP_ROUTES,
  normalizeOrigin,
  normalizeRoutePath,
  parseSitemapPaths,
} from '#lib/domain/seo/sitemap.ts';

export type DevicePresetName = 'desktop' | 'mobile' | 'tablet';
export type ScreenshotTheme = 'light' | 'dark';
export type BrowserPreference = 'auto' | 'msedge' | 'chrome' | 'chromium';

export interface DevicePreset {
  readonly name: DevicePresetName;
  readonly width: number;
  readonly height: number;
  readonly deviceScaleFactor: number;
  readonly isMobile: boolean;
  readonly hasTouch: boolean;
}

export const DEVICE_PRESETS: Readonly<Record<DevicePresetName, DevicePreset>> = {
  desktop: {
    name: 'desktop',
    width: 1440,
    height: 900,
    deviceScaleFactor: 2,
    isMobile: false,
    hasTouch: false,
  },
  mobile: {
    name: 'mobile',
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  tablet: {
    name: 'tablet',
    width: 834,
    height: 1112,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
};

export const R2_ASSETS_ORIGIN = 'https://assets.studytree.org';
export const R2_SCREENSHOTS_PREFIX = 'screenshots';

const VALID_DEVICES = new Set<string>(['desktop', 'mobile', 'tablet']);
const VALID_THEMES = new Set<string>(['light', 'dark']);
const VALID_BROWSERS = new Set<string>(['auto', 'msedge', 'chrome', 'chromium']);

export interface ParsedScreenshotArgs {
  readonly ok: true;
  readonly url: string;
  readonly outDir: string;
  readonly interactive: boolean;
  readonly routes: readonly string[] | null;
  readonly devices: readonly DevicePresetName[] | null;
  readonly themes: readonly ScreenshotTheme[];
  readonly includeSocial: boolean;
  readonly fullPage: boolean;
  readonly browser: BrowserPreference;
  readonly help: boolean;
}

export interface ParsedScreenshotArgsError {
  readonly ok: false;
  readonly error: string;
}

export type ParseScreenshotArgsResult = ParsedScreenshotArgs | ParsedScreenshotArgsError;

export interface CaptureJob {
  readonly route: string;
  readonly device: DevicePresetName;
  readonly theme: ScreenshotTheme;
  readonly filename: string;
}

export interface CapturePlan {
  readonly jobs: readonly CaptureJob[];
  readonly includeSocial: boolean;
}

function defaultOutputDir(): string {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  return resolve(scriptDir, '..', '.screenshots');
}

function splitCsv(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

export function routeToSlug(route: string): string {
  const normalized = normalizeRoutePath(route);
  if (normalized === '/') {
    return 'landing';
  }
  const slug = normalized
    .slice(1)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'page';
}

export function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function parseScreenshotArgs(
  argv: readonly string[],
  fallbackOutDir: string = defaultOutputDir(),
): ParseScreenshotArgsResult {
  let url = DEFAULT_PUBLIC_ORIGIN;
  let outDir = fallbackOutDir;
  let interactive = false;
  let routes: string[] | null = null;
  let devices: DevicePresetName[] | null = null;
  let themes: ScreenshotTheme[] = ['light', 'dark'];
  let includeSocial = true;
  let fullPage = false;
  let browser: BrowserPreference = 'auto';
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--') continue;

    if (token === '--help' || token === '-h') {
      help = true;
      continue;
    }
    if (token === '--interactive' || token === '-i') {
      interactive = true;
      continue;
    }
    if (token === '--full-page') {
      fullPage = true;
      continue;
    }
    if (token === '--no-social') {
      includeSocial = false;
      continue;
    }
    if (token === '--social') {
      includeSocial = true;
      continue;
    }

    const readValue = (flag: string): string | null | undefined => {
      if (token === flag) {
        const next = argv[i + 1];
        if (!next || next.startsWith('--')) return null;
        i += 1;
        return next;
      }
      if (token.startsWith(`${flag}=`)) {
        return token.slice(flag.length + 1);
      }
      return undefined;
    };

    const urlVal = readValue('--url');
    if (urlVal !== undefined) {
      if (!urlVal || !isValidHttpUrl(urlVal)) {
        return { ok: false, error: 'Invalid --url value. Use an http:// or https:// origin.' };
      }
      url = normalizeOrigin(urlVal);
      continue;
    }

    const outVal = readValue('--out');
    if (outVal !== undefined) {
      if (!outVal || !outVal.trim()) {
        return { ok: false, error: 'Missing value for --out.' };
      }
      outDir = resolve(outVal.trim());
      continue;
    }

    const routesVal = readValue('--routes');
    if (routesVal !== undefined) {
      if (!routesVal) {
        return { ok: false, error: 'Missing value for --routes.' };
      }
      const parsedRoutes = splitCsv(routesVal).map(normalizeRoutePath);
      if (parsedRoutes.length === 0) {
        return { ok: false, error: 'Provide at least one route in --routes.' };
      }
      if (parsedRoutes.some(isExcludedCaptureRoute)) {
        return { ok: false, error: 'Unlisted research routes cannot be captured.' };
      }
      routes = [...new Set(parsedRoutes)];
      continue;
    }

    const devicesVal = readValue('--devices');
    if (devicesVal !== undefined) {
      if (!devicesVal) {
        return { ok: false, error: 'Missing value for --devices.' };
      }
      const parsedDevices = splitCsv(devicesVal).map((item) => item.toLowerCase());
      const validList: DevicePresetName[] = [];
      for (const item of parsedDevices) {
        if (item === 'social') {
          includeSocial = true;
          continue;
        }
        if (!VALID_DEVICES.has(item)) {
          return {
            ok: false,
            error: `Unknown device "${item}". Supported: desktop, mobile, tablet, social.`,
          };
        }
        validList.push(item as DevicePresetName);
      }
      devices = [...new Set(validList)];
      continue;
    }

    const themesVal = readValue('--themes');
    if (themesVal !== undefined) {
      if (!themesVal) {
        return { ok: false, error: 'Missing value for --themes.' };
      }
      const parsedThemes = splitCsv(themesVal).map((item) => item.toLowerCase());
      for (const item of parsedThemes) {
        if (!VALID_THEMES.has(item)) {
          return {
            ok: false,
            error: `Unknown theme "${item}". Supported: light, dark.`,
          };
        }
      }
      if (parsedThemes.length === 0) {
        return { ok: false, error: 'Provide at least one theme in --themes.' };
      }
      themes = [...new Set(parsedThemes)] as ScreenshotTheme[];
      continue;
    }

    const browserVal = readValue('--browser');
    if (browserVal !== undefined) {
      if (!browserVal || !VALID_BROWSERS.has(browserVal.toLowerCase())) {
        return {
          ok: false,
          error: 'Invalid --browser value. Supported: auto, msedge, chrome, chromium.',
        };
      }
      browser = browserVal.toLowerCase() as BrowserPreference;
      continue;
    }

    return { ok: false, error: `Unknown argument: ${token}` };
  }

  return {
    ok: true,
    url,
    outDir,
    interactive,
    routes,
    devices,
    themes,
    includeSocial,
    fullPage,
    browser,
    help,
  };
}

const EXCLUDED_CAPTURE_PREFIX = '/try';

function isExcludedCaptureRoute(route: string): boolean {
  const lower = normalizeRoutePath(route).toLowerCase();
  return lower === EXCLUDED_CAPTURE_PREFIX || lower.startsWith(`${EXCLUDED_CAPTURE_PREFIX}/`);
}

export function mergeDiscoveredRoutes(sitemapPaths: readonly string[]): string[] {
  const fallbackContent = PUBLIC_SITEMAP_ROUTES.map((route) => route.path);
  const contentRoutes = sitemapPaths.length > 0 ? sitemapPaths : fallbackContent;
  return [
    ...new Set(
      [...contentRoutes, ...PUBLIC_AUTH_SCREENSHOT_ROUTES]
        .map(normalizeRoutePath)
        .filter((route) => !isExcludedCaptureRoute(route)),
    ),
  ];
}

/**
 * Builds the ordered list of screenshot capture jobs.
 * Default curated matrix:
 * - Content routes (/, /learn): desktop + mobile (light & dark)
 * - Public auth routes (/login, /signup): desktop (light & dark)
 * - Composed 1280x640 GitHub social-preview.png
 */
export function buildCapturePlan(options: {
  readonly routes: readonly string[] | null;
  readonly devices: readonly DevicePresetName[] | null;
  readonly themes: readonly ScreenshotTheme[];
  readonly includeSocial: boolean;
  readonly discoveredRoutes?: readonly string[];
}): CapturePlan {
  const available = mergeDiscoveredRoutes(options.discoveredRoutes ?? []);
  const targetRoutes = options.routes && options.routes.length > 0 ? options.routes : available;
  const authSet = new Set<string>(PUBLIC_AUTH_SCREENSHOT_ROUTES);
  const jobs: CaptureJob[] = [];

  for (const rawRoute of targetRoutes) {
    const route = normalizeRoutePath(rawRoute);
    if (isExcludedCaptureRoute(route)) {
      continue;
    }
    const routeDevices: readonly DevicePresetName[] =
      options.devices !== null
        ? options.devices
        : authSet.has(route)
          ? ['desktop']
          : ['desktop', 'mobile'];

    const slug = routeToSlug(route);
    for (const device of routeDevices) {
      for (const theme of options.themes) {
        jobs.push({
          route,
          device,
          theme,
          filename: `${slug}-${device}-${theme}.png`,
        });
      }
    }
  }

  return {
    jobs,
    includeSocial: options.includeSocial,
  };
}

async function fetchSitemapRoutes(origin: string): Promise<{
  readonly routes: string[];
  readonly fromSitemap: boolean;
}> {
  const sitemapUrl = `${origin}/sitemap.xml`;
  try {
    const response = await fetch(sitemapUrl, {
      headers: { accept: 'application/xml, text/xml;q=0.9, */*;q=0.1' },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) {
      return { routes: mergeDiscoveredRoutes([]), fromSitemap: false };
    }
    const xml = await response.text();
    const parsed = parseSitemapPaths(xml, origin);
    return {
      routes: mergeDiscoveredRoutes(parsed),
      fromSitemap: parsed.length > 0,
    };
  } catch {
    return { routes: mergeDiscoveredRoutes([]), fromSitemap: false };
  }
}

async function launchBrowser(preference: BrowserPreference): Promise<{
  readonly browser: Browser;
  readonly label: string;
}> {
  const attempts: ReadonlyArray<{
    readonly label: string;
    readonly channel?: 'msedge' | 'chrome';
  }> =
    preference === 'auto'
      ? [
          { label: 'msedge', channel: 'msedge' },
          { label: 'chrome', channel: 'chrome' },
          { label: 'chromium' },
        ]
      : preference === 'chromium'
        ? [{ label: 'chromium' }]
        : [{ label: preference, channel: preference }];

  const errors: string[] = [];
  for (const attempt of attempts) {
    try {
      const browser = await chromium.launch({
        headless: true,
        ...(attempt.channel ? { channel: attempt.channel } : {}),
      });
      return { browser, label: attempt.label };
    } catch (error) {
      const msg = error instanceof Error ? error.message.split('\n')[0] : String(error);
      errors.push(`${attempt.label}: ${msg}`);
    }
  }

  throw new Error(
    `Could not launch a Chromium-based browser. Tried: ${errors.join(' | ')}. Install Edge/Chrome or run "npm run test:e2e:install".`,
  );
}

async function captureSingleShot(
  browser: Browser,
  origin: string,
  job: CaptureJob,
  outDir: string,
  fullPage: boolean,
): Promise<string> {
  const preset = DEVICE_PRESETS[job.device];
  const parsedOrigin = new URL(origin);
  const context = await browser.newContext({
    viewport: { width: preset.width, height: preset.height },
    deviceScaleFactor: preset.deviceScaleFactor,
    isMobile: preset.isMobile,
    hasTouch: preset.hasTouch,
    colorScheme: job.theme,
    reducedMotion: 'reduce',
  });

  try {
    await context.addCookies([
      {
        name: 'st_theme',
        value: job.theme,
        domain: parsedOrigin.hostname,
        path: '/',
        sameSite: 'Lax',
      },
    ]);

    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: job.theme, reducedMotion: 'reduce' });

    const targetUrl = job.route === '/' ? `${origin}/` : `${origin}${job.route}`;
    const response = await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30000 });
    if (response && response.status() >= 400) {
      throw new Error(`HTTP ${response.status()} loading ${targetUrl}`);
    }

    await page.evaluate(async (theme) => {
      document.documentElement.dataset.theme = theme;
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    }, job.theme);
    await page.waitForTimeout(150);

    const outputPath = resolve(outDir, job.filename);
    await page.screenshot({ path: outputPath, fullPage, type: 'png' });
    return outputPath;
  } finally {
    await context.close();
  }
}

async function fileToDataUri(filePath: string): Promise<string> {
  const bytes = await readFile(filePath);
  return `data:image/png;base64,${bytes.toString('base64')}`;
}

interface ComposedCardSpec {
  readonly filename: string;
  readonly width: number;
  readonly height: number;
  readonly headline: string;
  readonly subtitle: string;
  readonly pills: ReadonlyArray<{ readonly label: string; readonly accent?: boolean }>;
}

const GITHUB_SOCIAL_CARD: ComposedCardSpec = {
  filename: 'github-social.png',
  width: 1280,
  height: 640,
  headline: 'Interactive STEM, languages, and art.',
  subtitle:
    'Deterministic interactive learning on Cloudflare Workers and per-user Turso databases.',
  pills: [
    { label: 'studytree.org', accent: true },
    { label: 'AGPLv3 + CC BY-SA 4.0' },
    { label: 'SvelteKit + Turso' },
  ],
};

const OPEN_GRAPH_CARD: ComposedCardSpec = {
  filename: 'og-image.png',
  width: 1200,
  height: 630,
  headline: 'Master STEM, languages, and art.',
  subtitle:
    'Free, interactive lessons from early childhood to graduate level, built to help you fill knowledge gaps.',
  pills: [
    { label: 'studytree.org', accent: true },
    { label: 'Free Forever' },
    { label: 'Pre-K to Graduate' },
  ],
};

function buildComposedCardHtml(
  spec: ComposedCardSpec,
  landingLightUri: string,
  learnDarkUri: string,
): string {
  const copyColWidth = spec.width >= 1260 ? 420 : 400;
  const lightWidth = spec.width >= 1260 ? 556 : 512;
  const lightHeight = Math.round((lightWidth * 900) / 1440);
  const darkWidth = spec.width >= 1260 ? 536 : 494;
  const darkHeight = Math.round((darkWidth * 900) / 1440);
  const stageHeight = spec.height - 136;
  const pillsHtml = spec.pills
    .map((pill) => `<span class="pill${pill.accent ? ' pill-accent' : ''}">${pill.label}</span>`)
    .join('\n          ');

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700&family=Plus+Jakarta+Sans:wght@400;500;600&display=swap"
      rel="stylesheet"
    />
    <style>
      * { box-sizing: border-box; margin: 0; padding: 0; }
      html, body {
        width: ${spec.width}px;
        height: ${spec.height}px;
        overflow: hidden;
        background: #f7f5f0;
        color: #1f2421;
        font-family: "Plus Jakarta Sans", system-ui, sans-serif;
      }
      .canvas {
        width: ${spec.width}px;
        height: ${spec.height}px;
        padding: 48px 54px;
        display: grid;
        grid-template-columns: ${copyColWidth}px 1fr;
        gap: 34px;
        align-items: center;
        background:
          radial-gradient(circle at 86% 14%, rgba(126, 207, 88, 0.14), transparent 46%),
          radial-gradient(circle at 12% 88%, rgba(126, 207, 88, 0.08), transparent 40%),
          #f7f5f0;
      }
      .copy {
        display: flex;
        flex-direction: column;
        gap: 18px;
      }
      .brand {
        display: inline-flex;
        align-items: center;
        gap: 12px;
        font-family: "Outfit", system-ui, sans-serif;
        font-size: 30px;
        font-weight: 700;
        letter-spacing: -0.02em;
      }
      .brand-green { color: #7ecf58; }
      .brand-tm { font-size: 14px; font-weight: 600; color: #5c6660; vertical-align: super; margin-left: 2px; }
      h1 {
        font-family: "Outfit", system-ui, sans-serif;
        font-size: 42px;
        line-height: 1.12;
        letter-spacing: -0.025em;
        color: #1f2421;
      }
      p {
        font-size: 17px;
        line-height: 1.5;
        color: #4b5550;
      }
      .pills {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 6px;
      }
      .pill {
        display: inline-flex;
        align-items: center;
        padding: 6px 12px;
        border-radius: 999px;
        background: #ffffff;
        border: 1px solid #e2dfd7;
        font-size: 13px;
        font-weight: 600;
        color: #2f3a34;
      }
      .pill-accent {
        background: #eef8e8;
        border-color: #bfe4ad;
        color: #2c6718;
      }
      .stage {
        position: relative;
        width: 100%;
        height: ${stageHeight}px;
      }
      .frame {
        position: absolute;
        border-radius: 16px;
        overflow: hidden;
        border: 1px solid rgba(31, 36, 33, 0.12);
        box-shadow: 0 18px 44px rgba(24, 30, 27, 0.14);
        background: #ffffff;
      }
      .frame-light {
        top: 6px;
        left: 0;
        width: ${lightWidth}px;
        height: ${lightHeight}px;
        z-index: 1;
      }
      .frame-dark {
        right: 0;
        bottom: 6px;
        width: ${darkWidth}px;
        height: ${darkHeight}px;
        z-index: 2;
        border-color: rgba(255, 255, 255, 0.14);
        background: #14171a;
        box-shadow: 0 22px 52px rgba(10, 14, 12, 0.34);
      }
      .frame img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: top center;
      }
    </style>
  </head>
  <body>
    <div class="canvas">
      <div class="copy">
        <div class="brand">
          <svg width="34" height="34" viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M18 32V18M18 18C18 11.5 13 6 6 6C6 13 11 18 18 18ZM18 18C18 12.5 22.5 7.5 29.5 7.5C29.5 14.5 25 18 18 18Z" stroke="#7ecf58" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="18" cy="7" r="2.5" fill="#7ecf58" />
          </svg>
          <span>Study<span class="brand-green">Tree</span><span class="brand-tm">&trade;</span></span>
        </div>
        <h1>${spec.headline}</h1>
        <p>${spec.subtitle}</p>
        <div class="pills">
          ${pillsHtml}
        </div>
      </div>
      <div class="stage">
        <div class="frame frame-light">
          <img src="${landingLightUri}" alt="StudyTree landing page in Light mode" />
        </div>
        <div class="frame frame-dark">
          <img src="${learnDarkUri}" alt="StudyTree learn home in Dark mode" />
        </div>
      </div>
    </div>
  </body>
</html>`;
}

async function generateSocialCards(
  browser: Browser,
  origin: string,
  outDir: string,
  capturedFiles: Map<string, string>,
): Promise<readonly ComposedCardSpec[]> {
  const ensureShot = async (route: string, theme: ScreenshotTheme): Promise<string> => {
    const filename = `${routeToSlug(route)}-desktop-${theme}.png`;
    const existing = capturedFiles.get(filename);
    if (existing) return existing;
    const saved = await captureSingleShot(
      browser,
      origin,
      { route, device: 'desktop', theme, filename },
      outDir,
      false,
    );
    capturedFiles.set(filename, saved);
    return saved;
  };

  const landingLightPath = await ensureShot('/', 'light');
  const learnDarkPath = await ensureShot('/learn', 'dark');
  const [landingLightUri, learnDarkUri] = await Promise.all([
    fileToDataUri(landingLightPath),
    fileToDataUri(learnDarkPath),
  ]);

  const specs: readonly ComposedCardSpec[] = [GITHUB_SOCIAL_CARD, OPEN_GRAPH_CARD];
  for (const spec of specs) {
    const context = await browser.newContext({
      viewport: { width: spec.width, height: spec.height },
      deviceScaleFactor: 2,
      reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      await page.setContent(buildComposedCardHtml(spec, landingLightUri, learnDarkUri), {
        waitUntil: 'networkidle',
      });
      await page.evaluate(async () => {
        if (document.fonts && document.fonts.ready) {
          await document.fonts.ready;
        }
      });
      await page.waitForTimeout(100);

      const outputPath = resolve(outDir, spec.filename);
      const pngBuffer = await page.screenshot({ type: 'png' });
      await writeFile(outputPath, pngBuffer);
    } finally {
      await context.close();
    }
  }

  return specs;
}

async function promptInteractiveSelections(
  discoveredRoutes: readonly string[],
  origin: string,
  fromSitemap: boolean,
): Promise<{
  readonly routes: string[];
  readonly devices: DevicePresetName[] | null;
  readonly themes: ScreenshotTheme[];
  readonly includeSocial: boolean;
}> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log(
      `\nRoutes (${fromSitemap ? `discovered from ${origin}/sitemap.xml + public auth` : 'default public catalog'}):`,
    );
    discoveredRoutes.forEach((route, idx) => {
      console.log(`  ${idx + 1}. ${route}`);
    });

    const routeInput = (
      await rl.question('\nSelect routes (numbers, paths, or "all") [all]: ')
    ).trim();
    let selectedRoutes: string[];
    if (!routeInput || routeInput.toLowerCase() === 'all') {
      selectedRoutes = [...discoveredRoutes];
    } else {
      selectedRoutes = [];
      for (const token of splitCsv(routeInput)) {
        const asIndex = Number(token);
        if (Number.isInteger(asIndex) && asIndex >= 1 && asIndex <= discoveredRoutes.length) {
          selectedRoutes.push(discoveredRoutes[asIndex - 1]);
        } else {
          selectedRoutes.push(normalizeRoutePath(token));
        }
      }
      selectedRoutes = [...new Set(selectedRoutes)];
    }

    const deviceInput = (
      await rl.question('Select devices (desktop, mobile, tablet, or "default") [default]: ')
    )
      .trim()
      .toLowerCase();
    let selectedDevices: DevicePresetName[] | null = null;
    if (deviceInput && deviceInput !== 'default') {
      const parsed = splitCsv(deviceInput).filter((d): d is DevicePresetName =>
        VALID_DEVICES.has(d),
      );
      selectedDevices = parsed.length > 0 ? [...new Set(parsed)] : ['desktop'];
    }

    const themeInput = (await rl.question('Select themes (light, dark, or "both") [both]: '))
      .trim()
      .toLowerCase();
    let selectedThemes: ScreenshotTheme[] = ['light', 'dark'];
    if (themeInput && themeInput !== 'both') {
      const parsed = splitCsv(themeInput).filter((t): t is ScreenshotTheme => VALID_THEMES.has(t));
      selectedThemes = parsed.length > 0 ? [...new Set(parsed)] : ['light', 'dark'];
    }

    const socialInput = (
      await rl.question(
        'Generate github-social.png (1280x640) & og-image.png (1200x630)? (Y/n) [Y]: ',
      )
    )
      .trim()
      .toLowerCase();
    const includeSocial = socialInput !== 'n' && socialInput !== 'no';

    return {
      routes: selectedRoutes,
      devices: selectedDevices,
      themes: selectedThemes,
      includeSocial,
    };
  } finally {
    rl.close();
  }
}

function printUsage(): void {
  console.log(
    [
      'StudyTree Screenshot CLI',
      '',
      'Usage:',
      '  npm run screenshots -- [options]',
      '  npm run screenshots:interactive -- [--url=http://localhost:5173]',
      '',
      'Options:',
      `  --url=<origin>            Target origin (default: ${DEFAULT_PUBLIC_ORIGIN})`,
      '  --out=<dir>               Output folder (default: apps/web/.screenshots)',
      '  -i, --interactive         Discover routes from /sitemap.xml and prompt for options',
      '  --routes=/,/learn,...     Comma-separated routes to capture',
      '  --devices=desktop,mobile  Comma-separated devices (desktop, mobile, tablet, social)',
      '  --themes=light,dark       Comma-separated themes (light, dark)',
      '  --no-social               Skip generating github-social.png & og-image.png',
      '  --full-page               Capture full scrollable page instead of viewport',
      '  --browser=auto            auto | msedge | chrome | chromium',
      '  -h, --help                Show this help message',
    ].join('\n'),
  );
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  try {
    return import.meta.url === pathToFileURL(resolve(entry)).href;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  const parsed = parseScreenshotArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(`Error: ${parsed.error}`);
    process.exitCode = 1;
    return;
  }
  if (parsed.help) {
    printUsage();
    return;
  }

  const discovered = await fetchSitemapRoutes(parsed.url);
  let targetRoutes = parsed.routes;
  let targetDevices = parsed.devices;
  let targetThemes = parsed.themes;
  let includeSocial = parsed.includeSocial;

  if (parsed.interactive) {
    const answers = await promptInteractiveSelections(
      discovered.routes,
      parsed.url,
      discovered.fromSitemap,
    );
    targetRoutes = answers.routes;
    targetDevices = answers.devices;
    targetThemes = answers.themes;
    includeSocial = answers.includeSocial;
  }

  const plan = buildCapturePlan({
    routes: targetRoutes,
    devices: targetDevices,
    themes: targetThemes,
    includeSocial,
    discoveredRoutes: discovered.routes,
  });

  if (plan.jobs.length === 0 && !plan.includeSocial) {
    console.log('Nothing selected to capture.');
    return;
  }

  await mkdir(parsed.outDir, { recursive: true });
  const { browser, label } = await launchBrowser(parsed.browser);
  const capturedFiles = new Map<string, string>();
  const writtenFilenames: string[] = [];

  console.log(`Capturing from ${parsed.url} using ${label} -> ${parsed.outDir}`);

  try {
    for (const job of plan.jobs) {
      const savedPath = await captureSingleShot(
        browser,
        parsed.url,
        job,
        parsed.outDir,
        parsed.fullPage,
      );
      capturedFiles.set(job.filename, savedPath);
      writtenFilenames.push(job.filename);
      console.log(`  [ok] ${job.filename} (${job.route} | ${job.device} | ${job.theme})`);
    }

    if (plan.includeSocial) {
      const cards = await generateSocialCards(browser, parsed.url, parsed.outDir, capturedFiles);
      for (const card of cards) {
        writtenFilenames.push(card.filename);
        console.log(`  [ok] ${card.filename} (${card.width}x${card.height})`);
      }
    }
  } finally {
    await browser.close();
  }

  console.log(`\nDone: ${writtenFilenames.length} screenshot(s) saved to ${parsed.outDir}`);
  console.log(`Upload to R2 bucket under "${R2_SCREENSHOTS_PREFIX}/" to serve at:`);
  for (const name of writtenFilenames) {
    console.log(`  ${R2_ASSETS_ORIGIN}/${R2_SCREENSHOTS_PREFIX}/${name}`);
  }
}

if (isDirectExecution()) {
  void main().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Screenshot capture failed: ${message}`);
    process.exitCode = 1;
  });
}
