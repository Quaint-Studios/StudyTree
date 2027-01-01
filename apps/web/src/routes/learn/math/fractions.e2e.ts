import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';

const FRACTIONS_COURSE_PATH = '/learn/math/fractions-decimals-percentages';
const UPCOMING_UNIT3_PRACTICE_PATH =
  '/learn/math/fractions-decimals-percentages/adding-and-subtracting-fractions/practice';
const FRACTIONS_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-2/09-fractions-decimals-percentages/README.md';

interface FractionsLessonMeta {
  readonly slug: string;
  readonly title: string;
  readonly meta: string;
  readonly overviewPath: string;
  readonly practicePath: string;
  readonly faqHeading: string;
}

const FRACTIONS_LESSONS: readonly FractionsLessonMeta[] = [
  {
    slug: 'more-cuts-make-smaller-pieces',
    title: 'Why More Cuts Shrink Each Piece',
    meta: 'Stage 2 | Unit 1 | Lesson 1',
    overviewPath: `${FRACTIONS_COURSE_PATH}/more-cuts-make-smaller-pieces`,
    practicePath: `${FRACTIONS_COURSE_PATH}/more-cuts-make-smaller-pieces/practice`,
    faqHeading: 'Common questions about unit fractions',
  },
  {
    slug: 'fractions-on-the-number-line',
    title: 'Fractions on the Number Line',
    meta: 'Stage 2 | Unit 1 | Lesson 2',
    overviewPath: `${FRACTIONS_COURSE_PATH}/fractions-on-the-number-line`,
    practicePath: `${FRACTIONS_COURSE_PATH}/fractions-on-the-number-line/practice`,
    faqHeading: 'Common questions about fractions on a number line',
  },
  {
    slug: 'same-size-different-cuts',
    title: 'Same Size, Different Cuts',
    meta: 'Stage 2 | Unit 2 | Lesson 1',
    overviewPath: `${FRACTIONS_COURSE_PATH}/same-size-different-cuts`,
    practicePath: `${FRACTIONS_COURSE_PATH}/same-size-different-cuts/practice`,
    faqHeading: 'Common questions about equivalent fractions',
  },
  {
    slug: 'benchmark-comparing',
    title: 'Smart Comparing and Benchmarks',
    meta: 'Stage 2 | Unit 2 | Lesson 2',
    overviewPath: `${FRACTIONS_COURSE_PATH}/benchmark-comparing`,
    practicePath: `${FRACTIONS_COURSE_PATH}/benchmark-comparing/practice`,
    faqHeading: 'Common questions about comparing fractions',
  },
] as const;

const L1_PRACTICE_PATH = FRACTIONS_LESSONS[0].practicePath;
const L2_PRACTICE_PATH = FRACTIONS_LESSONS[1].practicePath;
const L3_PRACTICE_PATH = FRACTIONS_LESSONS[2].practicePath;
const L4_PRACTICE_PATH = FRACTIONS_LESSONS[3].practicePath;

const CLS_TOLERANCE = 0.001;
const CLIENT_KATEX_RUNTIME_PATTERN = /katex\.render|renderToString|__katex/;

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface RuntimeMonitor {
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  readonly failedResponses: string[];
  readonly analyticsRequests: string[];
  readonly jsUrlsChecked: Set<string>;
  readonly katexJsViolations: string[];
  resetAnalytics: () => void;
  assertClean: () => Promise<void>;
}

function isAnalyticsRequestUrl(rawUrl: string): boolean {
  const lowered = rawUrl.toLowerCase();
  return (
    lowered.includes('plausible.quaintstudios.com') ||
    lowered.includes('plausible') ||
    lowered.includes('/api/event')
  );
}

function isClientJavaScriptResponse(res: Response): boolean {
  if (res.status() !== 200) {
    return false;
  }
  const url = res.url().split('?')[0].toLowerCase();
  const contentType = (res.headers()['content-type'] ?? '').toLowerCase();
  return url.endsWith('.js') || url.endsWith('.mjs') || contentType.includes('javascript');
}

function attachRuntimeMonitor(page: Page): RuntimeMonitor {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: string[] = [];
  const analyticsRequests: string[] = [];
  const jsUrlsChecked = new Set<string>();
  const katexJsViolations: string[] = [];
  const pendingJsChecks: Promise<void>[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('request', (req: Request) => {
    const url = req.url();
    if (isAnalyticsRequestUrl(url)) {
      analyticsRequests.push(`${req.method()} ${url}`);
    }
  });

  page.on('response', (res: Response) => {
    if (res.status() >= 400) {
      failedResponses.push(`${res.status()} ${res.url()}`);
      return;
    }
    if (isClientJavaScriptResponse(res)) {
      const url = res.url();
      if (!jsUrlsChecked.has(url)) {
        jsUrlsChecked.add(url);
        const check = res
          .text()
          .then((body) => {
            const match = CLIENT_KATEX_RUNTIME_PATTERN.exec(body);
            if (match) {
              katexJsViolations.push(`${url} matched ${match[0]}`);
            }
          })
          .catch(() => undefined);
        pendingJsChecks.push(check);
      }
    }
  });

  return {
    consoleErrors,
    pageErrors,
    failedResponses,
    analyticsRequests,
    jsUrlsChecked,
    katexJsViolations,
    resetAnalytics() {
      analyticsRequests.length = 0;
    },
    async assertClean() {
      await Promise.all(pendingJsChecks);
      expect(consoleErrors, 'Expected zero console errors').toEqual([]);
      expect(pageErrors, 'Expected zero uncaught page errors').toEqual([]);
      expect(failedResponses, 'Expected zero HTTP 4xx/5xx responses').toEqual([]);
      expect(analyticsRequests, 'Expected zero analytics requests').toEqual([]);
      expect(
        katexJsViolations,
        'Expected zero client-side KaTeX runtime JS markers in loaded scripts',
      ).toEqual([]);
    },
  };
}

async function requireBox(locator: Locator): Promise<Box> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box as Box;
}

async function waitForStableRender(page: Page): Promise<void> {
  await page.waitForFunction(
    () =>
      typeof (window as unknown as { __stPlausibleTransformRequest?: unknown })
        .__stPlausibleTransformRequest === 'function',
    undefined,
    { timeout: 10_000 },
  );
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  });
}

async function installClsObserver(page: Page): Promise<void> {
  await page.evaluate(() => {
    const win = window as unknown as { __stCls?: number };
    win.__stCls = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<
        PerformanceEntry & { value?: number; hadRecentInput?: boolean }
      >) {
        if (!entry.hadRecentInput && typeof entry.value === 'number') {
          win.__stCls = (win.__stCls ?? 0) + entry.value;
        }
      }
    });
    observer.observe({ type: 'layout-shift', buffered: false });
  });
}

async function readCls(page: Page): Promise<number> {
  return page.evaluate(() => {
    const win = window as unknown as { __stCls?: number };
    return win.__stCls ?? 0;
  });
}

