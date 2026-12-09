import { page } from 'vitest/browser';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Navbar from '#lib/components/organisms/Navbar.svelte';

describe('Navbar organism', () => {
  it('renders the desktop navigation landmark, brand link, and direct Sign In link to /login', async () => {
    await page.viewport(1280, 800);
    render(Navbar, { isScrolled: true });

    const nav = page.getByRole('navigation', { name: 'Main Navigation' });
    await expect.element(nav).toBeVisible();

    const brandLink = page.getByRole('link', { name: 'StudyTree Home' });
    await expect.element(brandLink).toBeVisible();
    await expect.element(brandLink).toHaveAttribute('href', '/');

    const signInLink = page.getByRole('link', { name: 'Sign In' });
    await expect.element(signInLink).toBeVisible();
    await expect.element(signInLink).toHaveAttribute('href', '/login');
    await expect.element(signInLink).toHaveClass('btn-ghost');

    const getStartedLink = page.getByRole('link', { name: 'Get Started' });
    await expect.element(getStartedLink).toBeVisible();
    await expect.element(getStartedLink).toHaveAttribute('href', '/signup');
  });

  it('wires the mobile navigation menu trigger button to onMenuClick', async () => {
    await page.viewport(390, 844);
    const onMenuClick = vi.fn();
    render(Navbar, { onMenuClick });

    const menuButton = page.getByRole('button', { name: 'Open navigation menu' });
    await expect.element(menuButton).toBeVisible();
    await menuButton.click();

    expect(onMenuClick).toHaveBeenCalledTimes(1);
  });
});
