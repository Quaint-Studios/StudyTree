import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from 'playwright';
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
  type PressPreviewDerivativeJob,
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
  runFfmpeg,
  runPool,
  transcodeVideo,
  type FfmpegCapabilities,
  type FfmpegH264Encoder,
} from './lib/ffmpeg-pool.ts';
import {
  provisionLocalPressDemoSession,
  resolveLocalDemoEnvConfig,
  type PressDemoSession,
} from './lib/press-demo-fixture.ts';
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
const PIPELINE_SIGNATURE = 'studytree-press-kit-pipeline-v5';
const CACHE_FILENAME = '.press-kit-cache.json';
const PREVIEW_WEBP_FALLBACK_QUALITIES: readonly number[] = [68, 60, 52, 44] as const;
const GUEST_PROGRESS_STORAGE_KEY = 'st_guest_progress';
const SYNTHETIC_GUEST_PROGRESS_PAYLOAD = JSON.stringify({
  version: 1,
  autoSave: true,
  entries: [
    {
      lessonId: 'math-s1-01-subitizing',
      bestTier: 'strong',
      lastTier: 'strong',
      lastMode: 'flash',
      sessionsCompleted: 3,
    },
  ],
});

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
    '  --include-auth             Include /account, /family, and /admin using local env credentials',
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
  readonly omitBackground?: boolean;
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
    return await page.screenshot({
      type: 'png',
      omitBackground: options.omitBackground ?? false,
    });
  } finally {
    await context.close();
  }
}

async function requireVisibleLocator(
  locator: Locator,
  description: string,
  timeoutMs = 5_000,
): Promise<Locator> {
  try {
    await locator.waitFor({ state: 'visible', timeout: timeoutMs });
  } catch (error) {
    const detail = error instanceof Error ? error.message.split('\n')[0] : String(error);
    throw new Error(`Required press-kit control missing (${description}): ${detail}`, {
      cause: error,
    });
  }
  return locator;
}

/**
 * Advances past the Stage 1 Subitizing worked-example Teach overlay whether
 * reduced-motion opened directly on Step 2 or full motion opened on Step 1.
 */
async function advanceSubitizingTeach(
  page: Page,
  contextLabel: string,
  options: { readonly step1PauseMs?: number; readonly step2PauseMs?: number } = {},
): Promise<void> {
  await requireVisibleLocator(
    page.locator('.teach-primary-btn').first(),
    `${contextLabel}: Teach primary CTA`,
    8_000,
  );
  const showNextBtn = page.getByRole('button', { name: 'Show Next' });
  if (await showNextBtn.isVisible()) {
    if (options.step1PauseMs) {
      await page.waitForTimeout(options.step1PauseMs);
    }
    await showNextBtn.click();
  }
  const startPracticeBtn = await requireVisibleLocator(
    page.getByRole('button', { name: 'Start Practice' }),
    `${contextLabel}: Start Practice button`,
    8_000,
  );
  if (options.step2PauseMs) {
    await page.waitForTimeout(options.step2PauseMs);
  }
  await startPracticeBtn.click();
}

/**
 * Waits for a specific Subitizing keypad button to become enabled, taps it,
 * verifies the expected feedback dock copy, and optionally advances to the next round.
 */
async function answerSubitizingKeypadRound(
  page: Page,
  answer: number,
  contextLabel: string,
  options: {
    readonly pauseBeforeTapMs?: number;
    readonly pauseAfterFeedbackMs?: number;
    readonly advance?: boolean;
    readonly expectedTitle?: string;
    readonly expectedSubtitle?: string;
  } = {},
): Promise<void> {
  const keyBtn = await requireVisibleLocator(
    page.locator(`button[aria-label="Choose ${answer}"]:not(:disabled)`).first(),
    `${contextLabel}: enabled Choose ${answer} keypad button`,
    8_000,
  );
  if (options.pauseBeforeTapMs) {
    await page.waitForTimeout(options.pauseBeforeTapMs);
  }
  await keyBtn.click();

  const nextBtn = await requireVisibleLocator(
    page.getByRole('button', { name: /^next$/i }).first(),
    `${contextLabel}: feedback Next button`,
    8_000,
  );
  if (options.expectedTitle) {
    await requireVisibleLocator(
      page.getByRole('status').getByText(options.expectedTitle),
      `${contextLabel}: feedback title "${options.expectedTitle}"`,
      5_000,
    );
  }
  if (options.expectedSubtitle) {
    await requireVisibleLocator(
      page.getByRole('status').getByText(options.expectedSubtitle),
      `${contextLabel}: feedback subtitle "${options.expectedSubtitle}"`,
      5_000,
    );
  }
  if (options.pauseAfterFeedbackMs) {
    await page.waitForTimeout(options.pauseAfterFeedbackMs);
  }
  if (options.advance !== false) {
    await nextBtn.click();
  }
}

/**
 * Skips a first-visit in-stage worked example when present so automated
 * press-kit captures proceed straight to the target active puzzle.
 */
async function dismissLessonExampleIfOpen(page: Page): Promise<void> {
  const skipBtn = page.getByRole('button', { name: 'Skip Example' });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
    await skipBtn.waitFor({ state: 'hidden', timeout: 3_000 }).catch(() => {});
  }
}

/**
 * Solves a Stage 2 Fractions radio-choice puzzle, waits for Continue and any
 * expected proof marker, and optionally advances to the next puzzle.
 */
async function solveFractionsChoicePuzzle(
  page: Page,
  choiceLabel: string,
  contextLabel: string,
  options: {
    readonly pauseBeforeSelectMs?: number;
    readonly pauseBeforeCheckMs?: number;
    readonly pauseAfterCheckMs?: number;
    readonly advance?: boolean;
    readonly waitForText?: string;
    readonly waitForSelectors?: readonly string[];
  } = {},
): Promise<void> {
  await dismissLessonExampleIfOpen(page);
  if (options.pauseBeforeSelectMs) {
    await page.waitForTimeout(options.pauseBeforeSelectMs);
  }
  const choiceRadio = await requireVisibleLocator(
    page.getByRole('radio', { name: choiceLabel }),
    `${contextLabel}: choice "${choiceLabel}"`,
    8_000,
  );
  await choiceRadio.click();
  if (options.pauseBeforeCheckMs) {
    await page.waitForTimeout(options.pauseBeforeCheckMs);
  }
  const checkBtn = await requireVisibleLocator(
    page.getByRole('button', { name: 'Check' }),
    `${contextLabel}: Check button`,
    5_000,
  );
  await checkBtn.click();
  const continueBtn = await requireVisibleLocator(
    page.getByRole('button', { name: 'Continue' }),
    `${contextLabel}: Continue button`,
    8_000,
  );
  if (options.waitForText) {
    await requireVisibleLocator(
      page.getByText(options.waitForText),
      `${contextLabel}: proof text "${options.waitForText}"`,
      5_000,
    );
  }
  if (options.waitForSelectors) {
    for (const selector of options.waitForSelectors) {
      await requireVisibleLocator(
        page.locator(selector).first(),
        `${contextLabel}: proof selector "${selector}"`,
        5_000,
      );
    }
  }
  if (options.pauseAfterCheckMs) {
    await page.waitForTimeout(options.pauseAfterCheckMs);
  }
  if (options.advance !== false) {
    await continueBtn.click();
  }
}

/**
 * Places the learner pin at an exact fractional ratio along the bare Stage 2
 * Fractions number line rail and confirms the pin renders.
 */
async function clickFractionsNumberLineAtRatio(
  page: Page,
  ratio: number,
  contextLabel: string,
): Promise<void> {
  await dismissLessonExampleIfOpen(page);
  const rail = await requireVisibleLocator(
    page.locator('[role="slider"]').first(),
    `${contextLabel}: bare number line rail`,
    8_000,
  );
  const box = await rail.boundingBox();
  if (!box) {
    throw new Error(`${contextLabel}: could not measure number line rail bounding box.`);
  }
  await page.mouse.click(box.x + box.width * ratio, box.y + box.height / 2);
  await requireVisibleLocator(
    page.locator('[data-nl-pin="user"]').first(),
    `${contextLabel}: placed user pin`,
    5_000,
  );
}

