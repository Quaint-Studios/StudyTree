import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';

const PRE_ALGEBRA_COURSE_PATH = '/learn/math/pre-algebra-expressions';
const UPCOMING_UNIT2_PRACTICE_PATH =
  '/learn/math/pre-algebra-expressions/integer-exponent-laws/practice';
const UPCOMING_UNIT3_PRACTICE_PATH =
  '/learn/math/pre-algebra-expressions/evaluating-signed-expressions/practice';
const UPCOMING_UNIT6_PRACTICE_PATH =
  '/learn/math/pre-algebra-expressions/translating-word-problems/practice';
const PRE_ALGEBRA_REVIEW_URL =
  'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-3/16-pre-algebra-expressions/README.md';

interface PreAlgebraLessonMeta {
  readonly slug: string;
  readonly title: string;
  readonly meta: string;
  readonly overviewPath: string;
  readonly practicePath: string;
  readonly faqHeading: string;
}

const PRE_ALGEBRA_LESSONS: readonly PreAlgebraLessonMeta[] = [
  {
    slug: 'variables-and-structure',
    title: 'What a Variable Really Means',
    meta: 'Stage 3 | Unit 1 | Lesson 1',
    overviewPath: `${PRE_ALGEBRA_COURSE_PATH}/variables-and-structure`,
    practicePath: `${PRE_ALGEBRA_COURSE_PATH}/variables-and-structure/practice`,
    faqHeading: 'Common questions about variables and terms',
  },
  {
    slug: 'like-terms-and-distributing',
    title: 'Combining Like Terms & Distributing',
    meta: 'Stage 3 | Unit 4 | Lesson 1',
    overviewPath: `${PRE_ALGEBRA_COURSE_PATH}/like-terms-and-distributing`,
    practicePath: `${PRE_ALGEBRA_COURSE_PATH}/like-terms-and-distributing/practice`,
    faqHeading: 'Common questions about like terms and distributing',
  },
  {
    slug: 'equations-as-balanced-scales',
    title: 'Equations as Balanced Scales',
    meta: 'Stage 3 | Unit 5 | Lesson 1',
    overviewPath: `${PRE_ALGEBRA_COURSE_PATH}/equations-as-balanced-scales`,
    practicePath: `${PRE_ALGEBRA_COURSE_PATH}/equations-as-balanced-scales/practice`,
    faqHeading: 'Common questions about balanced equations',
  },
  {
    slug: 'two-step-equations-undoing',
    title: 'Two-Step Equations & Undoing Order',
    meta: 'Stage 3 | Unit 5 | Lesson 2',
    overviewPath: `${PRE_ALGEBRA_COURSE_PATH}/two-step-equations-undoing`,
    practicePath: `${PRE_ALGEBRA_COURSE_PATH}/two-step-equations-undoing/practice`,
    faqHeading: 'Common questions about two-step equations',
  },
] as const;

const STAGE_3_COURSE_PATHS: readonly string[] = [
  '/learn/math/integers-rational-numbers',
  '/learn/math/ratios-rates-proportions',
  '/learn/math/pre-algebra-expressions',
  '/learn/math/linear-equations-inequalities',
  '/learn/math/coordinate-geometry',
  '/learn/math/basic-probability-statistics',
] as const;

const REPRESENTATIVE_EARLY_STAGE_HUB_PATHS: readonly string[] = [
  '/learn/math/subitizing',
  '/learn/math/fractions-decimals-percentages',
] as const;

const L1_PRACTICE_PATH = PRE_ALGEBRA_LESSONS[0].practicePath;
const L2_PRACTICE_PATH = PRE_ALGEBRA_LESSONS[1].practicePath;
const L3_PRACTICE_PATH = PRE_ALGEBRA_LESSONS[2].practicePath;
const L4_PRACTICE_PATH = PRE_ALGEBRA_LESSONS[3].practicePath;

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

async function assertZeroRawLatexVisible(page: Page): Promise<void> {
  const violations = await page.evaluate(() => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let current = walker.nextNode();
    while (current !== null) {
      const parent = current.parentElement;
      if (parent && !parent.closest('script, style, noscript, .katex-mathml')) {
        const text = current.textContent ?? '';
        if (text.includes('$') || text.includes('\\frac') || text.includes('\\times')) {
          found.push(text.trim().slice(0, 80));
        }
      }
      current = walker.nextNode();
    }
    return found;
  });
  expect(
    violations,
    'Expected zero raw LaTeX delimiters or macros ($, \\frac, \\times) in visible text',
  ).toEqual([]);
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
    };
  });
  expect(state.cookie, 'Expected zero cookies on child- and youth-directed route').toBe('');
  expect(state.localStorageKeys, 'Expected zero passive localStorage writes').toEqual([]);
  expect(state.plausibleScripts, 'Expected zero Plausible script tags').toBe(0);
  expect(state.inlineHandlerAttrs, 'Expected zero inline on*= DOM event attributes').toEqual([]);
  await assertZeroRawLatexVisible(page);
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

async function assertTypographyAndTouchTargets(
  page: Page,
  minSeeExampleHeightPx = 44,
): Promise<void> {
  const issues = await page.evaluate((minPillHeight) => {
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
        const minH = el.classList.contains('see-example-pill') ? minPillHeight : 44;
        if (rect.height < minH - 0.5 || rect.width < 44 - 0.5) {
          const label = (el.getAttribute('aria-label') ?? el.textContent ?? el.className).trim();
          violations.push(
            `Interactive "${label}" size=${rect.width.toFixed(1)}x${rect.height.toFixed(1)}px < 44x${minH}px`,
          );
        }
      }
    }

    return violations;
  }, minSeeExampleHeightPx);

  expect(issues, 'Typography floor (>=14px) and touch targets must hold').toEqual([]);
}

async function assertBalanceSvgFontFloor(page: Page): Promise<void> {
  const issues = await page.evaluate(() => {
    const svgs = Array.from(document.querySelectorAll('.roberval-svg'));
    if (svgs.length === 0) {
      return ['Expected at least one .roberval-svg balance scale'];
    }
    const violations: string[] = [];
    for (const svg of svgs) {
      const rect = svg.getBoundingClientRect();
      if (rect.width <= 0) {
        violations.push('Balance SVG rendered with zero width');
        continue;
      }
      const scale = rect.width / 440;
      for (const textNode of Array.from(svg.querySelectorAll('text'))) {
        const svgFontUnits = parseFloat(textNode.getAttribute('font-size') ?? '0');
        if (svgFontUnits < 19.5 - 0.01) {
          violations.push(
            `SVG text "${textNode.textContent?.trim()}" font-size=${svgFontUnits} < 19.5`,
          );
        }
        const renderedPx = svgFontUnits * scale;
        if (renderedPx < 14 - 0.15) {
          violations.push(
            `SVG text "${textNode.textContent?.trim()}" rendered=${renderedPx.toFixed(2)}px < 14px`,
          );
        }
      }
    }
    return violations;
  });
  expect(issues, 'Roberval SVG label font floor (>=14px) must hold').toEqual([]);
}

