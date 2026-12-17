import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
import FaqCard from '#lib/components/molecules/FaqCard.svelte';

describe('FaqCard accordion', () => {
  it('opens one question at a time in default single mode and toggles aria-expanded', async () => {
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

  it('keeps multiple questions open simultaneously in multiple mode and toggles items independently', async () => {
    const faqs = SUBITIZING_OVERVIEW_CONTENT.faqs;
    render(FaqCard, {
      props: {
        items: faqs,
        mode: 'multiple',
        variant: 'embedded',
        defaultOpenIds: [faqs[0].id],
      },
    });

    const firstBtn = page.getByRole('button', { name: faqs[0].question });
    const secondBtn = page.getByRole('button', { name: faqs[1].question });

    const firstAnswer = page.getByText(faqs[0].answer);
    const secondAnswer = page.getByText(faqs[1].answer);

    await expect.element(firstBtn).toHaveAttribute('aria-expanded', 'true');
    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'false');
    await expect.element(firstAnswer).toBeVisible();

    await secondBtn.click();

    await expect.element(firstBtn).toHaveAttribute('aria-expanded', 'true');
    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'true');
    await expect.element(firstAnswer).toBeVisible();
    await expect.element(secondAnswer).toBeVisible();

    await firstBtn.click();

    await expect.element(firstBtn).toHaveAttribute('aria-expanded', 'false');
    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'true');
    await expect.element(secondAnswer).toBeVisible();
  });

  it('honors defaultOpenId when multiple mode is enabled without defaultOpenIds', async () => {
    const faqs = SUBITIZING_OVERVIEW_CONTENT.faqs;
    render(FaqCard, {
      props: {
        items: faqs,
        mode: 'multiple',
        defaultOpenId: faqs[1].id,
      },
    });

    const firstBtn = page.getByRole('button', { name: faqs[0].question });
    const secondBtn = page.getByRole('button', { name: faqs[1].question });

    await expect.element(firstBtn).toHaveAttribute('aria-expanded', 'false');
    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'true');

    await firstBtn.click();

    await expect.element(firstBtn).toHaveAttribute('aria-expanded', 'true');
    await expect.element(secondBtn).toHaveAttribute('aria-expanded', 'true');
  });
});
