import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import type { ChildProfileSummary } from '#lib/domain/family/index.ts';
import Navbar from '#lib/components/organisms/Navbar.svelte';
import NavDrawer from '#lib/components/organisms/NavDrawer.svelte';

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

  it('shows Family link for adult parents and swaps AccountMenu for child pill while hiding parent links in locked child mode', () => {
    const parentUser = { name: 'Jordan Parent', email: 'parent@studytree.example' };
    const mia: ChildProfileSummary = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };

    const parentNav = render(Navbar, {
      props: {
        user: parentUser,
        roles: ['learner', 'parent'],
        canAccessFamily: true,
        activeLearner: { mode: 'self', profileId: 'self', child: null },
        familySettings: { childExitLock: 'password', allowSiblingSwitch: false },
        childProfiles: [mia],
      },
    });
    expect(parentNav.body).toContain('href="/family"');
    expect(parentNav.body).toContain('Family');
    expect(parentNav.body).toContain('aria-label="Open account menu"');
    expect(parentNav.body).not.toContain('child-pill');

    const childNav = render(Navbar, {
      props: {
        user: parentUser,
        roles: ['learner', 'parent'],
        canAccessFamily: true,
        activeLearner: { mode: 'child', profileId: mia.id, child: mia },
        familySettings: { childExitLock: 'password', allowSiblingSwitch: false },
        childProfiles: [],
      },
    });
    expect(childNav.body).toContain('child-pill');
    expect(childNav.body).toContain('aria-label="Switch learner profile (Mia)"');
    expect(childNav.body).toContain('Mia');
    expect(childNav.body).not.toContain('href="/family"');
    expect(childNav.body).not.toContain('aria-label="Open account menu"');
    expect(childNav.body).not.toContain('Subjects');
  });

  it('renders NavDrawer with Learn Hub, Subjects, guest account footer, and hides account footer when authenticated or in child mode', () => {
    const mia: ChildProfileSummary = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
      createdAt: '2026-12-14T10:00:00.000Z',
      updatedAt: '2026-12-14T10:00:00.000Z',
    };

    const guestDrawer = render(NavDrawer, {
      props: { isOpen: true, isAuthenticated: false },
    });

    expect(guestDrawer.body).toContain('Start Learning');
    expect(guestDrawer.body).toMatch(/<a\b[^>]*href="\/learn"[^>]*>[\s\S]*?Learn Hub[\s\S]*?<\/a>/);
    expect(guestDrawer.body).toContain('Subjects');
    expect(guestDrawer.body).toMatch(
      /<a\b[^>]*href="\/learn\/math"[^>]*>[\s\S]*?Mathematics[\s\S]*?<\/a>/,
    );
    expect(guestDrawer.body).toContain('href="/#subjects"');
    expect(guestDrawer.body).toContain('Account');
    expect(guestDrawer.body).toContain('href="/signup"');
    expect(guestDrawer.body).toContain('Get Started');
    expect(guestDrawer.body).toContain('href="/login"');
    expect(guestDrawer.body).toContain('Sign In');
    expect(guestDrawer.body).not.toContain('href="/try"');

    const authDrawer = render(NavDrawer, {
      props: { isOpen: true, isAuthenticated: true },
    });
    expect(authDrawer.body).not.toContain('href="/signup"');
    expect(authDrawer.body).not.toContain('href="/login"');

    const childLockedDrawer = render(NavDrawer, {
      props: {
        isOpen: true,
        isAuthenticated: false,
        canAccessFamily: true,
        activeLearner: { mode: 'child', profileId: mia.id, child: mia },
        familySettings: { childExitLock: 'password', allowSiblingSwitch: false },
      },
    });
    expect(childLockedDrawer.body).not.toContain('href="/signup"');
    expect(childLockedDrawer.body).not.toContain('href="/login"');
    expect(childLockedDrawer.body).not.toContain('href="/family"');
  });
});
