import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Page } from 'playwright';
import {
  DEFAULT_PRESS_CONCURRENCY,
  MAX_PRESS_CONCURRENCY,
  MIN_PRESS_CONCURRENCY,
  PRESS_ARCHIVE_DIR_NAME,
  PRESS_VIEWPORTS,
  buildPressKitManifest,
  buildPressKitPlan,
  isLocalOrigin,
  isValidHttpUrl,
  parsePressKitArgs,
  planNextArchiveFilename,
  validatePressKitConfig,
  type BrowserPreference,
  type ParsedPressKitArgs,
  type PressAdReelJob,
  type PressBuildMode,
  type PressKitBuildPlan,
  type PressKitConfigFile,
  type PressKitManifestItemInput,
  type PressMarketingPackSpec,
  type PressMatrixMode,
  type PressMotionCaptureJob,
  type PressStillCaptureJob,
  type PressTheme,
} from '#lib/domain/media/press-kit-plan.ts';
import {
  PRESS_ASSETS_ORIGIN,
  getSafeAssetUrl,
  type PressChannelBannerId,
  type PressOgCardId,
} from '#lib/domain/press/press-kit-data.ts';
import { normalizeOrigin } from '#lib/domain/seo/sitemap.ts';
import {
  convertImageToWebp,
  createSplitThemeComposite,
  detectFfmpegCapabilities,
  runPool,
  transcodeVideo,
  type FfmpegCapabilities,
} from './lib/ffmpeg-pool.ts';
import {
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
} from './lib/templates.ts';
import { createZipBuffer, type ZipEntry } from './lib/zip-writer.ts';

const CACHE_VERSION = 2;
const PIPELINE_SIGNATURE = 'studytree-press-kit-pipeline-v2';
const CACHE_FILENAME = '.press-kit-cache.json';

interface CacheEntry {
  readonly inputHash: string;
  readonly sha256: string;
  readonly bytes: number;
  readonly width?: number;
  readonly height?: number;
}

interface BuildCacheFile {
  readonly version: number;
  readonly entries: Record<string, CacheEntry>;
}

interface EffectiveBuildOptions {
  readonly url: string;
  readonly outDir: string;
  readonly mode: PressBuildMode;
  readonly matrix: PressMatrixMode;
  readonly includeAuth: boolean;
  readonly allowRemoteAuth: boolean;
  readonly cpuOnly: boolean;
  readonly force: boolean;
  readonly archive: boolean;
  readonly concurrency: number;
  readonly browser: BrowserPreference;
  readonly plan: PressKitBuildPlan;
}

interface GeneratedArtifactRecord {
  readonly item: PressKitManifestItemInput;
  readonly outputPath: string;
  readonly fromCache: boolean;
}

interface IncrementalArchiveResult {
  readonly status: 'created' | 'skipped' | 'disabled';
  readonly path: string | null;
  readonly version: number;
  readonly bytes: number;
}

interface BuildPressKitSummary {
  readonly outDir: string;
  readonly totalItems: number;
  readonly generatedCount: number;
  readonly cachedCount: number;
  readonly totalBytes: number;
  readonly elapsedSeconds: number;
  readonly ffmpeg: FfmpegCapabilities;
  readonly archive: IncrementalArchiveResult;
}

function getDefaultOutDir(): string {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  return resolve(scriptDir, '..', '.press-kit');
}

function getWorkspaceRoot(): string {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  return resolve(scriptDir, '..');
}

function getDefaultArchiveDir(): string {
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  return resolve(scriptDir, '..', '..', '..', '..', PRESS_ARCHIVE_DIR_NAME);
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return true;
    }
  }
  return false;
}

/**
 * Resolves a user-supplied path and verifies it stays strictly confined inside
 * baseDir, blocking path traversal outside the workspace boundary.
 */
export function resolveConfinedPath(rawPath: string, baseDir: string, label: string): string {
  if (typeof rawPath !== 'string' || rawPath.trim().length === 0 || hasControlChars(rawPath)) {
    throw new RangeError(`${label} must be a non-empty path without control characters.`);
  }
  const normalizedBase = resolve(baseDir);
  const candidate = resolve(normalizedBase, rawPath.trim());
  const rel = relative(normalizedBase, candidate);
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new RangeError(`${label} "${rawPath}" escapes allowed workspace directory.`);
  }
  return candidate;
}

function resolveR2OutputPath(outDir: string, r2Key: string): string {
  const safeUrl = getSafeAssetUrl(r2Key);
  const normalizedKey = safeUrl.slice(`${PRESS_ASSETS_ORIGIN}/`.length);
  return resolveConfinedPath(normalizedKey, outDir, `Asset path (${r2Key})`);
}

function sha256Buffer(data: Uint8Array | string): string {
  return createHash('sha256').update(data).digest('hex');
}

function computeInputHash(parts: Record<string, unknown>): string {
  return sha256Buffer(JSON.stringify({ pipeline: PIPELINE_SIGNATURE, ...parts }));
}

function printHelp(): void {
  const lines = [
    'StudyTree Press-Kit Media Generator',
    '',
    'Usage:',
    '  npm run press-kit:build -- [options]',
    '  npm run press-kit:interactive',
    '',
    'Options:',
    '  --url <origin>             Target site origin (default: https://studytree.org)',
    '  --out <dir>                Output directory (default: apps/web/.press-kit)',
    '  --mode <curated|all-pages> Build curated set or exhaustive route sweep',
    '  --all-pages                Shorthand for --mode all-pages',
    '  --matrix <smart|full>      Smart Pairing Matrix (default) or full cartesian matrix',
    '  --themes <light,dark>      Comma-separated themes (default: light,dark)',
    '  --formats <csv>            png-2x,webp-lossless,svg-brand,zip-bundle,r2-manifest',
    '  --video-formats <csv>      mp4-h264,webm,webp-anim,gif',
    '  --concurrency <1..12>      Parallel BrowserContext workers (default: 4)',
    '  --browser <name>           auto, msedge, chrome, or chromium (default: auto)',
    '  --config <json>            Path to a validated JSON configuration file',
    '  --include-auth             Include /account and /admin using local env credentials',
    '  --allow-remote-auth        Allow --include-auth against a non-localhost origin',
    '  --cpu-only                 Skip GPU encoder probing and use libx264 directly',
    '  --force                    Ignore incremental hash cache and rebuild everything',
    '  --no-archive               Skip writing an incremental ZIP snapshot in ../press-kit-archives/',
    '  --interactive, -i          Run interactive configuration prompts',
    '  --help, -h                 Show this help message',
  ];
  console.log(lines.join('\n'));
}

function detectExplicitFlags(argv: readonly string[]): Set<string> {
  const flags = new Set<string>();
  for (const token of argv) {
    if (!token.startsWith('-')) continue;
    const eqIndex = token.indexOf('=');
    const name = eqIndex === -1 ? token : token.slice(0, eqIndex);
    flags.add(name);
  }
  return flags;
}

