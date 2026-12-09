import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import FaqCard from '#lib/components/molecules/FaqCard.svelte';

describe('FaqCard accordion', () => {
  it('opens the default question and toggles disclosure panels with aria-expanded', async () => {
    render(FaqCard);

    const firstBtn = page.getByRole('button', { name: 'Is StudyTree really free?' });
    const secondBtn = page.getByRole('button', {
      name: 'Do I need an account to start learning?',
    });

    const firstAnswer = page.getByText(/Platform code is licensed under GNU AGPLv3/);
    const secondAnswer = page.getByText(/You can try lessons right away as a guest/);

    await expect.element(firstBtn).toHaveAttribute('aria-expanded', 'true');
    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'false');
    await expect.element(firstAnswer).toBeVisible();

    await secondBtn.click();

    await expect.element(firstBtn).toHaveAttribute('aria-expanded', 'false');
    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'true');
    await expect.element(secondAnswer).toBeVisible();

    await secondBtn.click();

    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'false');
  });
});
