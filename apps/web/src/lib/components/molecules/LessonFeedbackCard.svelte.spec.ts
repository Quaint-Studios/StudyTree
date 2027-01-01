import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import LessonFeedbackCard from '#lib/components/molecules/LessonFeedbackCard.svelte';

describe('LessonFeedbackCard molecule', () => {
  it('renders dock example mode with step dots, Step Back on step >= 2, and primary step CTA', async () => {
    await page.viewport(1280, 800);
    const onNext = vi.fn();
    const onBack = vi.fn();

    const view = await render(LessonFeedbackCard, {
      variant: 'dock',
      dockMode: 'example',
      exampleStep: 1,
      exampleTotalSteps: 3,
      examplePrimaryLabel: 'Cut Both Into 4ths',
      onExampleNext: onNext,
      onExampleBack: onBack,
    });

    await expect.element(page.getByText('Step 1 of 3')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Step Back' })).not.toBeInTheDocument();

    const cta = page.getByRole('button', { name: 'Cut Both Into 4ths' });
    await expect.element(cta).toBeVisible();
    expect(Math.round((await cta.element()).getBoundingClientRect().height)).toBeGreaterThanOrEqual(
      52,
    );
    await cta.click();
    expect(onNext).toHaveBeenCalledTimes(1);

    await view.rerender({
      variant: 'dock',
      dockMode: 'example',
      exampleStep: 2,
      exampleTotalSteps: 3,
      examplePrimaryLabel: 'Combine 2/4 + 1/4',
      onExampleNext: onNext,
      onExampleBack: onBack,
    });

    await expect.element(page.getByText('Step 2 of 3')).toBeVisible();
    const backBtn = page.getByRole('button', { name: 'Step Back' });
    await expect.element(backBtn).toBeVisible();
    expect(
      Math.round((await backBtn.element()).getBoundingClientRect().height),
    ).toBeGreaterThanOrEqual(44);
    await backBtn.click();
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('renders dock active and feedback modes using shared Button and CelebrationVfx', async () => {
    await page.viewport(1280, 800);
    const onSubmit = vi.fn();
    const onNext = vi.fn();
    const onSecondary = vi.fn();

    const view = await render(LessonFeedbackCard, {
      variant: 'dock',
      dockMode: 'active',
      canSubmit: false,
      submitLabel: 'Check',
      onSubmit,
    });

    const checkBtn = page.getByRole('button', { name: 'Check' });
    await expect.element(checkBtn).toBeDisabled();

    await view.rerender({
      variant: 'dock',
      dockMode: 'active',
      canSubmit: true,
      submitLabel: 'Check',
      onSubmit,
    });
    await expect.element(checkBtn).toBeEnabled();
    await checkBtn.click();
    expect(onSubmit).toHaveBeenCalledTimes(1);

    await view.rerender({
      variant: 'dock',
      dockMode: 'feedback',
      tone: 'miss',
      title: 'Not quite aligned.',
      subtitle: 'Try another cut size.',
      nextLabel: 'Continue',
      secondaryLabel: 'Try Again',
      onNext,
      onSecondary,
    });

    await expect.element(page.getByRole('status')).toBeVisible();
    await page.getByRole('button', { name: 'Try Again' }).click();
    expect(onSecondary).toHaveBeenCalledTimes(1);

    await view.rerender({
      variant: 'dock',
      dockMode: 'feedback',
      tone: 'success',
      title: 'Exact match!',
      subtitle: 'Both bars cover 2/3.',
      nextLabel: 'Continue',
      burstTriggerKey: 1,
      onNext,
    });

    expect(document.querySelector('.vfx-anchor--compact')).not.toBeNull();
    await page.getByRole('button', { name: 'Continue' }).click();
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
