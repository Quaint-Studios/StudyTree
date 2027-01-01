import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';

const SUBITIZING_COURSE_PATH = '/learn/math/subitizing';

interface SubitizingLessonMeta {
  readonly slug: string;
  readonly title: string;
  readonly meta: string;
  readonly overviewPath: string;
  readonly practicePath: string;
  readonly roundCount: number;
  readonly overviewRoundsHeading: string;
}

const SUBITIZING_LESSONS: readonly SubitizingLessonMeta[] = [
  {
    slug: 'flash-and-five-frames',
    title: 'Flash & Five-Frames (2 to 8)',
    meta: 'Stage 1 | Unit 1 | Lesson 1',
    overviewPath: '/learn/math/subitizing/flash-and-five-frames',
    practicePath: '/learn/math/subitizing/flash-and-five-frames/practice',
    roundCount: 9,
    overviewRoundsHeading: 'What happens in the 9 rounds',
  },
  {
    slug: 'seeing-five-as-parts',
    title: 'Seeing 5 as Parts',
    meta: 'Stage 1 | Unit 2 | Lesson 1',
    overviewPath: '/learn/math/subitizing/seeing-five-as-parts',
    practicePath: '/learn/math/subitizing/seeing-five-as-parts/practice',
    roundCount: 8,
    overviewRoundsHeading: 'What happens in the 8 rounds',
  },
  {
    slug: 'building-six-to-ten-ten-frame',
    title: 'Building 6 to 10 on a Ten-Frame',
    meta: 'Stage 1 | Unit 2 | Lesson 2',
    overviewPath: '/learn/math/subitizing/building-six-to-ten-ten-frame',
    practicePath: '/learn/math/subitizing/building-six-to-ten-ten-frame/practice',
    roundCount: 8,
    overviewRoundsHeading: 'What happens in the 8 rounds',
  },
  {
    slug: 'parts-that-make-the-same-whole',
    title: 'Parts That Make the Same Whole',
    meta: 'Stage 1 | Unit 4 | Lesson 1',
    overviewPath: '/learn/math/subitizing/parts-that-make-the-same-whole',
    practicePath: '/learn/math/subitizing/parts-that-make-the-same-whole/practice',
    roundCount: 8,
    overviewRoundsHeading: 'What happens in the 8 rounds',
  },
] as const;

const L1_PRACTICE_PATH = SUBITIZING_LESSONS[0].practicePath;
const L2_PRACTICE_PATH = SUBITIZING_LESSONS[1].practicePath;
const L3_PRACTICE_PATH = SUBITIZING_LESSONS[2].practicePath;
const L4_PRACTICE_PATH = SUBITIZING_LESSONS[3].practicePath;

const CLS_TOLERANCE = 0.001;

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
  resetAnalytics: () => void;
  assertClean: () => void;
}

function isAnalyticsRequestUrl(rawUrl: string): boolean {
  const lowered = rawUrl.toLowerCase();
  return (
    lowered.includes('plausible.quaintstudios.com') ||
    lowered.includes('plausible') ||
    lowered.includes('/api/event')
  );
}

function attachRuntimeMonitor(page: Page): RuntimeMonitor {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: string[] = [];
  const analyticsRequests: string[] = [];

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
    }
  });

  return {
    consoleErrors,
    pageErrors,
    failedResponses,
    analyticsRequests,
    resetAnalytics() {
      analyticsRequests.length = 0;
    },
    assertClean() {
      expect(consoleErrors, 'Expected zero console errors').toEqual([]);
      expect(pageErrors, 'Expected zero uncaught page errors').toEqual([]);
      expect(failedResponses, 'Expected zero HTTP 4xx/5xx responses').toEqual([]);
      expect(analyticsRequests, 'Expected zero analytics requests').toEqual([]);
    },
  };
}

async function requireBox(locator: Locator): Promise<Box> {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  return box as Box;
}

function boxesOverlap(a: Box, b: Box, tolerancePx = 0.5): boolean {
  const separatedHorizontally =
    a.x + a.width <= b.x + tolerancePx || b.x + b.width <= a.x + tolerancePx;
  const separatedVertically =
    a.y + a.height <= b.y + tolerancePx || b.y + b.height <= a.y + tolerancePx;
  return !separatedHorizontally && !separatedVertically;
}

function boxContainedWithin(inner: Box, outer: Box, tolerancePx = 1.5): boolean {
  return (
    inner.x >= outer.x - tolerancePx &&
    inner.y >= outer.y - tolerancePx &&
    inner.x + inner.width <= outer.x + outer.width + tolerancePx &&
    inner.y + inner.height <= outer.y + outer.height + tolerancePx
  );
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

async function assertZeroCookiesAndPassiveStorage(page: Page): Promise<void> {
  const state = await page.evaluate(() => ({
    cookie: document.cookie,
    localStorageKeys: Object.keys(localStorage),
    plausibleScripts: Array.from(document.querySelectorAll('script')).filter((el) =>
      (el.getAttribute('src') ?? '').toLowerCase().includes('plausible'),
    ).length,
  }));
  expect(state.cookie, 'Expected zero cookies on practice route').toBe('');
  expect(state.localStorageKeys, 'Expected zero passive localStorage writes').toEqual([]);
  expect(state.plausibleScripts, 'Expected zero Plausible script tags').toBe(0);
}

async function waitForFeedbackSettled(
  page: Page,
  isLandscape = false,
  actionLabel: 'Next' | 'Try Again' = 'Next',
): Promise<void> {
  await expect(page.getByRole('button', { name: actionLabel })).toBeVisible();
  if (isLandscape) {
    await expect(page.locator('.fb-card-inline')).toBeVisible();
    return;
  }
  await page.waitForFunction(() => {
    const sheet = document.querySelector('.fb-sheet');
    if (!sheet) return false;
    const transform = getComputedStyle(sheet).transform;
    return transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)';
  });
}

async function waitForKeypadReady(page: Page, answer: number): Promise<Locator> {
  const btn = page.getByRole('button', { name: `Choose ${answer}` });
  await expect(btn).toBeEnabled({ timeout: 5000 });
  return btn;
}

async function answerKeypadAndNext(
  page: Page,
  answer: number,
  options: {
    readonly isLandscape?: boolean;
    readonly expectedSubtitle?: string;
    readonly afterAnswer?: () => Promise<void>;
  } = {},
): Promise<void> {
  const btn = await waitForKeypadReady(page, answer);
  await btn.click();
  await waitForFeedbackSettled(page, options.isLandscape ?? false);
  await expect(page.getByRole('status').getByText(`Yes, ${answer}!`)).toBeVisible();
  if (options.expectedSubtitle !== undefined) {
    await expect(page.getByRole('status').getByText(options.expectedSubtitle)).toBeVisible();
  }
  if (options.afterAnswer) {
    await options.afterAnswer();
  }
  await page.getByRole('button', { name: 'Next' }).click();
}

async function setDisplayMode(
  page: Page,
  mode: 'flash' | 'steady',
  isMobilePortrait: boolean,
): Promise<void> {
  if (isMobilePortrait) {
    const btn = page.locator('.mobile-mode-btn');
    const pressed = await btn.getAttribute('aria-pressed');
    const isCurrentlySteady = pressed === 'true';
    if ((mode === 'steady' && !isCurrentlySteady) || (mode === 'flash' && isCurrentlySteady)) {
      await btn.click();
    }
    return;
  }
  const radioName = mode === 'steady' ? 'Steady' : 'Flash';
  await page.getByRole('radio', { name: radioName }).click();
}