/**
 * Selects equal cuts and shades the exact number of pieces on an interactive
 * Stage 2 Fractions bar builder, optionally stepping piece-by-piece for video.
 */
async function setFractionsBarCutsAndShade(
  page: Page,
  cuts: number,
  shaded: number,
  contextLabel: string,
  options: { readonly pauseAfterCutsMs?: number; readonly stepDelayMs?: number } = {},
): Promise<void> {
  await dismissLessonExampleIfOpen(page);
  const cutBtn = await requireVisibleLocator(
    page.getByRole('button', { name: `${cuts} equal pieces` }),
    `${contextLabel}: ${cuts} equal pieces button`,
    8_000,
  );
  await cutBtn.click();
  if (options.pauseAfterCutsMs) {
    await page.waitForTimeout(options.pauseAfterCutsMs);
  }
  const slider = await requireVisibleLocator(
    page.locator('[role="slider"]').first(),
    `${contextLabel}: interactive bar slider`,
    8_000,
  );
  await slider.focus();
  const stepDelay = options.stepDelayMs ?? 0;
  if (stepDelay > 0 && shaded > 1) {
    for (let step = 1; step <= shaded; step += 1) {
      await page.keyboard.press(String(step));
      await page.waitForTimeout(stepDelay);
    }
  } else {
    await page.keyboard.press(String(shaded));
  }
  await requireVisibleLocator(
    page.locator(`[role="slider"][aria-valuenow="${shaded}"]`).first(),
    `${contextLabel}: shaded value ${shaded}`,
    5_000,
  );
}

async function seedDeterministicGuestProgress(page: Page): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    { key: GUEST_PROGRESS_STORAGE_KEY, value: SYNTHETIC_GUEST_PROGRESS_PAYLOAD },
  );
}

async function smoothScrollTo(page: Page, targetY: number, durationMs = 700): Promise<void> {
  await page.evaluate(
    async ({ destinationY, duration }) => {
      const maxScrollY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const clampedTarget = Math.max(0, Math.min(maxScrollY, Math.round(destinationY)));
      const startY = window.scrollY;
      const delta = clampedTarget - startY;

      if (duration <= 0 || Math.abs(delta) < 1) {
        window.scrollTo({ top: clampedTarget, behavior: 'instant' });
        await new Promise<void>((res) => requestAnimationFrame(() => res()));
        return;
      }

      const easeInOutCubic = (t: number): number =>
        t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

      await new Promise<void>((resolveScroll) => {
        const startedAt = performance.now();
        const step = (now: number) => {
          const progress = Math.min(1, (now - startedAt) / duration);
          const eased = easeInOutCubic(progress);
          window.scrollTo({ top: startY + delta * eased, behavior: 'instant' });
          if (progress < 1) {
            requestAnimationFrame(step);
          } else {
            window.scrollTo({ top: clampedTarget, behavior: 'instant' });
            resolveScroll();
          }
        };
        requestAnimationFrame(step);
      });
    },
    { destinationY: targetY, duration: durationMs },
  );
}