async function loadValidatedConfig(
  rawConfigPath: string,
  workspaceRoot: string,
): Promise<PressKitConfigFile> {
  const confined = resolveConfinedPath(rawConfigPath, workspaceRoot, '--config');
  const rawText = await readFile(confined, 'utf8');
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to parse --config JSON (${rawConfigPath}): ${detail}`, {
      cause: error,
    });
  }
  const validated = validatePressKitConfig(parsedJson);
  if (!validated.ok) {
    throw new Error(`Invalid --config file: ${validated.error}`);
  }
  return validated.config;
}

async function promptInteractiveOptions(
  current: EffectiveBuildOptions,
): Promise<EffectiveBuildOptions> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('\nStudyTree Press-Kit Interactive Builder\n');

    const urlAnswer = (await rl.question(`Target origin [${current.url}]: `)).trim();
    const url = urlAnswer && isValidHttpUrl(urlAnswer) ? normalizeOrigin(urlAnswer) : current.url;

    const modeAnswer = (await rl.question(`Build mode (curated, all-pages) [${current.mode}]: `))
      .trim()
      .toLowerCase();
    const mode: PressBuildMode = modeAnswer === 'all-pages' ? 'all-pages' : current.mode;

    const matrixAnswer = (await rl.question(`Matrix (smart, full) [${current.matrix}]: `))
      .trim()
      .toLowerCase();
    const matrix: PressMatrixMode = matrixAnswer === 'full' ? 'full' : current.matrix;

    const themesAnswer = (await rl.question('Themes (light, dark, or both) [both]: '))
      .trim()
      .toLowerCase();
    let themes: readonly PressTheme[] = ['light', 'dark'];
    if (themesAnswer === 'light') {
      themes = ['light'];
    } else if (themesAnswer === 'dark') {
      themes = ['dark'];
    }

    const authAnswer = (await rl.question('Include authenticated routes? (y/N) [N]: '))
      .trim()
      .toLowerCase();
    const includeAuth = authAnswer === 'y' || authAnswer === 'yes';

    const cpuAnswer = (await rl.question('Force CPU-only libx264 encoding? (y/N) [N]: '))
      .trim()
      .toLowerCase();
    const cpuOnly = cpuAnswer === 'y' || cpuAnswer === 'yes' ? true : current.cpuOnly;

    const concAnswer = (
      await rl.question(
        `Parallel BrowserContext workers (${MIN_PRESS_CONCURRENCY}..${MAX_PRESS_CONCURRENCY}) [${current.concurrency}]: `,
      )
    ).trim();
    const parsedConc = Number(concAnswer);
    const concurrency =
      concAnswer &&
      Number.isSafeInteger(parsedConc) &&
      parsedConc >= MIN_PRESS_CONCURRENCY &&
      parsedConc <= MAX_PRESS_CONCURRENCY
        ? parsedConc
        : current.concurrency;

    const forceAnswer = (await rl.question('Force full rebuild (ignore cache)? (y/N) [N]: '))
      .trim()
      .toLowerCase();
    const force = forceAnswer === 'y' || forceAnswer === 'yes' ? true : current.force;

    if (includeAuth && !isLocalOrigin(url) && !current.allowRemoteAuth) {
      throw new Error(
        'Refusing authenticated capture against a non-local origin without --allow-remote-auth.',
      );
    }

    const plan = buildPressKitPlan({
      mode,
      matrix,
      includeAuth,
      themes,
      formats: current.plan.imageOutputs,
      videoFormats: current.plan.videoFormats,
    });

    return {
      ...current,
      url,
      mode,
      matrix,
      includeAuth,
      cpuOnly,
      force,
      concurrency,
      plan,
    };
  } finally {
    rl.close();
  }
}

async function loadBuildCache(cachePath: string, force: boolean): Promise<BuildCacheFile> {
  if (force) {
    return { version: CACHE_VERSION, entries: {} };
  }
  try {
    const raw = await readFile(cachePath, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BuildCacheFile>;
    if (
      parsed &&
      parsed.version === CACHE_VERSION &&
      parsed.entries &&
      typeof parsed.entries === 'object' &&
      !Array.isArray(parsed.entries)
    ) {
      return { version: CACHE_VERSION, entries: { ...parsed.entries } };
    }
  } catch {
    // Missing or unreadable cache simply starts clean.
  }
  return { version: CACHE_VERSION, entries: {} };
}

async function saveBuildCache(cachePath: string, cache: BuildCacheFile): Promise<void> {
  await mkdir(dirname(cachePath), { recursive: true });
  await writeFile(cachePath, `${JSON.stringify(cache, null, 2)}\n`, 'utf8');
}

async function checkCacheHit(
  cache: BuildCacheFile,
  r2Key: string,
  outputPath: string,
  inputHash: string,
  force: boolean,
): Promise<CacheEntry | null> {
  if (force) return null;
  const entry = cache.entries[r2Key];
  if (!entry || entry.inputHash !== inputHash) {
    return null;
  }
  try {
    const info = await stat(outputPath);
    if (info.isFile() && info.size === entry.bytes) {
      return entry;
    }
  } catch {
    return null;
  }
  return null;
}

async function recordGeneratedFile(options: {
  readonly cache: BuildCacheFile;
  readonly r2Key: string;
  readonly outputPath: string;
  readonly inputHash: string;
  readonly category: PressKitManifestItemInput['category'];
  readonly format: string;
  readonly width?: number;
  readonly height?: number;
  readonly altText: string;
}): Promise<GeneratedArtifactRecord> {
  const data = await readFile(options.outputPath);
  const sha256 = sha256Buffer(data);
  const bytes = data.byteLength;
  options.cache.entries[options.r2Key] = {
    inputHash: options.inputHash,
    sha256,
    bytes,
    ...(options.width !== undefined ? { width: options.width } : {}),
    ...(options.height !== undefined ? { height: options.height } : {}),
  };
  return {
    outputPath: options.outputPath,
    fromCache: false,
    item: {
      r2Key: options.r2Key,
      category: options.category,
      format: options.format,
      ...(options.width !== undefined ? { width: options.width } : {}),
      ...(options.height !== undefined ? { height: options.height } : {}),
      bytes,
      sha256,
      altText: options.altText,
    },
  };
}

function buildCachedRecord(options: {
  readonly entry: CacheEntry;
  readonly r2Key: string;
  readonly outputPath: string;
  readonly category: PressKitManifestItemInput['category'];
  readonly format: string;
  readonly width?: number;
  readonly height?: number;
  readonly altText: string;
}): GeneratedArtifactRecord {
  const width = options.width ?? options.entry.width;
  const height = options.height ?? options.entry.height;
  return {
    outputPath: options.outputPath,
    fromCache: true,
    item: {
      r2Key: options.r2Key,
      category: options.category,
      format: options.format,
      ...(width !== undefined ? { width } : {}),
      ...(height !== undefined ? { height } : {}),
      bytes: options.entry.bytes,
      sha256: options.entry.sha256,
      altText: options.altText,
    },
  };
}

async function launchSharedBrowser(preference: BrowserPreference): Promise<{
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

const FONT_FACES_TO_PRELOAD: readonly string[] = [
  '500 48px Outfit',
  '700 48px Outfit',
  '500 24px "Plus Jakarta Sans"',
  '700 24px "Plus Jakarta Sans"',
  '600 24px "JetBrains Mono"',
] as const;

async function waitForFontsAndPaint(page: Page): Promise<void> {
  await page.evaluate(async (faces) => {
    if (document.fonts) {
      await Promise.allSettled(faces.map((face) => document.fonts.load(face).catch(() => [])));
      await Promise.race([document.fonts.ready, new Promise<void>((res) => setTimeout(res, 6000))]);
    }
    await new Promise<void>((res) => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => res());
      });
    });
  }, FONT_FACES_TO_PRELOAD);
  await page.waitForTimeout(220);
}

async function settleFontsAndTheme(page: Page, theme: PressTheme): Promise<void> {
  await page.evaluate((activeTheme) => {
    document.documentElement.dataset.theme = activeTheme;
  }, theme);
  await waitForFontsAndPaint(page);
}

async function renderHtmlToPngBuffer(options: {
  readonly browser: Browser;
  readonly html: string;
  readonly width: number;
  readonly height: number;
  readonly deviceScaleFactor?: number;
}): Promise<Buffer> {
  const context = await options.browser.newContext({
    viewport: { width: options.width, height: options.height },
    deviceScaleFactor: options.deviceScaleFactor ?? 1,
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    await page.setContent(options.html, { waitUntil: 'load', timeout: 20_000 });
    await waitForFontsAndPaint(page);
    return await page.screenshot({ type: 'png' });
  } finally {
    await context.close();
  }
}

async function acquireAuthStorageState(
  browser: Browser,
  origin: string,
): Promise<Awaited<ReturnType<BrowserContext['storageState']>> | null> {
  const email = process.env.PRESS_DEMO_EMAIL?.trim() ?? '';
  const password = process.env.PRESS_DEMO_PASSWORD?.trim() ?? '';
  if (!email || !password) {
    console.log(
      'Skipping authenticated routes: PRESS_DEMO_EMAIL and PRESS_DEMO_PASSWORD are not set.',
    );
    return null;
  }

  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  try {
    const page = await context.newPage();
    const response = await page.goto(`${origin}/login`, {
      waitUntil: 'networkidle',
      timeout: 30_000,
    });
    if (response && response.status() >= 400) {
      throw new Error(`HTTP ${response.status()} loading /login.`);
    }

    await page.fill('#login-email', email);
    await page.fill('#login-password', password);
    await Promise.all([
      page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: 15_000 }),
      page.click('button[type="submit"]'),
    ]);

    return await context.storageState();
  } catch (error) {
    const reason = error instanceof Error ? error.message.split('\n')[0] : 'login failed';
    console.warn(`Authenticated session setup failed (${reason}); skipping auth-only routes.`);
    return null;
  } finally {
    await context.close();
  }
}

async function captureRawRoutePng(options: {
  readonly browser: Browser;
  readonly origin: string;
  readonly route: string;
  readonly viewportId: PressStillCaptureJob['viewport'];
  readonly theme: PressTheme;
  readonly fullPage: boolean;
  readonly statePreset?: PressStillCaptureJob['statePreset'];
  readonly storageState?: Awaited<ReturnType<BrowserContext['storageState']>> | null;
}): Promise<Buffer> {
  const preset = PRESS_VIEWPORTS[options.viewportId];
  const parsedOrigin = new URL(options.origin);
  const context = await options.browser.newContext({
    viewport: { width: preset.width, height: preset.height },
    deviceScaleFactor: preset.deviceScaleFactor,
    isMobile: preset.isMobile,
    hasTouch: preset.hasTouch,
    colorScheme: options.theme,
    reducedMotion: options.statePreset === 'subitizing-feedback' ? 'no-preference' : 'reduce',
    ...(options.storageState ? { storageState: options.storageState } : {}),
  });

  try {
    await context.addCookies([
      {
        name: 'st_theme',
        value: options.theme,
        domain: parsedOrigin.hostname,
        path: '/',
        sameSite: 'Lax',
      },
    ]);

    const page = await context.newPage();
    await page.emulateMedia({
      colorScheme: options.theme,
      reducedMotion: options.statePreset === 'subitizing-feedback' ? 'no-preference' : 'reduce',
    });

    const targetUrl =
      options.route === '/' ? `${options.origin}/` : `${options.origin}${options.route}`;
    const response = await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30_000 });
    if (response && response.status() >= 400) {
      throw new Error(`HTTP ${response.status()} loading ${targetUrl}`);
    }

    await settleFontsAndTheme(page, options.theme);

    if (options.statePreset === 'subitizing-feedback') {
      const showDotsBtn = page.getByRole('button', { name: /show dots/i });
      if (await showDotsBtn.isVisible().catch(() => false)) {
        await showDotsBtn.click();
        await page.waitForTimeout(1050);
      }
      const keyBtn = page.locator('.keypad-slot button:not(:disabled)').first();
      if (await keyBtn.isVisible().catch(() => false)) {
        await keyBtn.click();
        await page.waitForTimeout(260);
      }
    }

    return await page.screenshot({ fullPage: options.fullPage, type: 'png' });
  } finally {
    await context.close();
  }
}

async function executeStillJob(options: {
  readonly browser: Browser;
  readonly origin: string;
  readonly outDir: string;
  readonly tmpDir: string;
  readonly job: PressStillCaptureJob;
  readonly cache: BuildCacheFile;
  readonly force: boolean;
  readonly ffmpegAvailable: boolean;
  readonly storageState: Awaited<ReturnType<BrowserContext['storageState']>> | null;
}): Promise<GeneratedArtifactRecord | null> {
  const { job } = options;
  if (job.requiresAuth && !options.storageState) {
    return null;
  }
  if (job.representation === 'split-theme' && !options.ffmpegAvailable) {
    console.warn(`Skipping ${job.r2Key}: ffmpeg is required for split-theme composites.`);
    return null;
  }

  const outputPath = resolveR2OutputPath(options.outDir, job.r2Key);
  const preset = PRESS_VIEWPORTS[job.viewport];
  const inputHash = computeInputHash({
    kind: 'still',
    origin: options.origin,
    route: job.route,
    viewport: job.viewport,
    representation: job.representation,
    theme: job.theme,
    statePreset: job.statePreset ?? 'default',
  });

  const category: PressKitManifestItemInput['category'] = job.r2Key.startsWith('press/stills/')
    ? 'still'
    : 'screenshot';

  const expectedDims =
    job.representation === 'browser-frame'
      ? job.viewport === 'tablet'
        ? { width: 1040, height: 1260 }
        : { width: 1600, height: 1040 }
      : job.representation === 'device-frame'
        ? job.viewport === 'mobile-landscape'
          ? { width: 1120, height: 640 }
          : { width: 640, height: 1040 }
        : {
            width: preset.width * preset.deviceScaleFactor,
            height: preset.height * preset.deviceScaleFactor,
          };

  const cached = await checkCacheHit(
    options.cache,
    job.r2Key,
    outputPath,
    inputHash,
    options.force,
  );
  if (cached) {
    return buildCachedRecord({
      entry: cached,
      r2Key: job.r2Key,
      outputPath,
      category,
      format: 'png',
      width: job.representation === 'full-page' ? undefined : expectedDims.width,
      height: job.representation === 'full-page' ? undefined : expectedDims.height,
      altText: job.altText,
    });
  }

  await mkdir(dirname(outputPath), { recursive: true });

  if (job.representation === 'split-theme') {
    const [lightBuf, darkBuf] = await Promise.all([
      captureRawRoutePng({
        browser: options.browser,
        origin: options.origin,
        route: job.route,
        viewportId: job.viewport,
        theme: 'light',
        fullPage: false,
        statePreset: job.statePreset,
        storageState: job.requiresAuth ? options.storageState : null,
      }),
      captureRawRoutePng({
        browser: options.browser,
        origin: options.origin,
        route: job.route,
        viewportId: job.viewport,
        theme: 'dark',
        fullPage: false,
        statePreset: job.statePreset,
        storageState: job.requiresAuth ? options.storageState : null,
      }),
    ]);

    const lightTmp = resolve(options.tmpDir, `${job.id}-light.png`);
    const darkTmp = resolve(options.tmpDir, `${job.id}-dark.png`);
    await mkdir(options.tmpDir, { recursive: true });
    await Promise.all([writeFile(lightTmp, lightBuf), writeFile(darkTmp, darkBuf)]);
    await createSplitThemeComposite(lightTmp, darkTmp, outputPath);
  } else if (job.representation === 'browser-frame') {
    const activeTheme: PressTheme = job.theme === 'dark' ? 'dark' : 'light';
    const rawBuf = await captureRawRoutePng({
      browser: options.browser,
      origin: options.origin,
      route: job.route,
      viewportId: job.viewport,
      theme: activeTheme,
      fullPage: false,
      statePreset: job.statePreset,
      storageState: job.requiresAuth ? options.storageState : null,
    });
    const dataUri = `data:image/png;base64,${rawBuf.toString('base64')}`;
    const urlLabel = job.route === '/' ? 'studytree.org' : `studytree.org${job.route}`;
    const html = renderBrowserFrameHtml(
      dataUri,
      activeTheme,
      urlLabel,
      expectedDims.width,
      expectedDims.height,
    );
    const framedBuf = await renderHtmlToPngBuffer({
      browser: options.browser,
      html,
      width: expectedDims.width,
      height: expectedDims.height,
      deviceScaleFactor: 1,
    });
    await writeFile(outputPath, framedBuf);
  } else if (job.representation === 'device-frame') {
    const activeTheme: PressTheme = job.theme === 'dark' ? 'dark' : 'light';
    const rawBuf = await captureRawRoutePng({
      browser: options.browser,
      origin: options.origin,
      route: job.route,
      viewportId: job.viewport,
      theme: activeTheme,
      fullPage: false,
      statePreset: job.statePreset,
      storageState: job.requiresAuth ? options.storageState : null,
    });
    const dataUri = `data:image/png;base64,${rawBuf.toString('base64')}`;
    const orientation = job.viewport === 'mobile-landscape' ? 'landscape' : 'portrait';
    const html = renderDeviceFrameHtml(dataUri, activeTheme, orientation);
    const framedBuf = await renderHtmlToPngBuffer({
      browser: options.browser,
      html,
      width: expectedDims.width,
      height: expectedDims.height,
      deviceScaleFactor: 1,
    });
    await writeFile(outputPath, framedBuf);
  } else {
    const activeTheme: PressTheme = job.theme === 'dark' ? 'dark' : 'light';
    const rawBuf = await captureRawRoutePng({
      browser: options.browser,
      origin: options.origin,
      route: job.route,
      viewportId: job.viewport,
      theme: activeTheme,
      fullPage: job.representation === 'full-page',
      statePreset: job.statePreset,
      storageState: job.requiresAuth ? options.storageState : null,
    });
    await writeFile(outputPath, rawBuf);
  }

  return await recordGeneratedFile({
    cache: options.cache,
    r2Key: job.r2Key,
    outputPath,
    inputHash,
    category,
    format: 'png',
    width: job.representation === 'full-page' ? undefined : expectedDims.width,
    height: job.representation === 'full-page' ? undefined : expectedDims.height,
    altText: job.altText,
  });
}

async function performLiveMotionChoreography(
  page: Page,
  job: PressMotionCaptureJob,
): Promise<void> {
  if (job.id === 'hover-waves-video') {
    const cards = page.locator('.course-card');
    const count = await cards.count();
    for (let idx = 0; idx < Math.min(3, count); idx += 1) {
      const box = await cards.nth(idx).boundingBox();
      if (box) {
        await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45, { steps: 14 });
        await page.waitForTimeout(2300);
      }
    }
    await page.mouse.move(40, 40, { steps: 10 });
    await page.waitForTimeout(700);
    return;
  }

  if (job.id === 'inline-preview-video') {
    await page.waitForTimeout(600);
    const liveCard = page.locator('.course-card--live').first();
    if (await liveCard.isVisible().catch(() => false)) {
      await liveCard.click();
      await page.waitForTimeout(900);
    }
    const showDotsBtn = page.getByRole('button', { name: /show dots/i });
    if (await showDotsBtn.isVisible().catch(() => false)) {
      await showDotsBtn.click();
      await page.waitForTimeout(1400);
    }
    const key5 = page.getByRole('button', { name: /^5$/ }).first();
    if (await key5.isVisible().catch(() => false)) {
      await key5.click();
      await page.waitForTimeout(2200);
    }
    const fullLessonLink = page.getByRole('link', { name: /open full lesson/i }).first();
    if (await fullLessonLink.isVisible().catch(() => false)) {
      await fullLessonLink.hover();
      await page.waitForTimeout(1600);
    }
    return;
  }

  if (job.id === 'layout-switch-video') {
    await page.waitForTimeout(700);
    const trigger = page.locator('button[aria-label="Quick preferences"]').first();
    if (await trigger.isVisible().catch(() => false)) {
      await trigger.click();
      await page.waitForTimeout(900);
    }
    const compactBtn = page.getByRole('radio', { name: /compact/i }).first();
    if (await compactBtn.isVisible().catch(() => false)) {
      await compactBtn.click();
      await page.waitForTimeout(1300);
    }
    const browseBtn = page.getByRole('radio', { name: /browse/i }).first();
    if (await browseBtn.isVisible().catch(() => false)) {
      await browseBtn.click();
      await page.waitForTimeout(1300);
    }
    const darkBtn = page.getByRole('radio', { name: /dark/i }).first();
    if (await darkBtn.isVisible().catch(() => false)) {
      await darkBtn.click();
      await page.waitForTimeout(1500);
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(1400);
    return;
  }

  if (job.id === 'lesson-flow-video') {
    for (let round = 0; round < 2; round += 1) {
      const showDotsBtn = page.getByRole('button', { name: /show dots/i });
      if (await showDotsBtn.isVisible().catch(() => false)) {
        await showDotsBtn.click();
        await page.waitForTimeout(1300);
      }
      const keyBtn = page.locator('.keypad-slot button:not(:disabled)').last();
      if (await keyBtn.isVisible().catch(() => false)) {
        await keyBtn.click();
        await page.waitForTimeout(1600);
      }
      const nextBtn = page.getByRole('button', { name: /^next$/i }).first();
      if (await nextBtn.isVisible().catch(() => false)) {
        await nextBtn.click();
        await page.waitForTimeout(900);
      }
    }
    await page.waitForTimeout(1000);
    return;
  }

  const adultRadio = page.getByRole('radio', { name: /18 or older/i }).first();
  if (await adultRadio.isVisible().catch(() => false)) {
    await adultRadio.scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    for (let clickIdx = 0; clickIdx < 10; clickIdx += 1) {
      await adultRadio.click();
      await page.waitForTimeout(240);
    }
    await page.waitForTimeout(1800);
  }
}

function buildVideoVariantR2Keys(
  primaryMp4R2Key: string,
  videoFormats: readonly PressMotionCaptureJob['videoFormats'][number][],
): {
  readonly mp4?: string;
  readonly webm?: string;
  readonly webpAnim?: string;
  readonly gif?: string;
} {
  const base = primaryMp4R2Key.replace(/\.mp4$/, '');
  const formatSet = new Set(videoFormats);
  return {
    ...(formatSet.has('mp4-h264') ? { mp4: `${base}.mp4` } : {}),
    ...(formatSet.has('webm') ? { webm: `${base}.webm` } : {}),
    ...(formatSet.has('webp-anim') ? { webpAnim: `${base}-anim.webp` } : {}),
    ...(formatSet.has('gif') ? { gif: `${base}.gif` } : {}),
  };
}

async function executeMotionClipJob(options: {
  readonly browser: Browser;
  readonly origin: string;
  readonly outDir: string;
  readonly tmpVideoDir: string;
  readonly job: PressMotionCaptureJob;
  readonly cache: BuildCacheFile;
  readonly force: boolean;
  readonly ffmpeg: FfmpegCapabilities;
}): Promise<GeneratedArtifactRecord[]> {
  const { job } = options;
  const preset = PRESS_VIEWPORTS[job.viewport];
  const variantKeys = buildVideoVariantR2Keys(job.r2Key, job.videoFormats);
  const inputHash = computeInputHash({
    kind: 'motion-clip',
    origin: options.origin,
    id: job.id,
    route: job.route,
    viewport: job.viewport,
    fps: job.fps,
    formats: job.videoFormats,
    encoder: options.ffmpeg.videoEncoder,
  });

  const expectedOutputs: Array<{
    readonly r2Key: string;
    readonly format: string;
    readonly path: string;
  }> = [];

  if (variantKeys.mp4) {
    expectedOutputs.push({
      r2Key: variantKeys.mp4,
      format: 'mp4',
      path: resolveR2OutputPath(options.outDir, variantKeys.mp4),
    });
  }
  if (variantKeys.webm) {
    expectedOutputs.push({
      r2Key: variantKeys.webm,
      format: 'webm',
      path: resolveR2OutputPath(options.outDir, variantKeys.webm),
    });
  }
  if (variantKeys.webpAnim) {
    expectedOutputs.push({
      r2Key: variantKeys.webpAnim,
      format: 'webp',
      path: resolveR2OutputPath(options.outDir, variantKeys.webpAnim),
    });
  }
  if (variantKeys.gif) {
    expectedOutputs.push({
      r2Key: variantKeys.gif,
      format: 'gif',
      path: resolveR2OutputPath(options.outDir, variantKeys.gif),
    });
  }
  const posterPath = resolveR2OutputPath(options.outDir, job.posterR2Key);
  expectedOutputs.push({ r2Key: job.posterR2Key, format: 'webp', path: posterPath });

  const cachedHits = await Promise.all(
    expectedOutputs.map((out) =>
      checkCacheHit(options.cache, out.r2Key, out.path, inputHash, options.force),
    ),
  );
  if (cachedHits.every((hit) => hit !== null)) {
    return expectedOutputs.map((out, index) =>
      buildCachedRecord({
        entry: cachedHits[index] as CacheEntry,
        r2Key: out.r2Key,
        outputPath: out.path,
        category: 'reel',
        format: out.format,
        width: preset.width,
        height: preset.height,
        altText: job.altText,
      }),
    );
  }

  await mkdir(options.tmpVideoDir, { recursive: true });
  const parsedOrigin = new URL(options.origin);
  const context = await options.browser.newContext({
    viewport: { width: preset.width, height: preset.height },
    deviceScaleFactor: 1,
    colorScheme: 'light',
    reducedMotion: 'no-preference',
    recordVideo: {
      dir: options.tmpVideoDir,
      size: { width: preset.width, height: preset.height },
    },
  });

  let rawVideoPath: string | null = null;
  let trimStartSeconds: number;
  try {
    await context.addCookies([
      {
        name: 'st_theme',
        value: 'light',
        domain: parsedOrigin.hostname,
        path: '/',
        sameSite: 'Lax',
      },
    ]);

    const recordingStartMs = Date.now();
    const page = await context.newPage();
    const targetUrl = job.route === '/' ? `${options.origin}/` : `${options.origin}${job.route}`;
    const response = await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30_000 });
    if (response && response.status() >= 400) {
      throw new Error(`HTTP ${response.status()} loading ${targetUrl}`);
    }
    await settleFontsAndTheme(page, 'light');
    trimStartSeconds = Math.max(0, (Date.now() - recordingStartMs) / 1000);
    await performLiveMotionChoreography(page, job);

    const videoHandle = page.video();
    await context.close();
    if (videoHandle) {
      rawVideoPath = await videoHandle.path();
    }
  } catch (error) {
    await context.close().catch(() => undefined);
    throw error;
  }

  if (!rawVideoPath) {
    throw new Error(`Playwright did not produce a video recording for ${job.id}.`);
  }

  for (const out of expectedOutputs) {
    await mkdir(dirname(out.path), { recursive: true });
  }

  await transcodeVideo(
    rawVideoPath,
    {
      mp4: variantKeys.mp4 ? resolveR2OutputPath(options.outDir, variantKeys.mp4) : undefined,
      webm: variantKeys.webm ? resolveR2OutputPath(options.outDir, variantKeys.webm) : undefined,
      webpAnim: variantKeys.webpAnim
        ? resolveR2OutputPath(options.outDir, variantKeys.webpAnim)
        : undefined,
      gif: variantKeys.gif ? resolveR2OutputPath(options.outDir, variantKeys.gif) : undefined,
      posterWebp: posterPath,
    },
    {
      encoder: options.ffmpeg.videoEncoder,
      fps: job.fps,
      width: preset.width,
      height: preset.height,
      trimStartSeconds,
      posterSeekSeconds: Math.min(2.0, job.durationSeconds * 0.35),
    },
  );

  const records: GeneratedArtifactRecord[] = [];
  for (const out of expectedOutputs) {
    records.push(
      await recordGeneratedFile({
        cache: options.cache,
        r2Key: out.r2Key,
        outputPath: out.path,
        inputHash,
        category: 'reel',
        format: out.format,
        width: preset.width,
        height: preset.height,
        altText: job.altText,
      }),
    );
  }
  return records;
}

async function executeAdReelJob(options: {
  readonly browser: Browser;
  readonly outDir: string;
  readonly tmpVideoDir: string;
  readonly job: PressAdReelJob;
  readonly cache: BuildCacheFile;
  readonly force: boolean;
  readonly ffmpeg: FfmpegCapabilities;
}): Promise<GeneratedArtifactRecord[]> {
  const { job } = options;
  const variantKeys = buildVideoVariantR2Keys(job.r2Key, job.videoFormats);
  const inputHash = computeInputHash({
    kind: 'ad-reel',
    id: job.id,
    width: job.width,
    height: job.height,
    durationSeconds: job.durationSeconds,
    formats: job.videoFormats,
    encoder: options.ffmpeg.videoEncoder,
  });

  const expectedOutputs: Array<{
    readonly r2Key: string;
    readonly format: string;
    readonly path: string;
  }> = [];

  if (variantKeys.mp4) {
    expectedOutputs.push({
      r2Key: variantKeys.mp4,
      format: 'mp4',
      path: resolveR2OutputPath(options.outDir, variantKeys.mp4),
    });
  }
  if (variantKeys.webm) {
    expectedOutputs.push({
      r2Key: variantKeys.webm,
      format: 'webm',
      path: resolveR2OutputPath(options.outDir, variantKeys.webm),
    });
  }
  if (variantKeys.webpAnim) {
    expectedOutputs.push({
      r2Key: variantKeys.webpAnim,
      format: 'webp',
      path: resolveR2OutputPath(options.outDir, variantKeys.webpAnim),
    });
  }
  if (variantKeys.gif) {
    expectedOutputs.push({
      r2Key: variantKeys.gif,
      format: 'gif',
      path: resolveR2OutputPath(options.outDir, variantKeys.gif),
    });
  }
  const posterPath = resolveR2OutputPath(options.outDir, job.posterR2Key);
  expectedOutputs.push({ r2Key: job.posterR2Key, format: 'webp', path: posterPath });

  const cachedHits = await Promise.all(
    expectedOutputs.map((out) =>
      checkCacheHit(options.cache, out.r2Key, out.path, inputHash, options.force),
    ),
  );
  if (cachedHits.every((hit) => hit !== null)) {
    return expectedOutputs.map((out, index) =>
      buildCachedRecord({
        entry: cachedHits[index] as CacheEntry,
        r2Key: out.r2Key,
        outputPath: out.path,
        category: 'ad',
        format: out.format,
        width: job.width,
        height: job.height,
        altText: job.altText,
      }),
    );
  }

  await mkdir(options.tmpVideoDir, { recursive: true });
  const context = await options.browser.newContext({
    viewport: { width: job.width, height: job.height },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
    recordVideo: {
      dir: options.tmpVideoDir,
      size: { width: job.width, height: job.height },
    },
  });

  let rawVideoPath: string | null = null;
  let trimStartSeconds: number;
  try {
    const recordingStartMs = Date.now();
    const page = await context.newPage();
    await page.setContent(renderAdReelHtml(job.id, 'light'), {
      waitUntil: 'load',
      timeout: 20_000,
    });
    await waitForFontsAndPaint(page);
    trimStartSeconds = Math.max(0, (Date.now() - recordingStartMs) / 1000);
    await page.evaluate(() => {
      document.body.classList.add('reel-playing');
    });
    await page.waitForTimeout(Math.round(job.durationSeconds * 1000) + 300);
    const videoHandle = page.video();
    await context.close();
    if (videoHandle) {
      rawVideoPath = await videoHandle.path();
    }
  } catch (error) {
    await context.close().catch(() => undefined);
    throw error;
  }

  if (!rawVideoPath) {
    throw new Error(`Playwright did not produce a video recording for ${job.id}.`);
  }

  for (const out of expectedOutputs) {
    await mkdir(dirname(out.path), { recursive: true });
  }

  await transcodeVideo(
    rawVideoPath,
    {
      mp4: variantKeys.mp4 ? resolveR2OutputPath(options.outDir, variantKeys.mp4) : undefined,
      webm: variantKeys.webm ? resolveR2OutputPath(options.outDir, variantKeys.webm) : undefined,
      webpAnim: variantKeys.webpAnim
        ? resolveR2OutputPath(options.outDir, variantKeys.webpAnim)
        : undefined,
      gif: variantKeys.gif ? resolveR2OutputPath(options.outDir, variantKeys.gif) : undefined,
      posterWebp: posterPath,
    },
    {
      encoder: options.ffmpeg.videoEncoder,
      fps: job.fps,
      width: job.width,
      height: job.height,
      trimStartSeconds,
      durationSeconds: job.durationSeconds,
      posterSeekSeconds: 3.4,
    },
  );

  const records: GeneratedArtifactRecord[] = [];
  for (const out of expectedOutputs) {
    records.push(
      await recordGeneratedFile({
        cache: options.cache,
        r2Key: out.r2Key,
        outputPath: out.path,
        inputHash,
        category: 'ad',
        format: out.format,
        width: job.width,
        height: job.height,
        altText: job.altText,
      }),
    );
  }
  return records;
}

async function generateMarketingPack(options: {
  readonly browser: Browser;
  readonly outDir: string;
  readonly pack: PressMarketingPackSpec;
  readonly cache: BuildCacheFile;
  readonly force: boolean;
  readonly ffmpegAvailable: boolean;
}): Promise<GeneratedArtifactRecord[]> {
  const { pack } = options;
  const results: GeneratedArtifactRecord[] = [];

  const writeOrUseCachedBytes = async (spec: {
    readonly r2Key: string;
    readonly category: PressKitManifestItemInput['category'];
    readonly format: string;
    readonly width?: number;
    readonly height?: number;
    readonly altText: string;
    readonly inputHash: string;
    readonly produce: () => Promise<Uint8Array | string>;
  }): Promise<GeneratedArtifactRecord> => {
    const outputPath = resolveR2OutputPath(options.outDir, spec.r2Key);
    const cached = await checkCacheHit(
      options.cache,
      spec.r2Key,
      outputPath,
      spec.inputHash,
      options.force,
    );
    if (cached) {
      return buildCachedRecord({
        entry: cached,
        r2Key: spec.r2Key,
        outputPath,
        category: spec.category,
        format: spec.format,
        width: spec.width,
        height: spec.height,
        altText: spec.altText,
      });
    }
    await mkdir(dirname(outputPath), { recursive: true });
    const data = await spec.produce();
    await writeFile(outputPath, data);
    return await recordGeneratedFile({
      cache: options.cache,
      r2Key: spec.r2Key,
      outputPath,
      inputHash: spec.inputHash,
      category: spec.category,
      format: spec.format,
      width: spec.width,
      height: spec.height,
      altText: spec.altText,
    });
  };

  if (
    pack.id === 'og-general' ||
    pack.id === 'github-social' ||
    pack.id === 'og-subitizing' ||
    pack.id === 'og-press'
  ) {
    const cardId: PressOgCardId = pack.id;
    const pngKey = pack.r2Keys[0];
    const webpKey = pack.r2Keys[1];
    const pngHash = computeInputHash({
      kind: 'og-png',
      cardId,
      width: pack.width,
      height: pack.height,
    });

    const pngRecord = await writeOrUseCachedBytes({
      r2Key: pngKey,
      category: 'social',
      format: 'png',
      width: pack.width,
      height: pack.height,
      altText: pack.altText,
      inputHash: pngHash,
      produce: () =>
        renderHtmlToPngBuffer({
          browser: options.browser,
          html: renderOgCardHtml(cardId, 'light'),
          width: pack.width,
          height: pack.height,
          deviceScaleFactor: 1,
        }),
    });
    results.push(pngRecord);

    if (webpKey && options.ffmpegAvailable) {
      const webpPath = resolveR2OutputPath(options.outDir, webpKey);
      const webpHash = computeInputHash({
        kind: 'og-webp',
        cardId,
        sourceSha256: pngRecord.item.sha256,
        maxBytes: pack.maxBytes ?? null,
      });
      const cachedWebp = await checkCacheHit(
        options.cache,
        webpKey,
        webpPath,
        webpHash,
        options.force,
      );
      if (cachedWebp) {
        results.push(
          buildCachedRecord({
            entry: cachedWebp,
            r2Key: webpKey,
            outputPath: webpPath,
            category: 'social',
            format: 'webp',
            width: pack.width,
            height: pack.height,
            altText: pack.altText,
          }),
        );
      } else {
        await mkdir(dirname(webpPath), { recursive: true });
        await convertImageToWebp(pngRecord.outputPath, webpPath, pack.maxBytes);
        results.push(
          await recordGeneratedFile({
            cache: options.cache,
            r2Key: webpKey,
            outputPath: webpPath,
            inputHash: webpHash,
            category: 'social',
            format: 'webp',
            width: pack.width,
            height: pack.height,
            altText: pack.altText,
          }),
        );
      }
    }
    return results;
  }

  if (pack.id === 'logo-mark-svg-png') {
    for (const theme of ['light', 'dark'] as const) {
      const svgKey = `press/brand/studytree-mark-${theme}.svg`;
      const pngKey = `press/brand/studytree-mark-${theme}@2x.png`;
      results.push(
        await writeOrUseCachedBytes({
          r2Key: svgKey,
          category: 'brand',
          format: 'svg',
          width: 512,
          height: 512,
          altText: pack.altText,
          inputHash: computeInputHash({ kind: 'brand-mark-svg', theme }),
          produce: async () => renderBrandMarkSvg(theme),
        }),
      );
      results.push(
        await writeOrUseCachedBytes({
          r2Key: pngKey,
          category: 'brand',
          format: 'png',
          width: 1024,
          height: 1024,
          altText: pack.altText,
          inputHash: computeInputHash({ kind: 'brand-mark-png', theme }),
          produce: () =>
            renderHtmlToPngBuffer({
              browser: options.browser,
              html: renderBrandMarkHtml(theme, 512),
              width: 512,
              height: 512,
              deviceScaleFactor: 2,
            }),
        }),
      );
    }
    return results;
  }

  if (pack.id === 'logo-wordmark-pair') {
    const svgEntries: ZipEntry[] = [];
    const pngEntries: ZipEntry[] = [];

    for (const theme of ['light', 'dark'] as const) {
      const svgKey = `press/brand/studytree-wordmark-${theme}.svg`;
      const pngKey = `press/brand/studytree-wordmark-${theme}@2x.png`;

      const svgRecord = await writeOrUseCachedBytes({
        r2Key: svgKey,
        category: 'brand',
        format: 'svg',
        width: 1200,
        height: 300,
        altText: pack.altText,
        inputHash: computeInputHash({ kind: 'wordmark-svg', theme }),
        produce: async () => renderWordmarkSvg(theme),
      });
      const pngRecord = await writeOrUseCachedBytes({
        r2Key: pngKey,
        category: 'brand',
        format: 'png',
        width: 2400,
        height: 600,
        altText: pack.altText,
        inputHash: computeInputHash({ kind: 'wordmark-png', theme }),
        produce: () =>
          renderHtmlToPngBuffer({
            browser: options.browser,
            html: renderWordmarkHtml(theme),
            width: 1200,
            height: 300,
            deviceScaleFactor: 2,
          }),
      });
      results.push(svgRecord, pngRecord);
      svgEntries.push({
        name: `studytree-wordmark-${theme}.svg`,
        data: await readFile(svgRecord.outputPath),
      });
      pngEntries.push({
        name: `studytree-wordmark-${theme}@2x.png`,
        data: await readFile(pngRecord.outputPath),
      });
    }

    const svgZipKey = 'press/brand/studytree-wordmarks-svg.zip';
    const pngZipKey = 'press/brand/studytree-wordmarks-png.zip';

    results.push(
      await writeOrUseCachedBytes({
        r2Key: svgZipKey,
        category: 'brand',
        format: 'zip',
        altText: pack.altText,
        inputHash: computeInputHash({
          kind: 'wordmark-svg-zip',
          deps: results.filter((r) => r.item.format === 'svg').map((r) => r.item.sha256),
        }),
        produce: async () => createZipBuffer(svgEntries),
      }),
    );

    results.push(
      await writeOrUseCachedBytes({
        r2Key: pngZipKey,
        category: 'brand',
        format: 'zip',
        altText: pack.altText,
        inputHash: computeInputHash({
          kind: 'wordmark-png-zip',
          deps: results.filter((r) => r.item.format === 'png').map((r) => r.item.sha256),
        }),
        produce: async () => createZipBuffer(pngEntries),
      }),
    );
    return results;
  }

  if (pack.id === 'social-avatars') {
    for (const size of [1024, 400] as const) {
      const key = `press/brand/studytree-avatar-${size}.png`;
      results.push(
        await writeOrUseCachedBytes({
          r2Key: key,
          category: 'brand',
          format: 'png',
          width: size,
          height: size,
          altText: pack.altText,
          inputHash: computeInputHash({ kind: 'social-avatar', size }),
          produce: () =>
            renderHtmlToPngBuffer({
              browser: options.browser,
              html: renderSocialAvatarHtml(size, 'light'),
              width: size,
              height: size,
              deviceScaleFactor: 1,
            }),
        }),
      );
    }
    return results;
  }

  if (pack.id === 'app-icons') {
    const faviconKey = 'press/brand/studytree-favicon.svg';
    const faviconSvg = renderFaviconSvg();
    const faviconRec = await writeOrUseCachedBytes({
      r2Key: faviconKey,
      category: 'brand',
      format: 'svg',
      width: 64,
      height: 64,
      altText: pack.altText,
      inputHash: computeInputHash({ kind: 'favicon-svg' }),
      produce: async () => faviconSvg,
    });
    results.push(faviconRec);

    const iconSpecs: ReadonlyArray<{
      readonly r2Key: string;
      readonly zipName: string;
      readonly size: 512 | 192 | 180;
      readonly theme: PressTheme;
    }> = [
      {
        r2Key: 'press/brand/studytree-icon-512.png',
        zipName: 'icon-512.png',
        size: 512,
        theme: 'light',
      },
      {
        r2Key: 'press/brand/studytree-icon-192.png',
        zipName: 'icon-192.png',
        size: 192,
        theme: 'dark',
      },
      {
        r2Key: 'press/brand/studytree-icon-180.png',
        zipName: 'apple-touch-icon-180.png',
        size: 180,
        theme: 'light',
      },
    ];

    const iconRecords = await Promise.all(
      iconSpecs.map((spec) =>
        writeOrUseCachedBytes({
          r2Key: spec.r2Key,
          category: 'brand',
          format: 'png',
          width: spec.size,
          height: spec.size,
          altText: pack.altText,
          inputHash: computeInputHash({
            kind: 'app-icon-png',
            size: spec.size,
            theme: spec.theme,
          }),
          produce: () =>
            renderHtmlToPngBuffer({
              browser: options.browser,
              html: renderAppIconHtml(spec.size, spec.theme),
              width: spec.size,
              height: spec.size,
              deviceScaleFactor: 1,
            }),
        }),
      ),
    );
    results.push(...iconRecords);

    const zipKey = 'press/brand/studytree-app-icons.zip';
    results.push(
      await writeOrUseCachedBytes({
        r2Key: zipKey,
        category: 'brand',
        format: 'zip',
        altText: pack.altText,
        inputHash: computeInputHash({
          kind: 'app-icons-zip',
          deps: [faviconRec.item.sha256, ...iconRecords.map((rec) => rec.item.sha256)],
        }),
        produce: async () => {
          const zipEntries: ZipEntry[] = [
            { name: 'studytree-favicon.svg', data: await readFile(faviconRec.outputPath) },
            ...(await Promise.all(
              iconRecords.map(async (rec, index) => ({
                name: iconSpecs[index].zipName,
                data: await readFile(rec.outputPath),
              })),
            )),
          ];
          return createZipBuffer(zipEntries);
        },
      }),
    );
    return results;
  }

  if (
    pack.id === 'banner-x' ||
    pack.id === 'banner-linkedin' ||
    pack.id === 'banner-youtube' ||
    pack.id === 'banner-discord'
  ) {
    const bannerId: PressChannelBannerId = pack.id;
    for (const theme of ['light', 'dark'] as const) {
      const key = `social/${bannerId}-${theme}.png`;
      results.push(
        await writeOrUseCachedBytes({
          r2Key: key,
          category: 'social',
          format: 'png',
          width: pack.width,
          height: pack.height,
          altText: pack.altText,
          inputHash: computeInputHash({
            kind: 'channel-banner',
            bannerId,
            theme,
            width: pack.width,
            height: pack.height,
          }),
          produce: () =>
            renderHtmlToPngBuffer({
              browser: options.browser,
              html: renderChannelBannerHtml(bannerId, theme),
              width: pack.width,
              height: pack.height,
              deviceScaleFactor: 1,
            }),
        }),
      );
    }
    return results;
  }

  const adSpecs: ReadonlyArray<{
    readonly r2Key: string;
    readonly variant: AdStaticVariant;
    readonly width: number;
    readonly height: number;
  }> =
    pack.id === 'ad-square'
      ? [
          {
            r2Key: 'ads/ad-square-google-1200.png',
            variant: 'ad-square-google',
            width: 1200,
            height: 1200,
          },
          {
            r2Key: 'ads/ad-square-social-1080.png',
            variant: 'ad-square-social',
            width: 1080,
            height: 1080,
          },
        ]
      : pack.id === 'ad-vertical'
        ? [
            {
              r2Key: 'ads/ad-vertical-9x16.png',
              variant: 'ad-vertical-9x16',
              width: 1080,
              height: 1920,
            },
          ]
        : pack.id === 'ad-landscape'
          ? [
              {
                r2Key: 'ads/ad-landscape-16x9.png',
                variant: 'ad-landscape-16x9',
                width: 1920,
                height: 1080,
              },
            ]
          : [
              {
                r2Key: 'ads/ad-link-card-google-1200x628.png',
                variant: 'ad-link-card-google',
                width: 1200,
                height: 628,
              },
              {
                r2Key: 'ads/ad-link-card-social-1200x628.png',
                variant: 'ad-link-card-social',
                width: 1200,
                height: 628,
              },
            ];

  for (const adSpec of adSpecs) {
    results.push(
      await writeOrUseCachedBytes({
        r2Key: adSpec.r2Key,
        category: 'ad',
        format: 'png',
        width: adSpec.width,
        height: adSpec.height,
        altText: pack.altText,
        inputHash: computeInputHash({
          kind: 'ad-static',
          variant: adSpec.variant,
          width: adSpec.width,
          height: adSpec.height,
        }),
        produce: () =>
          renderHtmlToPngBuffer({
            browser: options.browser,
            html: renderAdStaticHtml(adSpec.variant, 'light'),
            width: adSpec.width,
            height: adSpec.height,
            deviceScaleFactor: 1,
          }),
      }),
    );
  }

  return results;
}

function buildMasterBundleReadme(): string {
  return [
    'StudyTree Press & Media Kit',
    '===========================',
    '',
    'Website: https://studytree.org',
    'Press page: https://studytree.org/press',
    'Press contact: press@studytree.org',
    'Founder contact: Kristopher Ali (kris@studytree.org)',
    '',
    'Editorial usage:',
    'Journalists, educators, and reviewers may use these brand marks, screenshots,',
    'silent UI loops, and social assets for editorial coverage without prior permission.',
    '',
    'Legal notice:',
    'Platform code: GNU AGPLv3',
    'Curriculum content: CC BY-SA 4.0',
    'StudyTree(TM) name and mark reserved by Quaint Studios LLC.',
    '',
  ].join('\n');
}

export async function runPressKitBuild(
  options: EffectiveBuildOptions,
): Promise<BuildPressKitSummary> {
  const startedAt = Date.now();
  await mkdir(options.outDir, { recursive: true });

  const workspaceRoot = getWorkspaceRoot();
  const cachePath = resolve(workspaceRoot, CACHE_FILENAME);
  const legacyCachePath = resolve(options.outDir, CACHE_FILENAME);
  const sameCachePath =
    process.platform === 'win32'
      ? legacyCachePath.toLowerCase() === cachePath.toLowerCase()
      : legacyCachePath === cachePath;
  if (!sameCachePath) {
    await rm(legacyCachePath, { force: true }).catch(() => undefined);
  }

  const cache = await loadBuildCache(cachePath, options.force);
  const ffmpegCaps = await detectFfmpegCapabilities(options.cpuOnly);
  const tmpDir = resolve(options.outDir, '.tmp-build');
  const tmpVideoDir = resolve(tmpDir, 'video');

  console.log(
    `ffmpeg: ${
      ffmpegCaps.available
        ? `ready (${ffmpegCaps.videoEncoder}${ffmpegCaps.isHardwareAccelerated ? ', hardware' : ', cpu'})`
        : 'not found (video transcoding, WebP conversion, and split composites will be skipped)'
    }`,
  );

  const { browser, label: browserLabel } = await launchSharedBrowser(options.browser);
  console.log(
    `Browser: ${browserLabel} | Concurrency: ${options.concurrency} | Mode: ${options.mode} (${options.matrix})`,
  );

  const allRecords: GeneratedArtifactRecord[] = [];
  const seenR2Keys = new Set<string>();
  const addRecords = (records: readonly (GeneratedArtifactRecord | null)[]): void => {
    for (const rec of records) {
      if (!rec) continue;
      if (seenR2Keys.has(rec.item.r2Key)) continue;
      seenR2Keys.add(rec.item.r2Key);
      allRecords.push(rec);
    }
  };

  try {
    const authStorageState = options.includeAuth
      ? await acquireAuthStorageState(browser, options.url)
      : null;

    const stillTasks = options.plan.stillJobs.map(
      (job) => () =>
        executeStillJob({
          browser,
          origin: options.url,
          outDir: options.outDir,
          tmpDir,
          job,
          cache,
          force: options.force,
          ffmpegAvailable: ffmpegCaps.available,
          storageState: authStorageState,
        }),
    );
    const stillResults = await runPool(stillTasks, options.concurrency);
    addRecords(stillResults);

    const marketingTasks = options.plan.marketingPacks.map(
      (pack) => () =>
        generateMarketingPack({
          browser,
          outDir: options.outDir,
          pack,
          cache,
          force: options.force,
          ffmpegAvailable: ffmpegCaps.available,
        }),
    );
    const marketingBatches = await runPool(marketingTasks, options.concurrency);
    for (const batch of marketingBatches) {
      addRecords(batch);
    }

    if (ffmpegCaps.available && options.plan.videoFormats.length > 0) {
      const videoConcurrency = Math.max(1, Math.min(2, options.concurrency));
      const motionTasks = options.plan.motionJobs.map(
        (job) => () =>
          executeMotionClipJob({
            browser,
            origin: options.url,
            outDir: options.outDir,
            tmpVideoDir,
            job,
            cache,
            force: options.force,
            ffmpeg: ffmpegCaps,
          }),
      );
      const motionBatches = await runPool(motionTasks, videoConcurrency);
      for (const batch of motionBatches) {
        addRecords(batch);
      }

      const adReelTasks = options.plan.adReelJobs.map(
        (job) => () =>
          executeAdReelJob({
            browser,
            outDir: options.outDir,
            tmpVideoDir,
            job,
            cache,
            force: options.force,
            ffmpeg: ffmpegCaps,
          }),
      );
      const adReelBatches = await runPool(adReelTasks, videoConcurrency);
      for (const batch of adReelBatches) {
        addRecords(batch);
      }
    } else if (options.plan.motionJobs.length > 0 || options.plan.adReelJobs.length > 0) {
      console.warn('Skipping motion clips and ad reels because ffmpeg is unavailable.');
    }

    if (options.plan.imageOutputs.includes('zip-bundle')) {
      const bundlePath = resolveR2OutputPath(options.outDir, options.plan.bundleR2Key);
      const bundleInputHash = computeInputHash({
        kind: 'master-zip',
        members: allRecords
          .filter((rec) => rec.item.r2Key !== options.plan.bundleR2Key)
          .map((rec) => [rec.item.r2Key, rec.item.sha256])
          .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      });

      const cachedBundle = await checkCacheHit(
        cache,
        options.plan.bundleR2Key,
        bundlePath,
        bundleInputHash,
        options.force,
      );
      if (cachedBundle) {
        addRecords([
          buildCachedRecord({
            entry: cachedBundle,
            r2Key: options.plan.bundleR2Key,
            outputPath: bundlePath,
            category: 'bundle',
            format: 'zip',
            altText: 'StudyTree master Press and Media Kit archive.',
          }),
        ]);
      } else {
        const entries: ZipEntry[] = [{ name: 'README.txt', data: buildMasterBundleReadme() }];
        const sortedRecords = [...allRecords].sort((a, b) =>
          a.item.r2Key < b.item.r2Key ? -1 : a.item.r2Key > b.item.r2Key ? 1 : 0,
        );
        for (const rec of sortedRecords) {
          if (rec.item.r2Key === options.plan.bundleR2Key) continue;
          if (rec.item.format === 'zip') continue;
          entries.push({
            name: rec.item.r2Key,
            data: await readFile(rec.outputPath),
          });
        }
        await mkdir(dirname(bundlePath), { recursive: true });
        await writeFile(bundlePath, createZipBuffer(entries));
        addRecords([
          await recordGeneratedFile({
            cache,
            r2Key: options.plan.bundleR2Key,
            outputPath: bundlePath,
            inputHash: bundleInputHash,
            category: 'bundle',
            format: 'zip',
            altText: 'StudyTree master Press and Media Kit archive.',
          }),
        ]);
      }
    }

    let manifestPath: string | null = null;
    if (options.plan.imageOutputs.includes('r2-manifest')) {
      manifestPath = resolveR2OutputPath(options.outDir, options.plan.manifestR2Key);
      const manifest = buildPressKitManifest({
        generatedAt: new Date().toISOString(),
        mode: options.mode,
        matrix: options.matrix,
        items: allRecords.map((rec) => rec.item),
      });
      await mkdir(dirname(manifestPath), { recursive: true });
      await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
    }

    await saveBuildCache(cachePath, cache);

    let generatedCount = 0;
    let cachedCount = 0;
    let totalBytes = 0;
    for (const rec of allRecords) {
      if (rec.fromCache) {
        cachedCount += 1;
      } else {
        generatedCount += 1;
      }
      totalBytes += rec.item.bytes;
    }

    let archiveResult: IncrementalArchiveResult = {
      status: 'disabled',
      path: null,
      version: 0,
      bytes: 0,
    };

    if (options.archive) {
      const archiveDir = getDefaultArchiveDir();
      let existingNames: string[] = [];
      try {
        existingNames = await readdir(archiveDir);
      } catch {
        existingNames = [];
      }

      const archivePlan = planNextArchiveFilename(existingNames, {
        changedCount: generatedCount,
        force: options.force,
      });
      const archivePath = resolve(archiveDir, archivePlan.filename);

      if (!archivePlan.shouldWrite) {
        archiveResult = {
          status: 'skipped',
          path: archivePath,
          version: archivePlan.version,
          bytes: 0,
        };
      } else {
        const archiveEntries: ZipEntry[] = [
          { name: 'README.txt', data: buildMasterBundleReadme() },
        ];
        const sortedRecords = [...allRecords].sort((a, b) =>
          a.item.r2Key < b.item.r2Key ? -1 : a.item.r2Key > b.item.r2Key ? 1 : 0,
        );
        for (const rec of sortedRecords) {
          if (rec.item.format === 'zip') continue;
          archiveEntries.push({
            name: rec.item.r2Key,
            data: await readFile(rec.outputPath),
          });
        }
        if (manifestPath) {
          archiveEntries.push({
            name: options.plan.manifestR2Key,
            data: await readFile(manifestPath),
          });
        }

        await mkdir(archiveDir, { recursive: true });
        const zipBuffer = createZipBuffer(archiveEntries);
        const tmpArchivePath = resolve(archiveDir, `.tmp-${archivePlan.filename}-${Date.now()}`);
        await writeFile(tmpArchivePath, zipBuffer);
        await rename(tmpArchivePath, archivePath);
        archiveResult = {
          status: 'created',
          path: archivePath,
          version: archivePlan.version,
          bytes: zipBuffer.byteLength,
        };
      }
    }

    const elapsedSeconds = Number(((Date.now() - startedAt) / 1000).toFixed(2));
    return {
      outDir: options.outDir,
      totalItems: allRecords.length,
      generatedCount,
      cachedCount,
      totalBytes,
      elapsedSeconds,
      ffmpeg: ffmpegCaps,
      archive: archiveResult,
    };
  } finally {
    await browser.close();
    await rm(tmpDir, { recursive: true, force: true }).catch(() => undefined);
  }
}

function mergeArgsAndConfig(
  parsed: ParsedPressKitArgs,
  config: PressKitConfigFile | null,
  explicitFlags: ReadonlySet<string>,
): EffectiveBuildOptions {
  const url = explicitFlags.has('--url') ? parsed.url : (config?.url ?? parsed.url);
  const outDirRaw = explicitFlags.has('--out') ? parsed.outDir : (config?.outDir ?? parsed.outDir);
  const outDir = resolve(outDirRaw);
  const mode: PressBuildMode =
    explicitFlags.has('--mode') || explicitFlags.has('--all-pages')
      ? parsed.mode
      : (config?.mode ?? parsed.mode);
  const matrix: PressMatrixMode = explicitFlags.has('--matrix')
    ? parsed.matrix
    : (config?.matrix ?? parsed.matrix);
  const includeAuth = explicitFlags.has('--include-auth')
    ? parsed.includeAuth
    : (config?.includeAuth ?? parsed.includeAuth);
  const allowRemoteAuth = explicitFlags.has('--allow-remote-auth')
    ? parsed.allowRemoteAuth
    : (config?.allowRemoteAuth ?? parsed.allowRemoteAuth);
  const cpuOnly = explicitFlags.has('--cpu-only')
    ? parsed.cpuOnly
    : (config?.cpuOnly ?? parsed.cpuOnly);
  const force = explicitFlags.has('--force') ? parsed.force : (config?.force ?? parsed.force);
  const archive = explicitFlags.has('--no-archive')
    ? parsed.archive
    : (config?.archive ?? parsed.archive);
  const concurrency = explicitFlags.has('--concurrency')
    ? parsed.concurrency
    : (config?.concurrency ?? parsed.concurrency ?? DEFAULT_PRESS_CONCURRENCY);
  const browser: BrowserPreference = explicitFlags.has('--browser')
    ? parsed.browser
    : (config?.browser ?? parsed.browser);

  if (includeAuth && !isLocalOrigin(url) && !allowRemoteAuth) {
    throw new Error(
      'Refusing --include-auth against a non-local origin without --allow-remote-auth.',
    );
  }

  const themes = explicitFlags.has('--themes') ? parsed.themes : (config?.themes ?? parsed.themes);
  const formats = explicitFlags.has('--formats')
    ? parsed.formats
    : (config?.formats ?? parsed.formats);
  const videoFormats = explicitFlags.has('--video-formats')
    ? parsed.videoFormats
    : (config?.videoFormats ?? parsed.videoFormats);

  const plan = buildPressKitPlan({
    mode,
    matrix,
    includeAuth,
    themes,
    viewports: config?.viewports,
    representations: config?.representations,
    formats,
    videoFormats,
    marketingPacks: config?.marketingPacks,
  });

  return {
    url,
    outDir,
    mode,
    matrix,
    includeAuth,
    allowRemoteAuth,
    cpuOnly,
    force,
    archive,
    concurrency,
    browser,
    plan,
  };
}

async function main(argv: readonly string[]): Promise<void> {
  const defaultOutDir = getDefaultOutDir();
  const parsed = parsePressKitArgs(argv, defaultOutDir);
  if (!parsed.ok) {
    console.error(`Error: ${parsed.error}`);
    console.error('Run with --help for available options.');
    process.exitCode = 1;
    return;
  }

  if (parsed.help) {
    printHelp();
    return;
  }

  const workspaceRoot = getWorkspaceRoot();
  const explicitFlags = detectExplicitFlags(argv);
  const config = parsed.configPath
    ? await loadValidatedConfig(parsed.configPath, workspaceRoot)
    : null;

  let effective = mergeArgsAndConfig(parsed, config, explicitFlags);
  if (parsed.interactive) {
    effective = await promptInteractiveOptions(effective);
  }

  const summary = await runPressKitBuild(effective);
  const totalMb = (summary.totalBytes / (1024 * 1024)).toFixed(2);

  console.log('\nPress-Kit Build Complete');
  console.log(`  Output:    ${summary.outDir}`);
  console.log(
    `  Assets:    ${summary.totalItems} total (${summary.generatedCount} generated, ${summary.cachedCount} cached)`,
  );
  console.log(`  Size:      ${totalMb} MB`);
  console.log(
    `  Encoder:   ${summary.ffmpeg.available ? summary.ffmpeg.videoEncoder : 'unavailable'}`,
  );
  if (summary.archive.status === 'created' && summary.archive.path) {
    const archiveMb = (summary.archive.bytes / (1024 * 1024)).toFixed(2);
    console.log(
      `  Archive:   ${summary.archive.path} (v${summary.archive.version}, ${archiveMb} MB)`,
    );
  } else if (summary.archive.status === 'skipped' && summary.archive.path) {
    console.log(`  Archive:   skipped (no changes; latest: ${summary.archive.path})`);
  } else {
    console.log('  Archive:   disabled (--no-archive)');
  }
  console.log(`  Elapsed:   ${summary.elapsedSeconds}s`);
  console.log('\nUpload to Cloudflare R2 (safe additive default):');
  console.log(
    `  rclone copy "${summary.outDir}" r2:studytree-assets --exclude ".tmp-*" --fast-list --transfers 8 --header-upload "Cache-Control: public, max-age=3600"`,
  );
  console.log(
    '\nOptional full mirror (prunes remote files not present locally; use once the bucket is 100% managed by press-kit:build):',
  );
  console.log(
    `  rclone sync "${summary.outDir}" r2:studytree-assets --exclude ".tmp-*" --fast-list --transfers 8 --header-upload "Cache-Control: public, max-age=3600"`,
  );
}

function isDirectExecution(): boolean {
  const entry = process.argv[1];
  if (!entry) return false;
  return fileURLToPath(import.meta.url) === resolve(entry);
}

if (isDirectExecution()) {
  main(process.argv.slice(2)).catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Press-kit build failed: ${message}`);
    process.exitCode = 1;
  });
}
