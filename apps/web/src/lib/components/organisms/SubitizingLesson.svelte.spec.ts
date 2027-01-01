import { page, userEvent } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import {
  SUBITIZING_DEFAULT_SPEC,
  type SubitizingLessonSpec,
  type SubitizingRoundSpec,
} from '#lib/domain/exercises/subitizing/index.ts';
import SubitizingLesson from '#lib/components/organisms/SubitizingLesson.svelte';

function makeFastSpec(
  rounds: readonly SubitizingRoundSpec[],
  options: { readonly maxRemediationRounds?: number; readonly includeTeach?: boolean } = {},
): SubitizingLessonSpec {
  const { maxRemediationRounds = 0, includeTeach = true } = options;
  return {
    ...SUBITIZING_DEFAULT_SPEC,
    teach: includeTeach ? SUBITIZING_DEFAULT_SPEC.teach : undefined,
    maxRemediationRounds,
    timing: {
      warmupMs: 250,
      standardMs: 250,
      briskMs: 250,
      minFlashMs: 250,
      maxFlashMs: 1500,
    },
    rounds,
  };
}

const TWO_ROUND_SPEC = makeFastSpec([
  {
    id: 'r1-scatter-2',
    layout: 'irregular-scatter',
    targetCount: 2,
    maxKeys: 5,
    shape: 'cushion',
    flashMs: 250,
    band: 'perceptual',
  },
  {
    id: 'r2-five-frame-3-2',
    layout: 'five-frame',
    targetCount: 5,
    parts: [3, 2],
    maxKeys: 5,
    shape: 'cushion',
    flashMs: 250,
    band: 'conceptual',
  },
]);

const NO_TEACH_SPEC = makeFastSpec(TWO_ROUND_SPEC.rounds, { includeTeach: false });