async function smoothScrollElementToTop(
  page: Page,
  locator: Locator,
  offsetPx = 24,
  durationMs = 700,
): Promise<void> {
  const targetY = await locator.evaluate((el, offset) => {
    const rect = el.getBoundingClientRect();
    const nav = document.querySelector<HTMLElement>('.st-nav');
    let navHeight = 0;
    if (nav) {
      const navPos = window.getComputedStyle(nav).position;
      if (navPos === 'sticky' || navPos === 'fixed') {
        navHeight = nav.getBoundingClientRect().height;
      }
    }
    return Math.max(0, rect.top + window.scrollY - navHeight - offset);
  }, offsetPx);
  await smoothScrollTo(page, targetY, durationMs);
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
    const statePreset = options.statePreset ?? 'default';
    if (statePreset === 'guest-progress-bar' || statePreset === 'guest-claim-banner') {
      await seedDeterministicGuestProgress(page);
    }

    await page.emulateMedia({
      colorScheme: options.theme,
      reducedMotion: statePreset === 'subitizing-feedback' ? 'no-preference' : 'reduce',
    });

    const initialRoute = statePreset === 'family-child-switcher' ? '/family' : options.route;
    const targetUrl =
      initialRoute === '/' ? `${options.origin}/` : `${options.origin}${initialRoute}`;
    const response = await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30_000 });
    if (response && response.status() >= 400) {
      throw new Error(`HTTP ${response.status()} loading ${targetUrl}`);
    }

    await settleFontsAndTheme(page, options.theme);

    switch (statePreset) {
      case 'default':
        break;

      case 'subitizing-five-frame': {
        await advanceSubitizingTeach(page, 'subitizing-five-frame');
        for (const [idx, target] of ([2, 3, 4, 4] as const).entries()) {
          await answerSubitizingKeypadRound(page, target, `subitizing-five-frame R${idx + 1}`, {
            advance: true,
          });
        }
        await requireVisibleLocator(
          page.locator('button[aria-label="Choose 5"]:not(:disabled)').first(),
          'subitizing-five-frame R5: enabled Choose 5 keypad button',
          8_000,
        );
        await requireVisibleLocator(
          page.locator('.study-frame svg[aria-label="Five-frame display"]').first(),
          'subitizing-five-frame R5: Five-frame SVG display',
          5_000,
        );
        await page.waitForTimeout(250);
        break;
      }

      case 'subitizing-feedback': {
        await advanceSubitizingTeach(page, 'subitizing-feedback');
        for (const [idx, target] of ([2, 3, 4, 4] as const).entries()) {
          await answerSubitizingKeypadRound(page, target, `subitizing-feedback R${idx + 1}`, {
            advance: true,
          });
        }
        await answerSubitizingKeypadRound(page, 5, 'subitizing-feedback R5', {
          advance: false,
          expectedTitle: 'Yes, 5!',
          expectedSubtitle: '3 and 2 make 5.',
          pauseAfterFeedbackMs: 650,
        });
        break;
      }

      case 'subitizing-twin-frame-proof': {
        await advanceSubitizingTeach(page, 'subitizing-twin-frame-proof');
        const matchCard = await requireVisibleLocator(
          page.locator('button[data-choice-id="match"]').first(),
          'subitizing-twin-frame-proof R1: matching choice card',
          8_000,
        );
        await matchCard.click();
        await requireVisibleLocator(
          page.getByRole('button', { name: /^next$/i }).first(),
          'subitizing-twin-frame-proof R1: feedback Next button',
          8_000,
        );
        await requireVisibleLocator(
          page.locator('[data-equals-lit="true"]').first(),
          'subitizing-twin-frame-proof R1: lit equals bridge',
          5_000,
        );
        await page.waitForTimeout(650);
        break;
      }

      case 'fractions-bar-proof': {
        await solveFractionsChoicePuzzle(page, '1/4 is bigger', 'fractions-bar-proof L1 P1', {
          advance: false,
          waitForText: '2 pieces of 1/8 = 1/4',
          pauseAfterCheckMs: 650,
        });
        break;
      }

      case 'fractions-number-line-proof': {
        await clickFractionsNumberLineAtRatio(page, 0.5, 'fractions-number-line-proof L2 P1');
        await (
          await requireVisibleLocator(
            page.getByRole('button', { name: 'Check' }),
            'fractions-number-line-proof L2 P1: Check button',
          )
        ).click();
        await (
          await requireVisibleLocator(
            page.getByRole('button', { name: 'Continue' }),
            'fractions-number-line-proof L2 P1: Continue button',
            8_000,
          )
        ).click();

        await solveFractionsChoicePuzzle(
          page,
          'No, count equal spaces not ticks',
          'fractions-number-line-proof L2 P2',
          { advance: true },
        );

        await clickFractionsNumberLineAtRatio(page, 0.75, 'fractions-number-line-proof L2 P3');
        await (
          await requireVisibleLocator(
            page.getByRole('button', { name: 'Check' }),
            'fractions-number-line-proof L2 P3: Check button',
          )
        ).click();
        await requireVisibleLocator(
          page.getByRole('button', { name: 'Continue' }),
          'fractions-number-line-proof L2 P3: Continue button',
          8_000,
        );
        await requireVisibleLocator(
          page.locator('[data-hop-arc="0"]').first(),
          'fractions-number-line-proof L2 P3: green parabolic jump arcs',
          5_000,
        );
        await requireVisibleLocator(
          page.locator('[data-nl-proof-pill="target"]').first(),
          'fractions-number-line-proof L2 P3: target proof pill',
          5_000,
        );
        await page.waitForTimeout(650);
        break;
      }

      case 'fractions-equivalence-proof': {
        await setFractionsBarCutsAndShade(page, 4, 2, 'fractions-equivalence-proof L3 P1');
        await (
          await requireVisibleLocator(
            page.getByRole('button', { name: 'Check' }),
            'fractions-equivalence-proof L3 P1: Check button',
          )
        ).click();
        await (
          await requireVisibleLocator(
            page.getByRole('button', { name: 'Continue' }),
            'fractions-equivalence-proof L3 P1: Continue button',
            8_000,
          )
        ).click();

        await setFractionsBarCutsAndShade(page, 6, 4, 'fractions-equivalence-proof L3 P2');
        await (
          await requireVisibleLocator(
            page.getByRole('button', { name: 'Check' }),
            'fractions-equivalence-proof L3 P2: Check button',
          )
        ).click();
        await requireVisibleLocator(
          page.getByRole('button', { name: 'Continue' }),
          'fractions-equivalence-proof L3 P2: Continue button',
          8_000,
        );
        await requireVisibleLocator(
          page.locator('[data-lock-line="true"]').first(),
          'fractions-equivalence-proof L3 P2: alignment lock line',
          5_000,
        );
        await requireVisibleLocator(
          page.locator('[data-overlay-seam="true"]').first(),
          'fractions-equivalence-proof L3 P2: dashed split overlay seams',
          5_000,
        );
        await page.waitForTimeout(650);
        break;
      }

      case 'fractions-benchmarks-proof': {
        await solveFractionsChoicePuzzle(page, '4/6 is bigger', 'fractions-benchmarks-proof L4 P1');
        await solveFractionsChoicePuzzle(page, '5/8 is bigger', 'fractions-benchmarks-proof L4 P2');
        await solveFractionsChoicePuzzle(page, '3/5 is bigger', 'fractions-benchmarks-proof L4 P3');
        await solveFractionsChoicePuzzle(
          page,
          '7/8 is bigger',
          'fractions-benchmarks-proof L4 P4',
          {
            advance: false,
            waitForSelectors: [
              '[data-duel-proof="residual-to-one"]',
              '[data-residual-label="left"]',
              '[data-residual-label="right"]',
            ],
            pauseAfterCheckMs: 650,
          },
        );
        break;
      }

      case 'math-catalog-filtered': {
        const catalogHeading = await requireVisibleLocator(
          page.locator('#math-catalog-heading'),
          'math-catalog-filtered: catalog heading',
        );
        await smoothScrollElementToTop(page, catalogHeading, 24, 0);
        const stageOnePill = await requireVisibleLocator(
          page.getByRole('button', { name: /^Stage 1\b/i }).first(),
          'math-catalog-filtered: Stage 1 filter pill',
        );
        await stageOnePill.click();
        await page.waitForTimeout(200);
        const pathTrigger = await requireVisibleLocator(
          page.locator('.path-trigger').first(),
          'math-catalog-filtered: prerequisite connections toggle',
        );
        await pathTrigger.click();
        await requireVisibleLocator(
          page.locator('.path-drawer').first(),
          'math-catalog-filtered: expanded prerequisite drawer',
        );
        await page.waitForTimeout(160);
        break;
      }

      case 'guest-progress-bar': {
        await requireVisibleLocator(
          page.getByRole('region', { name: /local guest progress/i }),
          'guest-progress-bar: local guest progress summary region',
        );
        await requireVisibleLocator(
          page.getByRole('button', { name: /export json/i }),
          'guest-progress-bar: Export JSON button',
        );
        await requireVisibleLocator(
          page.getByRole('button', { name: /^clear$/i }),
          'guest-progress-bar: Clear button',
        );
        break;
      }

      case 'guest-claim-banner': {
        await requireVisibleLocator(
          page.getByRole('region', { name: /save local guest progress to account/i }),
          'guest-claim-banner: signed-in guest progress claim banner',
        );
        await requireVisibleLocator(
          page.getByRole('button', { name: /choose profile to save guest progress/i }),
          'guest-claim-banner: profile picker trigger',
        );
        await requireVisibleLocator(
          page.getByRole('button', { name: /^save progress$/i }),
          'guest-claim-banner: Save progress button',
        );
        await page.waitForTimeout(160);
        break;
      }

      case 'family-child-switcher': {
        const practiceSproutBtn = await requireVisibleLocator(
          page.getByRole('button', { name: /practice as sprout/i }).first(),
          'family-child-switcher: Practice as Sprout button on /family',
          10_000,
        );
        await Promise.all([
          page.waitForURL((url) => url.pathname === '/learn', { timeout: 15_000 }),
          practiceSproutBtn.click(),
        ]);
        await settleFontsAndTheme(page, options.theme);
        const childBanner = await requireVisibleLocator(
          page.getByRole('region', { name: /child profile notice/i }),
          'family-child-switcher: active Child Mode banner on /learn',
          10_000,
        );
        const switchProfileBtn = await requireVisibleLocator(
          childBanner.getByRole('button', { name: /switch profile/i }),
          'family-child-switcher: Switch profile button',
        );
        await switchProfileBtn.click();
        const switcherDialog = await requireVisibleLocator(
          page.getByRole('dialog', { name: /switch learner profile/i }),
          'family-child-switcher: real child profile switcher modal',
        );
        await requireVisibleLocator(
          switcherDialog.getByRole('button', { name: /clover/i }),
          'family-child-switcher: Clover sibling option in modal',
        );
        await page.waitForTimeout(160);
        break;
      }

      default: {
        const exhaustive: never = statePreset;
        throw new Error(`Unsupported still state preset: ${String(exhaustive)}`);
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
  readonly demoStorageState: Awaited<ReturnType<BrowserContext['storageState']>> | null;
}): Promise<GeneratedArtifactRecord | null> {
  const { job } = options;
  if (job.requiresDemoAccount) {
    if (!options.demoStorageState) {
      return null;
    }
  } else if (job.requiresAuth && !options.storageState) {
    return null;
  }
  const activeStorageState = job.requiresDemoAccount
    ? options.demoStorageState
    : job.requiresAuth
      ? options.storageState
      : null;

  if (job.representation === 'split-theme' && !options.ffmpegAvailable) {
    console.warn(`Skipping ${job.r2Key}: ffmpeg is required for split-theme composites.`);
    return null;
  }

  const outputPath = resolveR2OutputPath(options.outDir, job.r2Key);
  const preset = PRESS_VIEWPORTS[job.viewport];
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

  const frameTemplateSha256 =
    job.representation === 'browser-frame'
      ? sha256Buffer(
          renderBrowserFrameHtml(
            'cache-probe',
            job.theme === 'dark' ? 'dark' : 'light',
            job.route === '/' ? 'studytree.org' : `studytree.org${job.route}`,
            expectedDims.width,
            expectedDims.height,
          ),
        )
      : job.representation === 'device-frame'
        ? sha256Buffer(
            renderDeviceFrameHtml(
              'cache-probe',
              job.theme === 'dark' ? 'dark' : 'light',
              job.viewport === 'mobile-landscape' ? 'landscape' : 'portrait',
            ),
          )
        : null;

  const inputHash = computeInputHash({
    kind: 'still',
    origin: options.origin,
    route: job.route,
    viewport: job.viewport,
    representation: job.representation,
    theme: job.theme,
    statePreset: job.statePreset ?? 'default',
    requiresDemoAccount: job.requiresDemoAccount,
    ...(frameTemplateSha256 ? { frameTemplateSha256 } : {}),
  });

  const category: PressKitManifestItemInput['category'] = job.r2Key.startsWith('press/stills/')
    ? 'still'
    : 'screenshot';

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
        storageState: activeStorageState,
      }),
      captureRawRoutePng({
        browser: options.browser,
        origin: options.origin,
        route: job.route,
        viewportId: job.viewport,
        theme: 'dark',
        fullPage: false,
        statePreset: job.statePreset,
        storageState: activeStorageState,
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
      storageState: activeStorageState,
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
      storageState: activeStorageState,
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
      storageState: activeStorageState,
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

/**
 * Generates a downscaled lossy WebP preview derivative from an already-captured
 * still PNG, stepping down quality only if the encoded file exceeds maxBytes.
 */
async function executePreviewDerivativeJob(options: {
  readonly outDir: string;
  readonly job: PressPreviewDerivativeJob;
  readonly sourceRecord: GeneratedArtifactRecord | null;
  readonly cache: BuildCacheFile;
  readonly force: boolean;
}): Promise<GeneratedArtifactRecord | null> {
  const { job, sourceRecord } = options;
  if (!sourceRecord) {
    console.warn(
      `Skipping ${job.r2Key}: source still "${job.sourceR2Key}" was not captured in this build.`,
    );
    return null;
  }

  const outputPath = resolveR2OutputPath(options.outDir, job.r2Key);
  const inputHash = computeInputHash({
    kind: 'preview-derivative-webp',
    id: job.id,
    sourceR2Key: job.sourceR2Key,
    sourceSha256: sourceRecord.item.sha256,
    width: job.width,
    height: job.height,
    quality: job.quality,
    compressionLevel: job.compressionLevel,
    maxBytes: job.maxBytes,
  });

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
      category: 'still',
      format: 'webp',
      width: job.width,
      height: job.height,
      altText: job.altText,
    });
  }

  await mkdir(dirname(outputPath), { recursive: true });
  const scaleFilter = `scale=${job.width}:${job.height}:flags=lanczos`;
  const qualitySteps = [
    job.quality,
    ...PREVIEW_WEBP_FALLBACK_QUALITIES.filter((q) => q < job.quality),
  ];

  let lastBytes = 0;
  for (const quality of qualitySteps) {
    const result = await runFfmpeg([
      '-y',
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      sourceRecord.outputPath,
      '-vf',
      scaleFilter,
      '-frames:v',
      '1',
      '-c:v',
      'libwebp',
      '-lossless',
      '0',
      '-quality',
      String(quality),
      '-compression_level',
      String(job.compressionLevel),
      outputPath,
    ]);
    if (result.code !== 0) {
      throw new Error(
        `Failed to encode preview WebP (${outputPath}, quality=${quality}): ${result.stderr.trim() || `code ${result.code}`}`,
      );
    }
    const info = await stat(outputPath);
    lastBytes = info.size;
    if (info.size <= job.maxBytes) {
      break;
    }
  }

  if (lastBytes > job.maxBytes) {
    console.warn(
      `Preview WebP ${job.r2Key} is ${lastBytes} bytes (exceeds ${job.maxBytes}-byte target).`,
    );
  }

  return await recordGeneratedFile({
    cache: options.cache,
    r2Key: job.r2Key,
    outputPath,
    inputHash,
    category: 'still',
    format: 'webp',
    width: job.width,
    height: job.height,
    altText: job.altText,
  });
}

