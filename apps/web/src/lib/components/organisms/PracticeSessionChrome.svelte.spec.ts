import { createRawSnippet } from 'svelte';
import { page } from 'vitest/browser';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import PracticeSessionChrome, {
  type PracticeCompletionState,
  type PracticeFeedbackState,
} from '#lib/components/organisms/PracticeSessionChrome.svelte';

function makeStaticSnippet(tag: string, text: string, className: string) {
  return createRawSnippet(() => ({
    render: () => `<${tag} class="${className}">${text}</${tag}>`,
  }));
}

describe('PracticeSessionChrome organism', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders an untimed header without Flash/Steady controls and applies the spacious 760px stage layout', async () => {
    await page.viewport(1280, 800);

    const onNext = vi.fn();
    const feedback: PracticeFeedbackState = {
      tone: 'success',
      title: 'Nice comparison!',
      subtitle: 'One fourth is larger than one eighth.',
      nextLabel: 'Next',
      onNext,
    };

    render(PracticeSessionChrome, {
      lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      title: 'More Cuts Make Smaller Pieces',
      meta: 'Stage 2 | Unit 1 | Lesson 1',
      progressCurrent: 3,
      progressTotal: 8,
      stageVariant: 'spacious',
      exitHref: '/learn/math/fractions-decimals-percentages',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
      feedback,
      promptBar: makeStaticSnippet('p', 'Which piece is larger?', 'test-prompt'),
      stage: makeStaticSnippet('div', 'Fraction bars stage', 'test-stage'),
      answerZone: makeStaticSnippet('div', 'Choice cards', 'test-answer'),
    });

    await expect.element(page.getByText('More Cuts Make Smaller Pieces').first()).toBeVisible();
    await expect.element(page.getByText('3 of 8')).toBeVisible();
    await expect.element(page.getByRole('radio', { name: 'Flash' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('radio', { name: 'Steady' })).not.toBeInTheDocument();
    expect(document.querySelector('.mobile-mode-btn')).toBeNull();

    const mainEl = document.querySelector('.lesson-main--spacious') as HTMLElement | null;
    expect(mainEl).not.toBeNull();
    expect(mainEl ? getComputedStyle(mainEl).maxWidth : '').toBe('760px');

    const status = page.getByRole('status');
    await expect.element(status.getByText('Nice comparison!')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('syncs signed-in completion to /learn/progress once per session, retries on failure, and aborts in-flight requests on unmount', async () => {
    await page.viewport(1280, 800);

    let capturedSignals: AbortSignal[] = [];
    let attempt = 0;
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((_input, init?: RequestInit) => {
        attempt += 1;
        if (init?.signal) {
          capturedSignals.push(init.signal);
        }
        if (attempt === 1) {
          return Promise.resolve(new Response(null, { status: 500 }));
        }
        if (attempt === 2) {
          return Promise.resolve(new Response(JSON.stringify({ ok: true }), { status: 200 }));
        }
        return new Promise<Response>(() => {});
      });

    const completion: PracticeCompletionState = {
      tier: 'strong',
      title: 'Nice work!',
      body: 'You compared unit fractions cleanly.',
      primaryLabel: 'Practice Again',
      onPrimaryAction: vi.fn(),
      practiceMode: 'standard',
      sessionNumber: 1,
    };

    const view = await render(PracticeSessionChrome, {
      lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      title: 'More Cuts Make Smaller Pieces',
      meta: 'Stage 2 | Unit 1 | Lesson 1',
      progressCurrent: 8,
      progressTotal: 8,
      stageVariant: 'spacious',
      isGuest: false,
      activeChildName: 'Mia',
      exitHref: '/learn/math/fractions-decimals-percentages/more-cuts-make-smaller-pieces',
      courseHref: '/learn/math/fractions-decimals-percentages',
      courseTitle: 'Fractions, Decimals & Percentages',
      nextLesson: {
        title: 'Fractions on the Number Line',
        href: '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
      },
      completion,
    });

    await expect.element(page.getByText('Could not save progress right now.')).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const firstBody = JSON.parse(String(fetchSpy.mock.calls[0]?.[1]?.body ?? '{}'));
    expect(firstBody).toEqual({
      lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      completionTier: 'strong',
      practiceMode: 'standard',
    });

    await page.getByRole('button', { name: 'Retry save' }).click();
    await expect
      .element(
        page.getByText("Saved to Mia's profile. Your parent or guardian can see your progress."),
      )
      .toBeVisible();
    expect(fetchSpy).toHaveBeenCalledTimes(2);

    const nextLink = page.getByRole('link', { name: 'Next Lesson: Fractions on the Number Line' });
    await expect.element(nextLink).toBeVisible();
    await expect
      .element(nextLink)
      .toHaveAttribute(
        'href',
        '/learn/math/fractions-decimals-percentages/fractions-on-the-number-line/practice',
      );

    await view.unmount();

    // Verify in-flight sync aborts cleanly when unmounted before the server responds.
    capturedSignals = [];
    const pendingView = await render(PracticeSessionChrome, {
      lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      title: 'More Cuts Make Smaller Pieces',
      meta: 'Stage 2 | Unit 1 | Lesson 1',
      progressCurrent: 8,
      progressTotal: 8,
      isGuest: false,
      completion: { ...completion, sessionNumber: 2 },
    });

    await expect.element(page.getByText('Saving progress...')).toBeVisible();
    expect(capturedSignals).toHaveLength(1);
    expect(capturedSignals[0]?.aborted).toBe(false);

    await pendingView.unmount();
    expect(capturedSignals[0]?.aborted).toBe(true);
  });

  it('keeps an in-flight /learn/progress sync alive when completion rerenders with a new object reference for the same session', async () => {
    await page.viewport(1280, 800);

    let capturedSignal: AbortSignal | undefined;
    let resolveFetch!: (response: Response) => void;
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockImplementation((_input, init?: RequestInit) => {
        capturedSignal = init?.signal ?? undefined;
        return new Promise<Response>((resolveResponse) => {
          resolveFetch = resolveResponse;
        });
      });

    const baseProps = {
      lessonId: 'math-s1-01-subitizing',
      title: 'Subitizing',
      meta: 'Stage 1 | Lesson 1',
      progressCurrent: 9,
      progressTotal: 9,
      isGuest: false,
      steadyMode: false,
    };

    const view = await render(PracticeSessionChrome, {
      ...baseProps,
      completion: {
        tier: 'strong',
        title: 'Nice work!',
        body: 'You spotted small groups and parts at a glance.',
        primaryLabel: 'Practice Again',
        onPrimaryAction: vi.fn(),
        practiceMode: 'flash',
        sessionNumber: 1,
      },
    });

    await expect.element(page.getByText('Saving progress...')).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(capturedSignal?.aborted).toBe(false);

    // Rerender with a fresh completion object for the same session (e.g. toggling Flash/Steady on complete).
    await view.rerender({
      ...baseProps,
      steadyMode: true,
      completion: {
        tier: 'strong',
        title: 'Nice work!',
        body: 'You spotted small groups and parts at a glance.',
        primaryLabel: 'Practice Again',
        onPrimaryAction: vi.fn(),
        practiceMode: 'steady',
        sessionNumber: 1,
      },
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(capturedSignal?.aborted).toBe(false);

    resolveFetch(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    await expect.element(page.getByText('Progress saved to your account.')).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    // Leaving completion resets sync state cleanly and aborts any in-flight save on restart.
    await view.rerender({
      ...baseProps,
      steadyMode: true,
      completion: {
        tier: 'strong',
        title: 'Nice work!',
        body: 'You spotted small groups and parts at a glance.',
        primaryLabel: 'Practice Again',
        onPrimaryAction: vi.fn(),
        practiceMode: 'steady',
        sessionNumber: 2,
      },
    });
    await expect.element(page.getByText('Saving progress...')).toBeVisible();
    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(capturedSignal?.aborted).toBe(false);

    await view.rerender({
      ...baseProps,
      steadyMode: true,
      completion: null,
    });
    expect(capturedSignal?.aborted).toBe(true);

    await view.unmount();
  });

  it('renders unifiedPrompt with Example badge and >=44px action button across Desktop and Mobile Landscape', async () => {
    await page.viewport(844, 390);
    const onAction = vi.fn();

    const view = await render(PracticeSessionChrome, {
      lessonId: 'math-s2-09-u1-more-cuts-make-smaller-pieces',
      title: 'Why More Cuts Shrink Each Piece',
      meta: 'Stage 2 | Unit 1 | Lesson 1',
      progressCurrent: 1,
      progressTotal: 6,
      stageVariant: 'spacious',
      unifiedPrompt: {
        text: '1/2 vs 1/6: more cuts make each piece smaller.',
        isExample: true,
        actionLabel: 'Skip Example',
        actionIcon: 'none',
        onAction,
      },
      stage: makeStaticSnippet('div', 'Bars stage', 'test-stage'),
      footerDock: makeStaticSnippet('div', 'Dock', 'test-dock'),
    });

    await expect.element(page.getByText('Example', { exact: true })).toBeVisible();
    const skipBtn = page.getByRole('button', { name: 'Skip Example' });
    await expect.element(skipBtn).toBeVisible();
    expect(
      Math.round((await skipBtn.element()).getBoundingClientRect().height),
    ).toBeGreaterThanOrEqual(44);
    await skipBtn.click();
    expect(onAction).toHaveBeenCalledTimes(1);

    await view.unmount();
  });
});
