import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import SignupPage from './signup/+page.svelte';
import LoginPage from './login/+page.svelte';
import AccountPage from './account/+page.svelte';
import AdminPage from './admin/+page.svelte';

const guestLayoutData = {
  user: null,
  roles: [],
  isAdmin: false,
  initialTheme: 'system' as const,
  learnLayout: 'default' as const,
};

describe('auth and workspace route SSR privacy and UI contracts', () => {
  it('/signup renders zero mention of Admin, Reviewer, or Moderator', () => {
    const { body } = render(SignupPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: null,
      },
    });

    expect(body).toContain('Create your free account');
    expect(body).toContain('auth-divider');
    expect(body).toContain('Optional extra roles');
    expect(body).toContain('Parent');
    expect(body).toContain('Instructor');
    expect(body).not.toMatch(/\bAdmin\b|\bReviewer\b|\bModerator\b/);
  });

  it('/login renders clean sign-in form with no account enumeration hints', () => {
    const { body } = render(LoginPage, {
      props: {
        data: { ...guestLayoutData, redirectTo: '/learn' },
        form: {
          formError: 'Invalid email or password. Please try again.',
          values: { email: 'maya@studytree.example', redirectTo: '/learn' },
        },
      },
    });

    expect(body).toContain('Welcome back');
    expect(body).toContain('Invalid email or password. Please try again.');
  });

  it('/account omits elevated admin note from DOM for non-admins and renders it only for admins', () => {
    const learnerRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_maya', name: 'Maya Chen', email: 'maya@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Maya Chen', email: 'maya@studytree.example' },
          roles: ['learner', 'parent'],
          isAdmin: false,
          learnLayout: 'default',
        },
        form: null,
      },
    });

    expect(learnerRender.body).toContain('Account Settings');
    expect(learnerRender.body).toContain('Always on');
    expect(learnerRender.body).toMatch(/<strong[^>]*>Default:<\/strong>/);
    expect(learnerRender.body).not.toContain('Log Out');
    expect(learnerRender.body).not.toContain('assigned by an administrator');
    expect(learnerRender.body).not.toMatch(/\bAdmin\b|\bReviewer\b|\bModerator\b/);

    const adminRender = render(AccountPage, {
      props: {
        data: {
          user: { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@studytree.example' },
          initialTheme: 'system',
          account: { name: 'Alex Rivera', email: 'alex@studytree.example' },
          roles: ['learner', 'admin'],
          isAdmin: true,
          learnLayout: 'compact',
        },
        form: null,
      },
    });

    expect(adminRender.body).toContain(
      'Reviewer, Moderator, and Admin roles are assigned by an administrator.',
    );
  });

  it('/admin renders tabbed Accounts & Audit History, custom Select, sticky Pagination, and zero native <select>', () => {
    const { body } = render(AdminPage, {
      props: {
        data: {
          user: { id: 'usr_alex', name: 'Alex Rivera', email: 'alex@studytree.example' },
          roles: ['learner', 'admin'],
          isAdmin: true,
          initialTheme: 'system',
          learnLayout: 'default',
          params: {
            tab: 'accounts',
            q: '',
            role: 'all',
            auditRole: 'all',
            action: 'all',
            page: 1,
            pageSize: 10,
          },
          accounts: {
            items: [
              {
                id: 'usr_01j9x7k0000000000000000001',
                name: 'Alex Rivera',
                email: 'alex@studytree.example',
                roles: ['learner', 'admin'],
                lastAuditActor: 'System seed',
                lastAuditAt: Date.UTC(2026, 11, 1, 9, 0),
              },
            ],
            totalCount: 1,
            matchingCount: 1,
            page: 1,
            pageSize: 10,
            totalPages: 1,
          },
          audit: {
            items: [],
            totalCount: 1,
            matchingCount: 1,
            page: 1,
            pageSize: 10,
            totalPages: 1,
          },
        },
        form: null,
      },
    });

    expect(body).toContain('Role Management');
    expect(body).toContain('Accounts');
    expect(body).toContain('Audit History');
    expect(body).toContain('10 / page');
    expect(body).not.toContain('<select');
  });
});