async function performLiveMotionChoreography(
  page: Page,
  job: PressMotionCaptureJob,
): Promise<void> {
  switch (job.id) {
    case 'hover-waves-video': {
      const cards = page.locator('.course-card');
      await requireVisibleLocator(cards.first(), 'hover-waves-video: first .course-card');
      const count = await cards.count();
      if (count < 3) {
        throw new Error(
          `hover-waves-video expected at least 3 .course-card items, found ${count}.`,
        );
      }
      for (let idx = 0; idx < 3; idx += 1) {
        const card = await requireVisibleLocator(
          cards.nth(idx),
          `hover-waves-video: .course-card[${idx}]`,
        );
        const box = await card.boundingBox();
        if (!box) {
          throw new Error(`hover-waves-video could not measure .course-card[${idx}] bounding box.`);
        }
        await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45, { steps: 14 });
        await page.waitForTimeout(2300);
      }
      await page.mouse.move(40, 40, { steps: 10 });
      await page.waitForTimeout(700);
      return;
    }

    case 'inline-preview-video': {
      await page.waitForTimeout(700);
      const liveCard = await requireVisibleLocator(
        page.locator('.course-card--live').first(),
        'inline-preview-video: live Math preview card',
      );
      await liveCard.click();

      const key5 = await requireVisibleLocator(
        page.locator('button[aria-label="Choose 5"]:not(:disabled)').first(),
        'inline-preview-video: enabled Choose 5 answer key',
      );
      await page.waitForTimeout(750);
      await key5.click();
      await page.waitForTimeout(2400);

      const viewCourseLink = await requireVisibleLocator(
        page
          .locator('.mini-actions')
          .getByRole('link', { name: /view course/i })
          .first(),
        'inline-preview-video: View Course action link',
      );
      await viewCourseLink.hover();
      await page.waitForTimeout(2000);
      return;
    }

    case 'layout-switch-video': {
      await page.waitForTimeout(700);
      const trigger = await requireVisibleLocator(
        page.locator('button[aria-label="Quick preferences"]').first(),
        'layout-switch-video: Quick preferences button',
      );
      await trigger.click();
      await page.waitForTimeout(900);

      const compactBtn = await requireVisibleLocator(
        page.getByRole('radio', { name: /compact/i }).first(),
        'layout-switch-video: Compact layout radio',
      );
      await compactBtn.click();
      await page.waitForTimeout(1300);

      const browseBtn = await requireVisibleLocator(
        page.getByRole('radio', { name: /browse/i }).first(),
        'layout-switch-video: Browse layout radio',
      );
      await browseBtn.click();
      await page.waitForTimeout(1300);

      const darkBtn = await requireVisibleLocator(
        page.getByRole('radio', { name: /dark/i }).first(),
        'layout-switch-video: Dark theme radio',
      );
      await darkBtn.click();
      await page.waitForTimeout(1500);

      await page.keyboard.press('Escape');
      await page.waitForTimeout(1400);
      return;
    }

    case 'lesson-flow-video': {
      await advanceSubitizingTeach(page, 'lesson-flow-video', {
        step1PauseMs: 800,
        step2PauseMs: 1200,
      });
      await answerSubitizingKeypadRound(page, 2, 'lesson-flow-video R1', {
        pauseBeforeTapMs: 350,
        expectedTitle: 'Yes, 2!',
        pauseAfterFeedbackMs: 1300,
        advance: true,
      });
      await answerSubitizingKeypadRound(page, 3, 'lesson-flow-video R2', {
        pauseBeforeTapMs: 350,
        expectedTitle: 'Yes, 3!',
        pauseAfterFeedbackMs: 1400,
        advance: false,
      });
      return;
    }

    case 'senior-easter-egg-video': {
      const adultRadio = await requireVisibleLocator(
        page.getByRole('radio', { name: /18 or older/i }).first(),
        'senior-easter-egg-video: 18 or older age-group radio',
      );
      await adultRadio.scrollIntoViewIfNeeded();
      await page.waitForTimeout(800);
      for (let clickIdx = 0; clickIdx < 10; clickIdx += 1) {
        await adultRadio.click();
        await page.waitForTimeout(240);
      }
      await requireVisibleLocator(
        page.getByRole('radio', { name: /senior/i }).first(),
        'senior-easter-egg-video: unlocked Senior radio label',
      );
      await page.waitForTimeout(1800);
      return;
    }

    case 'math-catalog-filter-video': {
      const catalogHeading = await requireVisibleLocator(
        page.locator('#math-catalog-heading'),
        'math-catalog-filter-video: catalog heading',
      );
      await page.waitForTimeout(250);
      await smoothScrollElementToTop(page, catalogHeading, 24, 700);
      await page.waitForTimeout(450);

      const stageOneBtn = await requireVisibleLocator(
        page.getByRole('button', { name: /^Stage 1\b/i }).first(),
        'math-catalog-filter-video: Stage 1 filter pill',
      );
      await stageOneBtn.click();
      await page.waitForTimeout(1000);

      const stageFourBtn = await requireVisibleLocator(
        page.getByRole('button', { name: /^Stage 4\b/i }).first(),
        'math-catalog-filter-video: Stage 4 filter pill',
      );
      await stageFourBtn.click();
      await page.waitForTimeout(1000);

      const allStagesBtn = await requireVisibleLocator(
        page.getByRole('button', { name: /^All 6 stages\b/i }).first(),
        'math-catalog-filter-video: All 6 stages filter pill',
      );
      await allStagesBtn.click();
      await page.waitForTimeout(500);

      const searchInput = await requireVisibleLocator(
        page.getByRole('searchbox', { name: /search mathematics courses/i }),
        'math-catalog-filter-video: course search input',
      );
      await searchInput.click();
      await searchInput.pressSequentially('Calculus 1', { delay: 65 });
      await page.waitForTimeout(900);

      const pathTrigger = await requireVisibleLocator(
        page.locator('.path-trigger').first(),
        'math-catalog-filter-video: prerequisite connections button',
      );
      await pathTrigger.click();
      await requireVisibleLocator(
        page.locator('.path-drawer').first(),
        'math-catalog-filter-video: expanded prerequisite drawer',
      );
      await page.waitForTimeout(1200);

      const clearBtn = await requireVisibleLocator(
        page.getByRole('button', { name: /clear course search/i }),
        'math-catalog-filter-video: clear course search button',
      );
      await clearBtn.click();
      await page.waitForTimeout(850);
      return;
    }

    case 'guest-progress-flow-video': {
      const claimRegion = await requireVisibleLocator(
        page.getByRole('region', { name: /save local guest progress to account/i }),
        'guest-progress-flow-video: signed-in guest progress claim banner',
        10_000,
      );
      const regionBox = await claimRegion.boundingBox();
      if (regionBox && regionBox.y > 260) {
        await smoothScrollElementToTop(page, claimRegion, 24, 500);
      }
      await page.waitForTimeout(1000);

      const profilePickerBtn = await requireVisibleLocator(
        page.getByRole('button', { name: /choose profile to save guest progress/i }),
        'guest-progress-flow-video: profile picker trigger',
      );
      await profilePickerBtn.click();
      await page.waitForTimeout(650);

      const sproutOption = await requireVisibleLocator(
        page.getByRole('option', { name: /sprout/i }).first(),
        'guest-progress-flow-video: Sprout child profile option',
      );
      await sproutOption.click();
      await page.waitForTimeout(950);

      const saveProgressBtn = await requireVisibleLocator(
        page.getByRole('button', { name: /^save progress$/i }).first(),
        'guest-progress-flow-video: Save progress button',
      );
      await saveProgressBtn.click();

      const confirmDialog = await requireVisibleLocator(
        page.getByRole('dialog', { name: /confirm saving guest progress/i }),
        'guest-progress-flow-video: irreversible claim confirmation modal',
      );
      await page.waitForTimeout(2600);

      const cancelBtn = await requireVisibleLocator(
        confirmDialog.getByRole('button', { name: /^cancel$/i }).first(),
        'guest-progress-flow-video: Cancel claim button',
      );
      await cancelBtn.click();
      await confirmDialog.waitFor({ state: 'hidden', timeout: 5_000 });
      await page.waitForTimeout(1100);
      return;
    }

    case 'family-child-mode-video': {
      const practiceSproutBtn = await requireVisibleLocator(
        page.getByRole('button', { name: /practice as sprout/i }).first(),
        'family-child-mode-video: Practice as Sprout button',
        10_000,
      );
      await requireVisibleLocator(
        page.getByRole('button', { name: /practice as clover/i }).first(),
        'family-child-mode-video: Practice as Clover button',
      );
      await page.waitForTimeout(1100);

      await Promise.all([
        page.waitForURL((url) => url.pathname === '/learn', { timeout: 15_000 }),
        practiceSproutBtn.click(),
      ]);
      const sproutBanner = await requireVisibleLocator(
        page.getByRole('region', { name: /child profile notice/i }),
        'family-child-mode-video: Sprout child mode banner on /learn',
        10_000,
      );
      await requireVisibleLocator(
        sproutBanner.getByText(/learning as sprout/i),
        'family-child-mode-video: Learning as Sprout label',
      );
      await page.waitForTimeout(1200);

      const switchBtnFirst = await requireVisibleLocator(
        sproutBanner.getByRole('button', { name: /switch profile/i }),
        'family-child-mode-video: Switch profile button (Sprout)',
      );
      await switchBtnFirst.click();

      const firstDialog = await requireVisibleLocator(
        page.getByRole('dialog', { name: /switch learner profile/i }),
        'family-child-mode-video: Switch learner profile dialog (Sprout)',
      );
      await page.waitForTimeout(1000);

      const cloverOption = await requireVisibleLocator(
        firstDialog.getByRole('button', { name: /clover/i }).first(),
        'family-child-mode-video: Clover sibling switch button',
      );
      await cloverOption.click();
      await firstDialog.waitFor({ state: 'hidden', timeout: 10_000 });

      const cloverBanner = await requireVisibleLocator(
        page.getByRole('region', { name: /child profile notice/i }),
        'family-child-mode-video: Clover child mode banner on /learn',
        10_000,
      );
      await requireVisibleLocator(
        cloverBanner.getByText(/learning as clover/i),
        'family-child-mode-video: Learning as Clover label',
        10_000,
      );
      await page.waitForTimeout(1200);

      const switchBtnSecond = await requireVisibleLocator(
        cloverBanner.getByRole('button', { name: /switch profile/i }),
        'family-child-mode-video: Switch profile button (Clover)',
      );
      await switchBtnSecond.click();

      const secondDialog = await requireVisibleLocator(
        page.getByRole('dialog', { name: /switch learner profile/i }),
        'family-child-mode-video: Switch learner profile dialog (Clover)',
      );
      const parentSwitchBtn = await requireVisibleLocator(
        secondDialog.getByRole('button', { name: /switch to parent \/ settings/i }),
        'family-child-mode-video: Switch to Parent / Settings button',
      );
      await parentSwitchBtn.hover();
      await page.waitForTimeout(1700);
      return;
    }

    case 'fractions-bar-proof-video': {
      await solveFractionsChoicePuzzle(page, '1/4 is bigger', 'fractions-bar-proof-video L1 P1', {
        pauseBeforeSelectMs: 900,
        pauseBeforeCheckMs: 320,
        waitForText: '2 pieces of 1/8 = 1/4',
        pauseAfterCheckMs: 2200,
        advance: true,
      });
      await solveFractionsChoicePuzzle(
        page,
        'No, it is not 1/4',
        'fractions-bar-proof-video L1 P2',
        {
          pauseBeforeSelectMs: 900,
          pauseBeforeCheckMs: 320,
          waitForText: 'Equal fourths',
          pauseAfterCheckMs: 2400,
          advance: false,
        },
      );
      return;
    }

    case 'fractions-number-line-video': {
      await page.waitForTimeout(700);
      await clickFractionsNumberLineAtRatio(page, 0.5, 'fractions-number-line-video L2 P1');
      await page.waitForTimeout(280);
      await (
        await requireVisibleLocator(
          page.getByRole('button', { name: 'Check' }),
          'fractions-number-line-video L2 P1: Check button',
        )
      ).click();
      const p1ContinueBtn = await requireVisibleLocator(
        page.getByRole('button', { name: 'Continue' }),
        'fractions-number-line-video L2 P1: Continue button',
        8_000,
      );
      await requireVisibleLocator(
        page.locator('[data-hop-arc="0"]').first(),
        'fractions-number-line-video L2 P1: jump arcs',
        5_000,
      );
      await page.waitForTimeout(1800);
      await p1ContinueBtn.click();

      await solveFractionsChoicePuzzle(
        page,
        'No, count equal spaces not ticks',
        'fractions-number-line-video L2 P2',
        {
          pauseBeforeSelectMs: 320,
          pauseBeforeCheckMs: 200,
          pauseAfterCheckMs: 500,
          advance: true,
        },
      );

      await page.waitForTimeout(450);
      await clickFractionsNumberLineAtRatio(page, 0.75, 'fractions-number-line-video L2 P3');
      await page.waitForTimeout(280);
      await (
        await requireVisibleLocator(
          page.getByRole('button', { name: 'Check' }),
          'fractions-number-line-video L2 P3: Check button',
        )
      ).click();
      await requireVisibleLocator(
        page.getByRole('button', { name: 'Continue' }),
        'fractions-number-line-video L2 P3: Continue button',
        8_000,
      );
      await requireVisibleLocator(
        page.locator('[data-hop-arc="0"]').first(),
        'fractions-number-line-video L2 P3: 4-interval jump arcs',
        5_000,
      );
      await page.waitForTimeout(2200);
      return;
    }

    case 'fractions-equivalence-video': {
      await page.waitForTimeout(550);
      await setFractionsBarCutsAndShade(page, 4, 2, 'fractions-equivalence-video L3 P1', {
        pauseAfterCutsMs: 240,
        stepDelayMs: 140,
      });
      await page.waitForTimeout(260);
      await (
        await requireVisibleLocator(
          page.getByRole('button', { name: 'Check' }),
          'fractions-equivalence-video L3 P1: Check button',
        )
      ).click();
      const p1ContinueBtn = await requireVisibleLocator(
        page.getByRole('button', { name: 'Continue' }),
        'fractions-equivalence-video L3 P1: Continue button',
        8_000,
      );
      await requireVisibleLocator(
        page.locator('[data-lock-line="true"]').first(),
        'fractions-equivalence-video L3 P1: alignment lock line',
        5_000,
      );
      await page.waitForTimeout(1200);
      await p1ContinueBtn.click();

      await page.waitForTimeout(600);
      await setFractionsBarCutsAndShade(page, 6, 4, 'fractions-equivalence-video L3 P2', {
        pauseAfterCutsMs: 280,
        stepDelayMs: 140,
      });
      await page.waitForTimeout(300);
      await (
        await requireVisibleLocator(
          page.getByRole('button', { name: 'Check' }),
          'fractions-equivalence-video L3 P2: Check button',
        )
      ).click();
      await requireVisibleLocator(
        page.getByRole('button', { name: 'Continue' }),
        'fractions-equivalence-video L3 P2: Continue button',
        8_000,
      );
      await requireVisibleLocator(
        page.locator('[data-lock-line="true"]').first(),
        'fractions-equivalence-video L3 P2: alignment lock line',
        5_000,
      );
      await requireVisibleLocator(
        page.locator('[data-overlay-seam="true"]').first(),
        'fractions-equivalence-video L3 P2: dashed split overlay',
        5_000,
      );
      await page.waitForTimeout(2400);
      return;
    }

    default: {
      const exhaustive: never = job.id;
      throw new Error(`Unsupported motion clip choreography: ${String(exhaustive)}`);
    }
  }
}