async function assertZeroRobervalPinDrift(page: Page): Promise<void> {
  const drifts = await page.evaluate(() => {
    const results: Array<{ readonly side: string; readonly drift: number }> = [];
    for (const side of ['left', 'right'] as const) {
      const beamPin = document.querySelector(`[data-pin="beam-${side}"]`);
      const panPin = document.querySelector(`[data-pin="pan-${side}"]`);
      if (!beamPin || !panPin) {
        results.push({ side, drift: Number.POSITIVE_INFINITY });
        continue;
      }
      const beamRect = beamPin.getBoundingClientRect();
      const panRect = panPin.getBoundingClientRect();
      const bx = beamRect.left + beamRect.width / 2;
      const by = beamRect.top + beamRect.height / 2;
      const px = panRect.left + panRect.width / 2;
      const py = panRect.top + panRect.height / 2;
      results.push({ side, drift: Math.hypot(bx - px, by - py) });
    }
    return results;
  });
  for (const item of drifts) {
    expect(item.drift, `${item.side} Roberval pin drift must stay < 1px`).toBeLessThan(1.0);
  }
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

async function assertLandscapeSideBySideRevealDock(page: Page): Promise<void> {
  const retryBox = await requireBox(page.locator('[id$="-dock-retry"]'));
  const continueBox = await requireBox(page.locator('[id$="-dock-continue"]'));
  expect(retryBox.height).toBeGreaterThanOrEqual(44 - 0.5);
  expect(continueBox.height).toBeGreaterThanOrEqual(44 - 0.5);
  expect(
    retryBox.x + retryBox.width,
    'Try Again must sit to the left of Continue in Mobile Landscape',
  ).toBeLessThanOrEqual(continueBox.x + 1);
  expect(
    Math.abs(retryBox.y - continueBox.y),
    'Try Again and Continue must align on one horizontal row in Mobile Landscape',
  ).toBeLessThanOrEqual(2);
  await assertDockButtonsContained(page);
}

async function assertCanonicalXBarCopy(page: Page, requireXBarMention = false): Promise<void> {
  const result = await page.evaluate(() => {
    const chrome = document.querySelector('.practice-session-chrome') as HTMLElement | null;
    const visibleText = chrome?.innerText ?? '';
    const ariaText = Array.from(document.querySelectorAll('[aria-label]'))
      .map((el) => el.getAttribute('aria-label') ?? '')
      .join(' ');
    return { visibleText, ariaText };
  });
  const combined = `${result.visibleText} ${result.ariaText}`.toLowerCase();
  expect(combined, 'Expected zero deprecated x-bag terminology').not.toContain('x-bag');
  if (requireXBarMention) {
    expect(combined, 'Expected canonical x-bar / x-bars terminology').toMatch(/x-bars?/);
  }
}

async function assertNoNumericScoresInCompletion(page: Page): Promise<void> {
  const completeText = await page.locator('.complete-screen').innerText();
  expect(completeText).not.toMatch(/%|\b[A-F][+-]?\b|\b[0-6]\s*\/\s*6\b/);
}

async function selectChoiceAndContinue(
  page: Page,
  choiceValue: string,
  expectedStatusTitle: string,
): Promise<void> {
  await page.locator(`[data-choice-value="${choiceValue}"]`).click();
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status').getByText(expectedStatusTitle)).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
}

async function applyEquationStep(page: Page, actionId: string): Promise<void> {
  await page.locator(`[data-step-action="${actionId}"]`).click();
  await page.getByRole('button', { name: 'Apply Step' }).click();
}

async function solveAllL1Puzzles(page: Page): Promise<void> {
  await selectChoiceAndContinue(page, '12', 'Exact reading.');
  await selectChoiceAndContinue(page, 'no', 'Solid counterexample.');

  await page.getByRole('button', { name: 'Test x = 5' }).click();
  await page.getByRole('button', { name: 'Test x = 10' }).click();
  await selectChoiceAndContinue(page, '2x+1', 'Rule deduced.');

  for (let i = 0; i < 3; i += 1) {
    await page.getByRole('button', { name: 'Add one x-bar' }).click();
  }
  for (let i = 0; i < 2; i += 1) {
    await page.getByRole('button', { name: 'Add one 1-tile' }).click();
  }
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status').getByText('Clean structure.')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.getByRole('button', { name: '3 x groups' }).click();
  await page.getByRole('button', { name: 'Extra ones +2' }).click();
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status').getByText('Valid rule.')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();

  await page.locator('[data-ms-option="x+x+x"]').click();
  await page.locator('[data-ms-option="x+2x"]').click();
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status').getByText('All matches found.')).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
}

test.describe('Stage 3 Pre-Algebra 4-lesson E2E, anti-spoiler, responsive, and privacy contracts', () => {
  test('verifies Course 16 hub, all 4 live lesson overviews, SSR KaTeX, /learn transition, and upcoming 404 gates', async ({
    page,
  }) => {
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });

    // Transition from /learn through Stage 3 math catalog into Pre-Algebra Course 16 hub
    await page.goto('/learn');
    await waitForStableRender(page);
    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();

    await page.locator('a[href="/learn/math?stage=3"]').first().click();
    await page.waitForURL(/\/learn\/math\?stage=3$/);
    await waitForStableRender(page);
    await page.locator(`a[href="${PRE_ALGEBRA_COURSE_PATH}"]`).first().click();
    await page.waitForURL(new RegExp(`${PRE_ALGEBRA_COURSE_PATH}$`));
    await waitForStableRender(page);

    // Direct load of Course 16 hub and reset analytics after leaving general guest /learn pages
    const courseResponse = await page.goto(PRE_ALGEBRA_COURSE_PATH);
    expect(courseResponse?.status()).toBe(200);
    await waitForStableRender(page);
    monitor.resetAnalytics();

    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Pre-Algebra: Expressions & Early Equations', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('Units & lessons')).toBeVisible();
    await expect(page.locator('.units-card__count')).toContainText('6 units');
    await expect(page.locator('.units-card__count')).toContainText('4 live');

    const unitBlocks = page.locator('.unit-block');
    await expect(unitBlocks).toHaveCount(6);

    // Units 1, 4, and 5 hold the 4 live lessons; Units 2, 3, and 6 are Planned
    for (const readyUnitIdx of [0, 3, 4]) {
      await expect(
        unitBlocks.nth(readyUnitIdx).locator('.unit-block__head').getByText('Planned', {
          exact: true,
        }),
      ).toHaveCount(0);
    }
    await expect(unitBlocks.nth(0).locator('.lesson-row--ready')).toHaveCount(1);
    await expect(unitBlocks.nth(3).locator('.lesson-row--ready')).toHaveCount(1);
    await expect(unitBlocks.nth(4).locator('.lesson-row--ready')).toHaveCount(2);

    for (const plannedUnitIdx of [1, 2, 5]) {
      await expect(
        unitBlocks.nth(plannedUnitIdx).getByText('Planned', { exact: true }),
      ).toBeVisible();
    }

    const heroReviewLink = page
      .locator('.guide-page')
      .getByRole('link', { name: 'Lesson curriculum note is in review on GitHub' })
      .first();
    await expect(heroReviewLink).toHaveAttribute('href', PRE_ALGEBRA_REVIEW_URL);
    await expect(heroReviewLink).toHaveAttribute('target', '_blank');
    await expect(heroReviewLink).toHaveAttribute('rel', 'noopener');

    expect(await page.locator('.katex').count()).toBeGreaterThan(0);
    expect(await page.locator('.katex math').count()).toBeGreaterThan(0);

    for (const lesson of PRE_ALGEBRA_LESSONS) {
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
      await expect(reviewLink).toHaveAttribute('href', PRE_ALGEBRA_REVIEW_URL);
      await expect(reviewLink).toHaveAttribute('target', '_blank');
      await expect(reviewLink).toHaveAttribute('rel', 'noopener');
    }

    await assertZeroCookiesStorageAndInlineHandlers(page);

    // Visit all 4 live lesson overviews and verify SSR KaTeX, MathML, parent guides, FAQs, and practice links
    for (const lesson of PRE_ALGEBRA_LESSONS) {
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

    // Shell-to-study transition from overview into practice strips site chrome cleanly
    await page.goto(PRE_ALGEBRA_LESSONS[0].overviewPath);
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
    await expect(page.getByText('See it first')).toBeVisible();
    await expect(page.getByText('0 of 6')).toBeVisible();

    // Upcoming Unit 2, Unit 3, and Unit 6 practice routes fail closed with HTTP 404
    for (const upcomingPath of [
      UPCOMING_UNIT2_PRACTICE_PATH,
      UPCOMING_UNIT3_PRACTICE_PATH,
      UPCOMING_UNIT6_PRACTICE_PATH,
    ]) {
      const upcomingResponse = await page.request.get(upcomingPath);
      expect(upcomingResponse.status(), `Expected HTTP 404 for ${upcomingPath}`).toBe(404);
    }

    await monitor.assertClean();
  });

  test('completes full 4-lesson 24-puzzle chain via See it first intros, Next Lesson handoffs, fail-closed guest finale, and Practice Again intro skip', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);

    // Lesson 1: What a Variable Really Means (intro + 6 puzzles)
    await assertUntimedPracticeHeader(page);
    await expect(
      page.getByText('What a Variable Really Means', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 3 | Unit 1 | Lesson 1')).toBeVisible();
    await expect(page.getByText('0 of 6')).toBeVisible();
    await expect(page.getByText('See it first')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'How the Rule Machine works' })).toBeVisible();
    await expect(page.locator('[data-intro-output]')).toHaveText('13');
    await page.getByRole('button', { name: 'Try x = 3' }).click();
    await expect(page.locator('[data-intro-output]')).toHaveText('9');
    await page.getByRole('button', { name: 'Try x = 5' }).click();
    await expect(page.locator('[data-intro-output]')).toHaveText('13');

    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect(page.getByText('1 of 6')).toBeVisible();
    await expect(page.getByText('If x = 4, what is the value of 3x?')).toBeVisible();

    await solveAllL1Puzzles(page);

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await assertNoNumericScoresInCompletion(page);
    const l1NextLink = page.getByRole('link', {
      name: 'Next Lesson: Combining Like Terms & Distributing',
    });
    await expect(l1NextLink).toHaveClass(/complete-actions__primary/);
    expect((await requireBox(l1NextLink)).height).toBeGreaterThanOrEqual(52 - 0.5);
    await l1NextLink.click();

    // Clean remount onto Lesson 2: Combining Like Terms & Distributing (intro + 6 puzzles)
    await page.waitForURL(new RegExp(`${L2_PRACTICE_PATH}$`));
    await waitForStableRender(page);
    await expect(
      page.getByText('Combining Like Terms & Distributing', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 3 | Unit 4 | Lesson 1')).toBeVisible();
    await expect(page.getByText('0 of 6')).toBeVisible();
    await expect(page.getByText('See it first')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'How Tiles and Area Models work' }),
    ).toBeVisible();
    await expect(page.locator('[data-intro-variant="tiles-and-area"]')).toBeVisible();
    await expect(page.getByText('Opposite tiles cancel to 0')).toBeVisible();

    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect(page.getByText('1 of 6')).toBeVisible();
    await expect(page.getByText('Simplify 2x + 3 + x.')).toBeVisible();

    await selectChoiceAndContinue(page, '3x+3', 'Grouped cleanly.');
    await selectChoiceAndContinue(page, 'no', 'Good catch.');

    await page.locator('[data-area-option="3x"]').click();
    await page.locator('[data-area-option="+6"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Full distribution.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.locator('[data-area-option="-2x"]').click();
    await page.locator('[data-area-option="+10"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Sign flip caught.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: 'Cancel +x / -x pair' }).click();
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Add one x-bar' }).click();
    }
    for (let i = 0; i < 7; i += 1) {
      await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    }
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Clean cancellation.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.locator('[data-ms-option="3x+6"]').click();
    await page.locator('[data-ms-option="3(x+2)"]').click();
    await page.locator('[data-ms-option="2x+6+x"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(
      page.getByRole('status').getByText('Every equivalent form spotted.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await assertNoNumericScoresInCompletion(page);
    const l2NextLink = page.getByRole('link', {
      name: 'Next Lesson: Equations as Balanced Scales',
    });
    await expect(l2NextLink).toHaveClass(/complete-actions__primary/);
    await l2NextLink.click();

    // Clean remount onto Lesson 3: Equations as Balanced Scales (intro + 6 puzzles)
    await page.waitForURL(new RegExp(`${L3_PRACTICE_PATH}$`));
    await waitForStableRender(page);
    await expect(
      page.getByText('Equations as Balanced Scales', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 3 | Unit 5 | Lesson 1')).toBeVisible();
    await expect(page.getByText('0 of 6')).toBeVisible();
    await expect(page.getByText('See it first')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'How the Balance Scale works' })).toBeVisible();
    await expect(page.locator('[data-pan-side="left"] [data-pan-token="one-tile"]')).toHaveCount(2);
    await expect(page.locator('[data-pan-side="right"] [data-pan-token="five-bar"]')).toHaveCount(
      1,
    );

    // Interactive balance preview: -2 both pans -> x = 4, then Reset
    await page.getByRole('button', { name: 'Preview: -2 both pans' }).click();
    await expect(page.locator('[data-pan-side="left"] [data-pan-token="one-tile"]')).toHaveCount(0);
    await expect(page.locator('[data-pan-side="right"] [data-pan-token="one-tile"]')).toHaveCount(
      4,
    );
    await expect(page.locator('[data-intro-balance-eq="true"] .math-expr')).toHaveAttribute(
      'aria-label',
      'x equals 4',
    );
    await page.getByRole('button', { name: 'Reset' }).click();
    await expect(page.getByRole('button', { name: 'Preview: -2 both pans' })).toBeVisible();

    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect(page.getByText('1 of 6')).toBeVisible();

    await selectChoiceAndContinue(page, '9', 'Dead level.');
    await selectChoiceAndContinue(page, 'no', 'Balance broken.');

    await applyEquationStep(page, 'sub4');
    await expect(page.getByRole('status').getByText('Balanced cleanly.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await applyEquationStep(page, 'div3');
    await expect(page.getByRole('status').getByText('Clean equal split.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await applyEquationStep(page, 'subX');
    await applyEquationStep(page, 'sub3');
    await expect(page.getByRole('status').getByText('Both sides matched.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    await selectChoiceAndContinue(page, '4', 'Checked by substitution.');

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await assertNoNumericScoresInCompletion(page);
    const l3NextLink = page.getByRole('link', {
      name: 'Next Lesson: Two-Step Equations & Undoing Order',
    });
    await expect(l3NextLink).toHaveClass(/complete-actions__primary/);
    await l3NextLink.click();

    // Clean remount onto Lesson 4: Two-Step Equations & Undoing Order (intro + 6 puzzles)
    await page.waitForURL(new RegExp(`${L4_PRACTICE_PATH}$`));
    await waitForStableRender(page);
    await expect(
      page.getByText('Two-Step Equations & Undoing Order', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 3 | Unit 5 | Lesson 2')).toBeVisible();
    await expect(page.getByText('0 of 6')).toBeVisible();
    await expect(page.getByText('See it first')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Undoing two steps and checking your root' }),
    ).toBeVisible();
    await expect(page.locator('[data-intro-eq-tape="true"] [data-eq-row-variant]')).toHaveCount(3);
    await expect(page.locator('[data-intro-check="true"]')).toBeVisible();

    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect(page.getByText('1 of 6')).toBeVisible();

    // L4-P1: 2x + 3 = 11
    await applyEquationStep(page, 'sub3');
    await applyEquationStep(page, 'div2');
    await expect(page.getByRole('status').getByText('Clean two-step solve.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P2: Priya partial-division broken claim
    await selectChoiceAndContinue(page, 'no', 'Sharp catch.');

    // L4-P3: 3(x + 2) = 15 dual-path verification (distribute branch -> Start Over -> divide-first solve)
    await applyEquationStep(page, 'dist3');
    await expect(page.locator('[data-stepper-node]')).toHaveAttribute(
      'data-stepper-node',
      'distPath1',
    );
    await page.getByRole('button', { name: 'Start Over' }).click();
    await expect(page.locator('[data-stepper-node]')).toHaveAttribute('data-stepper-node', 'n0');
    await applyEquationStep(page, 'div3');
    await applyEquationStep(page, 'sub2');
    await expect(page.getByRole('status').getByText('Flexible strategy.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P4: 2x - 5 = 9 signed zero-pair rail
    await applyEquationStep(page, 'add5');
    await expect(page.locator('[data-signed-zp-chip="true"]')).toHaveText('5 zero-pairs cancelled');
    await applyEquationStep(page, 'div2');
    await expect(page.getByRole('status').getByText('Beyond physical weights.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P5: -3x + 4 = 13 negative root
    await applyEquationStep(page, 'sub4');
    await applyEquationStep(page, 'divNeg3');
    await expect(page.getByRole('status').getByText('Negative sign mastered.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L4-P6: 5x - 7 = 2x + 8 symbolic two-sided
    await applyEquationStep(page, 'sub2x');
    await applyEquationStep(page, 'add7');
    await applyEquationStep(page, 'div3');
    await expect(page.getByRole('status').getByText('Every step verified.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Fail-closed guest finale omits course-wide badge and Next Lesson
    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(page.getByText('All 4 Lessons Finished')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Stage 3 Pre-Algebra complete!' })).toHaveCount(
      0,
    );
    await expect(page.getByRole('link', { name: /Next Lesson/ })).toHaveCount(0);
    await assertNoNumericScoresInCompletion(page);
    await expect(page.getByRole('button', { name: 'Save on this device' })).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Back to Pre-Algebra: Expressions & Early Equations' }),
    ).toHaveAttribute('href', PRE_ALGEBRA_COURSE_PATH);
    await assertZeroCookiesStorageAndInlineHandlers(page);

    // Practice Again auto-skips See it first intro straight to Puzzle 1
    await page.getByRole('button', { name: 'Practice Again' }).click();
    await expect(page.getByText('1 of 6')).toBeVisible();
    await expect(page.getByText('See it first')).toHaveCount(0);
    await expect(page.locator('.stage-shell')).toHaveAttribute('data-phase', 'active');
    await expect(page.locator('.stage-shell')).toHaveAttribute('data-session-number', '2');

    await monitor.assertClean();
  });

  test('enforces anti-spoiler invariants, See Example modals, Roberval tilt, area amber lock, and 3-tier completion gating', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();

    // L1-P1: veiled shutter omits proof bars/output pre-commit
    await expect(page.locator('[data-output-shutter="closed"]')).toHaveCount(1);
    await expect(page.locator('[data-bay-shutter="closed"]')).toHaveCount(1);
    await expect(page.locator('[data-proof-bars]')).toHaveCount(0);
    await expect(page.locator('[data-output-revealed]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Check' })).toBeDisabled();

    // Permanent >=44px labeled See Example pill (0 bare ? buttons) with focus restore on Escape & Back to Practice
    const seeExampleBtn = page.locator('.see-example-pill');
    await expect(seeExampleBtn).toBeVisible();
    await expect(seeExampleBtn).toHaveText('See Example');
    expect((await requireBox(seeExampleBtn)).height).toBeGreaterThanOrEqual(44 - 0.5);
    const bareQuestionCount = await page.evaluate(
      () =>
        Array.from(document.querySelectorAll('button')).filter(
          (btn) => btn.textContent?.trim() === '?',
        ).length,
    );
    expect(bareQuestionCount, 'Expected zero bare ? buttons').toBe(0);

    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    const exampleDialog = page.getByRole('dialog');
    await expect(exampleDialog).toBeVisible();
    await expect(exampleDialog).toHaveAttribute('aria-modal', 'true');
    await expect(exampleDialog).toHaveAttribute('data-example-format', 'rule-machine');
    await expect(page.getByRole('heading', { name: 'Evaluating a Rule Machine' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(exampleDialog).toHaveCount(0);
    await expect(seeExampleBtn).toBeFocused();

    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    await expect(exampleDialog).toBeVisible();
    await page.getByRole('button', { name: 'Back to Practice' }).click();
    await expect(exampleDialog).toHaveCount(0);
    await expect(seeExampleBtn).toBeFocused();

    // L1-P1 Attempt-1 miss triggers non-spoiling Try Again with shutter still sealed
    await page.locator('[data-choice-value="34"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Watch out for place value.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(page.locator('[data-output-shutter="closed"]')).toHaveCount(1);
    await expect(page.locator('[data-proof-bars]')).toHaveCount(0);
    await expect(page.locator('[data-output-revealed]')).toHaveCount(0);

    // L1-P1 Attempt-2 miss opens shutter and reveals proof bars
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.locator('[data-choice-value="7"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Here is how 3x expands.')).toBeVisible();
    await expect(page.locator('[data-output-shutter="open"]')).toHaveCount(1);
    await expect(page.locator('[data-bay-shutter="open"]')).toHaveCount(1);
    await expect(page.locator('[data-output-revealed]')).toHaveText('12');
    await expect(page.locator('[data-proof-bars] [data-tile-kind="x-pos"]')).toHaveCount(3);
    await expect(page.locator('[data-eval-proof-pill]')).toContainText('3 copies of 4 = 12');
    await page.getByRole('button', { name: 'Continue' }).click();

    // Miss L1-P2 and L1-P3 once so L1 finishes 3/6 first-try (Growing tier)
    await page.locator('[data-choice-value="yes"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.locator('[data-choice-value="x+3"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Test x = 5' }).click();
    await selectChoiceAndContinue(page, '2x+1', 'Rule deduced.');

    // L1-P4 first-try solve
    for (let i = 0; i < 3; i += 1) {
      await page.getByRole('button', { name: 'Add one x-bar' }).click();
    }
    for (let i = 0; i < 2; i += 1) {
      await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    }
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P5: plain-English labels, locked 0 keycap, zero pre-commit eval, alternate solution 2x + 6
    await expect(page.getByText('x groups', { exact: true })).toBeVisible();
    await expect(page.getByText('Extra ones', { exact: true })).toBeVisible();
    const l1p5Text = await page.locator('.practice-session-chrome').innerText();
    expect(l1p5Text).not.toMatch(/Coefficient|Constant/i);

    const lockedZero = page.locator('[data-coeff-value="0"]');
    await expect(lockedZero).toBeDisabled();
    await expect(lockedZero).toHaveAttribute('aria-disabled', 'true');
    await expect(lockedZero).toHaveAttribute('data-coeff-locked', 'true');
    await expect(lockedZero.locator('.cut-key-slash')).toHaveCount(1);
    await expect(lockedZero.locator('.cut-key-lock')).toHaveCount(1);

    await page.getByRole('button', { name: '2 x groups' }).click();
    await page.getByRole('button', { name: 'Extra ones +6' }).click();
    await expect(page.locator('[data-constrain-eval="hidden"]')).toHaveCount(1);
    await expect(page.locator('[data-constrain-eval="revealed"]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Valid rule.')).toBeVisible();
    await expect(page.locator('[data-constrain-eval="revealed"]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Continue' }).click();

    // L1-P6 first-try solve -> 3/6 first-try = Growing completion tier
    await page.locator('[data-ms-option="x+x+x"]').click();
    await page.locator('[data-ms-option="x+2x"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Growing tier: Practice Again primary, Next Lesson secondary, zero %/grades
    await expect(page.getByRole('heading', { name: 'Good practice!' })).toBeVisible();
    await assertNoNumericScoresInCompletion(page);
    const growingPracticeAgain = page.getByRole('button', { name: 'Practice Again' });
    await expect(growingPracticeAgain).toHaveClass(/complete-actions__primary/);
    const growingNextLesson = page.getByRole('link', {
      name: 'Next Lesson: Combining Like Terms & Distributing',
    });
    await expect(growingNextLesson).toBeVisible();
    await expect(growingNextLesson).not.toHaveClass(/complete-actions__primary/);

    // Restart and miss Attempt-1 on all 6 puzzles to verify Tricky tier omits Next Lesson
    await growingPracticeAgain.click();
    await expect(page.getByText('1 of 6')).toBeVisible();

    await page.locator('[data-choice-value="34"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await selectChoiceAndContinue(page, '12', 'Exact reading.');

    await page.locator('[data-choice-value="yes"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.locator('[data-choice-value="x+3"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await selectChoiceAndContinue(page, '2x+1', 'Rule deduced.');

    await page.getByRole('button', { name: 'Add one x-bar' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Add one x-bar' }).click();
    await page.getByRole('button', { name: 'Add one x-bar' }).click();
    await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    await page.getByRole('button', { name: 'Add one 1-tile' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.getByRole('button', { name: '1 x groups' }).click();
    await page.getByRole('button', { name: 'Extra ones 0' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: '3 x groups' }).click();
    await page.getByRole('button', { name: 'Extra ones +2' }).click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await page.locator('[data-ms-option="x+x+x"]').click();
    await page.locator('[data-ms-option="3+x"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('[data-ms-state="amber-miss"]')).toHaveCount(2);
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.locator('[data-ms-option="3+x"]').click();
    await page.locator('[data-ms-option="x+2x"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    // Tricky tier: Try Again primary, Next Lesson omitted, zero %/grades
    await expect(page.getByRole('heading', { name: 'That set was tricky.' })).toBeVisible();
    await assertNoNumericScoresInCompletion(page);
    const trickyTryAgain = page.getByRole('button', { name: 'Try Again' });
    await expect(trickyTryAgain).toHaveClass(/complete-actions__primary/);
    await expect(page.getByRole('link', { name: /Next Lesson/ })).toHaveCount(0);

    // Restart from Tricky and solve all 6 first-try to verify Strong tier makes Next Lesson primary
    await trickyTryAgain.click();
    await solveAllL1Puzzles(page);
    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await assertNoNumericScoresInCompletion(page);
    await expect(
      page.getByRole('link', { name: 'Next Lesson: Combining Like Terms & Distributing' }),
    ).toHaveClass(/complete-actions__primary/);

    // L2-P3, L2-P4, L2-P5 invariants
    await page.goto(L2_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await selectChoiceAndContinue(page, '3x+3', 'Grouped cleanly.');
    await selectChoiceAndContinue(page, 'no', 'Good catch.');

    // L2-P3: Attempt-1 highlights BOTH area cells neutral amber (0 red/green spoilers) & 0-CLS picker header lock
    const pickerHead = page.locator('[data-area-picker-head]');
    const pickerKeys = page.locator('.picker-keys');
    const leftCell = page.locator('[data-area-cell="left"]');
    const rightCell = page.locator('[data-area-cell="right"]');
    const pickerKeysTopBefore = (await requireBox(pickerKeys)).y;

    await page.locator('[data-area-option="3x"]').click();
    await page.locator('[data-area-option="+2"]').click();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect(page.getByRole('status').getByText('Multiply both terms inside.')).toBeVisible();
    await expect(leftCell).toHaveAttribute('data-area-tone', 'miss');
    await expect(rightCell).toHaveAttribute('data-area-tone', 'miss');
    await expect(leftCell).toHaveClass(/area-cell--miss/);
    await expect(rightCell).toHaveClass(/area-cell--miss/);
    await expect(leftCell).not.toHaveClass(/area-cell--leaf/);
    await expect(rightCell).not.toHaveClass(/area-cell--sky/);
    await expect(pickerHead).toHaveCSS('visibility', 'hidden');
    expect(Math.abs((await requireBox(pickerKeys)).y - pickerKeysTopBefore)).toBeLessThanOrEqual(
      0.5,
    );

    await page.getByRole('button', { name: 'Try Again' }).click();
    await rightCell.click();
    await page.locator('[data-area-option="+6"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Full distribution.')).toBeVisible();
    await expect(pickerHead).toHaveCSS('visibility', 'hidden');
    expect(Math.abs((await requireBox(pickerKeys)).y - pickerKeysTopBefore)).toBeLessThanOrEqual(
      0.5,
    );
    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P4: -2(x - 5) Attempt-1 amber cells + Attempt-2 reveals +10 sign-flip proof & 0-CLS lock
    const negPickerKeysTopBefore = (await requireBox(pickerKeys)).y;
    await page.locator('[data-area-option="-2x"]').click();
    await page.locator('[data-area-option="-10"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(
      page.getByRole('status').getByText('Check the second sign closely.'),
    ).toBeVisible();
    await expect(leftCell).toHaveAttribute('data-area-tone', 'miss');
    await expect(rightCell).toHaveAttribute('data-area-tone', 'miss');
    await expect(page.locator('[data-sign-flip-note]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await rightCell.click();
    await page.locator('[data-area-option="-7"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('Both signs flip to -2x + 10.')).toBeVisible();
    await expect(page.locator('[data-sign-flip-note="true"]')).toContainText('(-2)(-5) = +10');
    await expect(pickerHead).toHaveCSS('visibility', 'hidden');
    expect(Math.abs((await requireBox(pickerKeys)).y - negPickerKeysTopBefore)).toBeLessThanOrEqual(
      0.5,
    );
    await page.getByRole('button', { name: 'Continue' }).click();

    // L2-P5: strictly ONE unified .tile-board with single-board zero-pair cancellation
    await expect(page.locator('.tile-board')).toHaveCount(1);
    await page.getByRole('button', { name: 'Cancel +x / -x pair' }).click();
    await expect(page.locator('[data-zero-pair-action="cancel"]')).toHaveText(
      'Zero-pair cancelled',
    );
    await expect(page.locator('[data-zero-pair-action="cancel"]')).toBeDisabled();
    await expect(page.locator('.tile-board')).toHaveCount(1);

    // L3-P1 (clamped -> Attempt-1 clamped -> Attempt-2 +6.6deg tilt) & L3-P3 (5-bar bundling + armed chip)
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();

    const scale = page.locator('[data-pan-balance="true"]');
    await expect(scale).toHaveAttribute('data-scale-clamped', 'true');
    await expect(scale).toHaveAttribute('data-scale-angle', '0');
    await expect(scale).toHaveAttribute('data-fulcrum-glyph', '?');
    await expect(page.locator('[data-scale-clamp="true"]')).toHaveCount(1);

    await page.locator('[data-choice-value="12"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(
      page.getByRole('status').getByText('Do not stop at the equal sign.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continue' })).toHaveCount(0);
    await expect(scale).toHaveAttribute('data-scale-clamped', 'true');
    await expect(scale).toHaveAttribute('data-scale-angle', '0');

    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.locator('[data-choice-value="12"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.getByRole('status').getByText('9 balances both pans at 12.')).toBeVisible();
    await expect(scale).toHaveAttribute('data-scale-clamped', 'false');
    await expect(scale).toHaveAttribute('data-scale-angle', '6.6');
    await expect(scale).toHaveAttribute('data-fulcrum-glyph', '<');
    await expect(page.locator('[data-scale-clamp="true"]')).toHaveCount(0);
    await expect(page.locator('[data-balance-miss-proof="true"]')).toContainText(
      '12 + 3 = 15 tips right',
    );
    await page.getByRole('button', { name: 'Continue' }).click();

    await selectChoiceAndContinue(page, 'no', 'Balance broken.');

    // L3-P3: 11 bundles into two 5-bars + one 1-tile; armed preview chip reveals with 0.0px CLS
    await expect(page.locator('[data-pan-side="right"] [data-pan-token="five-bar"]')).toHaveCount(
      2,
    );
    await expect(page.locator('[data-pan-side="right"] [data-pan-token="one-tile"]')).toHaveCount(
      1,
    );
    const desktopChip = page.locator('[data-armed-preview-chip="desktop"]');
    const eqTape = page.locator('[data-eq-tape="true"]');
    const actionsGrid = page.locator('.step-actions-grid');
    await expect(desktopChip).toHaveCSS('visibility', 'hidden');
    const tapeHeightBefore = (await requireBox(eqTape)).height;
    const actionsTopBefore = (await requireBox(actionsGrid)).y;

    await page.locator('[data-step-action="sub4"]').click();
    await expect(desktopChip).toHaveCSS('visibility', 'visible');
    await expect(desktopChip).toHaveText('Selected: - 4 both pans');
    expect(Math.abs((await requireBox(eqTape)).height - tapeHeightBefore)).toBeLessThanOrEqual(0.5);
    expect(Math.abs((await requireBox(actionsGrid)).y - actionsTopBefore)).toBeLessThanOrEqual(0.5);

    // L4-P4: Signed tiles replace pans for negatives transition badge
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();

    await applyEquationStep(page, 'sub3');
    await applyEquationStep(page, 'div2');
    await page.getByRole('button', { name: 'Continue' }).click();

    await selectChoiceAndContinue(page, 'no', 'Sharp catch.');

    await applyEquationStep(page, 'div3');
    await applyEquationStep(page, 'sub2');
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.locator('[data-stepper-mode="signed-zero-pair"]')).toHaveCount(1);
    await expect(page.locator('[data-transition-badge="true"]')).toHaveText(
      'Signed tiles replace pans for negatives',
    );
    await expect(page.locator('[data-pan-balance="true"]')).toHaveCount(0);

    await monitor.assertClean();
  });

  test('enforces Desktop, Mobile Portrait, Mobile Landscape, Light/Dark fulcrum ink, reduced motion, CLS, and accessibility geometry', async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const monitor = attachRuntimeMonitor(page);

    // Desktop (1440x900) Light & Dark (#0f1115) + WCAG SC 1.4.3 fulcrum "=" ink + CLS < 0.001
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(
      await page.evaluate(() => {
        const shell = document.querySelector('.practice-shell');
        return shell ? getComputedStyle(shell).backgroundColor : '';
      }),
    ).toBe('rgb(255, 255, 255)');
    await expect(page.locator('[data-fulcrum-glyph-text="="]')).toHaveCSS(
      'fill',
      'rgb(29, 80, 14)',
    );
    await assertUntimedPracticeHeader(page);
    await assertNoHorizontalOverflow(page);
    await assertBalanceSvgFontFloor(page);
    await assertZeroRobervalPinDrift(page);
    await assertTypographyAndTouchTargets(page, 44);
    await assertZeroDuplicateSvgAndDomIds(page);
    await assertCanonicalXBarCopy(page, true);

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(
      await page.evaluate(() => {
        const shell = document.querySelector('.practice-shell');
        return shell ? getComputedStyle(shell).backgroundColor : '';
      }),
    ).toBe('rgb(15, 17, 21)');
    await expect(page.locator('[data-fulcrum-glyph-text="="]')).toHaveCSS(
      'fill',
      'rgb(156, 230, 122)',
    );

    // Active -> feedback -> next CLS check on Desktop Dark
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await installClsObserver(page);
    await selectChoiceAndContinue(page, '9', 'Dead level.');
    await selectChoiceAndContinue(page, 'no', 'Balance broken.');
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Portrait (390x844) Light & Dark: L3-P3 + open See Example modal mounting 2 PanBalanceSvg scales with 0 duplicate IDs
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await selectChoiceAndContinue(page, '9', 'Dead level.');
    await selectChoiceAndContinue(page, 'no', 'Balance broken.');
    await installClsObserver(page);

    await assertNoHorizontalOverflow(page);
    await assertBalanceSvgFontFloor(page);
    await assertTypographyAndTouchTargets(page, 44);
    await assertZeroDuplicateSvgAndDomIds(page);
    await assertCanonicalXBarCopy(page, true);

    await page.getByRole('button', { name: 'See example for this puzzle' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.locator('[data-pan-balance="true"]')).toHaveCount(2);
    await assertZeroDuplicateSvgAndDomIds(page);
    await assertBalanceSvgFontFloor(page);
    await page.getByRole('button', { name: 'Back to Practice' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('[data-fulcrum-glyph-text="="]')).toHaveCSS(
      'fill',
      'rgb(156, 230, 122)',
    );
    await assertNoHorizontalOverflow(page);
    await assertBalanceSvgFontFloor(page);
    await assertTypographyAndTouchTargets(page, 44);
    await assertZeroDuplicateSvgAndDomIds(page);

    await applyEquationStep(page, 'sub4');
    await expect(page.getByRole('status').getByText('Balanced cleanly.')).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Landscape (844x390): 0px overflow & side-by-side [Try Again | Continue] on L1-P2 and L3-P2 reveal-miss
    await page.setViewportSize({ width: 844, height: 390 });
    await page.emulateMedia({ colorScheme: 'light' });

    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await installClsObserver(page);
    await selectChoiceAndContinue(page, '12', 'Exact reading.');

    await page.locator('[data-choice-value="yes"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(
      page.getByRole('status').getByText('One counterexample settles it.'),
    ).toBeVisible();
    await assertLandscapeSideBySideRevealDock(page);
    await assertNoHorizontalOverflow(page);
    await assertTypographyAndTouchTargets(page, 40);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await installClsObserver(page);
    await selectChoiceAndContinue(page, '9', 'Dead level.');

    await page.locator('[data-choice-value="yes"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(
      page.getByRole('status').getByText('One-sided removal tips the beam.'),
    ).toBeVisible();
    await assertLandscapeSideBySideRevealDock(page);
    await assertNoHorizontalOverflow(page);
    await assertBalanceSvgFontFloor(page);
    await assertTypographyAndTouchTargets(page, 40);
    await assertZeroDuplicateSvgAndDomIds(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // prefers-reduced-motion: reduce (L2-P5 & L4-P4 cancelled tiles stay opacity: 0 with 0 void box; Roberval scale snaps cleanly)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });

    await page.goto(L2_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await selectChoiceAndContinue(page, '3x+3', 'Grouped cleanly.');
    await selectChoiceAndContinue(page, 'no', 'Good catch.');
    await page.locator('[data-area-option="3x"]').click();
    await page.locator('[data-area-option="+6"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.locator('[data-area-option="-2x"]').click();
    await page.locator('[data-area-option="+10"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();

    await installClsObserver(page);
    await assertCanonicalXBarCopy(page, true);
    await page.getByRole('button', { name: 'Cancel +x / -x pair' }).click();
    await expect(page.locator('[data-zp-tile="pos"]')).toHaveCSS('opacity', '0');
    await expect(page.locator('[data-zp-tile="neg"]')).toHaveCSS('opacity', '0');
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Reduced motion Roberval scale snaps cleanly with 0s transition and 0 pin drift
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect(page.locator('.roberval-svg')).toHaveCSS('transition-duration', '0s');
    await page.locator('[data-choice-value="12"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.locator('[data-choice-value="12"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await expect(page.locator('[data-pan-balance="true"]')).toHaveAttribute(
      'data-scale-angle',
      '6.6',
    );
    await assertZeroRobervalPinDrift(page);

    // Reduced motion L4-P4 cancelled signed zero-pair tiles stay opacity: 0 with 0x0 void box
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await applyEquationStep(page, 'sub3');
    await applyEquationStep(page, 'div2');
    await page.getByRole('button', { name: 'Continue' }).click();
    await selectChoiceAndContinue(page, 'no', 'Sharp catch.');
    await applyEquationStep(page, 'div3');
    await applyEquationStep(page, 'sub2');
    await page.getByRole('button', { name: 'Continue' }).click();

    await installClsObserver(page);
    await applyEquationStep(page, 'add5');
    await expect(page.locator('[data-signed-zp-chip="true"]')).toHaveText('5 zero-pairs cancelled');
    const l4ReducedState = await page.evaluate(() => {
      const tiles = Array.from(
        document.querySelectorAll('[data-signed-zp-cancelled="true"] [data-tile-cancelled="true"]'),
      );
      const opacities = tiles.map((el) => getComputedStyle(el).opacity);
      const ghostHost = document.querySelector('.signed-zp-ghosts') as HTMLElement | null;
      const ghostRect = ghostHost ? ghostHost.getBoundingClientRect() : null;
      return {
        tileCount: tiles.length,
        opacities,
        ghostWidth: ghostRect?.width ?? -1,
        ghostHeight: ghostRect?.height ?? -1,
      };
    });
    expect(l4ReducedState.tileCount).toBe(10);
    for (const opacity of l4ReducedState.opacities) {
      expect(opacity).toBe('0');
    }
    expect(l4ReducedState.ghostWidth).toBe(0);
    expect(l4ReducedState.ghostHeight).toBe(0);
    await assertCanonicalXBarCopy(page, true);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    await monitor.assertClean();
  });

  test('proves fail-closed COPPA youth privacy, zero cookies/localStorage, Referrer-Policy same-origin, zero Plausible, and 0 KB client KaTeX JS across Stage 1-3 routes', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });

    // All 6 Stage 3 course overview routes + representative Stage 1 and Stage 2 hubs
    const hubPaths = [...STAGE_3_COURSE_PATHS, ...REPRESENTATIVE_EARLY_STAGE_HUB_PATHS];
    for (const routePath of hubPaths) {
      const res = await page.goto(routePath);
      expect(res?.status(), `Expected HTTP 200 for ${routePath}`).toBe(200);
      expect(
        res?.headers()['referrer-policy'],
        `Expected Referrer-Policy: same-origin for ${routePath}`,
      ).toBe('same-origin');
      await waitForStableRender(page);
      await assertZeroCookiesStorageAndInlineHandlers(page);
    }

    // All 4 Pre-Algebra lesson overviews
    for (const lesson of PRE_ALGEBRA_LESSONS) {
      const res = await page.goto(lesson.overviewPath);
      expect(res?.status(), `Expected HTTP 200 for ${lesson.overviewPath}`).toBe(200);
      expect(
        res?.headers()['referrer-policy'],
        `Expected Referrer-Policy: same-origin for ${lesson.overviewPath}`,
      ).toBe('same-origin');
      await waitForStableRender(page);
      expect(await page.locator('.katex').count()).toBeGreaterThan(0);
      await assertZeroCookiesStorageAndInlineHandlers(page);
    }

    // All 4 Pre-Algebra practice routes (including an interactive commit on each)
    const practiceChecks: ReadonlyArray<{
      readonly path: string;
      readonly interact: () => Promise<void>;
    }> = [
      {
        path: L1_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Start Practice' }).click();
          await page.locator('[data-choice-value="12"]').click();
          await page.getByRole('button', { name: 'Check' }).click();
          await expect(page.getByRole('status').getByText('Exact reading.')).toBeVisible();
        },
      },
      {
        path: L2_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Start Practice' }).click();
          await page.locator('[data-choice-value="3x+3"]').click();
          await page.getByRole('button', { name: 'Check' }).click();
          await expect(page.getByRole('status').getByText('Grouped cleanly.')).toBeVisible();
        },
      },
      {
        path: L3_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Start Practice' }).click();
          await page.locator('[data-choice-value="9"]').click();
          await page.getByRole('button', { name: 'Check' }).click();
          await expect(page.getByRole('status').getByText('Dead level.')).toBeVisible();
        },
      },
      {
        path: L4_PRACTICE_PATH,
        interact: async () => {
          await page.getByRole('button', { name: 'Start Practice' }).click();
          await applyEquationStep(page, 'sub3');
          await applyEquationStep(page, 'div2');
          await expect(page.getByRole('status').getByText('Clean two-step solve.')).toBeVisible();
        },
      },
    ];

    for (const check of practiceChecks) {
      const res = await page.goto(check.path);
      expect(res?.status(), `Expected HTTP 200 for ${check.path}`).toBe(200);
      expect(
        res?.headers()['referrer-policy'],
        `Expected Referrer-Policy: same-origin for ${check.path}`,
      ).toBe('same-origin');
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
});