async function assertNoHorizontalOverflow(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth + 1);
}

async function assertZeroCookiesStorageAndInlineHandlers(page: Page): Promise<void> {
  const state = await page.evaluate(() => {
    const inlineHandlerAttrs: string[] = [];
    for (const el of Array.from(document.querySelectorAll('*'))) {
      for (const attr of Array.from(el.attributes)) {
        if (attr.name.toLowerCase().startsWith('on')) {
          inlineHandlerAttrs.push(`${el.tagName.toLowerCase()}[${attr.name}]`);
        }
      }
    }
    const plausibleScripts = Array.from(document.querySelectorAll('script')).filter((el) =>
      (el.getAttribute('src') ?? '').toLowerCase().includes('plausible'),
    ).length;
    return {
      cookie: document.cookie,
      localStorageKeys: Object.keys(localStorage),
      plausibleScripts,
      inlineHandlerAttrs,
      rawLatexVisible: (document.body.innerText ?? '').includes('\\frac'),
    };
  });
  expect(state.cookie, 'Expected zero cookies on child-directed route').toBe('');
  expect(state.localStorageKeys, 'Expected zero passive localStorage writes').toEqual([]);
  expect(state.plausibleScripts, 'Expected zero Plausible script tags').toBe(0);
  expect(state.inlineHandlerAttrs, 'Expected zero inline on*= DOM event attributes').toEqual([]);
  expect(state.rawLatexVisible, 'Expected zero raw \\frac LaTeX strings in rendered text').toBe(
    false,
  );
}

async function assertZeroDuplicateSvgAndDomIds(page: Page): Promise<void> {
  const result = await page.evaluate(() => {
    const svgIds = Array.from(document.querySelectorAll('svg [id], svg[id]'))
      .map((el) => el.getAttribute('id'))
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
    const allIds = Array.from(document.querySelectorAll('[id]'))
      .map((el) => el.getAttribute('id'))
      .filter((id): id is string => typeof id === 'string' && id.length > 0);

    const findDuplicates = (ids: readonly string[]): string[] => {
      const seen = new Set<string>();
      const dupes: string[] = [];
      for (const id of ids) {
        if (seen.has(id)) {
          dupes.push(id);
        } else {
          seen.add(id);
        }
      }
      return dupes;
    };

    return {
      duplicateSvgIds: findDuplicates(svgIds),
      duplicateDomIds: findDuplicates(allIds),
    };
  });
  expect(result.duplicateSvgIds, 'Expected zero duplicate SVG IDs').toEqual([]);
  expect(result.duplicateDomIds, 'Expected zero duplicate DOM IDs').toEqual([]);
}

async function assertUntimedPracticeHeader(page: Page): Promise<void> {
  await expect(page.getByRole('radio', { name: 'Flash' })).toHaveCount(0);
  await expect(page.getByRole('radio', { name: 'Steady' })).toHaveCount(0);
  await expect(page.locator('.mobile-mode-btn')).toHaveCount(0);
}

async function assertTypographyAndTouchTargets(page: Page): Promise<void> {
  const issues = await page.evaluate(() => {
    const root = document.querySelector('.practice-session-chrome');
    if (!root) {
      return ['Missing .practice-session-chrome container'];
    }
    const violations: string[] = [];

    for (const el of Array.from(root.querySelectorAll('*'))) {
      if (!(el instanceof HTMLElement)) {
        continue;
      }
      if (
        el.classList.contains('sr-only') ||
        el.closest('.sr-only') ||
        el.classList.contains('katex-mathml') ||
        el.closest('.katex-mathml') ||
        el.classList.contains('vlist-s') ||
        el.classList.contains('strut') ||
        el.classList.contains('pstrut') ||
        el.classList.contains('frac-line')
      ) {
        continue;
      }

      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width <= 1 || rect.height <= 1) {
        continue;
      }

      const hasDirectVisibleText = Array.from(el.childNodes).some((node) => {
        if (node.nodeType !== Node.TEXT_NODE) {
          return false;
        }
        const cleaned = (node.textContent ?? '').replace(/\u200b/g, '').trim();
        return cleaned.length > 0;
      });
      if (hasDirectVisibleText) {
        const fontSize = parseFloat(style.fontSize);
        if (fontSize < 14 - 0.1) {
          violations.push(
            `Text "${(el.textContent ?? '').trim()}" (${el.className}) fontSize=${fontSize.toFixed(2)}px < 14px`,
          );
        }
      }

      const isInlineProseLink = el.tagName === 'A' && el.closest('p') !== null;
      const isInteractive =
        el.tagName === 'BUTTON' ||
        (el.tagName === 'A' && el.hasAttribute('href') && !isInlineProseLink) ||
        el.getAttribute('role') === 'slider' ||
        el.getAttribute('role') === 'radio';
      if (isInteractive && !(el instanceof HTMLButtonElement && el.disabled)) {
        if (rect.height < 44 - 0.5 || rect.width < 44 - 0.5) {
          const label = (el.getAttribute('aria-label') ?? el.textContent ?? el.className).trim();
          violations.push(
            `Interactive "${label}" size=${rect.width.toFixed(1)}x${rect.height.toFixed(1)}px < 44px`,
          );
        }
      }
    }

    return violations;
  });

  expect(issues, 'Typography floor (>=14px) and touch targets (>=44px) must hold').toEqual([]);
}

async function assertBurstIconGutter(page: Page): Promise<void> {
  const icon = page.locator('.dock-icon');
  if (!(await icon.isVisible())) {
    return;
  }
  const iconBox = await requireBox(icon);
  const textBox = await requireBox(page.locator('.dock-text'));
  const gutterPx = textBox.x - (iconBox.x + iconBox.width);
  expect(
    gutterPx,
    `Expected >= 20px icon-to-text gutter for Botanical Burst, got ${gutterPx.toFixed(1)}px`,
  ).toBeGreaterThanOrEqual(20 - 0.5);
}

async function assertDockButtonsContained(page: Page): Promise<void> {
  const dockBox = await requireBox(page.locator('.action-dock'));
  const enabledButtons = page.locator('.action-dock button:not(:disabled)');
  const count = await enabledButtons.count();
  let visibleCount = 0;
  for (let i = 0; i < count; i += 1) {
    const btn = enabledButtons.nth(i);
    if (!(await btn.isVisible())) {
      continue;
    }
    visibleCount += 1;
    const btnBox = await requireBox(btn);
    expect(btnBox.height, 'Dock button height must be >= 44px').toBeGreaterThanOrEqual(44 - 0.5);
    expect(
      btnBox.y + btnBox.height,
      'Dock action button must stay contained inside .action-dock',
    ).toBeLessThanOrEqual(dockBox.y + dockBox.height + 0.5);
  }
  expect(visibleCount).toBeGreaterThan(0);
}