function buildExactH264EncoderArgs(encoder: FfmpegH264Encoder): readonly string[] {
  if (encoder === 'h264_nvenc') {
    return ['-c:v', 'h264_nvenc', '-preset', 'p4', '-cq', '19', '-pix_fmt', 'yuv420p'];
  }
  if (encoder === 'h264_qsv') {
    return ['-c:v', 'h264_qsv', '-global_quality', '20', '-pix_fmt', 'yuv420p'];
  }
  if (encoder === 'h264_amf') {
    return [
      '-c:v',
      'h264_amf',
      '-quality',
      'balanced',
      '-rc',
      'cqp',
      '-qp_i',
      '19',
      '-qp_p',
      '19',
      '-pix_fmt',
      'yuv420p',
    ];
  }
  return ['-c:v', 'libx264', '-preset', 'fast', '-crf', '18', '-pix_fmt', 'yuv420p'];
}

function buildExactScaleFilter(width: number, height: number): string {
  const evenW = Math.max(2, Math.floor(width / 2) * 2);
  const evenH = Math.max(2, Math.floor(height / 2) * 2);
  return `scale=${evenW}:${evenH}:flags=lanczos`;
}

/**
 * Encodes a recorded motion clip to the exact target durationSeconds across
 * MP4 (GPU with CPU fallback), WebM, animated WebP, and 2-pass palette GIF by
 * performing start-trim inside the filtergraph followed by tpad clone padding
 * and exact duration trimming, then extracts a WebP poster frame.
 */
