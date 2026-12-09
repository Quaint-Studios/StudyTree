import { page, userEvent } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import QuickPreferencesPopover from '#lib/components/molecules/QuickPreferencesPopover.svelte';

describe('QuickPreferencesPopover molecule', () => {
  it('opens on desktop, stays open on scroll, switches layout, and returns focus on Escape', async () => {
    await page.viewport(1280, 800);
    const onLayoutChange = vi.fn();

    render(QuickPreferencesPopover, {
      layout: 'default',
      isSignedIn: false,
      onLayoutChange,
    });

    const trigger = page.getByRole('button', { name: 'Quick preferences' });
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');

    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Quick preferences' });
    await expect.element(dialog).toBeVisible();
    await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');

    window.dispatchEvent(new Event('scroll'));
    await expect.element(dialog).toBeVisible();

    const compactOption = page.getByRole('radio', { name: 'Compact' });
    await compactOption.click();
    expect(onLayoutChange).toHaveBeenCalledWith('compact');

    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  });

  it('adapts to a mobile bottom sheet with close button and signed-in account link', async () => {
    await page.viewport(390, 844);

    render(QuickPreferencesPopover, {
      layout: 'default',
      isSignedIn: true,
    });

    const trigger = page.getByRole('button', { name: 'Quick preferences' });
    await trigger.click();

    const dialog = page.getByRole('dialog', { name: 'Quick preferences' });
    await expect.element(dialog).toBeVisible();
    await expect.element(dialog).toHaveAttribute('aria-modal', 'true');

    const accountLink = page.getByRole('link', { name: 'All Account Settings' });
    await expect.element(accountLink).toBeVisible();
    await expect.element(accountLink).toHaveAttribute('href', '/account');

    const closeBtn = page.getByRole('button', { name: 'Close quick preferences' });
    await expect.element(closeBtn).toBeVisible();
    await closeBtn.click();

    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  });
});
