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

    await expect.element(page.getByText('See it first')).toBeVisible();
    await expect.element(page.getByText('First, 3 green counters.')).toBeVisible();
    await expect.element(page.getByText('1 of 2')).toBeVisible();
    await expect.element(page.getByText('In Review')).not.toBeInTheDocument();

    await page.getByRole('button', { name: 'Show Next' }).click();
    await expect
      .element(page.getByText('Spot small groups at a glance. Look: 3 and 2 make 5.'))
      .toBeVisible();

    await page.getByRole('button', { name: 'Start Practice' }).click();

    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Peek Again' })).toBeVisible();

    const keyTwo = page.getByRole('button', { name: 'Choose 2' });
    await expect.element(keyTwo).toBeEnabled();
    await keyTwo.click();

    const status = page.getByRole('status');
    await expect.element(status).toBeVisible();
    await expect.element(status.getByText('Yes, 2!')).toBeVisible();
    await expect.element(keyTwo).toBeDisabled();

    await page.getByRole('button', { name: 'Next' }).click();

    await expect.element(page.getByText('2 of 2')).toBeVisible();
    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Show Dots' })).not.toBeInTheDocument();
  });

  it('keeps the Show Dots entry veil when a lesson spec omits Teach', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: NO_TEACH_SPEC, initialSeed: 42, isGuest: true });

    await expect.element(page.getByText('Ready to see how many?')).toBeVisible();
    const keyTwo = page.getByRole('button', { name: 'Choose 2' });
    await expect.element(keyTwo).toBeDisabled();

    await page.getByRole('button', { name: 'Show Dots' }).click();

    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();
    await expect.element(keyTwo).toBeEnabled();
  });

  it('toggles Steady view and reveals two-part decomposition on a gentle miss', async () => {
    await page.viewport(1280, 800);
    const frameFirstSpec = makeFastSpec([TWO_ROUND_SPEC.rounds[1], TWO_ROUND_SPEC.rounds[0]]);
    render(SubitizingLesson, { spec: frameFirstSpec, initialSeed: 19, isGuest: true });

    const steadyRadio = page.getByRole('radio', { name: 'Steady' });
    await steadyRadio.click();
    await expect.element(steadyRadio).toHaveAttribute('aria-checked', 'true');

    await page.getByRole('button', { name: 'Start Practice' }).click();

    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Show Dots' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Peek Again' })).not.toBeInTheDocument();

    const keyThree = page.getByRole('button', { name: 'Choose 3' });
    await expect.element(keyThree).toBeEnabled();
    await keyThree.click();

    const status = page.getByRole('status');
    await expect.element(status.getByText('There were 5.')).toBeVisible();
    await expect.element(status.getByText('See the two parts: 3 and 2 make 5.')).toBeVisible();
  });

  it('offers the moment-of-need Steady view tip after two Peek Again taps', async () => {
    await page.viewport(1280, 800);
    render(SubitizingLesson, { spec: NO_TEACH_SPEC, initialSeed: 9, isGuest: true });

    await page.getByRole('button', { name: 'Show Dots' }).click();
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
        page.getByText('Switch to Steady view to keep the dots visible as long as you need.'),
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
    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();

    await userEvent.keyboard('2');
    await expect.element(page.getByRole('status').getByText('Yes, 2!')).toBeVisible();

    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('2 of 2')).toBeVisible();
    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();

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
    await page.getByRole('button', { name: 'Next' }).click();

    await expect.element(page.getByText('2 of 2')).toBeVisible();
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
    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();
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
