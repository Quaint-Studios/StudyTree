import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import AccountMenu from '#lib/components/molecules/AccountMenu.svelte';
import Footer from './Footer.svelte';
import Navbar from './Navbar.svelte';
import NavDrawer from './NavDrawer.svelte';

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

  it('NavDrawer renders catalog subjects with In Progress badge and clean Theme footer', () => {
    const { body } = render(NavDrawer, {
      props: {
        isOpen: true,
      },
    });

    expect(body).toContain('Curriculum');
    expect(body).toContain('Mathematics');
    expect(body).toContain('In Progress');
    expect(body).toContain('Soon');
    expect(body).toContain('Theme preference');
    expect(body).toContain('System');
    expect(body).toContain('Light');
    expect(body).toContain('Dark');
    expect(body).not.toContain('>Focus<');
  });

  it('Footer renders verbatim tagline, 4 links, and license notice', () => {
    const { body } = render(Footer);

    expect(body).toContain('Open-source structured learning across every developmental stage.');
    expect(body).toContain('Learn');
    expect(body).toContain('Sign In');
    expect(body).toContain('Get Started');
    expect(body).toContain('Open Source');
    expect(body).toContain('GNU AGPLv3');
    expect(body).toContain('CC BY-SA 4.0');
    expect(body).toContain('Quaint Studios LLC.');
  });
});
