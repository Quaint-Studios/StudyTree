import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import AccountMenu from '#lib/components/molecules/AccountMenu.svelte';
import Footer from '#lib/components/organisms/Footer.svelte';
import Navbar from '#lib/components/organisms/Navbar.svelte';
import NavDrawer from '#lib/components/organisms/NavDrawer.svelte';
import { OPEN_SOURCE_REPO_URL } from '#lib/domain/curriculum/catalog.ts';

describe('app shell SSR contracts', () => {
  it('AccountMenu strictly omits Admin Panel for non-admins and renders POST logout form', () => {
    const learner = render(AccountMenu, {
      props: {
        user: { name: 'Maya Chen', email: 'maya@untrusted.example' },
        roles: ['learner', 'parent'],
        isAdmin: false,
        open: true,
      },
    });

    expect(learner.body).toContain('Maya Chen');
    expect(learner.body).toContain('Learner Home');
    expect(learner.body).toContain('Account Settings');
    expect(learner.body).toContain('Log Out');
    expect(learner.body).toContain('method="POST"');
    expect(learner.body).toContain('/logout');
    expect(learner.body).not.toContain('Admin Panel');
    expect(learner.body).not.toContain('/admin');

    const admin = render(AccountMenu, {
      props: {
        user: { name: 'Alex Rivera', email: 'alex@studytree.org' },
        roles: ['learner', 'admin'],
        isAdmin: true,
        open: true,
      },
    });

    expect(admin.body).toContain('Admin Panel');
    expect(admin.body).toContain('/admin');
  });

  it('Navbar renders 4 centered links, Guest actions, and zero theme switcher', () => {
    const { body } = render(Navbar, {
      props: {
        user: null,
        roles: [],
        isAdmin: false,
        isScrolled: false,
      },
    });

    expect(body).toContain('Learn');
    expect(body).toContain('Subjects');
    expect(body).toContain('How It Works');
    expect(body).toContain('FAQ');
    expect(body).toContain('Sign In');
    expect(body).toContain('Get Started');
    expect(body).not.toContain('Theme preference');
    expect(body).not.toContain('Admin Panel');
  });

  it('NavDrawer renders Learn Hub, Subjects with In Progress badge, guest account footer, and clean Theme footer', () => {
    const { body } = render(NavDrawer, {
      props: {
        isOpen: true,
        isAuthenticated: false,
      },
    });

    expect(body).toContain('Start Learning');
    expect(body).toContain('Learn Hub');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('Subjects');
    expect(body).toContain('Mathematics');
    expect(body).toContain('In Progress');
    expect(body).toContain('Soon');
    expect(body).toContain('href="/signup"');
    expect(body).toContain('Get Started');
    expect(body).toContain('href="/login"');
    expect(body).toContain('Sign In');
    expect(body).toContain('Theme preference');
    expect(body).toContain('System');
    expect(body).toContain('Light');
    expect(body).toContain('Dark');
    expect(body).not.toContain('>Focus<');
    expect(body).not.toContain('href="/try"');

    const signedIn = render(NavDrawer, {
      props: {
        isOpen: true,
        isAuthenticated: true,
      },
    });
    expect(signedIn.body).not.toContain('href="/signup"');
    expect(signedIn.body).not.toContain('href="/login"');
  });

  it('Footer renders tagline, 2-column Platform and Project navigation with Press link, safe external link, and license notice', () => {
    const { body } = render(Footer);

    expect(body).toContain('Open-source structured learning across every developmental stage.');
    expect(body).toContain('aria-label="Footer navigation"');

    // Platform column
    expect(body).toContain('Platform');
    expect(body).toContain('href="/learn"');
    expect(body).toContain('Learn');
    expect(body).toContain('href="/#subjects"');
    expect(body).toContain('Subjects');
    expect(body).toContain('href="/login"');
    expect(body).toContain('Sign In');
    expect(body).toContain('href="/signup"');
    expect(body).toContain('Get Started');

    // Project column
    expect(body).toContain('Project');
    expect(body).toContain('href="/#how-it-works"');
    expect(body).toContain('How It Works');
    expect(body).toContain('href="/#faq"');
    expect(body).toContain('FAQ');
    expect(body).toContain(`href="${OPEN_SOURCE_REPO_URL}"`);
    expect(body).toContain('Open Source');
    expect(body).toContain('href="/press"');
    expect(body).toContain('Press');

    // Bottom legal and contact utility strip
    expect(body).toContain('aria-label="Legal and contact links"');
    expect(body).toContain('href="/privacy"');
    expect(body).toContain('Privacy');
    expect(body).toContain('href="/terms"');
    expect(body).toContain('Terms');
    expect(body).toContain('href="mailto:contact@studytree.org"');
    expect(body).toContain('Contact');

    // Owned external links preserve origin referrer for traffic attribution while blocking window.opener
    const blankLinks = [...body.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)];
    expect(blankLinks.length).toBeGreaterThan(0);
    for (const match of blankLinks) {
      expect(match[0]).toContain('rel="noopener"');
      expect(match[0]).not.toContain('noreferrer');
    }

    // Legal notice row
    expect(body).toContain('Code: GNU AGPLv3 | Curriculum: CC BY-SA 4.0');
    expect(body).toContain('Quaint Studios LLC.');
  });
});
