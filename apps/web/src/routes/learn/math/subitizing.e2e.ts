import { expect, test, type Locator, type Page } from '@playwright/test';

const SUBITIZING_COURSE_PATH = '/learn/math/subitizing';
const SUBITIZING_LESSON_PATH = '/learn/math/subitizing/flash-and-five-frames';
const SUBITIZING_PRACTICE_PATH = '/learn/math/subitizing/flash-and-five-frames/practice';

interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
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
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  });
}

async function waitForFeedbackSheetSettled(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  await page.waitForFunction(() => {
    const sheet = document.querySelector('.fb-sheet');
    if (!sheet) return false;
    const transform = getComputedStyle(sheet).transform;
    return transform === 'none' || transform === 'matrix(1, 0, 0, 1, 0, 0)';
  });
}

test.describe('Mathematics 4-level Subitizing E2E & responsive layout contracts', () => {
  test('renders distraction-free guest lesson and preserves /learn shell chrome', async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/learn');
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

    await page.getByRole('link', { name: 'Start Lesson' }).first().click();
    await page.waitForURL(new RegExp(`${SUBITIZING_PRACTICE_PATH}(\\?from=learn)?$`));
    await waitForStableRender(page);

    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toHaveCount(0);
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toHaveCount(0);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-surface', 'study');

    await expect(
      page.getByRole('link', { name: 'Lesson curriculum note is in review on GitHub' }),
    ).toHaveCount(0);
    await expect(page.getByText('In Review', { exact: true })).toHaveCount(0);

    await expect(page.getByText('Subitizing', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Stage 1 | Lesson 1')).toBeVisible();
    await expect(page.getByText('1 of 8')).toBeVisible();
    await expect(page.getByText('Ready to see how many?')).toBeVisible();

    await page.getByRole('radio', { name: 'Steady' }).click();
    await expect(page.getByText('How many dots did you see?')).toBeVisible();

    await page.getByRole('button', { name: 'Choose 2' }).click();
    await expect(page.getByRole('status').getByText('Yes, 2!')).toBeVisible();

    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('2 of 8')).toBeVisible();

    await page.goto(SUBITIZING_COURSE_PATH);
    await waitForStableRender(page);
    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Subitizing', level: 1 })).toBeVisible();
    await expect(page.getByText('Units & lessons')).toBeVisible();

    await page.goto(SUBITIZING_LESSON_PATH);
    await waitForStableRender(page);
    await expect(page.getByRole('navigation', { name: 'Main Navigation' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Site footer' })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Flash & Five-Frames (1 to 8)', level: 1 }),
    ).toBeVisible();
    await expect(page.getByText('What happens in the 8 rounds')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });

  test('switches Light and Dark themes with flat matte keycap surfaces', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto(SUBITIZING_PRACTICE_PATH);
    await waitForStableRender(page);

    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    const lightStyles = await page.evaluate(() => {
      const lesson = document.querySelector('.subitizing-lesson');
      const showBtn = document.querySelector('.show-dots-cta');
      const keyTile = document.querySelector('.key-tile');
      return {
        bg: lesson ? getComputedStyle(lesson).backgroundColor : '',
        showBtnBgImage: showBtn ? getComputedStyle(showBtn).backgroundImage : '',
        keyTileBgImage: keyTile ? getComputedStyle(keyTile).backgroundImage : '',
      };
    });
    expect(lightStyles.bg).toBe('rgb(255, 255, 255)');
    expect(lightStyles.showBtnBgImage).toBe('none');
    expect(lightStyles.keyTileBgImage).toBe('none');

    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const darkStyles = await page.evaluate(() => {
      const lesson = document.querySelector('.subitizing-lesson');
      const showBtn = document.querySelector('.show-dots-cta');
      const keyTile = document.querySelector('.key-tile');
      return {
        bg: lesson ? getComputedStyle(lesson).backgroundColor : '',
        showBtnBgImage: showBtn ? getComputedStyle(showBtn).backgroundImage : '',
        keyTileBgImage: keyTile ? getComputedStyle(keyTile).backgroundImage : '',
      };
    });
    expect(darkStyles.bg).toBe('rgb(15, 17, 21)');
    expect(darkStyles.showBtnBgImage).toBe('none');
    expect(darkStyles.keyTileBgImage).toBe('none');
  });

  test('keeps non-overlapping bounds, zero overflow, and zero CLS on Desktop', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(SUBITIZING_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);

    const frameBefore = await requireBox(page.locator('.study-frame'));
    const headerBox = await requireBox(page.locator('.lesson-header'));
    const promptBox = await requireBox(page.locator('.prompt-bar'));
    const keypadBox = await requireBox(page.locator('.keypad-grid'));

    expect(boxesOverlap(headerBox, promptBox)).toBe(false);
    expect(boxesOverlap(promptBox, frameBefore)).toBe(false);
    expect(boxesOverlap(frameBefore, keypadBox)).toBe(false);

    await page.getByRole('radio', { name: 'Steady' }).click();
    await page.getByRole('button', { name: 'Choose 2' }).click();
    await waitForFeedbackSheetSettled(page);

    const sheetBox = await requireBox(page.locator('.fb-sheet'));
    const frameAfter = await requireBox(page.locator('.study-frame'));

    expect(boxesOverlap(keypadBox, sheetBox)).toBe(false);
    expect(Math.abs(frameAfter.y - frameBefore.y)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(frameAfter.height - frameBefore.height)).toBeLessThanOrEqual(0.5);
    await expect(page.locator('.landscape-feedback')).toBeHidden();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await readCls(page)).toBe(0);
  });

  test('keeps non-overlapping bounds, zero overflow, and zero CLS on Mobile Portrait', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(SUBITIZING_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);

    const mobileModeBtn = page.getByRole('button', { name: 'Quick flash' });
    await expect(mobileModeBtn).toBeVisible();

    const frameBefore = await requireBox(page.locator('.study-frame'));
    const headerBox = await requireBox(page.locator('.lesson-header'));
    const keypadBox = await requireBox(page.locator('.keypad-grid'));

    expect(boxesOverlap(headerBox, frameBefore)).toBe(false);
    expect(boxesOverlap(frameBefore, keypadBox)).toBe(false);

    await mobileModeBtn.click();
    await page.getByRole('button', { name: 'Choose 2' }).click();
    await waitForFeedbackSheetSettled(page);

    const sheetBox = await requireBox(page.locator('.fb-sheet'));
    const frameAfter = await requireBox(page.locator('.study-frame'));

    expect(boxesOverlap(keypadBox, sheetBox)).toBe(false);
    expect(Math.abs(frameAfter.y - frameBefore.y)).toBeLessThanOrEqual(0.5);
    expect(sheetBox.y + sheetBox.height).toBeLessThanOrEqual(844 + 1);
    await expect(page.locator('.landscape-feedback')).toBeHidden();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await readCls(page)).toBe(0);
  });

  test('uses 2-column inline feedback with zero overflow and zero CLS in Landscape', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 });
    await page.goto(SUBITIZING_PRACTICE_PATH);
    await waitForStableRender(page);
    await installClsObserver(page);

    await expect(page.locator('.reserved-footer-dock')).toBeHidden();

    const frameBefore = await requireBox(page.locator('.study-frame'));
    const keypadBox = await requireBox(page.locator('.keypad-grid'));

    expect(boxesOverlap(frameBefore, keypadBox)).toBe(false);
    expect(frameBefore.x + frameBefore.width).toBeLessThanOrEqual(keypadBox.x + 1);

    await page.getByRole('radio', { name: 'Steady' }).click();
    await page.getByRole('button', { name: 'Choose 2' }).click();

    const inlineCardBox = await requireBox(page.locator('.fb-card-inline'));
    const frameAfter = await requireBox(page.locator('.study-frame'));

    expect(boxesOverlap(frameAfter, inlineCardBox)).toBe(false);
    expect(frameAfter.x + frameAfter.width).toBeLessThanOrEqual(inlineCardBox.x + 1);
    expect(inlineCardBox.y + inlineCardBox.height).toBeLessThanOrEqual(390 + 1);
    expect(Math.abs(frameAfter.y - frameBefore.y)).toBeLessThanOrEqual(0.5);
    await expect(page.locator('.reserved-footer-dock')).toBeHidden();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    expect(await readCls(page)).toBe(0);
  });
});