async function assertDuelRulerAndCalloutClean(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const firstBar = document.querySelector('[data-duel-proof] .bar-track') as HTMLElement | null;
    const callout = document.querySelector('[data-duel-callout]') as HTMLElement | null;
    const labels = Array.from(document.querySelectorAll('[data-duel-ruler-label]'));
    if (!firstBar || !callout) {
      return { ok: false, reason: 'Missing duel proof bar or callout' };
    }
    const firstBarTop = firstBar.getBoundingClientRect().top;
    const calloutBottom = callout.getBoundingClientRect().bottom;
    if (labels.length !== 3) {
      return { ok: false, reason: `Expected 3 ruler labels, found ${labels.length}` };
    }
    for (const label of labels) {
      const rect = label.getBoundingClientRect();
      if (calloutBottom > rect.top + 0.5) {
        return { ok: false, reason: 'Duel callout overlaps ruler labels' };
      }
      if (rect.bottom > firstBarTop + 0.5) {
        return { ok: false, reason: 'Duel ruler label overlaps top bar' };
      }
    }
    return { ok: true, reason: '' };
  });
  expect(metrics.ok, metrics.reason).toBe(true);
}

async function assertResidualCalipersClean(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const stageVisual = document.querySelector('.stage-visual') as HTMLElement | null;
    const barTracks = Array.from(
      document.querySelectorAll('[data-duel-proof="residual-to-one"] .bar-track'),
    ) as HTMLElement[];
    const residualBoxes = Array.from(
      document.querySelectorAll('[data-residual-box="true"]'),
    ) as HTMLElement[];
    const leftLabel = document.querySelector('[data-residual-label="left"]') as HTMLElement | null;
    const rightLabel = document.querySelector(
      '[data-residual-label="right"]',
    ) as HTMLElement | null;
    const oneGuide = document.querySelector('[data-duel-guide="one-whole"]') as HTMLElement | null;

    if (
      !stageVisual ||
      barTracks.length !== 2 ||
      residualBoxes.length !== 2 ||
      !leftLabel ||
      !rightLabel ||
      !oneGuide
    ) {
      return { ok: false, reason: 'Missing residual caliper DOM elements' };
    }

    const stageRect = stageVisual.getBoundingClientRect();
    const topBarRect = barTracks[0].getBoundingClientRect();
    const botBarRect = barTracks[1].getBoundingClientRect();
    const leftRect = leftLabel.getBoundingClientRect();
    const rightRect = rightLabel.getBoundingClientRect();

    for (let i = 0; i < residualBoxes.length; i += 1) {
      const boxRect = residualBoxes[i].getBoundingClientRect();
      const trackRect = barTracks[i].getBoundingClientRect();
      if (boxRect.width <= 8) {
        return { ok: false, reason: `Residual box ${i} collapsed (${boxRect.width}px)` };
      }
      if (boxRect.left < trackRect.left - 0.5 || boxRect.right > trackRect.right + 0.5) {
        return { ok: false, reason: `Residual box ${i} overflows bar track` };
      }
    }

    if (leftRect.bottom > topBarRect.top + 0.5) {
      return { ok: false, reason: 'Top residual label overlaps top bar' };
    }
    if (rightRect.top < botBarRect.bottom - 0.5) {
      return { ok: false, reason: 'Bottom residual label overlaps bottom bar' };
    }
    if (
      leftRect.left < stageRect.left - 0.5 ||
      leftRect.right > stageRect.right + 0.5 ||
      leftRect.top < stageRect.top - 0.5 ||
      rightRect.left < stageRect.left - 0.5 ||
      rightRect.right > stageRect.right + 0.5 ||
      rightRect.bottom > stageRect.bottom + 0.5
    ) {
      return { ok: false, reason: 'Residual caliper label clipped outside .stage-visual' };
    }
    if (oneGuide.style.left !== '100%') {
      return { ok: false, reason: `Expected 1-whole guide at 100%, got ${oneGuide.style.left}` };
    }

    return { ok: true, reason: '' };
  });
  expect(metrics.ok, metrics.reason).toBe(true);
}

async function assertMultiSelectProofRulerAboveFirstBar(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const firstBar = document.querySelector(
      '[data-ms-proof="true"] .bar-track',
    ) as HTMLElement | null;
    const labels = Array.from(document.querySelectorAll('[data-ms-ruler-label]'));
    if (!firstBar || labels.length !== 3) {
      return { ok: false, reason: 'Missing multi-select proof bar or ruler labels' };
    }
    const firstBarTop = firstBar.getBoundingClientRect().top;
    for (const label of labels) {
      if (label.getBoundingClientRect().bottom > firstBarTop + 0.5) {
        return { ok: false, reason: 'Multi-select ruler label overlaps top proof bar' };
      }
    }
    return { ok: true, reason: '' };
  });
  expect(metrics.ok, metrics.reason).toBe(true);
}

async function assertOrderRaceRulerAboveFirstBar(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const firstBar = document.querySelector('[data-bar-variant="race"]') as HTMLElement | null;
    const labels = Array.from(document.querySelectorAll('.race-ruler-label'));
    if (!firstBar || labels.length === 0) {
      return { ok: false, reason: 'Missing order race bar or ruler labels' };
    }
    const firstBarTop = firstBar.getBoundingClientRect().top;
    for (const label of labels) {
      if (label.getBoundingClientRect().bottom > firstBarTop + 0.5) {
        return { ok: false, reason: 'Order race ruler label overlaps top race bar' };
      }
    }
    return { ok: true, reason: '' };
  });
  expect(metrics.ok, metrics.reason).toBe(true);
}

async function assertNumberLineTopPillsDoNotCollide(page: Page): Promise<void> {
  const metrics = await page.evaluate(() => {
    const pills = Array.from(document.querySelectorAll('.nl-top-lane .proof-pill'))
      .map((el) => el.getBoundingClientRect())
      .sort((a, b) => a.left - b.left);
    for (let i = 1; i < pills.length; i += 1) {
      if (pills[i - 1].right > pills[i].left + 0.5) {
        return { ok: false, reason: 'Number line proof pills overlap horizontally' };
      }
    }
    return { ok: true, reason: '' };
  });
  expect(metrics.ok, metrics.reason).toBe(true);
}

async function clickNumberLineAtRatio(page: Page, ratio: number): Promise<void> {
  const rail = page.locator('[role="slider"]');
  const box = await requireBox(rail);
  const targetX = box.x + box.width * ratio;
  const targetY = box.y + box.height / 2;
  await page.mouse.click(targetX, targetY);
}

async function setBarCutsAndShade(page: Page, cuts: number, shaded: number): Promise<void> {
  await page.getByRole('button', { name: `${cuts} equal pieces` }).click();
  const slider = page.locator('[role="slider"]');
  await slider.focus();
  await page.keyboard.press(String(shaded));
  await expect(slider).toHaveAttribute('aria-valuenow', String(shaded));
}

