import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import Navbar from '#lib/components/organisms/Navbar.svelte';

describe('Navbar organism (Node SSR)', () => {
  it('renders main navigation, brand home link, and direct Sign In link to /login without starter demo links', () => {
    const { body } = render(Navbar);

    expect(body).toContain('aria-label="Main Navigation"');
    expect(body).toContain('aria-label="StudyTree Home"');
    expect(body).toContain('aria-label="Open navigation menu"');
    expect(body).toContain('href="/login"');
    expect(body).toContain('href="/signup"');
    expect(body).toContain('Sign In');
    expect(body).toContain('Get Started');
    expect(body).toContain('btn-ghost');
    expect(body).not.toContain('Theme preference');
    expect(body).not.toContain('/demo/better-auth');
    expect(body).not.toContain('NavAuthAction');
  });

  it('applies custom wrapper class prop cleanly during SSR', () => {
    const { body } = render(Navbar, {
      props: { class: 'custom-shell-nav' },
    });

    expect(body).toContain('st-nav custom-shell-nav');
  });
});
