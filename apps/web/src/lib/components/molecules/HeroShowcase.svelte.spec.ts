import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import HeroShowcase from '#lib/components/molecules/HeroShowcase.svelte';

describe('HeroShowcase molecule', () => {
  it('renders all 3 subject cards with zero Ready chip and Soon strictly on upcoming cards', async () => {
    await page.viewport(1280, 800);
    render(HeroShowcase);

    await expect
      .element(page.getByRole('heading', { name: 'Try an interactive lesson' }))
      .toBeVisible();
    await expect
      .element(page.getByText('Start with Mathematics or preview what is coming next.'))
      .toBeVisible();

    const mathCard = page.getByRole('button', { name: /Mathematics/ });
    await expect.element(mathCard).toBeVisible();
    await expect
      .element(mathCard.getByText('Visual number sense, subitizing, and clear prerequisites.'))
      .toBeVisible();
    await expect.element(mathCard.getByText('Try Preview')).toBeVisible();
    await expect.element(mathCard.getByText('Soon')).not.toBeInTheDocument();

    await expect.element(page.getByText('Science')).toBeVisible();
    await expect.element(page.getByText('Reading & Literacy')).toBeVisible();
    await expect.element(page.getByText('Ready', { exact: true })).not.toBeInTheDocument();

    const upcomingCards = document.querySelectorAll('.course-card--soon');
    expect(upcomingCards).toHaveLength(2);
    for (const card of upcomingCards) {
      expect(card.getAttribute('aria-disabled')).toBe('true');
      const cornerPill = card.querySelector('.art-corner-pill');
      expect(cornerPill?.textContent?.trim()).toBe('Soon');
    }
  });

  it('switches inline to the 1-round Subitizing preview and grades a correct answer', async () => {
    await page.viewport(1280, 800);
    render(HeroShowcase);

    await page.getByRole('button', { name: /Mathematics/ }).click();

    const backBtn = page.getByRole('button', { name: 'Back' });
    await expect.element(backBtn).toBeVisible();

    const fullLessonLink = page.getByRole('link', { name: 'Open Full Lesson' });
    await expect.element(fullLessonLink).toBeVisible();
    await expect.element(fullLessonLink).toHaveAttribute('href', '/learn/math/subitizing');

    await expect.element(page.getByText('Stage 1 | Subitizing Preview')).not.toBeInTheDocument();
    await expect.element(page.getByText('Ready to see how many?')).toBeVisible();

    const keyFive = page.getByRole('button', { name: 'Choose 5' });
    await expect.element(keyFive).toBeDisabled();

    await page.getByRole('button', { name: 'Show Dots' }).click();

    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();
    await expect.element(keyFive).toBeEnabled();

    await keyFive.click();

    await expect.element(page.getByText('Yes, 5! 3 and 2 make 5.')).toBeVisible();
    const tryAgainBtn = page.getByRole('button', { name: 'Try Again' });
    await expect.element(tryAgainBtn).toBeVisible();

    await tryAgainBtn.click();
    await expect.element(page.getByRole('button', { name: 'Show Dots' })).toBeVisible();

    await backBtn.click();
    await expect
      .element(page.getByRole('heading', { name: 'Try an interactive lesson' }))
      .toBeVisible();
  });

  it('shows gentle non-punitive feedback for another answer in the inline preview', async () => {
    await page.viewport(1280, 800);
    render(HeroShowcase);

    await page.getByRole('button', { name: /Mathematics/ }).click();
    await page.getByRole('button', { name: 'Show Dots' }).click();

    await expect.element(page.getByText('How many dots did you see?')).toBeVisible();
    const keyThree = page.getByRole('button', { name: 'Choose 3' });
    await expect.element(keyThree).toBeEnabled();

    await keyThree.click();

    await expect.element(page.getByText('There were 5. 3 and 2 make 5.')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Try Again' })).toBeVisible();
  });
});