async function solveChoicePuzzle(
  page: Page,
  radioName: string,
  expectedStatusTitle: string,
): Promise<void> {
  await page.getByRole('radio', { name: radioName }).click();
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status').getByText(expectedStatusTitle)).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
}

test.describe('Stage 2 Fractions 4-lesson E2E, anti-spoiler, responsive, and privacy contracts', () => {
  test('verifies Course 09 hub, all 4 live lesson overviews, SSR KaTeX, upcoming 404, and /learn shell chrome', async ({
    page,
  }) => {
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/learn');
    await waitForStableRender(page);
    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();

    const courseResponse = await page.goto(FRACTIONS_COURSE_PATH);
    expect(courseResponse?.status()).toBe(200);
    await waitForStableRender(page);
    // Reset analytics after leaving general guest /learn so every Stage 2 route proves zero beacons.
    monitor.resetAnalytics();

    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Fractions, Decimals & Percentages', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Units & lessons')).toBeVisible();
    await expect(page.locator('.units-card__count')).toContainText('6 units');
    await expect(page.locator('.units-card__count')).toContainText('4 live');

    const unitBlocks = page.locator('.unit-block');
    await expect(unitBlocks).toHaveCount(6);
    for (let unitIdx = 2; unitIdx < 6; unitIdx += 1) {
      await expect(unitBlocks.nth(unitIdx).getByText('Planned', { exact: true })).toBeVisible();
    }

    for (const lesson of FRACTIONS_LESSONS) {
      const titleLink = page.getByRole('link', { name: lesson.title, exact: true });
      await expect(titleLink).toBeVisible();
      await expect(titleLink).toHaveAttribute('href', lesson.overviewPath);

      const lessonRow = page.locator('.lesson-row', {
        has: page.getByRole('link', { name: lesson.title, exact: true }),
      });
      await expect(lessonRow.getByRole('link', { name: 'Overview' })).toHaveAttribute(
        'href',
        lesson.overviewPath,
      );
      await expect(lessonRow.getByRole('link', { name: 'Start Lesson' })).toHaveAttribute(
        'href',
        lesson.practicePath,
      );
      const reviewLink = lessonRow.getByRole('link', {
        name: 'Lesson curriculum note is in review on GitHub',
      });
      await expect(reviewLink).toHaveAttribute('href', FRACTIONS_REVIEW_URL);
      await expect(reviewLink).toHaveAttribute('target', '_blank');
      await expect(reviewLink).toHaveAttribute('rel', 'noopener');
    }

    await assertZeroCookiesStorageAndInlineHandlers(page);

    for (const lesson of FRACTIONS_LESSONS) {
      const overviewResponse = await page.goto(lesson.overviewPath);
      expect(overviewResponse?.status(), `Expected HTTP 200 for ${lesson.overviewPath}`).toBe(200);
      await waitForStableRender(page);

      await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
      await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();
      await expect(page.getByRole('heading', { name: lesson.title, level: 1 })).toBeVisible();
      await expect(page.getByText('What happens in the 6 puzzles')).toBeVisible();
      await expect(page.getByText('For parents and instructors')).toBeVisible();
      await expect(page.getByText(lesson.faqHeading)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Start Lesson' }).first()).toHaveAttribute(
        'href',
        lesson.practicePath,
      );

      expect(await page.locator('.katex').count()).toBeGreaterThan(0);
      expect(await page.locator('.katex math').count()).toBeGreaterThan(0);
      await assertZeroCookiesStorageAndInlineHandlers(page);
    }

    // Launching practice from a lesson overview strips site chrome and opens inside the study surface.
    await page.goto(FRACTIONS_LESSONS[0].overviewPath);
    await waitForStableRender(page);
    await page.getByRole('link', { name: 'Start Lesson' }).first().click();
    await page.waitForURL(new RegExp(`${L1_PRACTICE_PATH}$`));
    await waitForStableRender(page);

    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toHaveCount(0);
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toHaveCount(0);
    await expect(page.locator('.practice-shell')).toHaveAttribute('data-surface', 'study');
    await expect(
      page.getByRole('link', { name: 'Lesson curriculum note is in review on GitHub' }),
    ).toHaveCount(0);
    await assertUntimedPracticeHeader(page);
    await expect(page.getByText('1 of 6')).toBeVisible();

    // Upcoming Unit 3 practice path fails closed with HTTP 404.
    const upcomingResponse = await page.request.get(UPCOMING_UNIT3_PRACTICE_PATH);
    expect(upcomingResponse.status()).toBe(404);

    await monitor.assertClean();
  });

  test('completes full 4-lesson 24-puzzle chain via Next Lesson handoffs and returns to Course 09 hub', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);

    // Lesson 1: Why More Cuts Shrink Each Piece (6 puzzles)
    await assertUntimedPracticeHeader(page);
    await expect(
      page.getByText('Why More Cuts Shrink Each Piece', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 2 | Unit 1 | Lesson 1')).toBeVisible();
    await expect(page.getByText('1 of 6')).toBeVisible();

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, '1/4 is bigger', 'You got it.');
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, 'No, it is not 1/4', 'Good catch.');

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await setBarCutsAndShade(page, 3, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Exact match.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await setBarCutsAndShade(page, 4, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Nice fit.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P5 repeats veiled-compare -> auto-skips example directly to active practice.
    await expect(page.getByText('Example', { exact: true })).toHaveCount(0);
    await solveChoicePuzzle(page, '1/5 is bigger', 'Sharp eye.');

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.locator('[data-tile-id="1/3"]').focus();
    await page.keyboard.press('3');
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Clean staircase.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(page.getByText(/%|\/\s*6/)).toHaveCount(0);
    const l1NextLink = page.getByRole('link', {
      name: 'Next Lesson: Fractions on the Number Line',
    });
    await expect(l1NextLink).toHaveClass(/complete-actions__primary/);
    expect((await requireBox(l1NextLink)).height).toBeGreaterThanOrEqual(52 - 0.5);
    await l1NextLink.click();

    // Clean remount onto Lesson 2: Fractions on the Number Line (6 puzzles)
    await page.waitForURL(new RegExp(`${L2_PRACTICE_PATH}$`));
    await waitForStableRender(page);
    await expect(
      page.getByText('Fractions on the Number Line', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 2 | Unit 1 | Lesson 2')).toBeVisible();
    await expect(page.getByText('1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.getByText('Place 1/2 on the number line.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Check' })).toBeDisabled();

    await clickNumberLineAtRatio(page, 0.5);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Dead center.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, 'No, count equal spaces not ticks', 'Great catch.');

    // L2-P3..P6 repeat number-line -> auto-skip example.
    await expect(page.getByText('Example', { exact: true })).toHaveCount(0);
    await clickNumberLineAtRatio(page, 0.75);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Right on target.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await clickNumberLineAtRatio(page, 0.4);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Spot on.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await clickNumberLineAtRatio(page, 0.625);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Well done.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await clickNumberLineAtRatio(page, 0.75);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Right past 1 whole.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(page.getByText(/%|\/\s*6/)).toHaveCount(0);
    const l2NextLink = page.getByRole('link', {
      name: 'Next Lesson: Same Size, Different Cuts',
    });
    await expect(l2NextLink).toHaveClass(/complete-actions__primary/);
    await l2NextLink.click();

    // Clean remount onto Lesson 3: Same Size, Different Cuts (6 puzzles)
    await page.waitForURL(new RegExp(`${L3_PRACTICE_PATH}$`));
    await waitForStableRender(page);
    await expect(
      page.getByText('Same Size, Different Cuts', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 2 | Unit 2 | Lesson 1')).toBeVisible();
    await expect(page.getByText('1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.getByRole('button', { name: 'Check' })).toBeDisabled();

    await setBarCutsAndShade(page, 4, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Same length.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 6, 4);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Great discovery.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 6, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Great discovery.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 4, 3);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Clean simplification.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 3, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Clean simplification.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.locator('[data-ms-option="2/4"]').click();
    await page.locator('[data-ms-option="4/8"]').click();
    await page.locator('[data-ms-option="3/6"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('All matches found.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(page.getByText(/%|\/\s*6/)).toHaveCount(0);
    const l3NextLink = page.getByRole('link', {
      name: 'Next Lesson: Smart Comparing and Benchmarks',
    });
    await expect(l3NextLink).toHaveClass(/complete-actions__primary/);
    await l3NextLink.click();

    // Clean remount onto Lesson 4: Smart Comparing and Benchmarks (6 puzzles)
    await page.waitForURL(new RegExp(`${L4_PRACTICE_PATH}$`));
    await waitForStableRender(page);
    await expect(
      page.getByText('Smart Comparing and Benchmarks', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 2 | Unit 2 | Lesson 2')).toBeVisible();
    await expect(page.getByText('1 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.getByRole('button', { name: 'Check' })).toBeDisabled();

    await solveChoicePuzzle(page, '4/6 is bigger', 'Smart landmark check.');
    await solveChoicePuzzle(page, '5/8 is bigger', 'Clean split.');
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, '3/5 is bigger', 'Same count, bigger pieces.');
    await solveChoicePuzzle(page, '7/8 is bigger', 'Sharp reasoning.');
    await solveChoicePuzzle(page, 'They are equal', 'Spotted the tie.');

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.locator('[data-tile-id="7/8"]').focus();
    await page.keyboard.press('3');
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Perfect order.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Guest single-session completion omits course-wide badge until signed-in progress verifies all 4 lessons
    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Stage 2 Fractions complete!' })).toHaveCount(0);
    await expect(page.getByText('All 4 Lessons Finished')).toHaveCount(0);
    await expect(page.getByText(/%|\/\s*6/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Next Lesson/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save on this device' })).toBeVisible();
    await assertZeroCookiesStorageAndInlineHandlers(page);

    const exitToHub = page.getByRole('link', {
      name: 'Back to Fractions, Decimals & Percentages',
    });
    await expect(exitToHub).toHaveAttribute('href', FRACTIONS_COURSE_PATH);
    await exitToHub.click();

    await page.waitForURL(new RegExp(`${FRACTIONS_COURSE_PATH}$`));
    await waitForStableRender(page);
    await expect(
      page.getByRole('heading', { name: 'Fractions, Decimals & Percentages', level: 1 }),
    ).toBeVisible();

    await monitor.assertClean();
  });

  test('enforces non-spoiling Attempt-1 Try Again, anti-spoiler invariants, and Next Lesson tier gating', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);

    // L1-P1: Skip first-visit example, then veiled shutter omits segments/cuts pre-commit and on Attempt-1 miss.
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.locator('[data-veiled="true"]')).toHaveCount(2);
    await expect(page.locator('.bar-seg')).toHaveCount(0);
    await expect(page.locator('.cut-seam')).toHaveCount(0);
    await expect(page.locator('.bar-shutter')).toHaveCount(2);

    const wrongP1Choice = page.getByRole('radio', { name: '1/8 is bigger' });
    await wrongP1Choice.click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(wrongP1Choice).toHaveClass(/btn--miss/);
    await expect(wrongP1Choice).not.toHaveClass(/btn--selected/);
    await expect(page.getByRole('status').getByText('Picture the cuts first.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.getByText('2 pieces of 1/8 = 1/4')).toHaveCount(0);
    await expect(page.locator('[data-veiled="true"]')).toHaveCount(2);
    await expect(page.locator('.bar-seg')).toHaveCount(0);
    await expect(page.locator('.cut-seam')).toHaveCount(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('You got it.')).toBeVisible();
    await expect(page.getByText('2 pieces of 1/8 = 1/4')).toBeVisible();
    await expect(page.locator('[data-veiled="false"]')).toHaveCount(2);
    await expect(page.locator('.bar-shutter.is-revealed')).toHaveCount(2);
    expect(await page.locator('.bar-seg').count()).toBeGreaterThan(0);
    expect(await page.locator('.cut-seam').count()).toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P2: Equal fourths (4 equal 1/4 cells) + Maya's 4 pieces without True 1/4 pill or dashed guide.
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.getByText('Equal fourths')).toHaveCount(0);
    await expect(page.getByText("Maya's 4 pieces")).toHaveCount(0);
    await page.getByRole('radio', { name: 'No, it is not 1/4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Good catch.')).toBeVisible();
    await expect(page.getByText('Equal fourths')).toBeVisible();
    await expect(page.getByText("Maya's 4 pieces")).toBeVisible();
    await expect(page.locator('.a2-ref-cell')).toHaveCount(4);
    await expect(page.getByText('True 1/4')).toHaveCount(0);
    await expect(page.locator('.a2-guide-line')).toHaveCount(0);
    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P3: Attempt-1 miss keeps mystery target hidden while showing submitted 1/4, then Attempt-2 solve advances.
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await setBarCutsAndShade(page, 4, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('A bit too short.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.locator('[data-target-badge="true"]')).toHaveText('?');
    await expect(page.locator('[data-user-badge="true"] .fraction-expr')).toHaveAttribute(
      'aria-label',
      'one fourth',
    );
    await page.getByRole('button', { name: 'Try Again' }).click();
    await setBarCutsAndShade(page, 3, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Exact match.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P4: Attempt-1 miss keeps lower bound hidden, then Attempt-2 solve advances.
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await setBarCutsAndShade(page, 3, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Too big.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.locator('[data-lower-bound-revealed="false"]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Nice fit.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P5 (auto-skipped) & L1-P6 first-try solves -> 3/6 first-try = Growing tier
    await solveChoicePuzzle(page, '1/5 is bigger', 'Sharp eye.');
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.locator('[data-tile-id="1/3"]').focus();
    await page.keyboard.press('3');
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Clean staircase.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Growing completion keeps Practice Again primary and Next Lesson secondary.
    await expect(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    await expect(page.getByText(/%|\/\s*6/)).toHaveCount(0);
    const growingPracticeAgain = page.getByRole('button', { name: 'Practice Again' });
    await expect(growingPracticeAgain).toHaveClass(/complete-actions__primary/);
    const growingNextLesson = page.getByRole('link', {
      name: 'Next Lesson: Fractions on the Number Line',
    });
    await expect(growingNextLesson).toBeVisible();
    await expect(growingNextLesson).not.toHaveClass(/complete-actions__primary/);

    // Restart L1 (repeat session auto-skips all examples) and miss Attempt-1 on all 6 puzzles to verify Tricky omits Next Lesson.
    await growingPracticeAgain.click();
    await expect(page.getByText('1 of 6')).toBeVisible();
    await expect(page.getByText('Example', { exact: true })).toHaveCount(0);

    await page.getByRole('radio', { name: '1/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await solveChoicePuzzle(page, '1/4 is bigger', 'You got it.');

    // Binary counterexample miss reveals proof and allows direct Continue.
    await page.getByRole('radio', { name: 'Yes, it is 1/4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Compare the piece sizes.')).toBeVisible();
    await expect(page.getByText('Equal fourths')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 4, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await setBarCutsAndShade(page, 3, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 3, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: '4 equal pieces' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('radio', { name: '1/9 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await solveChoicePuzzle(page, '1/5 is bigger', 'Sharp eye.');

    await page.locator('[data-tile-id="1/3"]').focus();
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.keyboard.press('3');
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Start Over' }).click();
    await page.locator('[data-tile-id="1/3"]').focus();
    await page.keyboard.press('3');
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'That set was tricky.' })).toBeVisible();
    await expect(page.getByText(/%|\/\s*6/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Try Again' })).toHaveClass(
      /complete-actions__primary/,
    );
    await expect(page.getByRole('link', { name: /Next Lesson/ })).toHaveCount(0);

    // L2-P1: Skip first-visit example; bare rail has 0 ghost pins/ticks pre-commit; ArrowRight starts at 0 retaining focus.
    await page.goto(L2_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.locator('[data-nl-pin]')).toHaveCount(0);
    await expect(page.locator('[data-nl-tick="major"]')).toHaveCount(2);
    await expect(
      page.locator(
        '[data-nl-tick="interior"], [data-nl-tick="proof"], [data-nl-tick="attempt1-landmark"], [data-nl-tick="target"]',
      ),
    ).toHaveCount(0);
    await expect(page.locator('[data-hop-arc]')).toHaveCount(0);

    const nlSlider = page.locator('[role="slider"]');
    await nlSlider.focus();
    await expect(nlSlider).toHaveAttribute('aria-valuenow', '0');
    await page.keyboard.press('ArrowRight');
    await expect(nlSlider).toBeFocused();
    await expect(nlSlider).toHaveAttribute('aria-valuenow', '0.05');
    for (let i = 0; i < 5; i += 1) {
      await page.keyboard.press('ArrowRight');
    }
    await expect(nlSlider).toBeFocused();
    await expect(nlSlider).toHaveAttribute('aria-valuenow', '0.3');
    await page.keyboard.press('Enter');

    await expect(page.getByRole('status').getByText('A little too far left.')).toBeVisible();
    await expect(page.locator('.nl-caption')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.locator('[data-hop-arc]')).toHaveCount(0);
    await expect(page.locator('[data-nl-tick="proof"], [data-nl-tick="target"]')).toHaveCount(0);

    // L3-P1: 0 pre-commit lasers; Attempt-1 length mismatch shows gap bracket without lock line;
    // L3-P2 Attempt-2 auto-reveals 4/6 proof bar with top-bar dashed split cuts and [Try Again | Continue] dock;
    // L3-P6 omits proof bars pre-commit & Attempt-1 retry and applies non-spoiling amber state on wrong pick.
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.locator('[data-lock-line="true"]')).toHaveCount(0);
    await expect(page.locator('[data-overlay-seam="true"]')).toHaveCount(0);
    await expect(page.locator('.gap-bracket')).toHaveCount(0);

    await setBarCutsAndShade(page, 4, 1);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Almost matched.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.locator('.gap-bracket')).toHaveCount(1);
    await expect(page.locator('[data-lock-line="true"]')).toHaveCount(0);
    await expect(page.locator('[data-overlay-seam="true"]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await setBarCutsAndShade(page, 4, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('[data-lock-line="true"]')).toHaveCount(1);
    await expect(
      page.locator('[data-equiv-ref-row="true"] [data-overlay-seam="true"]'),
    ).toHaveCount(2);
    await expect(
      page.locator('[data-equiv-user-row="true"] [data-overlay-seam="true"]'),
    ).toHaveCount(0);
    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P2 Attempt-2 miss auto-reveals 4/6 with 3 top-bar dashed split cuts and [Try Again | Continue] dock order.
    await setBarCutsAndShade(page, 4, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Here is one equal match: 4/6.')).toBeVisible();
    await expect(page.getByText('2/3 = 4/6')).toBeVisible();
    await expect(
      page.locator('[data-equiv-ref-row="true"] [data-overlay-seam="true"]'),
    ).toHaveCount(3);
    await expect(page.locator('.dock-actions button')).toHaveText(['Try Again', 'Continue']);
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 6, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 4, 3);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 3, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L3-P6 pre-commit and Attempt-1 retry render 0 proof bars and turn selected cards amber on wrong pick.
    await expect(page.getByText('6 of 6')).toBeVisible();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.locator('[data-ms-proof="true"]')).toHaveCount(0);
    await expect(page.locator('[data-ms-proof-row]')).toHaveCount(0);
    await page.locator('[data-ms-option="2/4"]').click();
    await page.locator('[data-ms-option="3/8"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Check each tile closely.')).toBeVisible();
    await expect(page.locator('[data-ms-option="2/4"]')).toHaveClass(/is-miss/);
    await expect(page.locator('[data-ms-option="3/8"]')).toHaveClass(/is-miss/);
    await expect(page.locator('[data-ms-option="3/8"]')).not.toHaveClass(/is-selected/);
    await expect(page.locator('.nl-caption')).not.toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.locator('[data-ms-proof="true"]')).toHaveCount(0);
    await expect(page.locator('[data-ms-proof-row]')).toHaveCount(0);

    // L4-P1 renders 0 proof bars pre-commit and on Attempt-1 retry.
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await expect(page.locator('[data-duel-cards="true"]')).toHaveCount(1);
    await expect(page.locator('[data-duel-proof]')).toHaveCount(0);
    await expect(page.locator('.bar-track')).toHaveCount(0);

    await page.getByRole('radio', { name: '3/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Try using 1/2 as a landmark.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.locator('[data-duel-cards="true"]')).toHaveCount(1);
    await expect(page.locator('[data-duel-proof]')).toHaveCount(0);
    await expect(page.locator('.bar-track')).toHaveCount(0);

    await monitor.assertClean();
  });

  test('enforces Desktop, Mobile Portrait, Mobile Landscape, Light/Dark, zero-CLS, touch targets, and prefers-reduced-motion invariants', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const monitor = attachRuntimeMonitor(page);

    // Desktop (1440x900) Light and Dark (#0f1115)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(
      await page.evaluate(() => {
        const shell = document.querySelector('.practice-shell');
        return shell ? getComputedStyle(shell).backgroundColor : '';
      }),
    ).toBe('rgb(255, 255, 255)');
    await assertUntimedPracticeHeader(page);
    await assertNoHorizontalOverflow(page);
    await assertTypographyAndTouchTargets(page);
    await assertZeroDuplicateSvgAndDomIds(page);

    // Step through first-visit example on Desktop Light and assert 0.0px CLS.
    await expect(page.getByText('Example', { exact: true })).toBeVisible();
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Reveal Both Bars' }).click();
    await expect(page.getByText('Step 2 of 2')).toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('You got it.')).toBeVisible();
    await assertBurstIconGutter(page);
    await assertTypographyAndTouchTargets(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(
      await page.evaluate(() => {
        const shell = document.querySelector('.practice-shell');
        return shell ? getComputedStyle(shell).backgroundColor : '';
      }),
    ).toBe('rgb(15, 17, 21)');

    // Desktop Dark on Lesson 4: duel ruler clearance, residual calipers, and Boss staircase ruler.
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: '4/6 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await assertDuelRulerAndCalloutClean(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    await solveChoicePuzzle(page, '5/8 is bigger', 'Clean split.');
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, '3/5 is bigger', 'Same count, bigger pieces.');

    await page.getByRole('radio', { name: '7/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await assertResidualCalipersClean(page);
    await assertTypographyAndTouchTargets(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    await solveChoicePuzzle(page, 'They are equal', 'Spotted the tie.');
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.locator('[data-tile-id="7/8"]').focus();
    await page.keyboard.press('3');
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await page.getByRole('button', { name: 'Check' }).click();
    await assertOrderRaceRulerAboveFirstBar(page);
    await assertNoHorizontalOverflow(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Portrait (390x844) Light on Lesson 3: >= 56px multi-select tiles + proof ruler + burst gutter.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await assertUntimedPracticeHeader(page);
    await assertNoHorizontalOverflow(page);
    await assertTypographyAndTouchTargets(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();

    await setBarCutsAndShade(page, 4, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await assertBurstIconGutter(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 6, 4);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 6, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 4, 3);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 3, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: 'Skip Example' }).click();
    const msOptions = page.locator('[data-ms-option]');
    await expect(msOptions).toHaveCount(4);
    for (let i = 0; i < 4; i += 1) {
      const tileBox = await requireBox(msOptions.nth(i));
      expect(
        tileBox.height,
        `Multi-select tile ${i} height must be >= 56px`,
      ).toBeGreaterThanOrEqual(56 - 0.5);
    }
    await assertTypographyAndTouchTargets(page);
    await page.locator('[data-ms-option="2/4"]').click();
    await page.locator('[data-ms-option="4/8"]').click();
    await page.locator('[data-ms-option="3/6"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await assertMultiSelectProofRulerAboveFirstBar(page);
    await assertNoHorizontalOverflow(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Portrait (390x844) Dark on Lesson 4: dark surface + residual calipers + zero CLS.
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await assertNoHorizontalOverflow(page);
    await assertTypographyAndTouchTargets(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();

    await page.getByRole('radio', { name: '4/6 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await assertDuelRulerAndCalloutClean(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    await solveChoicePuzzle(page, '5/8 is bigger', 'Clean split.');
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, '3/5 is bigger', 'Same count, bigger pieces.');

    await page.getByRole('radio', { name: '7/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await assertResidualCalipersClean(page);
    await assertNoHorizontalOverflow(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Landscape (844x390) Light: 2-column split + full dock containment + residual calipers.
    await page.setViewportSize({ width: 844, height: 390 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await assertUntimedPracticeHeader(page);
    await assertNoHorizontalOverflow(page);
    await assertTypographyAndTouchTargets(page);
    await assertDockButtonsContained(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();

    const headerBox = await requireBox(page.locator('.lesson-header'));
    const visualBox = await requireBox(page.locator('.stage-visual'));
    const controlsBox = await requireBox(page.locator('.stage-controls'));
    expect(visualBox.x + visualBox.width).toBeLessThanOrEqual(controlsBox.x + 1);
    expect(visualBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);
    expect(controlsBox.y).toBeGreaterThanOrEqual(headerBox.y + headerBox.height - 1);

    await page.getByRole('radio', { name: '1/4 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await assertDockButtonsContained(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, it is not 1/4' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Good catch.')).toBeVisible();
    await assertDockButtonsContained(page);
    await assertTypographyAndTouchTargets(page);
    await assertNoHorizontalOverflow(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, '4/6 is bigger', 'Smart landmark check.');
    await solveChoicePuzzle(page, '5/8 is bigger', 'Clean split.');
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await solveChoicePuzzle(page, '3/5 is bigger', 'Same count, bigger pieces.');
    await page.getByRole('radio', { name: '7/8 is bigger' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await assertResidualCalipersClean(page);
    await assertDockButtonsContained(page);
    await assertNoHorizontalOverflow(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // prefers-reduced-motion: reduce (L3-P4 odd merging seams settle cleanly at opacity 0; L2 hop arcs render static).
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });

    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await setBarCutsAndShade(page, 4, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await setBarCutsAndShade(page, 6, 4);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await setBarCutsAndShade(page, 6, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await setBarCutsAndShade(page, 4, 3);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByText('6/8 = 3/4')).toBeVisible();
    const reducedSeamStyles = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-merging-seam="true"]')).map((el) => {
        const cs = getComputedStyle(el);
        return { opacity: parseFloat(cs.opacity), animationName: cs.animationName };
      }),
    );
    expect(reducedSeamStyles).toHaveLength(4);
    for (const seam of reducedSeamStyles) {
      expect(seam.animationName).toBe('none');
      expect(seam.opacity).toBe(0);
    }

    await page.getByRole('button', { name: 'Continue' }).click();
    await setBarCutsAndShade(page, 3, 2);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByText('4/6 = 2/3')).toBeVisible();
    const reducedP5SeamStyles = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-merging-seam="true"]')).map((el) => {
        const cs = getComputedStyle(el);
        return { opacity: parseFloat(cs.opacity), animationName: cs.animationName };
      }),
    );
    expect(reducedP5SeamStyles).toHaveLength(3);
    for (const seam of reducedP5SeamStyles) {
      expect(seam.animationName).toBe('none');
      expect(seam.opacity).toBe(0);
    }
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await page.goto(L2_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await clickNumberLineAtRatio(page, 0.5);
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Dead center.')).toBeVisible();
    const reducedArcStyles = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-hop-arc]')).map((el) => {
        const cs = getComputedStyle(el);
        return {
          animationName: cs.animationName,
          strokeDasharray: cs.strokeDasharray,
          opacity: parseFloat(cs.opacity),
        };
      }),
    );
    expect(reducedArcStyles).toHaveLength(2);
    for (const arc of reducedArcStyles) {
      expect(arc.animationName).toBe('none');
      expect(arc.strokeDasharray).toBe('none');
      expect(arc.opacity).toBe(1);
    }

    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Skip Example' }).click();
    await page.getByRole('radio', { name: 'No, count equal spaces not ticks' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Great catch.')).toBeVisible();
    const tickMistakeArcAnimations = await page.evaluate(() =>
      Array.from(document.querySelectorAll('[data-hop-arc]')).map(
        (el) => getComputedStyle(el).animationName,
      ),
    );
    expect(tickMistakeArcAnimations).toHaveLength(5);
    for (const animName of tickMistakeArcAnimations) {
      expect(animName).toBe('none');
    }
    await assertNumberLineTopPillsDoNotCollide(page);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await monitor.assertClean();
  });

  test('proves COPPA privacy, zero cookies/localStorage, zero inline handlers, and 0 KB client KaTeX runtime JS across all Fractions routes', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });

    // Course 09 hub
    const hubRes = await page.goto(FRACTIONS_COURSE_PATH);
    expect(hubRes?.status()).toBe(200);
    await waitForStableRender(page);
    await assertZeroCookiesStorageAndInlineHandlers(page);

    // All 4 live lesson overviews
    for (const lesson of FRACTIONS_LESSONS) {
      const overviewRes = await page.goto(lesson.overviewPath);
      expect(overviewRes?.status()).toBe(200);
      await waitForStableRender(page);
      expect(await page.locator('.katex').count()).toBeGreaterThan(0);
      await assertZeroCookiesStorageAndInlineHandlers(page);
    }

    // All 4 live practice routes (including an interactive commit on each)
    const practiceChecks: ReadonlyArray<{
      readonly path: string;
      readonly interact: () => Promise<void>;
    }> = [
      {
        path: L1_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Skip Example' }).click();
          await page.getByRole('radio', { name: '1/4 is bigger' }).click();
          await page.getByRole('button', { name: 'Check' }).click();
          await expect(page.getByRole('status').getByText('You got it.')).toBeVisible();
        },
      },
      {
        path: L2_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Skip Example' }).click();
          await clickNumberLineAtRatio(page, 0.5);
          await page.getByRole('button', { name: 'Check' }).click();
          await expect(page.getByRole('status').getByText('Dead center.')).toBeVisible();
        },
      },
      {
        path: L3_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Skip Example' }).click();
          await setBarCutsAndShade(page, 4, 2);
          await page.getByRole('button', { name: 'Check' }).click();
          await expect(page.getByRole('status').getByText('Same length.')).toBeVisible();
        },
      },
      {
        path: L4_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Skip Example' }).click();
          await page.getByRole('radio', { name: '4/6 is bigger' }).click();
          await page.getByRole('button', { name: 'Check' }).click();
          await expect(page.getByRole('status').getByText('Smart landmark check.')).toBeVisible();
        },
      },
    ];

    for (const check of practiceChecks) {
      const practiceRes = await page.goto(check.path);
      expect(practiceRes?.status()).toBe(200);
      await waitForStableRender(page);
      expect(await page.locator('.katex').count()).toBeGreaterThan(0);
      await assertZeroCookiesStorageAndInlineHandlers(page);

      await check.interact();
      await assertZeroCookiesStorageAndInlineHandlers(page);
    }

    expect(
      monitor.jsUrlsChecked.size,
      'Expected Playwright network monitor to inspect loaded client JS bundles',
    ).toBeGreaterThan(0);
    await monitor.assertClean();
  });

  test('verifies full-size 2-step in-stage worked examples, Step Back, See Example input preservation, zero modals, 0.0px CLS, and >=44px touch targets across viewports', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachRuntimeMonitor(page);

    // Desktop (1440x900): first-visit 2-step flow, Step Back, zero modals, 0.0px CLS, mid-puzzle input preservation.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);

    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(page.getByText('Example', { exact: true })).toBeVisible();
    await expect(page.getByText('Pick a cut size below to split the bar into 4ths.')).toBeVisible();
    await expect(page.getByText('Step 1 of 2')).toBeVisible();
    await expect(page.locator('.fraction-expr__fallback')).toHaveCount(0);
    await assertTypographyAndTouchTargets(page);
    await assertDockButtonsContained(page);
    await assertZeroDuplicateSvgAndDomIds(page);

    await page.getByRole('button', { name: 'Shade 2 Fourths' }).click();
    await expect(page.getByText('2 fourths reach the exact same edge as 1/2.')).toBeVisible();
    await expect(page.getByText('Step 2 of 2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Step Back' })).toBeVisible();
    await page.getByRole('button', { name: 'Step Back' }).click();
    await expect(page.getByText('Step 1 of 2')).toBeVisible();

    await page.getByRole('button', { name: 'Shade 2 Fourths' }).click();
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect(page.getByText('Example', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'See Example' })).toBeVisible();

    // Set cuts=6, shaded=3 mid-puzzle, open See Example, close via Back to Practice, verify exact inputs preserved.
    await setBarCutsAndShade(page, 6, 3);
    await page.getByRole('button', { name: 'See Example' }).click();
    await expect(page.getByText('Example', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Back to Practice' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to Practice' }).click();
    await expect(page.locator('[data-cut-value="6"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[role="slider"]')).toHaveAttribute('aria-valuenow', '3');
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Portrait (390x844): worked example touch targets, typography, zero overflow, 0.0px CLS.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await expect(page.getByText('Example', { exact: true })).toBeVisible();
    await assertTypographyAndTouchTargets(page);
    await assertDockButtonsContained(page);
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Reveal Both Bars' }).click();
    await assertTypographyAndTouchTargets(page);
    await assertDockButtonsContained(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Landscape (844x390): worked example touch targets, dock containment, zero overflow, 0.0px CLS.
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(L2_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await expect(page.getByText('Example', { exact: true })).toBeVisible();
    await assertTypographyAndTouchTargets(page);
    await assertDockButtonsContained(page);
    await assertNoHorizontalOverflow(page);
    await page.getByRole('button', { name: 'Place 1/3 on the Line' }).click();
    await assertTypographyAndTouchTargets(page);
    await assertDockButtonsContained(page);
    await page.keyboard.press('Escape');
    await expect(page.getByText('Example', { exact: true })).toHaveCount(0);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await monitor.assertClean();
  });
});