describe('SubitizingLesson organism', () => {
  it('runs the two-step Teach intro, auto-flashes Round 1, grades a correct tap, and auto-flashes via Next', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: TWO_ROUND_SPEC, initialSeed: 42, isGuest: true });

    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    expect(document.querySelector('[data-example-pill="true"]')?.textContent?.trim()).toBe(
      'Example',
    );
    await expect.element(page.getByText('First, 3 green counters.')).toBeVisible();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Skip Example' })).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Step Back' })).not.toBeInTheDocument();
    await expect.element(page.getByText('1 of 2')).toBeVisible();
    await expect.element(page.getByText('In Review')).not.toBeInTheDocument();

    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect
      .element(page.getByText('Spot small groups at a glance. Look: 3 and 2 make 5.'))
      .toBeVisible();
    await expect.element(page.getByText('Step 2 of 2')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Step Back' })).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: 'Skip Example' }))
      .not.toBeInTheDocument();

    await page.getByRole('button', { name: 'Step Back' }).click();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await expect.element(page.getByText('First, 3 green counters.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Skip Example' })).toBeVisible();

    await page.getByRole('button', { name: 'Show Next' }).click();
    await page.getByRole('button', { name: 'Start Practice' }).click();

    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    const seeExampleBtn = page.getByRole('button', { name: 'See Example' });
    await expect.element(seeExampleBtn).toBeVisible();
    expect((await seeExampleBtn.element()).querySelector('svg')).not.toBeNull();
    await expect.element(page.getByRole('button', { name: 'Peek Again' })).toBeVisible();

    const keyTwo = page.getByRole('button', { name: 'Choose 2' });
    await expect.element(keyTwo).toBeEnabled();
    await keyTwo.click();

    const status = page.getByRole('status');
    await expect.element(status).toBeVisible();
    await expect.element(status.getByText('Yes, 2!')).toBeVisible();
    await expect.element(page.getByText('Here is the group')).toBeVisible();
    await expect.element(keyTwo).toBeDisabled();

    await page.getByRole('button', { name: 'Next' }).click();

    await expect.element(page.getByText('2 of 2')).toBeVisible();
    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: 'Show Counters' }))
      .not.toBeInTheDocument();
  });

  it('keeps the Show Counters entry veil when a lesson spec omits Teach', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: NO_TEACH_SPEC, initialSeed: 42, isGuest: true });

    await expect.element(page.getByText('Ready to see how many?')).toBeVisible();
    const keyTwo = page.getByRole('button', { name: 'Choose 2' });
    await expect.element(keyTwo).toBeDisabled();

    await page.getByRole('button', { name: 'Show Counters' }).click();

    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
    await expect.element(keyTwo).toBeEnabled();
  });

  it('toggles Steady view, retries on Attempt 1 without spoiling, and reveals part misconception on Attempt 2 miss', async () => {
    await page.viewport(1280, 800);
    const frameFirstSpec = makeFastSpec([TWO_ROUND_SPEC.rounds[1], TWO_ROUND_SPEC.rounds[0]]);
    render(SubitizingLesson, { spec: frameFirstSpec, initialSeed: 19, isGuest: true });

    const steadyRadio = page.getByRole('radio', { name: 'Steady' });
    await steadyRadio.click();
    await expect.element(steadyRadio).toHaveAttribute('aria-checked', 'true');

    await page.getByRole('button', { name: 'Start Practice' }).click();

    await expect.element(page.getByText('How many counters do you see?')).toBeVisible();
    await expect
      .element(page.getByRole('button', { name: 'Show Counters' }))
      .not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Peek Again' })).not.toBeInTheDocument();

    const keyThree = page.getByRole('button', { name: 'Choose 3' });
    await expect.element(keyThree).toBeEnabled();
    await keyThree.click();

    const status = page.getByRole('status');
    await expect.element(status.getByText('Not quite yet.')).toBeVisible();
    await expect
      .element(status.getByText('Look closely at the parts and try again.'))
      .toBeVisible();
    await expect.element(status.getByText('There were 5.')).not.toBeInTheDocument();
    expect(document.querySelectorAll('.part-bracket')).toHaveLength(0);
    expect(document.querySelectorAll('.key-tile--reveal')).toHaveLength(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect.element(keyThree).toBeEnabled();
    await keyThree.click();

    await expect.element(status.getByText('There were 5.')).toBeVisible();
    await expect
      .element(status.getByText('You counted one color. Together, 3 and 2 make 5.'))
      .toBeVisible();
    expect(document.querySelectorAll('.part-bracket')).toHaveLength(2);
    expect(document.querySelectorAll('.key-tile--reveal')).toHaveLength(1);
  });

  it('veils Flash counters on Attempt-1 Try Again, supports Enter without double-triggering, and solves on Attempt 2', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: TWO_ROUND_SPEC, initialSeed: 42, isGuest: true });

    await page.getByRole('button', { name: 'Show Next' }).click();
    await page.getByRole('button', { name: 'Start Practice' }).click();

    const keyOne = page.getByRole('button', { name: 'Choose 1' });
    const keyTwo = page.getByRole('button', { name: 'Choose 2' });
    await expect.element(keyOne).toBeEnabled();
    await keyOne.click();

    const status = page.getByRole('status');
    await expect.element(status.getByText('Not quite yet.')).toBeVisible();
    await expect.element(status.getByText('Take another quick look and try again.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
    expect(document.querySelectorAll('.dot-canvas-svg')).toHaveLength(0);
    expect(document.querySelectorAll('.key-tile--reveal')).toHaveLength(0);

    await userEvent.keyboard('{Enter}');
    await expect.element(keyTwo).toBeEnabled();
    await expect.element(page.getByText('1 of 2')).toBeVisible();

    await keyTwo.click();
    await expect.element(status.getByText('Yes, 2!')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Next' })).toBeVisible();
  });

  it('preserves placed blue counters across constructive Attempt-1 Try Again and solves on Attempt 2', async () => {
    await page.viewport(1280, 800);
    const fillOnlySpec = makeFastSpec(
      [
        {
          id: 'r1-fill-5-from-3',
          layout: 'five-frame',
          taskMode: 'fill-to-target',
          wholeCount: 5,
          givenPart: 3,
          targetCount: 2,
          parts: [3, 2],
          maxKeys: 5,
          shape: 'cushion',
          flashMs: 0,
          band: 'conceptual',
          prompt: 'How many more to fill 5?',
          correctFeedback: '3 and 2 fill all 5 spots.',
          missTitle: 'You needed 2 more.',
          missFeedback: '3 are already in the tray. 2 more fill all 5 spots.',
        },
      ],
      { includeTeach: false },
    );
    render(SubitizingLesson, { spec: fillOnlySpec, initialSeed: 12, isGuest: true });

    const well3 = document.querySelector('[data-well-index="3"]') as HTMLElement | null;
    expect(well3).not.toBeNull();
    well3?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(page.getByText('1 blue counter added')).toBeVisible();

    await page.getByRole('button', { name: 'Check' }).click();

    const status = page.getByRole('status');
    await expect.element(status.getByText('Not quite yet.')).toBeVisible();
    await expect
      .element(status.getByText('That is too few blue counters. Add more and check again.'))
      .toBeVisible();
    expect(document.querySelectorAll('.part-bracket')).toHaveLength(0);

    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect.element(page.getByText('1 blue counter added')).toBeVisible();

    const well4 = document.querySelector('[data-well-index="4"]') as HTMLElement | null;
    expect(well4).not.toBeNull();
    well4?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(page.getByText('2 blue counters added')).toBeVisible();

    await page.getByRole('button', { name: 'Check' }).click();
    await expect.element(status.getByText('Yes, 2!')).toBeVisible();
    await expect.element(status.getByText('3 and 2 fill all 5 spots.')).toBeVisible();
    await expect.element(page.getByText('2 blue counters complete the frame')).toBeVisible();
    expect(document.querySelectorAll('.part-bracket')).toHaveLength(2);
  });

  it('shows Back to Practice and non-colliding example on mid-round See Example', async () => {
    await page.viewport(1280, 800);
    const fiveFirstSpec = makeFastSpec([TWO_ROUND_SPEC.rounds[1]!]);
    render(SubitizingLesson, { spec: fiveFirstSpec, initialSeed: 42, isGuest: true });

    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect.element(page.getByRole('button', { name: 'Start Practice' })).toBeVisible();
    await page.getByRole('button', { name: 'Start Practice' }).click();

    const seeExampleBtn = page.getByRole('button', { name: 'See Example' });
    await expect.element(seeExampleBtn).toBeVisible();
    expect((await seeExampleBtn.element()).querySelector('svg')).not.toBeNull();
    await seeExampleBtn.click();

    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await expect.element(page.getByText('First, 3 green counters.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Back to Practice' })).toBeVisible();
    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect.element(page.getByText('Step 2 of 2')).toBeVisible();
    await expect.element(page.getByText("3 and 1 leave 1 open spot. That's 4!")).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Step Back' })).toBeVisible();
    const primaryBackBtn = document.querySelector('.teach-primary-btn') as HTMLElement | null;
    const topBackBtn = document.querySelector('.unified-prompt-action-btn') as HTMLElement | null;
    expect(primaryBackBtn?.textContent?.trim()).toBe('Back to Practice');
    expect(topBackBtn?.textContent?.trim()).toBe('Back to Practice');
    await expect
      .element(page.getByRole('button', { name: 'Start Practice' }))
      .not.toBeInTheDocument();
  });

  it('supports Skip Example, Escape exit, and mid-round See Example preserving placed constructive counters and >=44px targets', async () => {
    const fillWithTeachSpec = makeFastSpec([
      {
        id: 'r1-fill-5-from-3',
        layout: 'five-frame',
        taskMode: 'fill-to-target',
        wholeCount: 5,
        givenPart: 3,
        targetCount: 2,
        parts: [3, 2],
        maxKeys: 5,
        shape: 'cushion',
        flashMs: 0,
        band: 'conceptual',
        prompt: 'How many more to fill 5?',
        correctFeedback: '3 and 2 fill all 5 spots.',
        missTitle: 'You needed 2 more.',
        missFeedback: '3 are already in the tray. 2 more fill all 5 spots.',
      },
    ]);

    // 1. Escape on initial teach skips straight to active practice.
    await page.viewport(1280, 800);
    const firstView = await render(SubitizingLesson, {
      spec: fillWithTeachSpec,
      initialSeed: 12,
      isGuest: true,
    });

    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    const skipBtn = page.getByRole('button', { name: 'Skip Example' });
    await expect.element(skipBtn).toBeVisible();
    const skipRect = (await skipBtn.element()).getBoundingClientRect();
    expect(skipRect.height).toBeGreaterThanOrEqual(44 - 0.5);
    expect(skipRect.width).toBeGreaterThanOrEqual(44 - 0.5);

    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByText('How many more to fill 5?')).toBeVisible();

    // Place 1 blue counter, open See Example, verify BookOpen icon, step through, and return via Back to Practice.
    const well3 = document.querySelector('[data-well-index="3"]') as HTMLElement | null;
    expect(well3).not.toBeNull();
    well3?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await expect.element(page.getByText('1 blue counter added')).toBeVisible();

    const seeExampleBtn = page.getByRole('button', { name: 'See Example' });
    await expect.element(seeExampleBtn).toBeVisible();
    const seeExampleEl = await seeExampleBtn.element();
    expect(seeExampleEl.querySelector('svg')).not.toBeNull();
    expect(seeExampleEl.getBoundingClientRect().height).toBeGreaterThanOrEqual(44 - 0.5);
    await seeExampleBtn.click();

    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    const backTopBtn = page.getByRole('button', { name: 'Back to Practice' });
    await expect.element(backTopBtn).toBeVisible();
    expect((await backTopBtn.element()).getBoundingClientRect().height).toBeGreaterThanOrEqual(
      44 - 0.5,
    );

    await page.getByRole('button', { name: 'Show Next' }).click();
    const stepBackBtn = page.getByRole('button', { name: 'Step Back' });
    await expect.element(stepBackBtn).toBeVisible();
    expect((await stepBackBtn.element()).getBoundingClientRect().height).toBeGreaterThanOrEqual(
      44 - 0.5,
    );
    const stepLabel = document.querySelector('.teach-step-label') as HTMLElement | null;
    expect(stepLabel).not.toBeNull();
    expect(Number.parseFloat(getComputedStyle(stepLabel!).fontSize)).toBeGreaterThanOrEqual(14);

    await stepBackBtn.click();
    await expect.element(page.getByText('Step 1 of 2')).toBeVisible();
    await backTopBtn.click();

    // Placed counter is strictly preserved after returning from mid-round See Example.
    await expect.element(page.getByText('1 blue counter added')).toBeVisible();
    expect(document.querySelector('[data-well-index="3"]')?.getAttribute('aria-pressed')).toBe(
      'true',
    );
    await expect.element(page.getByRole('button', { name: 'Check' })).toBeEnabled();

    // Escape during mid-round See Example also returns cleanly with placed counter intact.
    await seeExampleBtn.click();
    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByText('1 blue counter added')).toBeVisible();

    await firstView.unmount();

    // 2. Skip Example button click works cleanly and preserves zero vertical frame shift and zero prompt overlap across Desktop, Mobile Portrait, and Mobile Landscape (including longest 60-char Example caption).
    const longCaptionSpec: SubitizingLessonSpec = {
      ...TWO_ROUND_SPEC,
      teach: {
        ...TWO_ROUND_SPEC.teach!,
        caption: 'Different parts, same total: 2 and 2 is 4, and 3 and 1 is 4.',
      },
    };
    for (const vp of [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
      { width: 844, height: 390 },
    ]) {
      await page.viewport(vp.width, vp.height);
      const view = await render(SubitizingLesson, {
        spec: longCaptionSpec,
        initialSeed: 42,
        isGuest: true,
      });

      const frameBefore = document.querySelector('.study-frame')!.getBoundingClientRect();
      const headerRect = document.querySelector('.lesson-header')!.getBoundingClientRect();
      const headingBefore = document
        .querySelector('.unified-prompt-heading')!
        .getBoundingClientRect();
      expect(headingBefore.top).toBeGreaterThanOrEqual(headerRect.bottom - 1);
      expect(headingBefore.bottom).toBeLessThanOrEqual(frameBefore.top + 1);

      await page.getByRole('button', { name: 'Show Next' }).click();
      const frameStep2 = document.querySelector('.study-frame')!.getBoundingClientRect();
      expect(Math.abs(frameStep2.top - frameBefore.top)).toBeLessThanOrEqual(0.5);
      const headingStep2 = document
        .querySelector('.unified-prompt-heading')!
        .getBoundingClientRect();
      expect(headingStep2.top).toBeGreaterThanOrEqual(headerRect.bottom - 1);
      expect(headingStep2.bottom).toBeLessThanOrEqual(frameStep2.top + 1);

      const backBtnRect = (
        await page.getByRole('button', { name: 'Step Back' }).element()
      ).getBoundingClientRect();
      expect(backBtnRect.height).toBeGreaterThanOrEqual(44 - 0.5);
      await page.getByRole('button', { name: 'Step Back' }).click();

      await page.getByRole('button', { name: 'Skip Example' }).click();
      await expect.element(page.getByText('How many counters did you see?')).toBeVisible();
      const frameAsk = document.querySelector('.study-frame')!.getBoundingClientRect();
      expect(Math.abs(frameAsk.top - frameBefore.top)).toBeLessThanOrEqual(0.5);

      const headingAsk = document.querySelector('.unified-prompt-heading')!.getBoundingClientRect();
      expect(headingAsk.top).toBeGreaterThanOrEqual(headerRect.bottom - 1);
      expect(headingAsk.bottom).toBeLessThanOrEqual(frameAsk.top + 1);

      const seeBtnRect = (
        await page.getByRole('button', { name: 'See Example' }).element()
      ).getBoundingClientRect();
      const peekBtnRect = (
        await page.getByRole('button', { name: 'Peek Again' }).element()
      ).getBoundingClientRect();
      expect(seeBtnRect.height).toBeGreaterThanOrEqual(44 - 0.5);
      expect(peekBtnRect.height).toBeGreaterThanOrEqual(44 - 0.5);
      expect(headingAsk.right).toBeLessThanOrEqual(seeBtnRect.left + 1);

      await view.unmount();
    }
  });

  it('syncs builder pill on Attempt-2 auto-fill, shows too-many retry, celebrates target whole, and shows Steady round header pill', async () => {
    await page.viewport(1280, 800);
    const steadyAndUniformSpec = makeFastSpec(
      [
        {
          id: 'r1-fill-5-from-3',
          layout: 'five-frame',
          taskMode: 'fill-to-target',
          wholeCount: 5,
          givenPart: 3,
          targetCount: 2,
          parts: [3, 2],
          maxKeys: 5,
          shape: 'cushion',
          flashMs: 0,
          band: 'conceptual',
          prompt: 'How many more to fill 5?',
          correctFeedback: '3 and 2 fill all 5 spots.',
          missTitle: 'You needed 2 more.',
          missFeedback: '3 are already in the tray. 2 more fill all 5 spots.',
        },
        {
          id: 'r2-build-other-4',
          layout: 'twin-frame',
          taskMode: 'build-other-way',
          wholeCount: 4,
          givenPart: 3,
          targetCount: 1,
          referenceParts: [2, 2],
          parts: [3, 1],
          maxKeys: 5,
          shape: 'cushion',
          flashMs: 0,
          band: 'conceptual',
          prompt: 'Add blue counters to make 4 a new way.',
          correctFeedback: '2 and 2 is 4, and 3 and 1 is 4.',
          missTitle: 'You needed 1 blue.',
          missFeedback: '3 green and 1 blue make 4, the same total as 2 and 2.',
        },
        {
          id: 'r3-uniform-5',
          layout: 'five-frame',
          targetCount: 5,
          maxKeys: 5,
          shape: 'cushion',
          flashMs: 250,
          band: 'transfer',
          taskMode: 'keypad',
          uniformStimulusColor: true,
          correctFeedback: 'Every spot is full: all one color still makes 5.',
        },
      ],
      { includeTeach: false },
    );
    render(SubitizingLesson, { spec: steadyAndUniformSpec, initialSeed: 7, isGuest: true });

    // Steady fill round shows Steady round header pill instead of Flash | Steady radios.
    await expect.element(page.getByText('Steady round')).toBeVisible();
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();

    // Miss fill round twice with 1 placed counter -> pill updates to canonical 2 blue counters on Attempt-2 auto-fill.
    const well3 = document.querySelector('[data-well-index="3"]') as HTMLElement | null;
    well3?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await page.getByRole('button', { name: 'Check' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Check' }).click();

    await expect.element(page.getByText('2 blue counters complete the frame')).toBeVisible();
    await expect.element(page.getByText('1 blue counter added')).not.toBeInTheDocument();
    await page.getByRole('button', { name: 'Next' }).click();

    // Build-other-way round: placing 2 blue when 1 needed triggers too-many retry; fixing celebrates whole 4.
    const bWell3 = document.querySelector('[data-well-index="3"]') as HTMLElement | null;
    const bWell4 = document.querySelector('[data-well-index="4"]') as HTMLElement | null;
    bWell3?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    bWell4?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await page.getByRole('button', { name: 'Check' }).click();

    const status = page.getByRole('status');
    await expect
      .element(status.getByText('That is too many blue counters. Remove some and check again.'))
      .toBeVisible();

    await page.getByRole('button', { name: 'Try Again' }).click();
    const bWell4Retry = document.querySelector('[data-well-index="4"]') as HTMLElement | null;
    bWell4Retry?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await page.getByRole('button', { name: 'Check' }).click();

    await expect.element(status.getByText('Yes, 4!')).toBeVisible();
    await expect.element(page.getByText('1 blue counter matches 4')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();

    // Flash single-color five-frame restores Flash | Steady radios and uses single-group reveal heading.
    await expect.element(page.getByRole('radio', { name: 'Flash' })).toBeVisible();
    await expect.element(page.getByText('Steady round')).not.toBeInTheDocument();
    const keyFive = page.getByRole('button', { name: 'Choose 5' });
    await expect.element(keyFive).toBeEnabled();
    await keyFive.click();

    await expect.element(page.getByText('Here is the group')).toBeVisible();
    await expect.element(page.getByText('Take a look at the parts')).not.toBeInTheDocument();
  });

  it('surfaces empty-spot and single-color diagnostics ahead of generic round miss copy on ten-frames', async () => {
    await page.viewport(1280, 800);
    const tenFrameDiagSpec = makeFastSpec(
      [
        {
          id: 'r1-ten-8',
          layout: 'ten-frame',
          targetCount: 8,
          parts: [5, 3],
          maxKeys: 10,
          shape: 'cushion',
          flashMs: 250,
          band: 'conceptual',
          emptyWellOutline: true,
          missFeedback: 'See the two parts: 5 and 3 make 8.',
        },
        {
          id: 'r2-ten-9',
          layout: 'ten-frame',
          targetCount: 9,
          parts: [5, 4],
          maxKeys: 10,
          shape: 'cushion',
          flashMs: 250,
          band: 'conceptual',
          emptyWellOutline: true,
          missFeedback: "5 on top and 4 on bottom leaves 1 empty spot. That's 9.",
        },
      ],
      { includeTeach: false },
    );
    render(SubitizingLesson, { spec: tenFrameDiagSpec, initialSeed: 11, isGuest: true });

    await page.getByRole('radio', { name: 'Steady' }).click();
    await page.getByRole('button', { name: 'Choose 2' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Choose 2' }).click();

    const status = page.getByRole('status');
    await expect
      .element(
        status.getByText('You counted the 2 empty spots. 5 and 3 make 8, which is 2 away from 10.'),
      )
      .toBeVisible();

    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByRole('button', { name: 'Choose 1' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await page.getByRole('button', { name: 'Choose 1' }).click();

    await expect
      .element(
        status.getByText('You counted the 1 empty spot. 5 and 4 make 9, which is 1 away from 10.'),
      )
      .toBeVisible();
  });

  it('offers the moment-of-need Steady view tip after two Peek Again taps', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: NO_TEACH_SPEC, initialSeed: 9, isGuest: true });

    await page.getByRole('button', { name: 'Show Counters' }).click();
    const peekBtn = page.getByRole('button', { name: 'Peek Again' });
    await expect.element(peekBtn).toBeVisible();

    await peekBtn.click();
    await expect.element(peekBtn).not.toBeInTheDocument();
    await expect.element(peekBtn).toBeVisible();
    await expect.element(page.getByText('Want more time to look?')).not.toBeInTheDocument();

    await peekBtn.click();
    await expect.element(peekBtn).not.toBeInTheDocument();
    await expect.element(peekBtn).toBeVisible();
    await expect.element(page.getByText('Want more time to look?')).toBeVisible();
    await expect
      .element(
        page.getByText('Switch to Steady view to keep the counters visible as long as you need.'),
      )
      .toBeVisible();

    await page.getByRole('button', { name: 'Steady view' }).click();

    await expect.element(page.getByText('Want more time to look?')).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('radio', { name: 'Steady' }))
      .toHaveAttribute('aria-checked', 'true');
  });

  it('supports Space, number keys, and Enter through Strong guest completion', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: TWO_ROUND_SPEC, initialSeed: 101, isGuest: true });

    await userEvent.keyboard(' ');
    await expect.element(page.getByRole('button', { name: 'Start Practice' })).toBeVisible();

    await userEvent.keyboard(' ');
    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();

    await userEvent.keyboard('2');
    await expect.element(page.getByRole('status').getByText('Yes, 2!')).toBeVisible();

    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('2 of 2')).toBeVisible();
    await expect.element(page.getByText('How many counters did you see?')).toBeVisible();

    await userEvent.keyboard('5');
    const status = page.getByRole('status');
    await expect.element(status.getByText('Yes, 5!')).toBeVisible();
    await expect.element(status.getByText('3 and 2 make 5.')).toBeVisible();

    await userEvent.keyboard('{Enter}');

    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).toBeVisible();
    await expect
      .element(page.getByText('You spotted small groups and parts at a glance.'))
      .toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Save on this device' })).toBeVisible();
    await expect
      .element(page.getByRole('checkbox', { name: 'Always save on this device' }))
      .not.toBeChecked();
    await expect
      .element(page.getByRole('link', { name: 'create a free account' }))
      .toHaveAttribute('href', '/signup?redirectTo=/learn');
    await expect
      .element(page.getByRole('link', { name: 'sign in' }))
      .toHaveAttribute('href', '/login?redirectTo=/learn');
    expect(window.localStorage.getItem('st_guest_progress')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'Practice Again' })).toBeVisible();
    await expect.element(page.getByText('Back to Learn')).toBeVisible();
    await expect.element(page.getByText(/100%|2\s*\/\s*2/)).not.toBeInTheDocument();
  });

  it('renders Tricky completion with Try Steady View and omits guest hint signed in', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: TWO_ROUND_SPEC, initialSeed: 55, isGuest: false });

    await page.getByRole('button', { name: 'Show Next' }).click();
    await page.getByRole('button', { name: 'Start Practice' }).click();
    await expect.element(page.getByRole('button', { name: 'Choose 1' })).toBeEnabled();
    await page.getByRole('button', { name: 'Choose 1' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect.element(page.getByRole('button', { name: 'Choose 1' })).toBeEnabled();
    await page.getByRole('button', { name: 'Choose 1' }).click();
    await page.getByRole('button', { name: 'Next' }).click();

    await expect.element(page.getByText('2 of 2')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Choose 1' })).toBeEnabled();
    await page.getByRole('button', { name: 'Choose 1' }).click();
    await page.getByRole('button', { name: 'Try Again' }).click();
    await expect.element(page.getByRole('button', { name: 'Choose 1' })).toBeEnabled();
    await page.getByRole('button', { name: 'Choose 1' }).click();
    await page.getByRole('button', { name: 'Next' }).click();

    await expect.element(page.getByRole('heading', { name: 'That one was tricky.' })).toBeVisible();
    await expect
      .element(
        page.getByText(
          'You stuck with it to the end. Steady view lets you look as long as you need.',
        ),
      )
      .toBeVisible();
    await expect.element(page.getByRole('heading', { name: 'Nice work!' })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('button', { name: 'Save on this device' }))
      .not.toBeInTheDocument();

    await page.getByRole('button', { name: 'Try Steady View' }).click();

    await expect.element(page.getByText('1 of 2')).toBeVisible();
    await expect.element(page.getByText('How many counters do you see?')).toBeVisible();
    await expect
      .element(page.getByRole('radio', { name: 'Steady' }))
      .toHaveAttribute('aria-checked', 'true');
  });

  it('wires Back to Learn and Lesson overview header links cleanly', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, {
      spec: TWO_ROUND_SPEC,
      initialSeed: 7,
      isGuest: true,
      exitHref: '/learn',
      overviewHref: '/learn/math/subitizing',
    });

    await expect
      .element(page.getByRole('link', { name: 'Back to Learn' }))
      .toHaveAttribute('href', '/learn');
    await expect
      .element(page.getByRole('link', { name: 'Lesson overview' }))
      .toHaveAttribute('href', '/learn/math/subitizing');
  });
});
