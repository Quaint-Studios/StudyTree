import { page } from 'vitest/browser';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { LANDING_FAQS, SUBITIZING_OVERVIEW_CONTENT } from '#lib/domain/curriculum/catalog.ts';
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

  it('emits distinct scoped button and panel IDs across two FaqCard instances', async () => {
    const sharedItems = LANDING_FAQS.slice(0, 2);
    const first = await render(FaqCard, {
      props: { items: sharedItems, defaultOpenId: sharedItems[0].id },
    });
    const second = await render(FaqCard, {
      props: { items: sharedItems, defaultOpenId: sharedItems[0].id },
    });

    const firstBtn = first.container.querySelector('button.faq-btn');
    const secondBtn = second.container.querySelector('button.faq-btn');
    const firstPanel = first.container.querySelector('.faq-panel');
    const secondPanel = second.container.querySelector('.faq-panel');

    expect(firstBtn?.id).toBeTruthy();
    expect(secondBtn?.id).toBeTruthy();
    expect(firstBtn?.id).not.toBe(secondBtn?.id);

    expect(firstPanel?.id).toBeTruthy();
    expect(secondPanel?.id).toBeTruthy();
    expect(firstPanel?.id).not.toBe(secondPanel?.id);

    expect(firstBtn?.getAttribute('aria-controls')).toBe(firstPanel?.id);
    expect(firstPanel?.getAttribute('aria-labelledby')).toBe(firstBtn?.id);
    expect(secondBtn?.getAttribute('aria-controls')).toBe(secondPanel?.id);
    expect(secondPanel?.getAttribute('aria-labelledby')).toBe(secondBtn?.id);
  });

  it('resets user open state when items change while preserving user toggles on the same items', async () => {
    const firstSet = LANDING_FAQS.slice(0, 2);
    const secondSet = SUBITIZING_OVERVIEW_CONTENT.faqs.slice(0, 2);

    const view = await render(FaqCard, {
      props: {
        items: firstSet,
        defaultOpenId: firstSet[0].id,
      },
    });

    const firstSetBtn0 = page.getByRole('button', { name: firstSet[0].question });
    await expect.element(firstSetBtn0).toHaveAttribute('aria-expanded', 'true');

    await firstSetBtn0.click();
    await expect.element(firstSetBtn0).toHaveAttribute('aria-expanded', 'false');

    await view.rerender({
      items: firstSet.map((item) => ({ ...item })),
      defaultOpenId: firstSet[0].id,
    });
    await expect.element(firstSetBtn0).toHaveAttribute('aria-expanded', 'false');

    await view.rerender({
      items: secondSet,
      defaultOpenId: secondSet[0].id,
    });

    const secondSetBtn0 = page.getByRole('button', { name: secondSet[0].question });
    const secondSetBtn1 = page.getByRole('button', { name: secondSet[1].question });
    await expect.element(secondSetBtn0).toHaveAttribute('aria-expanded', 'true');
    await expect.element(secondSetBtn1).toHaveAttribute('aria-expanded', 'false');
  });
});