async function assertSecondaryHeaderTargets(page: Page, isMobilePortrait: boolean): Promise<void> {
  const exitBox = await requireBox(page.locator('.exit-link'));
  expect(exitBox.width).toBeGreaterThanOrEqual(44 - 0.5);
  expect(exitBox.height).toBeGreaterThanOrEqual(44 - 0.5);

  if (isMobilePortrait) {
    const mobileModeBox = await requireBox(page.locator('.mobile-mode-btn'));
    expect(mobileModeBox.width).toBeGreaterThanOrEqual(44 - 0.5);
    expect(mobileModeBox.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(boxesOverlap(exitBox, mobileModeBox)).toBe(false);
  } else {
    const flashRadioBox = await requireBox(page.getByRole('radio', { name: 'Flash' }));
    const steadyRadioBox = await requireBox(page.getByRole('radio', { name: 'Steady' }));
    expect(flashRadioBox.width).toBeGreaterThanOrEqual(44 - 0.5);
    expect(flashRadioBox.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(steadyRadioBox.width).toBeGreaterThanOrEqual(44 - 0.5);
    expect(steadyRadioBox.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(boxesOverlap(flashRadioBox, steadyRadioBox)).toBe(false);
    expect(boxesOverlap(exitBox, flashRadioBox)).toBe(false);
  }
}

async function assertFiveFrameUnlockedWellTargets(page: Page): Promise<void> {
  const wells = page.locator('.study-frame .well-hit[role="button"]');
  const count = await wells.count();
  expect(count).toBeGreaterThan(0);
  const frameBox = await requireBox(page.locator('.study-frame'));
  const boxes: Box[] = [];
  for (let i = 0; i < count; i += 1) {
    const box = await requireBox(wells.nth(i));
    expect(box.width, `Unlocked five-frame well ${i} width >= 52px`).toBeGreaterThanOrEqual(
      52 - 0.5,
    );
    expect(box.height, `Unlocked five-frame well ${i} height >= 52px`).toBeGreaterThanOrEqual(
      52 - 0.5,
    );
    expect(
      boxContainedWithin(box, frameBox),
      `Unlocked five-frame well ${i} must stay inside study frame`,
    ).toBe(true);
    boxes.push(box);
  }
  for (let i = 0; i < boxes.length; i += 1) {
    for (let j = i + 1; j < boxes.length; j += 1) {
      expect(boxesOverlap(boxes[i], boxes[j])).toBe(false);
    }
  }
}

async function assertTenFrameBuilderNonClipping(page: Page): Promise<void> {
  const frameBox = await requireBox(page.locator('.study-frame'));
  const refStripBox = await requireBox(page.locator('.build-ref-strip'));
  const buildSvgBox = await requireBox(page.locator('.build-main-svg--ten'));
  const wells = page.locator('.build-main-svg--ten .well-hit[role="button"]');
  const count = await wells.count();
  expect(count).toBe(7);

  expect(boxContainedWithin(refStripBox, frameBox)).toBe(true);
  expect(boxContainedWithin(buildSvgBox, frameBox)).toBe(true);
  expect(boxesOverlap(refStripBox, buildSvgBox)).toBe(false);

  for (let i = 0; i < count; i += 1) {
    const wellBox = await requireBox(wells.nth(i));
    expect(
      boxContainedWithin(wellBox, frameBox),
      `Ten-frame builder well ${i} must not clip outside study frame`,
    ).toBe(true);
    expect(boxesOverlap(refStripBox, wellBox)).toBe(false);
    expect(wellBox.width).toBeGreaterThanOrEqual(40);
    expect(wellBox.height).toBeGreaterThanOrEqual(40);
  }
}

async function assertPromptBarLayoutClean(page: Page): Promise<void> {
  const headerBox = await requireBox(page.locator('.lesson-header'));
  const promptBarBox = await requireBox(page.locator('.prompt-bar'));
  const frameBox = await requireBox(page.locator('.study-frame'));
  const promptTextBox = await requireBox(page.locator('.unified-prompt-heading'));
  expect(boxesOverlap(promptBarBox, frameBox)).toBe(false);
  expect(
    boxesOverlap(promptTextBox, headerBox),
    'Prompt text must not collide with lesson header',
  ).toBe(false);
  expect(
    boxesOverlap(promptTextBox, frameBox),
    'Prompt text must not overflow into the study frame',
  ).toBe(false);

  const examplePill = page.locator('[data-example-pill="true"]');
  if ((await examplePill.count()) > 0 && (await examplePill.isVisible())) {
    const pillBox = await requireBox(examplePill);
    expect(boxesOverlap(pillBox, promptTextBox)).toBe(false);
    expect(boxesOverlap(pillBox, frameBox)).toBe(false);
  }

  const actionButtons = page.locator(
    '.unified-prompt-actions button:not(.unified-prompt-action-btn--hidden)',
  );
  const btnCount = await actionButtons.count();
  for (let i = 0; i < btnCount; i += 1) {
    const btnBox = await requireBox(actionButtons.nth(i));
    expect(btnBox.width).toBeGreaterThanOrEqual(44 - 0.5);
    expect(btnBox.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(boxesOverlap(promptTextBox, btnBox)).toBe(false);
    expect(boxesOverlap(btnBox, frameBox)).toBe(false);
  }
}

async function assertHeaderTextNonOverlap(page: Page, isMobilePortrait = false): Promise<void> {
  const headerBox = await requireBox(page.locator('.lesson-header'));
  const promptBox = await requireBox(page.locator('.prompt-bar'));
  const titleBox = await requireBox(page.locator('.lesson-header__title'));
  const exitBox = await requireBox(page.locator('.exit-link'));
  const modeBox = await requireBox(
    page.locator(isMobilePortrait ? '.mobile-mode-btn' : '.mode-control-wrap--desktop'),
  );
  expect(boxesOverlap(headerBox, promptBox)).toBe(false);
  expect(boxesOverlap(exitBox, titleBox), 'Header exit link overlaps lesson title').toBe(false);
  expect(boxesOverlap(titleBox, modeBox), 'Lesson title overlaps display mode toggle').toBe(false);
  expect(boxContainedWithin(titleBox, headerBox), 'Lesson title overflows header bounds').toBe(
    true,
  );
}

async function assertFeedbackLayoutClean(
  page: Page,
  isLandscape = false,
  actionLabel: 'Next' | 'Try Again' = 'Next',
): Promise<void> {
  const container = page.locator(isLandscape ? '.fb-card-inline' : '.fb-sheet');
  const containerBox = await requireBox(container);
  const actionBtn = page.getByRole('button', { name: actionLabel });
  const actionBtnBox = await requireBox(actionBtn);
  expect(actionBtnBox.height).toBeGreaterThanOrEqual(44 - 0.5);
  expect(
    boxContainedWithin(actionBtnBox, containerBox),
    `Feedback ${actionLabel} button clips outside feedback container`,
  ).toBe(true);

  const fbCopyBox = await requireBox(container.locator('.fb-copy'));
  expect(
    boxContainedWithin(fbCopyBox, containerBox),
    'Feedback copy clips outside feedback container',
  ).toBe(true);
  expect(
    boxesOverlap(fbCopyBox, actionBtnBox),
    `Feedback copy overlaps ${actionLabel} button`,
  ).toBe(false);
}

async function assertStudyFrameContentContained(page: Page): Promise<void> {
  const frameBox = await requireBox(page.locator('.study-frame'));
  const svgs = page.locator('.study-frame svg');
  const svgCount = await svgs.count();
  for (let i = 0; i < svgCount; i += 1) {
    const svg = svgs.nth(i);
    if (await svg.isVisible()) {
      const svgBox = await requireBox(svg);
      expect(
        boxContainedWithin(svgBox, frameBox, 2),
        `Study frame SVG ${i} clips outside .study-frame`,
      ).toBe(true);
    }
  }
}

test.describe('Mathematics Subitizing 4-lesson E2E, responsive layout, and privacy contracts', () => {
  test('verifies Subitizing course hub, all 4 live lesson overviews, and /learn shell chrome', async ({
    page,
  }) => {
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/learn');
    await waitForStableRender(page);

    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();

    const learnReviewLinks = page.getByRole('link', {
      name: 'Lesson curriculum note is in review on GitHub',
    });
    await expect(learnReviewLinks.first()).toBeVisible();
    await expect(learnReviewLinks.first()).toHaveAttribute(
      'href',
      'https://github.com/Quaint-Studios/StudyTree/blob/main/curriculum/mathematics/stage-1/01-subitizing/README.md',
    );
    await expect(learnReviewLinks.first()).toHaveAttribute('target', '_blank');
    await expect(learnReviewLinks.first()).toHaveAttribute('rel', 'noopener');
    await expect(page.getByText('Ready', { exact: true })).toHaveCount(0);
    await expect(page.getByText(/3 live courses \(12 lessons\), 74 course guides/)).toBeVisible();
    await expect(page.getByText(/1 live course \(4 lessons\), 5 course guides/)).toBeVisible();

    await page.getByRole('link', { name: 'Start Lesson' }).first().click();
    await page.waitForURL(new RegExp(`${L1_PRACTICE_PATH}(\\?from=learn)?$`));
    await waitForStableRender(page);
    // Reset analytics log after leaving general guest /learn so every Subitizing route proves zero beacons.
    monitor.resetAnalytics();

    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toHaveCount(0);
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toHaveCount(0);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-surface', 'study');
    await expect(
      page.getByRole('link', { name: 'Lesson curriculum note is in review on GitHub' }),
    ).toHaveCount(0);
    await expect(page.getByText('In Review', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Flash & Five-Frames', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Stage 1 | Unit 1 | Lesson 1')).toBeVisible();
    await expect(page.getByText('1 of 9')).toBeVisible();

    await page.goto(SUBITIZING_COURSE_PATH);
    await waitForStableRender(page);
    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Subitizing', level: 1 })).toBeVisible();
    await expect(page.getByText('Units & lessons')).toBeVisible();
    await expect(page.locator('.units-card__count')).toContainText('4 live');

    for (const lesson of SUBITIZING_LESSONS) {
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
    }

    for (const lesson of SUBITIZING_LESSONS) {
      await page.goto(lesson.overviewPath);
      await waitForStableRender(page);
      await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
      await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();
      await expect(page.getByRole('heading', { name: lesson.title, level: 1 })).toBeVisible();
      await expect(page.getByText(lesson.overviewRoundsHeading)).toBeVisible();
      await expect(page.getByRole('link', { name: 'Start Lesson' }).first()).toHaveAttribute(
        'href',
        lesson.practicePath,
      );
      if (lesson.slug === 'flash-and-five-frames') {
        const topPager = page.getByRole('navigation', { name: 'Lesson navigation (top)' });
        await expect(topPager.getByText('Enters Unit 2')).toBeVisible();
        await expect(topPager.getByText(/^Unit 2$/)).toHaveCount(0);
      }
    }

    monitor.assertClean();
  });

  test('completes full 4-lesson chain via Next Lesson handoffs and returns to Subitizing hub', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);

    // Lesson 1: Flash & Five-Frames (9 rounds)
    await expect(page.locator('[data-example-pill="true"]')).toHaveText('Example');
    await expect(page.getByText('First, 3 green counters.')).toBeVisible();
    await expect(page.getByText('Step 1 of 2')).toBeVisible();
    const l1SkipBtn = page.getByRole('button', { name: 'Skip Example' });
    expect((await requireBox(l1SkipBtn)).height).toBeGreaterThanOrEqual(44 - 0.5);
    await expect(page.getByText('1 of 9')).toBeVisible();
    const l1ShowNextBtn = page.getByRole('button', { name: 'Show Next' });
    expect((await requireBox(l1ShowNextBtn)).height).toBeGreaterThanOrEqual(52 - 0.5);
    await l1ShowNextBtn.click();

    await expect(
      page.getByText('Spot small groups at a glance. Look: 3 and 2 make 5.'),
    ).toBeVisible();
    await expect(page.getByText('Step 2 of 2')).toBeVisible();
    const l1StepBackBtn = page.getByRole('button', { name: 'Step Back' });
    expect((await requireBox(l1StepBackBtn)).height).toBeGreaterThanOrEqual(44 - 0.5);
    await l1StepBackBtn.click();
    await expect(page.getByText('Step 1 of 2')).toBeVisible();
    await l1ShowNextBtn.click();
    const l1StartBtn = page.getByRole('button', { name: 'Start Practice' });
    expect((await requireBox(l1StartBtn)).height).toBeGreaterThanOrEqual(52 - 0.5);
    await l1StartBtn.click();

    await answerKeypadAndNext(page, 2);
    await answerKeypadAndNext(page, 3);
    await answerKeypadAndNext(page, 4);
    await answerKeypadAndNext(page, 4);
    await answerKeypadAndNext(page, 5, { expectedSubtitle: '3 and 2 make 5.' });

    // R6: Ten-frame 6 with context-aware non-colliding Ten-Frame See Example and 10 keypad buttons
    await waitForKeypadReady(page, 6);
    const l1SeeExampleBtn = page.getByRole('button', { name: 'See Example' });
    expect((await requireBox(l1SeeExampleBtn)).height).toBeGreaterThanOrEqual(44 - 0.5);
    await expect(l1SeeExampleBtn.locator('svg')).toHaveCount(1);
    await l1SeeExampleBtn.click();
    await expect(page.locator('[data-example-pill="true"]')).toHaveText('Example');
    await expect(page.getByText('First, a full top row of 5.')).toBeVisible();
    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect(
      page.getByText('A full top row is 5. Two more on the bottom make 7!'),
    ).toBeVisible();
    await page.locator('.teach-primary-btn', { hasText: 'Back to Practice' }).click();

    await answerKeypadAndNext(page, 6, {
      expectedSubtitle: '5 and 1 make 6.',
      afterAnswer: async () => {
        await expect(
          page.locator('.study-frame svg[aria-label="Ten-frame display"]'),
        ).toBeVisible();
        await expect(page.locator('.study-frame .part-bracket')).toHaveCount(2);
        await expect(page.getByRole('button', { name: 'Choose 10' })).toBeVisible();
      },
    });
    await answerKeypadAndNext(page, 7);
    await answerKeypadAndNext(page, 8);
    await answerKeypadAndNext(page, 4);

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    const l1NextLessonLink = page.getByRole('link', {
      name: 'Next Lesson: Seeing 5 as Parts',
    });
    await expect(l1NextLessonLink).toHaveClass(/complete-actions__primary/);
    expect((await requireBox(l1NextLessonLink)).height).toBeGreaterThanOrEqual(52 - 0.5);
    await l1NextLessonLink.click();

    await page.waitForURL(new RegExp(`${L2_PRACTICE_PATH}$`));
    await waitForStableRender(page);

    // Lesson 2: Seeing 5 as Parts (8 rounds)
    await expect(page.getByText('Seeing 5 as Parts', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Stage 1 | Unit 2 | Lesson 1')).toBeVisible();
    await expect(page.getByText('1 of 8')).toBeVisible();
    await expect(page.getByText('First, 3 green counters.')).toBeVisible();
    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect(page.getByText("3 and 2 fill the whole row. That's 5!")).toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();

    await answerKeypadAndNext(page, 5, { expectedSubtitle: '3 and 2 make 5.' });
    await answerKeypadAndNext(page, 5, { expectedSubtitle: '4 and 1 make 5.' });

    // R3: fill-to-target (given 3, need 2)
    await expect(page.getByText('How many more to fill 5?')).toBeVisible();
    await expect(page.locator('.steady-round-pill')).toHaveText('Steady round');
    await assertFiveFrameUnlockedWellTargets(page);

    const checkBtn = page.getByRole('button', { name: 'Check' });
    const clearBtn = page.getByRole('button', { name: 'Clear' });
    await expect(checkBtn).toBeDisabled();
    await expect(clearBtn).toBeDisabled();
    expect((await requireBox(checkBtn)).height).toBeGreaterThanOrEqual(52 - 0.5);
    expect((await requireBox(clearBtn)).height).toBeGreaterThanOrEqual(44 - 0.5);

    const well3 = page.locator('.study-frame [data-well-index="3"]');
    const well4 = page.locator('.study-frame [data-well-index="4"]');
    await expect(page.locator('.study-frame .well-hit.is-idle-nudge')).toHaveCount(0);
    await expect(page.locator('.study-frame .well-hit.is-idle-nudge')).toHaveCount(2, {
      timeout: 5500,
    });

    await well3.click();
    await expect(page.locator('.study-frame .well-hit.is-idle-nudge')).toHaveCount(0);
    await expect(well3).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('1 blue counter added')).toBeVisible();
    await expect(checkBtn).toBeEnabled();
    await expect(clearBtn).toBeEnabled();

    // Mid-round See Example -> Back to Practice (and Escape) preserves placed blue counters.
    await page.getByRole('button', { name: 'See Example' }).click();
    await expect(page.locator('[data-example-pill="true"]')).toHaveText('Example');
    await page.locator('.unified-prompt-action-btn', { hasText: 'Back to Practice' }).click();
    await expect(well3).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('1 blue counter added')).toBeVisible();
    await expect(checkBtn).toBeEnabled();

    await page.getByRole('button', { name: 'See Example' }).click();
    await page.keyboard.press('Escape');
    await expect(well3).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('1 blue counter added')).toBeVisible();

    await clearBtn.click();
    await expect(well3).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByText('Tap empty spots above')).toBeVisible();
    await expect(checkBtn).toBeDisabled();
    await expect(clearBtn).toBeDisabled();

    // Verify Enter and Space on focused unlocked wells toggle cleanly without prematurely submitting Check.
    await well3.focus();
    await page.keyboard.press('Enter');
    await expect(well3).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('1 blue counter added')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);

    await page.keyboard.press('Enter');
    await expect(well3).toHaveAttribute('aria-pressed', 'false');
    await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);

    await page.keyboard.press('Enter');
    await expect(well3).toHaveAttribute('aria-pressed', 'true');

    await well4.focus();
    await page.keyboard.press('Space');
    await expect(well4).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('2 blue counters added')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);

    await checkBtn.click();
    await waitForFeedbackSettled(page);
    await expect(page.getByRole('status').getByText('Yes, 2!')).toBeVisible();
    await expect(page.getByRole('status').getByText('3 and 2 fill all 5 spots.')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // R4: fill-to-target (given 2, need 3)
    await assertFiveFrameUnlockedWellTargets(page);
    await page.locator('.study-frame [data-well-index="2"]').click();
    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.locator('.study-frame [data-well-index="4"]').click();
    await expect(page.getByRole('button', { name: 'Check' })).toBeEnabled();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await expect(page.getByRole('status').getByText('Yes, 3!')).toBeVisible();
    await expect(page.getByRole('status').getByText('2 and 3 fill all 5 spots.')).toBeVisible();
    await expect(page.getByText('3 blue counters complete the frame')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    await answerKeypadAndNext(page, 4, { expectedSubtitle: '3 and 1 make 4, with 1 spot open.' });

    // R6: Uniform single-color 5 must stay single-color green and show single-group reveal heading.
    await answerKeypadAndNext(page, 5, {
      expectedSubtitle: 'Every spot is full: all one color still makes 5.',
      afterAnswer: async () => {
        await expect(page.getByText('Here is the group')).toBeVisible();
        await expect(page.locator('.study-frame [data-part-group="B"]')).toHaveCount(0);
        await expect(page.locator('.study-frame [fill*="grad-b"]')).toHaveCount(0);
        await expect(page.locator('.study-frame [data-part-group="A"]')).toHaveCount(1);
        await expect(page.locator('.study-frame [data-part-group="A"] text')).toHaveText('5');
        await expect(page.locator('.study-frame [fill*="grad-a"]')).toHaveCount(5);
      },
    });

    await answerKeypadAndNext(page, 5, { expectedSubtitle: 'Different layout, still 5.' });
    await answerKeypadAndNext(page, 4, { expectedSubtitle: '2 and 2 make 4, with 1 spot open.' });

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(page.getByText('You spotted the parts that fill 5 with ease.')).toBeVisible();
    const l2NextLessonLink = page.getByRole('link', {
      name: 'Next Lesson: Building 6 to 10 on a Ten-Frame',
    });
    await expect(l2NextLessonLink).toHaveClass(/complete-actions__primary/);
    await l2NextLessonLink.click();

    await page.waitForURL(new RegExp(`${L3_PRACTICE_PATH}$`));
    await waitForStableRender(page);

    // Lesson 3: Building 6 to 10 on a Ten-Frame (8 rounds)
    await expect(
      page.getByText('Building 6 to 10 on a Ten-Frame', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 1 | Unit 2 | Lesson 2')).toBeVisible();
    await expect(page.getByText('1 of 8')).toBeVisible();
    await expect(page.getByText('First, a full top row of 5.')).toBeVisible();
    await expect(page.locator('[data-five-anchor]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect(
      page.getByText('A full top row is 5. One more on the bottom makes 6!'),
    ).toBeVisible();
    await expect(page.locator('[data-five-anchor]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Start Practice' }).click();

    await answerKeypadAndNext(page, 6, {
      expectedSubtitle: '5 and 1 make 6.',
      afterAnswer: async () => {
        await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
        await expect(page.locator('[data-five-anchor]')).toHaveCount(0);
      },
    });
    await answerKeypadAndNext(page, 7, {
      expectedSubtitle: '5 and 2 make 7.',
      afterAnswer: async () => {
        await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
      },
    });

    // R3 (8): emptyWellOutline absent during flashing and awaiting-answer, 2 outlines on feedback.
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    await expect(page.locator('[data-five-anchor]')).toHaveCount(0);
    const l3r3Btn = await waitForKeypadReady(page, 8);
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    await l3r3Btn.click();
    await waitForFeedbackSettled(page);
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(2);
    await expect(page.locator('[data-five-anchor]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Next' }).click();

    // R4 (9): emptyWellOutline absent during flashing and awaiting-answer, 1 outline on feedback.
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    const l3r4Btn = await waitForKeypadReady(page, 9);
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    await l3r4Btn.click();
    await waitForFeedbackSettled(page);
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(1);
    await expect(
      page.getByRole('status').getByText('5 and 4 make 9. Just 1 away from 10.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // R5 (10): 0 empty outlines on feedback.
    await answerKeypadAndNext(page, 10, {
      expectedSubtitle: '5 and 5 make 10. Both rows are full!',
      afterAnswer: async () => {
        await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
        await expect(page.locator('[data-five-anchor]')).toHaveCount(0);
      },
    });

    // R6: Uniform 6 flashes all-green then reveals two parts on feedback.
    await expect(page.locator('.study-frame [fill*="grad-b"]')).toHaveCount(0);
    await answerKeypadAndNext(page, 6, {
      expectedSubtitle: '5 and 1 make 6.',
      afterAnswer: async () => {
        await expect(page.locator('.study-frame [data-part-group="A"] text')).toHaveText('5');
        await expect(page.locator('.study-frame [data-part-group="B"] text')).toHaveText('1');
      },
    });

    // R7: Uniform 9 with 1 dashed empty well outline only on feedback.
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    const l3r7Btn = await waitForKeypadReady(page, 9);
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    await l3r7Btn.click();
    await waitForFeedbackSettled(page);
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(1);
    await page.getByRole('button', { name: 'Next' }).click();

    // R8: Hex 8 with 2 dashed empty hex outlines only on feedback.
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    const l3r8Btn = await waitForKeypadReady(page, 8);
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    await l3r8Btn.click();
    await waitForFeedbackSettled(page);
    await expect(page.locator('.study-frame path.well-empty-outline')).toHaveCount(2);
    await expect(page.locator('[data-five-anchor]')).toHaveCount(0);
    await page.getByRole('button', { name: 'Next' }).click();

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(
      page.getByText('You used the top row of 5 to spot numbers up to 10.'),
    ).toBeVisible();
    const l3NextLessonLink = page.getByRole('link', {
      name: 'Next Lesson: Parts That Make the Same Whole',
    });
    await expect(l3NextLessonLink).toHaveClass(/complete-actions__primary/);
    await l3NextLessonLink.click();

    await page.waitForURL(new RegExp(`${L4_PRACTICE_PATH}$`));
    await waitForStableRender(page);

    // Lesson 4: Parts That Make the Same Whole (8 rounds)
    await expect(
      page.getByText('Parts That Make the Same Whole', { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText('Stage 1 | Unit 4 | Lesson 1')).toBeVisible();
    await expect(page.getByText('1 of 8')).toBeVisible();
    await expect(page.getByText('First, 2 and 2 make 4.')).toBeVisible();
    await expect(page.locator('.twin-stage--single')).toBeVisible();
    await expect(page.locator('[data-equals-lit]')).toHaveCount(0);

    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect(
      page.getByText('Different parts, same total: 2 and 2 is 4, and 3 and 1 is 4.'),
    ).toBeVisible();
    await expect(page.locator('.twin-row .ten-frame-svg')).toHaveCount(2);
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await expect(page.getByText('Same total: 4')).toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();

    // R1: visual-match via click
    await expect(page.getByText('Which tray also makes 5?')).toBeVisible();
    await expect(page.locator('.steady-round-pill')).toHaveText('Steady round');
    const r1Cards = page.locator('.match-card-btn');
    await expect(r1Cards).toHaveCount(2);
    for (let i = 0; i < 2; i += 1) {
      expect((await requireBox(r1Cards.nth(i))).height).toBeGreaterThanOrEqual(56 - 0.5);
    }
    await page.locator('.match-card-btn[data-choice-id="match"]').click();
    await waitForFeedbackSettled(page);
    await expect(page.locator('.twin-row')).toBeVisible();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await expect(page.getByRole('status').getByText('Yes, 5!')).toBeVisible();
    await expect(
      page.getByRole('status').getByText('3 and 2 is 5, and 4 and 1 is 5.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // R2: visual-match via keyboard 1 / 2
    await expect(page.getByText('Which tray also makes 4?')).toBeVisible();
    const r2Cards = page.locator('.match-card-btn');
    await expect(r2Cards).toHaveCount(2);
    for (let i = 0; i < 2; i += 1) {
      expect((await requireBox(r2Cards.nth(i))).height).toBeGreaterThanOrEqual(56 - 0.5);
    }
    const r2MatchIndex = await page
      .locator('.match-card-btn[data-choice-id="match"]')
      .getAttribute('data-choice-index');
    expect(r2MatchIndex === '0' || r2MatchIndex === '1').toBe(true);
    await page.keyboard.press(r2MatchIndex === '0' ? '1' : '2');
    await waitForFeedbackSettled(page);
    await expect(page.locator('.twin-row')).toBeVisible();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await expect(page.getByRole('status').getByText('Yes, 4!')).toBeVisible();
    await expect(
      page.getByRole('status').getByText('2 and 2 is 4, and 3 and 1 is 4.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // R3: build-other-way (five-frame, make 4 from 3 green + 1 blue)
    await expect(page.getByText('Add blue counters to make 4 a new way.')).toBeVisible();
    await assertFiveFrameUnlockedWellTargets(page);
    await expect(page.locator('[data-equals-lit="false"]')).toBeVisible();
    await page.locator('.study-frame [data-well-index="3"]').click();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.locator('[data-equals-lit="false"]')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Check' })).toBeDisabled();
    await page.locator('.study-frame [data-well-index="3"]').click();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await expect(page.locator('.twin-row')).toBeVisible();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await expect(page.getByRole('status').getByText('Yes, 4!')).toBeVisible();
    await expect(page.getByText('1 blue counter matches 4')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // R4: build-other-way (five-frame, make 5 from 2 green + 3 blue)
    await expect(page.getByText('Add blue counters to make 5 a new way.')).toBeVisible();
    await assertFiveFrameUnlockedWellTargets(page);
    await expect(page.locator('[data-equals-lit="false"]')).toBeVisible();
    await page.locator('.study-frame [data-well-index="2"]').click();
    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.locator('.study-frame [data-well-index="4"]').click();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await expect(page.getByRole('status').getByText('Yes, 5!')).toBeVisible();
    await expect(
      page.getByRole('status').getByText('4 and 1 is 5, and 2 and 3 is 5.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // R5: build-other-way (ten-frame, make 6 from 3 green + 3 blue)
    await expect(page.getByText('Add blue counters to make 6 a new way.')).toBeVisible();
    await assertTenFrameBuilderNonClipping(page);
    await expect(page.locator('[data-equals-lit="false"]')).toBeVisible();
    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.locator('.study-frame [data-well-index="4"]').click();
    await expect(page.locator('[data-equals-lit="false"]')).toBeVisible();
    await page.locator('.study-frame [data-well-index="5"]').click();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();

    await page.getByRole('button', { name: 'Clear' }).click();
    await expect(page.locator('[data-equals-lit="false"]')).toBeVisible();
    await page.locator('.study-frame [data-well-index="5"]').click();
    await page.locator('.study-frame [data-well-index="6"]').click();
    await page.locator('.study-frame [data-well-index="7"]').click();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await expect(page.getByRole('status').getByText('Yes, 6!')).toBeVisible();
    await expect(
      page.getByRole('status').getByText('4 and 2 is 6, and 3 and 3 is 6.'),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // R6: intact two-row ten-frame [3, 3]
    await answerKeypadAndNext(page, 6, {
      expectedSubtitle: '3 and 3 make 6.',
      afterAnswer: async () => {
        await expect(page.locator('.study-frame [data-part-group="A"]')).toHaveCount(1);
        await expect(page.locator('.study-frame [data-part-group="B"]')).toHaveCount(1);
        await expect(page.locator('.study-frame [data-part-group="A"] text')).toHaveText('3');
        await expect(page.locator('.study-frame [data-part-group="B"] text')).toHaveText('3');
      },
    });

    // R7: intact two-row ten-frame [4, 3]
    await answerKeypadAndNext(page, 7, {
      expectedSubtitle: '4 and 3 make 7.',
      afterAnswer: async () => {
        await expect(page.locator('.study-frame [data-part-group="A"]')).toHaveCount(1);
        await expect(page.locator('.study-frame [data-part-group="B"]')).toHaveCount(1);
        await expect(page.locator('.study-frame [data-part-group="A"] text')).toHaveText('4');
        await expect(page.locator('.study-frame [data-part-group="B"] text')).toHaveText('3');
      },
    });

    // R8: hex grouped clusters [4, 1]
    await answerKeypadAndNext(page, 5, {
      expectedSubtitle: 'Different layout, still 5.',
      afterAnswer: async () => {
        await expect(page.locator('.dot-canvas-svg path[fill*="grad-a"]')).toHaveCount(4);
        await expect(page.locator('.dot-canvas-svg path[fill*="grad-b"]')).toHaveCount(1);
      },
    });

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(
      page.getByText('You spotted different parts that make the same whole.'),
    ).toBeVisible();
    await expect(page.getByRole('link', { name: /Next Lesson/ })).toHaveCount(0);

    await assertZeroCookiesAndPassiveStorage(page);

    const exitToSubitizing = page.getByRole('link', { name: 'Back to Subitizing' });
    await expect(exitToSubitizing).toBeVisible();
    await expect(exitToSubitizing).toHaveAttribute('href', SUBITIZING_COURSE_PATH);
    await exitToSubitizing.click();

    await page.waitForURL(new RegExp(`${SUBITIZING_COURSE_PATH}$`));
    await waitForStableRender(page);
    await expect(page.getByRole('heading', { name: 'Subitizing', level: 1 })).toBeVisible();

    monitor.assertClean();
  });

  test('enforces zero-CLS, non-overlapping bounds, touch targets, and Light/Dark surfaces on Desktop', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightTeachStyles = await page.evaluate(() => {
      const lesson = document.querySelector('.subitizing-lesson');
      const teachBtn = document.querySelector('.teach-primary-btn');
      return {
        bg: lesson ? getComputedStyle(lesson).backgroundColor : '',
        teachBtnBgImage: teachBtn ? getComputedStyle(teachBtn).backgroundImage : '',
      };
    });
    expect(lightTeachStyles.bg).toBe('rgb(255, 255, 255)');
    expect(lightTeachStyles.teachBtnBgImage).toBe('none');

    const frameTeach1 = await requireBox(page.locator('.study-frame'));
    await assertHeaderTextNonOverlap(page);
    await assertSecondaryHeaderTargets(page, false);
    await assertPromptBarLayoutClean(page);
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Show Next' }).click();
    const frameTeach2 = await requireBox(page.locator('.study-frame'));
    expect(Math.abs(frameTeach2.y - frameTeach1.y)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(frameTeach2.height - frameTeach1.height)).toBeLessThanOrEqual(0.5);

    await page.getByRole('button', { name: 'Start Practice' }).click();
    await setDisplayMode(page, 'steady', false);
    await setDisplayMode(page, 'flash', false);

    // Ready phase: verify Show Counters CTA >= 52px and flat matte surfaces in Light & Dark themes.
    const showDotsBtn = page.getByRole('button', { name: 'Show Counters' });
    expect((await requireBox(showDotsBtn)).height).toBeGreaterThanOrEqual(52 - 0.5);
    const keypadBox = await requireBox(page.locator('.keypad-grid'));
    const frameReady = await requireBox(page.locator('.study-frame'));
    expect(boxesOverlap(frameReady, keypadBox)).toBe(false);
    expect(Math.abs(frameReady.y - frameTeach1.y)).toBeLessThanOrEqual(0.5);

    const lightReadyStyles = await page.evaluate(() => {
      const showBtn = document.querySelector('.show-dots-cta');
      const keyTile = document.querySelector('.key-tile');
      return {
        showBtnBgImage: showBtn ? getComputedStyle(showBtn).backgroundImage : '',
        keyTileBgImage: keyTile ? getComputedStyle(keyTile).backgroundImage : '',
      };
    });
    expect(lightReadyStyles.showBtnBgImage).toBe('none');
    expect(lightReadyStyles.keyTileBgImage).toBe('none');

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    const darkReadyStyles = await page.evaluate(() => {
      const lesson = document.querySelector('.subitizing-lesson');
      const showBtn = document.querySelector('.show-dots-cta');
      const keyTile = document.querySelector('.key-tile');
      return {
        bg: lesson ? getComputedStyle(lesson).backgroundColor : '',
        showBtnBgImage: showBtn ? getComputedStyle(showBtn).backgroundImage : '',
        keyTileBgImage: keyTile ? getComputedStyle(keyTile).backgroundImage : '',
      };
    });
    expect(darkReadyStyles.bg).toBe('rgb(15, 17, 21)');
    expect(darkReadyStyles.showBtnBgImage).toBe('none');
    expect(darkReadyStyles.keyTileBgImage).toBe('none');

    // Flash -> awaiting-answer -> feedback -> next round -> complete
    await showDotsBtn.click();
    const key2 = await waitForKeypadReady(page, 2);
    expect((await requireBox(key2)).height).toBeGreaterThanOrEqual(52 - 0.5);
    await expect(page.getByRole('button', { name: 'Peek Again' })).toBeVisible();
    await assertPromptBarLayoutClean(page);
    await key2.click();
    await waitForFeedbackSettled(page);

    const sheetBox = await requireBox(page.locator('.fb-sheet'));
    const frameFeedback = await requireBox(page.locator('.study-frame'));
    expect(boxesOverlap(keypadBox, sheetBox)).toBe(false);
    expect(Math.abs(frameFeedback.y - frameTeach1.y)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(frameFeedback.height - frameTeach1.height)).toBeLessThanOrEqual(0.5);
    await expect(page.locator('.landscape-feedback')).toBeHidden();

    // Switch to Steady to finish remaining L1 rounds rapidly and check complete CLS.
    await page.getByRole('button', { name: 'Next' }).click();
    await setDisplayMode(page, 'steady', false);
    for (const ans of [3, 4, 4, 5, 6, 7, 8, 4]) {
      await answerKeypadAndNext(page, ans);
    }
    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Verify Lesson 4 visual-match cards & R5 ten-frame builder on Desktop in Dark mode.
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    const l4FrameBefore = await requireBox(page.locator('.study-frame'));
    await page.getByRole('button', { name: 'Show Next' }).click();
    await assertPromptBarLayoutClean(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();

    const r1MatchCard = page.locator('.match-card-btn[data-choice-id="match"]');
    expect((await requireBox(r1MatchCard)).height).toBeGreaterThanOrEqual(56 - 0.5);
    await r1MatchCard.click();
    await waitForFeedbackSettled(page);
    const l4FrameAfter = await requireBox(page.locator('.study-frame'));
    expect(Math.abs(l4FrameAfter.y - l4FrameBefore.y)).toBeLessThanOrEqual(0.5);
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('.match-card-btn[data-choice-id="match"]').click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await assertFiveFrameUnlockedWellTargets(page);
    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('.study-frame [data-well-index="2"]').click();
    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.locator('.study-frame [data-well-index="4"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await assertTenFrameBuilderNonClipping(page);
    await assertNoHorizontalOverflow(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    monitor.assertClean();
  });

  test('enforces zero-CLS, non-overlapping bounds, touch targets, and Light/Dark themes on Mobile Portrait', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 390, height: 844 });

    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });

      // L1 full phase lifecycle on Mobile Portrait
      await page.goto(L1_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);

      const frameBefore = await requireBox(page.locator('.study-frame'));
      await assertHeaderTextNonOverlap(page, true);
      await assertSecondaryHeaderTargets(page, true);
      await assertPromptBarLayoutClean(page);
      await assertNoHorizontalOverflow(page);

      const showNextBtn = page.getByRole('button', { name: 'Show Next' });
      expect((await requireBox(showNextBtn)).height).toBeGreaterThanOrEqual(52 - 0.5);
      await showNextBtn.click();
      await assertPromptBarLayoutClean(page);

      const startBtn = page.getByRole('button', { name: 'Start Practice' });
      expect((await requireBox(startBtn)).height).toBeGreaterThanOrEqual(52 - 0.5);
      await startBtn.click();

      const key2 = await waitForKeypadReady(page, 2);
      expect((await requireBox(key2)).height).toBeGreaterThanOrEqual(52 - 0.5);
      await expect(page.getByRole('button', { name: 'Peek Again' })).toBeVisible();
      await assertPromptBarLayoutClean(page);
      const keypadBox = await requireBox(page.locator('.keypad-grid'));
      const frameAsk = await requireBox(page.locator('.study-frame'));
      expect(boxesOverlap(frameAsk, keypadBox)).toBe(false);
      expect(Math.abs(frameAsk.y - frameBefore.y)).toBeLessThanOrEqual(0.5);

      await key2.click();
      await waitForFeedbackSettled(page);
      await assertFeedbackLayoutClean(page, false);
      const sheetBox = await requireBox(page.locator('.fb-sheet'));
      const frameFeedback = await requireBox(page.locator('.study-frame'));
      expect(boxesOverlap(keypadBox, sheetBox)).toBe(false);
      expect(sheetBox.y + sheetBox.height).toBeLessThanOrEqual(844 + 1);
      expect(Math.abs(frameFeedback.y - frameBefore.y)).toBeLessThanOrEqual(0.5);
      await expect(page.locator('.landscape-feedback')).toBeHidden();

      await page.getByRole('button', { name: 'Next' }).click();
      await setDisplayMode(page, 'steady', true);
      for (const ans of [3, 4, 4, 5, 6, 7, 8, 4]) {
        await answerKeypadAndNext(page, ans);
      }
      await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

      // L2 R3 five-frame interactive wells on Mobile Portrait
      await page.goto(L2_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);
      await setDisplayMode(page, 'steady', true);
      await assertHeaderTextNonOverlap(page, true);
      await assertPromptBarLayoutClean(page);
      await page.getByRole('button', { name: 'Start Practice' }).click();
      await answerKeypadAndNext(page, 5);
      await answerKeypadAndNext(page, 5);

      await assertFiveFrameUnlockedWellTargets(page);
      await assertPromptBarLayoutClean(page);
      await assertStudyFrameContentContained(page);
      expect(
        (await requireBox(page.getByRole('button', { name: 'Check' }))).height,
      ).toBeGreaterThanOrEqual(52 - 0.5);
      expect(
        (await requireBox(page.getByRole('button', { name: 'Clear' }))).height,
      ).toBeGreaterThanOrEqual(44 - 0.5);
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

      // L3 header + ten-frame feedback bounds on Mobile Portrait
      await page.goto(L3_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);
      await setDisplayMode(page, 'steady', true);
      await assertHeaderTextNonOverlap(page, true);
      await assertPromptBarLayoutClean(page);
      await assertNoHorizontalOverflow(page);
      await page.getByRole('button', { name: 'Start Practice' }).click();
      await answerKeypadAndNext(page, 6);
      await answerKeypadAndNext(page, 7);
      const l3r3 = await waitForKeypadReady(page, 8);
      await l3r3.click();
      await waitForFeedbackSettled(page);
      await assertFeedbackLayoutClean(page, false);
      await assertStudyFrameContentContained(page);
      await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(2);
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

      // L4 twin-tray teach, visual match cards >= 56px, and R5 ten-frame wells on Mobile Portrait
      await page.goto(L4_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);
      await assertHeaderTextNonOverlap(page, true);
      await assertPromptBarLayoutClean(page);
      await page.getByRole('button', { name: 'Show Next' }).click();
      await assertPromptBarLayoutClean(page);
      await assertStudyFrameContentContained(page);
      await assertNoHorizontalOverflow(page);
      await page.getByRole('button', { name: 'Start Practice' }).click();

      const cards = page.locator('.match-card-btn');
      const card0Box = await requireBox(cards.nth(0));
      const card1Box = await requireBox(cards.nth(1));
      expect(card0Box.height).toBeGreaterThanOrEqual(56 - 0.5);
      expect(card1Box.height).toBeGreaterThanOrEqual(56 - 0.5);
      expect(boxesOverlap(card0Box, card1Box)).toBe(false);

      await page.locator('.match-card-btn[data-choice-id="match"]').click();
      await waitForFeedbackSettled(page);
      await assertFeedbackLayoutClean(page, false);
      await assertStudyFrameContentContained(page);
      await page.getByRole('button', { name: 'Next' }).click();

      await page.locator('.match-card-btn[data-choice-id="match"]').click();
      await waitForFeedbackSettled(page);
      await page.getByRole('button', { name: 'Next' }).click();

      await assertFiveFrameUnlockedWellTargets(page);
      await page.locator('.study-frame [data-well-index="3"]').click();
      await page.getByRole('button', { name: 'Check' }).click();
      await waitForFeedbackSettled(page);
      await page.getByRole('button', { name: 'Next' }).click();

      await page.locator('.study-frame [data-well-index="2"]').click();
      await page.locator('.study-frame [data-well-index="3"]').click();
      await page.locator('.study-frame [data-well-index="4"]').click();
      await page.getByRole('button', { name: 'Check' }).click();
      await waitForFeedbackSettled(page);
      await page.getByRole('button', { name: 'Next' }).click();

      await assertTenFrameBuilderNonClipping(page);
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);
    }

    monitor.assertClean();
  });

  test('enforces 2-column inline feedback, touch targets, and zero-CLS on Mobile Landscape', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 844, height: 390 });

    for (const scheme of ['light', 'dark'] as const) {
      await page.emulateMedia({ colorScheme: scheme });

      // L1 Landscape layout & 2-column inline feedback
      await page.goto(L1_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
      await expect(page.locator('.reserved-footer-dock')).toBeHidden();

      const frameBefore = await requireBox(page.locator('.study-frame'));
      await assertHeaderTextNonOverlap(page);
      await assertSecondaryHeaderTargets(page, false);
      await assertPromptBarLayoutClean(page);
      await page.getByRole('button', { name: 'Show Next' }).click();
      await page.getByRole('button', { name: 'Start Practice' }).click();

      const key2 = await waitForKeypadReady(page, 2);
      expect((await requireBox(key2)).height).toBeGreaterThanOrEqual(52 - 0.5);
      await expect(page.getByRole('button', { name: 'Peek Again' })).toBeVisible();
      await assertPromptBarLayoutClean(page);

      const keypadBox = await requireBox(page.locator('.keypad-grid'));
      const frameAsk = await requireBox(page.locator('.study-frame'));
      expect(boxesOverlap(frameAsk, keypadBox)).toBe(false);
      expect(frameAsk.x + frameAsk.width).toBeLessThanOrEqual(keypadBox.x + 1);
      expect(Math.abs(frameAsk.y - frameBefore.y)).toBeLessThanOrEqual(0.5);

      await key2.click();
      await waitForFeedbackSettled(page, true);
      await assertFeedbackLayoutClean(page, true);
      await assertStudyFrameContentContained(page);

      const inlineCardBox = await requireBox(page.locator('.fb-card-inline'));
      const frameFeedback = await requireBox(page.locator('.study-frame'));
      expect(boxesOverlap(frameFeedback, inlineCardBox)).toBe(false);
      expect(frameFeedback.x + frameFeedback.width).toBeLessThanOrEqual(inlineCardBox.x + 1);
      expect(inlineCardBox.y + inlineCardBox.height).toBeLessThanOrEqual(390 + 1);
      expect(Math.abs(frameFeedback.y - frameBefore.y)).toBeLessThanOrEqual(0.5);
      await expect(page.locator('.reserved-footer-dock')).toBeHidden();

      await page.getByRole('button', { name: 'Next' }).click();
      await setDisplayMode(page, 'steady', false);
      for (const ans of [3, 4, 4, 5, 6, 7, 8, 4]) {
        await answerKeypadAndNext(page, ans, { isLandscape: true });
      }
      await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

      // L2 R3 five-frame interactive wells on Landscape
      await page.goto(L2_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);
      await setDisplayMode(page, 'steady', false);
      await page.getByRole('button', { name: 'Start Practice' }).click();
      await answerKeypadAndNext(page, 5, { isLandscape: true });
      await answerKeypadAndNext(page, 5, { isLandscape: true });
      await assertFiveFrameUnlockedWellTargets(page);
      expect(
        (await requireBox(page.getByRole('button', { name: 'Check' }))).height,
      ).toBeGreaterThanOrEqual(52 - 0.5);
      expect(
        (await requireBox(page.getByRole('button', { name: 'Clear' }))).height,
      ).toBeGreaterThanOrEqual(44 - 0.5);
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

      // L4 twin-tray teach, visual-match cards >= 56px, and R5 ten-frame builder on Landscape
      await page.goto(L4_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);
      await assertHeaderTextNonOverlap(page, false);
      await page.getByRole('button', { name: 'Show Next' }).click();
      await assertPromptBarLayoutClean(page);
      await assertStudyFrameContentContained(page);
      await page.getByRole('button', { name: 'Start Practice' }).click();

      const cards = page.locator('.match-card-btn');
      expect((await requireBox(cards.nth(0))).height).toBeGreaterThanOrEqual(56 - 0.5);
      expect((await requireBox(cards.nth(1))).height).toBeGreaterThanOrEqual(56 - 0.5);

      await page.locator('.match-card-btn[data-choice-id="match"]').click();
      await waitForFeedbackSettled(page, true);
      await assertFeedbackLayoutClean(page, true);
      await assertStudyFrameContentContained(page);
      await page.getByRole('button', { name: 'Next' }).click();

      await page.locator('.match-card-btn[data-choice-id="match"]').click();
      await waitForFeedbackSettled(page, true);
      await page.getByRole('button', { name: 'Next' }).click();

      await assertFiveFrameUnlockedWellTargets(page);
      await page.locator('.study-frame [data-well-index="3"]').click();
      await page.getByRole('button', { name: 'Check' }).click();
      await waitForFeedbackSettled(page, true);
      await page.getByRole('button', { name: 'Next' }).click();

      await page.locator('.study-frame [data-well-index="2"]').click();
      await page.locator('.study-frame [data-well-index="3"]').click();
      await page.locator('.study-frame [data-well-index="4"]').click();
      await page.getByRole('button', { name: 'Check' }).click();
      await waitForFeedbackSettled(page, true);
      await page.getByRole('button', { name: 'Next' }).click();

      await assertTenFrameBuilderNonClipping(page);
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);
    }

    monitor.assertClean();
  });

  test('honors prefers-reduced-motion: reduce with zero-CLS and static idle well cues', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const monitor = attachRuntimeMonitor(page);

    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });

    for (const viewport of [
      { width: 1440, height: 900, mobile: false },
      { width: 390, height: 844, mobile: true },
    ]) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(L1_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);

      // Under reduced motion, teach opens directly on Step 2 with Steady view active.
      await expect(page.getByRole('button', { name: 'Start Practice' })).toBeVisible();
      if (viewport.mobile) {
        await expect(page.locator('.mobile-mode-btn')).toHaveAttribute('aria-pressed', 'true');
      } else {
        await expect(page.getByRole('radio', { name: 'Steady' })).toHaveAttribute(
          'aria-checked',
          'true',
        );
      }

      const frameBefore = await requireBox(page.locator('.study-frame'));
      await page.getByRole('button', { name: 'Start Practice' }).click();
      await expect(page.getByText('How many counters do you see?')).toBeVisible();
      const frameAsk = await requireBox(page.locator('.study-frame'));
      expect(Math.abs(frameAsk.y - frameBefore.y)).toBeLessThanOrEqual(0.5);

      for (const ans of [2, 3, 4, 4, 5, 6, 7, 8, 4]) {
        await answerKeypadAndNext(page, ans);
      }
      await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);
    }

    // L2 R3 reduced-motion static idle ring (no pulsing halo animation)
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await page.goto(L2_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await answerKeypadAndNext(page, 5);
    await answerKeypadAndNext(page, 5);

    await expect(page.locator('.study-frame .ten-frame-svg')).toHaveAttribute(
      'data-reduced-motion',
      'true',
    );
    await expect(page.locator('.study-frame .well-idle-halo')).toHaveCount(0);
    await expect(page.locator('.study-frame .well-hit.is-idle-nudge')).toHaveCount(2, {
      timeout: 5500,
    });
    const staticRingStyle = await page.evaluate(() => {
      const ring = document.querySelector(
        '.study-frame .well-hit.is-idle-nudge .well-idle-static-ring',
      );
      if (!ring) return null;
      const cs = getComputedStyle(ring);
      return { opacity: cs.opacity, animationName: cs.animationName };
    });
    expect(staticRingStyle).toEqual({ opacity: '1', animationName: 'none' });
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // L4 reduced-motion twin-tray teach Step 2 + instant visual-match feedback
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await expect(page.locator('.twin-stage[data-reduced-motion="true"]')).toBeVisible();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect(page.locator('.match-answer-zone[data-reduced-motion="true"]')).toBeVisible();
    await page.locator('.match-card-btn[data-choice-id="match"]').click();
    await waitForFeedbackSettled(page);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    monitor.assertClean();
  });

  test('proves COPPA and privacy invariants on all 4 Subitizing practice routes', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const monitor = attachRuntimeMonitor(page);

    await page.setViewportSize({ width: 1440, height: 900 });

    for (const lesson of SUBITIZING_LESSONS) {
      await page.goto(lesson.practicePath);
      await waitForStableRender(page);
      await assertZeroCookiesAndPassiveStorage(page);

      // Advance through teach and one interaction to confirm zero passive writes or analytics beacons.
      await page.getByRole('button', { name: 'Show Next' }).click();
      await page.getByRole('button', { name: 'Start Practice' }).click();
      if ((await page.getByRole('radio', { name: 'Steady' }).count()) > 0) {
        await setDisplayMode(page, 'steady', false);
      }
      await assertZeroCookiesAndPassiveStorage(page);
    }

    // Complete Lesson 4 as a guest and confirm GuestSaveStrip stays strictly opt-in (zero passive localStorage).
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await setDisplayMode(page, 'steady', false);
    await page.getByRole('button', { name: 'Start Practice' }).click();

    await page.locator('.match-card-btn[data-choice-id="match"]').click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('.match-card-btn[data-choice-id="match"]').click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('.study-frame [data-well-index="2"]').click();
    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.locator('.study-frame [data-well-index="4"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('.study-frame [data-well-index="5"]').click();
    await page.locator('.study-frame [data-well-index="6"]').click();
    await page.locator('.study-frame [data-well-index="7"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page);
    await page.getByRole('button', { name: 'Next' }).click();

    await answerKeypadAndNext(page, 6);
    await answerKeypadAndNext(page, 7);
    await answerKeypadAndNext(page, 5);

    await expect(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Save on this device' })).toBeVisible();
    await assertZeroCookiesAndPassiveStorage(page);

    monitor.assertClean();
  });

  test('proves non-spoiling Attempt-1 Try Again and Attempt-2 solve/reveal across Flash, Steady, constructive, and visual-match rounds with zero CLS', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const monitor = attachRuntimeMonitor(page);

    // Desktop Light: Flash keypad Attempt-1 miss stays veiled -> Enter retries cleanly -> Attempt-2 solve.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(L1_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);

    const l1FrameBefore = await requireBox(page.locator('.study-frame'));
    await page.getByRole('button', { name: 'Show Next' }).click();
    await page.getByRole('button', { name: 'Start Practice' }).click();

    const key1 = await waitForKeypadReady(page, 1);
    await key1.click();
    await waitForFeedbackSettled(page, false, 'Try Again');
    await assertFeedbackLayoutClean(page, false, 'Try Again');
    await expect(page.getByRole('status').getByText('Not quite yet.')).toBeVisible();
    await expect(
      page.getByRole('status').getByText('Take another quick look and try again.'),
    ).toBeVisible();
    await expect(page.locator('.dot-canvas-svg')).toHaveCount(0);
    await expect(page.locator('.veil-layer')).not.toHaveClass(/veil-layer--open/);
    await expect(page.locator('.key-tile--reveal')).toHaveCount(0);
    await expect(page.locator('.part-bracket')).toHaveCount(0);

    const l1FrameRetry = await requireBox(page.locator('.study-frame'));
    expect(Math.abs(l1FrameRetry.y - l1FrameBefore.y)).toBeLessThanOrEqual(0.5);

    // Pressing Enter while focused on Try Again retries cleanly once without double-triggering.
    const tryAgainBtn = page.getByRole('button', { name: 'Try Again' });
    await tryAgainBtn.focus();
    await page.keyboard.press('Enter');
    const key2 = await waitForKeypadReady(page, 2);
    await expect(page.getByText('1 of 9')).toBeVisible();
    await key2.click();
    await waitForFeedbackSettled(page, false, 'Next');
    await expect(page.getByRole('status').getByText('Yes, 2!')).toBeVisible();
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);
    await assertZeroCookiesAndPassiveStorage(page);

    // Desktop Light: L3 R3 (emptyWellOutline: true) hides outlines on Attempt-1 retry, reveals 2 outlines on Attempt-2 miss.
    await page.goto(L3_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await setDisplayMode(page, 'steady', false);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await answerKeypadAndNext(page, 6);
    await answerKeypadAndNext(page, 7);

    const l3Wrong = await waitForKeypadReady(page, 6);
    await l3Wrong.click();
    await waitForFeedbackSettled(page, false, 'Try Again');
    await assertFeedbackLayoutClean(page, false, 'Try Again');
    await expect(page.getByRole('status').getByText('Not quite yet.')).toBeVisible();
    await expect(
      page.getByRole('status').getByText('Look closely at the parts and try again.'),
    ).toBeVisible();
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(0);
    await expect(page.locator('.study-frame .part-bracket')).toHaveCount(0);
    await expect(page.locator('.key-tile--reveal')).toHaveCount(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    const l3Wrong2 = await waitForKeypadReady(page, 6);
    await l3Wrong2.click();
    await waitForFeedbackSettled(page, false, 'Next');
    await expect(page.getByRole('status').getByText('There were 8.')).toBeVisible();
    await expect(page.locator('.study-frame .well-empty-outline')).toHaveCount(2);
    await expect(page.locator('.study-frame .part-bracket')).toHaveCount(2);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Desktop Light: Constructive fill-to-target (L2 R3) preserves blue counter across Try Again -> Attempt-2 solve.
    await page.goto(L2_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await setDisplayMode(page, 'steady', false);
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await answerKeypadAndNext(page, 5);
    await answerKeypadAndNext(page, 5);

    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page, false, 'Try Again');
    await assertFeedbackLayoutClean(page, false, 'Try Again');
    await expect(page.getByRole('status').getByText('Not quite yet.')).toBeVisible();
    await expect(
      page
        .getByRole('status')
        .getByText('That is too few blue counters. Add more and check again.'),
    ).toBeVisible();
    await expect(page.locator('.study-frame .part-bracket')).toHaveCount(0);
    await expect(page.locator('.study-frame [fill*="grad-b"]')).toHaveCount(1);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect(page.getByText('1 blue counter added')).toBeVisible();
    await expect(page.locator('.study-frame [data-well-index="3"]')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.locator('.study-frame [data-well-index="4"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page, false, 'Next');
    await expect(page.getByRole('status').getByText('Yes, 2!')).toBeVisible();
    await expect(page.locator('.study-frame .part-bracket')).toHaveCount(2);
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Desktop Light: 2-choice visual-match (L4 R1) skips Try Again; build-other-way (L4 R3) retries non-spoiling.
    await page.goto(L4_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);
    await page.getByRole('button', { name: 'Show Next' }).click();
    await page.getByRole('button', { name: 'Start Practice' }).click();

    await page.locator('.match-card-btn[data-choice-id="distractor"]').click();
    await waitForFeedbackSettled(page, false, 'Next');
    await expect(page.getByRole('button', { name: 'Try Again' })).toHaveCount(0);
    await expect(page.getByRole('status').getByText('That tray made 4.')).toBeVisible();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    await page.locator('.match-card-btn[data-choice-id="match"]').click();
    await waitForFeedbackSettled(page, false, 'Next');
    await page.getByRole('button', { name: 'Next' }).click();

    // L4 R3 build-other-way (need 1 blue, place 2 -> Attempt-1 retry keeps build layout, unlit =, no spoiler).
    await page.locator('.study-frame [data-well-index="3"]').click();
    await page.locator('.study-frame [data-well-index="4"]').click();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page, false, 'Try Again');
    await assertFeedbackLayoutClean(page, false, 'Try Again');
    await expect(page.getByRole('status').getByText('Not quite yet.')).toBeVisible();
    await expect(
      page
        .getByRole('status')
        .getByText('That is too many blue counters. Remove some and check again.'),
    ).toBeVisible();
    await expect(page.locator('.build-other-stage')).toBeVisible();
    await expect(page.locator('.twin-total-pill')).toHaveCount(0);
    await expect(page.locator('[data-equals-lit="false"]')).toBeVisible();
    await expect(page.locator('.study-frame .part-bracket')).toHaveCount(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.locator('.study-frame [data-well-index="4"]').click();
    await expect(page.locator('[data-equals-lit="true"]')).toBeVisible();
    await page.getByRole('button', { name: 'Check' }).click();
    await waitForFeedbackSettled(page, false, 'Next');
    await expect(page.getByRole('status').getByText('Yes, 4!')).toBeVisible();
    expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);

    // Mobile Portrait Dark & Mobile Landscape Light: Attempt-1 Try Again keeps zero CLS and zero overflow.
    for (const vp of [
      { width: 390, height: 844, scheme: 'dark' as const, isLandscape: false },
      { width: 844, height: 390, scheme: 'light' as const, isLandscape: true },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.emulateMedia({ colorScheme: vp.scheme });
      await page.goto(L1_PRACTICE_PATH);
      await waitForStableRender(page);
      await installClsObserver(page);

      await page.getByRole('button', { name: 'Show Next' }).click();
      await page.getByRole('button', { name: 'Start Practice' }).click();
      const wrongKey = await waitForKeypadReady(page, 1);
      await wrongKey.click();
      await waitForFeedbackSettled(page, vp.isLandscape, 'Try Again');
      await assertFeedbackLayoutClean(page, vp.isLandscape, 'Try Again');
      await expect(page.locator('.dot-canvas-svg')).toHaveCount(0);
      await page.getByRole('button', { name: 'Try Again' }).click();
      const rightKey = await waitForKeypadReady(page, 2);
      await rightKey.click();
      await waitForFeedbackSettled(page, vp.isLandscape, 'Next');
      await assertNoHorizontalOverflow(page);
      expect(await readCls(page)).toBeLessThan(CLS_TOLERANCE);
      await assertZeroCookiesAndPassiveStorage(page);
    }

    monitor.assertClean();
  });
});