async function transcodeExactDurationMotionClip(options: {
  readonly inputWebm: string;
  readonly outputs: {
    readonly mp4?: string;
    readonly webm?: string;
    readonly webpAnim?: string;
    readonly gif?: string;
    readonly posterWebp: string;
  };
  readonly encoder: FfmpegH264Encoder;
  readonly fps: number;
  readonly width: number;
  readonly height: number;
  readonly trimStartSeconds: number;
  readonly durationSeconds: number;
  readonly posterSeekSeconds: number;
}): Promise<void> {
  const safeStart =
    Number.isFinite(options.trimStartSeconds) && options.trimStartSeconds > 0
      ? options.trimStartSeconds
      : 0;
  const startPrefix = safeStart > 0 ? `trim=start=${safeStart.toFixed(3)},` : '';
  const durationFixed = options.durationSeconds.toFixed(3);
  const padBufferSeconds = Math.ceil(options.durationSeconds) + 2;
  const scaleFilter = buildExactScaleFilter(options.width, options.height);

  const buildExactFilter = (targetFps: number): string =>
    `${startPrefix}setpts=PTS-STARTPTS,fps=${targetFps},${scaleFilter},tpad=stop_mode=clone:stop_duration=${padBufferSeconds},trim=duration=${durationFixed},setpts=PTS-STARTPTS`;

  const jobs: Array<() => Promise<void>> = [];

  if (options.outputs.mp4) {
    const mp4Path = options.outputs.mp4;
    jobs.push(async () => {
      const encodersToTry: readonly FfmpegH264Encoder[] =
        options.encoder === 'libx264' ? ['libx264'] : [options.encoder, 'libx264'];
      let lastError = 'Unknown ffmpeg H.264 transcoding error.';
      for (const activeEncoder of encodersToTry) {
        const result = await runFfmpeg([
          '-y',
          '-hide_banner',
          '-loglevel',
          'error',
          '-i',
          options.inputWebm,
          '-vf',
          buildExactFilter(options.fps),
          '-t',
          durationFixed,
          ...buildExactH264EncoderArgs(activeEncoder),
          '-movflags',
          '+faststart',
          '-an',
          mp4Path,
        ]);
        if (result.code === 0) {
          return;
        }
        lastError = result.stderr.trim() || `ffmpeg exited with code ${result.code}`;
      }
      throw new Error(`Failed to encode MP4 (${mp4Path}): ${lastError}`);
    });
  }

  if (options.outputs.webm) {
    const webmPath = options.outputs.webm;
    jobs.push(async () => {
      const result = await runFfmpeg([
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        options.inputWebm,
        '-vf',
        buildExactFilter(options.fps),
        '-t',
        durationFixed,
        '-c:v',
        'libvpx-vp9',
        '-crf',
        '28',
        '-b:v',
        '0',
        '-row-mt',
        '1',
        '-deadline',
        'good',
        '-cpu-used',
        '4',
        '-pix_fmt',
        'yuv420p',
        '-an',
        webmPath,
      ]);
      if (result.code !== 0) {
        throw new Error(
          `Failed to encode WebM (${webmPath}): ${result.stderr.trim() || `code ${result.code}`}`,
        );
      }
    });
  }

  if (options.outputs.webpAnim) {
    const webpAnimPath = options.outputs.webpAnim;
    jobs.push(async () => {
      const result = await runFfmpeg([
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        options.inputWebm,
        '-vf',
        buildExactFilter(15),
        '-t',
        durationFixed,
        '-c:v',
        'libwebp',
        '-lossless',
        '0',
        '-q:v',
        '80',
        '-compression_level',
        '4',
        '-preset',
        'picture',
        '-loop',
        '0',
        '-an',
        webpAnimPath,
      ]);
      if (result.code !== 0) {
        throw new Error(
          `Failed to encode animated WebP (${webpAnimPath}): ${result.stderr.trim() || `code ${result.code}`}`,
        );
      }
    });
  }

  if (options.outputs.gif) {
    const gifPath = options.outputs.gif;
    const targetGifWidth = Math.min(options.width, 960);
    const gifFilterGraph = `${startPrefix}setpts=PTS-STARTPTS,fps=15,scale='min(${targetGifWidth},iw)':-1:flags=lanczos,tpad=stop_mode=clone:stop_duration=${padBufferSeconds},trim=duration=${durationFixed},setpts=PTS-STARTPTS,split[s0][s1];[s0]palettegen=stats_mode=diff[p];[s1][p]paletteuse=dither=sierra2_4a`;
    jobs.push(async () => {
      const result = await runFfmpeg([
        '-y',
        '-hide_banner',
        '-loglevel',
        'error',
        '-i',
        options.inputWebm,
        '-filter_complex',
        gifFilterGraph,
        '-t',
        durationFixed,
        '-loop',
        '0',
        '-an',
        gifPath,
      ]);
      if (result.code !== 0) {
        throw new Error(
          `Failed to encode GIF (${gifPath}): ${result.stderr.trim() || `code ${result.code}`}`,
        );
      }
    });
  }

  jobs.push(() =>
    transcodeVideo(
      options.inputWebm,
      { posterWebp: options.outputs.posterWebp },
      {
        encoder: options.encoder,
        width: options.width,
        height: options.height,
        trimStartSeconds: safeStart,
        posterSeekSeconds: options.posterSeekSeconds,
      },
    ),
  );

  await runPool(jobs, Math.min(3, jobs.length || 1));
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
  readonly demoStorageState: Awaited<ReturnType<BrowserContext['storageState']>> | null;
}): Promise<GeneratedArtifactRecord[]> {
  const { job } = options;
  if (job.requiresDemoAccount && !options.demoStorageState) {
    return [];
  }

  const preset = PRESS_VIEWPORTS[job.viewport];
  const variantKeys = buildVideoVariantR2Keys(job.r2Key, job.videoFormats);
  const inputHash = computeInputHash({
    kind: 'motion-clip',
    origin: options.origin,
    id: job.id,
    route: job.route,
    viewport: job.viewport,
    durationSeconds: job.durationSeconds,
    fps: job.fps,
    formats: job.videoFormats,
    requiresDemoAccount: job.requiresDemoAccount,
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
    ...(job.requiresDemoAccount && options.demoStorageState
      ? { storageState: options.demoStorageState }
      : {}),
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
    if (job.id === 'guest-progress-flow-video') {
      await seedDeterministicGuestProgress(page);
    }
    const targetUrl = job.route === '/' ? `${options.origin}/` : `${options.origin}${job.route}`;
    const response = await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30_000 });
    if (response && response.status() >= 400) {
      throw new Error(`HTTP ${response.status()} loading ${targetUrl}`);
    }
    await settleFontsAndTheme(page, 'light');
    const choreoStartMs = Date.now();
    trimStartSeconds = Math.max(0, (choreoStartMs - recordingStartMs) / 1000);
    await performLiveMotionChoreography(page, job);

    const elapsedChoreoMs = Date.now() - choreoStartMs;
    const minLiveTailMs = Math.round(job.durationSeconds * 1000) + 250;
    if (elapsedChoreoMs < minLiveTailMs) {
      await page.waitForTimeout(minLiveTailMs - elapsedChoreoMs);
    }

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

  await transcodeExactDurationMotionClip({
    inputWebm: rawVideoPath,
    outputs: {
      mp4: variantKeys.mp4 ? resolveR2OutputPath(options.outDir, variantKeys.mp4) : undefined,
      webm: variantKeys.webm ? resolveR2OutputPath(options.outDir, variantKeys.webm) : undefined,
      webpAnim: variantKeys.webpAnim
        ? resolveR2OutputPath(options.outDir, variantKeys.webpAnim)
        : undefined,
      gif: variantKeys.gif ? resolveR2OutputPath(options.outDir, variantKeys.gif) : undefined,
      posterWebp: posterPath,
    },
    encoder: options.ffmpeg.videoEncoder,
    fps: job.fps,
    width: preset.width,
    height: preset.height,
    trimStartSeconds,
    durationSeconds: job.durationSeconds,
    posterSeekSeconds: Math.min(2.0, job.durationSeconds * 0.35),
  });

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
  const adReelHtml = renderAdReelHtml(job.id, 'light');
  const inputHash = computeInputHash({
    kind: 'ad-reel',
    id: job.id,
    width: job.width,
    height: job.height,
    durationSeconds: job.durationSeconds,
    formats: job.videoFormats,
    encoder: options.ffmpeg.videoEncoder,
    templateSha256: sha256Buffer(adReelHtml),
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
    await page.setContent(adReelHtml, {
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

  switch (pack.id) {
    case 'og-general':
    case 'github-social':
    case 'og-subitizing':
    case 'og-fractions':
    case 'og-press': {
      const cardId: PressOgCardId = pack.id;
      const pngKey = pack.r2Keys[0];
      const webpKey = pack.r2Keys[1];
      const ogHtml = renderOgCardHtml(cardId, 'light');
      const pngHash = computeInputHash({
        kind: 'og-png',
        cardId,
        width: pack.width,
        height: pack.height,
        omitBackground: false,
        templateSha256: sha256Buffer(ogHtml),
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
            html: ogHtml,
            width: pack.width,
            height: pack.height,
            deviceScaleFactor: 1,
            omitBackground: false,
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

    case 'logo-mark-svg-png': {
      for (const theme of ['light', 'dark'] as const) {
        const svgKey = `press/brand/studytree-mark-${theme}.svg`;
        const pngKey = `press/brand/studytree-mark-${theme}@2x.png`;
        const markSvg = renderBrandMarkSvg(theme);
        const markHtml = renderBrandMarkHtml(theme, 512);
        results.push(
          await writeOrUseCachedBytes({
            r2Key: svgKey,
            category: 'brand',
            format: 'svg',
            width: 512,
            height: 512,
            altText: pack.altText,
            inputHash: computeInputHash({
              kind: 'brand-mark-svg',
              theme,
              templateSha256: sha256Buffer(markSvg),
            }),
            produce: async () => markSvg,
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
            inputHash: computeInputHash({
              kind: 'brand-mark-png',
              theme,
              omitBackground: true,
              templateSha256: sha256Buffer(markHtml),
            }),
            produce: () =>
              renderHtmlToPngBuffer({
                browser: options.browser,
                html: markHtml,
                width: 512,
                height: 512,
                deviceScaleFactor: 2,
                omitBackground: true,
              }),
          }),
        );
      }
      return results;
    }

    case 'logo-wordmark-pair': {
      const svgEntries: ZipEntry[] = [];
      const pngEntries: ZipEntry[] = [];

      for (const theme of ['light', 'dark'] as const) {
        const svgKey = `press/brand/studytree-wordmark-${theme}.svg`;
        const pngKey = `press/brand/studytree-wordmark-${theme}@2x.png`;
        const wordmarkSvg = renderWordmarkSvg(theme);
        const wordmarkHtml = renderWordmarkHtml(theme);

        const svgRecord = await writeOrUseCachedBytes({
          r2Key: svgKey,
          category: 'brand',
          format: 'svg',
          width: 1200,
          height: 300,
          altText: pack.altText,
          inputHash: computeInputHash({
            kind: 'wordmark-svg',
            theme,
            templateSha256: sha256Buffer(wordmarkSvg),
          }),
          produce: async () => wordmarkSvg,
        });
        const pngRecord = await writeOrUseCachedBytes({
          r2Key: pngKey,
          category: 'brand',
          format: 'png',
          width: 2400,
          height: 600,
          altText: pack.altText,
          inputHash: computeInputHash({
            kind: 'wordmark-png',
            theme,
            omitBackground: true,
            templateSha256: sha256Buffer(wordmarkHtml),
          }),
          produce: () =>
            renderHtmlToPngBuffer({
              browser: options.browser,
              html: wordmarkHtml,
              width: 1200,
              height: 300,
              deviceScaleFactor: 2,
              omitBackground: true,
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

    case 'social-avatars': {
      for (const size of [1024, 400] as const) {
        const key = `press/brand/studytree-avatar-${size}.png`;
        const avatarHtml = renderSocialAvatarHtml(size, 'light');
        results.push(
          await writeOrUseCachedBytes({
            r2Key: key,
            category: 'brand',
            format: 'png',
            width: size,
            height: size,
            altText: pack.altText,
            inputHash: computeInputHash({
              kind: 'social-avatar',
              size,
              omitBackground: false,
              templateSha256: sha256Buffer(avatarHtml),
            }),
            produce: () =>
              renderHtmlToPngBuffer({
                browser: options.browser,
                html: avatarHtml,
                width: size,
                height: size,
                deviceScaleFactor: 1,
                omitBackground: false,
              }),
          }),
        );
      }
      return results;
    }

    case 'app-icons': {
      const faviconKey = 'press/brand/studytree-favicon.svg';
      const faviconSvg = renderFaviconSvg();
      const faviconRec = await writeOrUseCachedBytes({
        r2Key: faviconKey,
        category: 'brand',
        format: 'svg',
        width: 64,
        height: 64,
        altText: pack.altText,
        inputHash: computeInputHash({
          kind: 'favicon-svg',
          templateSha256: sha256Buffer(faviconSvg),
        }),
        produce: async () => faviconSvg,
      });
      results.push(faviconRec);

      const iconSpecs: ReadonlyArray<{
        readonly r2Key: string;
        readonly zipName: string;
        readonly size: 512 | 192 | 180;
      }> = [
        {
          r2Key: 'press/brand/studytree-icon-512.png',
          zipName: 'icon-512.png',
          size: 512,
        },
        {
          r2Key: 'press/brand/studytree-icon-192.png',
          zipName: 'icon-192.png',
          size: 192,
        },
        {
          r2Key: 'press/brand/studytree-icon-180.png',
          zipName: 'apple-touch-icon-180.png',
          size: 180,
        },
      ];

      const iconRecords = await Promise.all(
        iconSpecs.map((spec) => {
          const iconHtml = renderAppIconHtml(spec.size);
          return writeOrUseCachedBytes({
            r2Key: spec.r2Key,
            category: 'brand',
            format: 'png',
            width: spec.size,
            height: spec.size,
            altText: pack.altText,
            inputHash: computeInputHash({
              kind: 'app-icon-png',
              size: spec.size,
              omitBackground: false,
              templateSha256: sha256Buffer(iconHtml),
            }),
            produce: () =>
              renderHtmlToPngBuffer({
                browser: options.browser,
                html: iconHtml,
                width: spec.size,
                height: spec.size,
                deviceScaleFactor: 1,
                omitBackground: false,
              }),
          });
        }),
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

    case 'banner-x':
    case 'banner-linkedin':
    case 'banner-youtube':
    case 'banner-discord':
    case 'banner-bluesky': {
      const bannerId: PressChannelBannerId = pack.id;
      for (const theme of ['light', 'dark'] as const) {
        const key = `social/${bannerId}-${theme}.png`;
        const bannerHtml = renderChannelBannerHtml(bannerId, theme);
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
              omitBackground: false,
              templateSha256: sha256Buffer(bannerHtml),
            }),
            produce: () =>
              renderHtmlToPngBuffer({
                browser: options.browser,
                html: bannerHtml,
                width: pack.width,
                height: pack.height,
                deviceScaleFactor: 1,
                omitBackground: false,
              }),
          }),
        );
      }
      return results;
    }

    case 'ad-square':
    case 'ad-vertical':
    case 'ad-landscape':
    case 'ad-link-card': {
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
        const adHtml = renderAdStaticHtml(adSpec.variant, 'light');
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
              omitBackground: false,
              templateSha256: sha256Buffer(adHtml),
            }),
            produce: () =>
              renderHtmlToPngBuffer({
                browser: options.browser,
                html: adHtml,
                width: adSpec.width,
                height: adSpec.height,
                deviceScaleFactor: 1,
                omitBackground: false,
              }),
          }),
        );
      }

      return results;
    }

    default: {
      const exhaustive: never = pack.id;
      throw new Error(`Unsupported marketing pack id: ${String(exhaustive)}`);
    }
  }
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

  let demoSession: PressDemoSession | null = null;

  try {
    const authStorageState = options.includeAuth
      ? await acquireAuthStorageState(browser, options.url)
      : null;

    const hasDemoAccountJobs =
      options.plan.stillJobs.some((job) => job.requiresDemoAccount) ||
      options.plan.motionJobs.some((job) => job.requiresDemoAccount);

    if (hasDemoAccountJobs) {
      if (isLocalOrigin(options.url)) {
        const localDemoEnv = await resolveLocalDemoEnvConfig(workspaceRoot);
        demoSession = await provisionLocalPressDemoSession({
          browser,
          origin: options.url,
          databaseUrl: localDemoEnv.databaseUrl,
          baseDir: workspaceRoot,
          tenantDbDriver: localDemoEnv.tenantDbDriver,
          emailDriver: localDemoEnv.emailDriver,
        });
        console.log(
          `Demo session: provisioned disposable local parent session (${demoSession.userId})`,
        );
      } else {
        console.warn(
          'Skipping demo-account press captures on non-local origin; run against http://localhost:4173 to regenerate signed-in captures.',
        );
      }
    }

    const demoStorageState = demoSession?.storageState ?? null;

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
          demoStorageState,
        }),
    );
    const stillResults = await runPool(stillTasks, options.concurrency);
    addRecords(stillResults);

    if (ffmpegCaps.available && options.plan.previewDerivatives.length > 0) {
      const recordsByKey = new Map(allRecords.map((rec) => [rec.item.r2Key, rec]));
      const derivativeTasks = options.plan.previewDerivatives.map(
        (job) => () =>
          executePreviewDerivativeJob({
            outDir: options.outDir,
            job,
            sourceRecord: recordsByKey.get(job.sourceR2Key) ?? null,
            cache,
            force: options.force,
          }),
      );
      const derivativeResults = await runPool(derivativeTasks, options.concurrency);
      addRecords(derivativeResults);
    } else if (options.plan.previewDerivatives.length > 0) {
      console.warn('Skipping lightweight WebP preview derivatives because ffmpeg is unavailable.');
    }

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
            demoStorageState,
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
    if (demoSession) {
      await demoSession.cleanup().catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`Failed cleaning up disposable demo session: ${message}`);
      });
    }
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
