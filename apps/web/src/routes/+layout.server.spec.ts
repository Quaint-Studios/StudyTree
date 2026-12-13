import { describe, expect, it, vi } from 'vitest';
import type { AgeBand } from '#lib/domain/auth/index.ts';
import { _createLayoutLoad, _LEARN_LAYOUT_COOKIE, _THEME_COOKIE } from './+layout.server.ts';

function makeCookies(values: Record<string, string | undefined>) {
  return {
    get: (name: string) => values[name],
  };
}

function makeSessionUser(overrides?: {
  readonly id?: string;
  readonly name?: string;
  readonly email?: string;
}) {
  return {
    id: overrides?.id ?? 'usr_01',
    name: overrides?.name ?? 'Maya Chen',
    email: overrides?.email ?? 'maya@untrusted.example',
    emailVerified: false,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe('root layout server load', () => {
  it('returns guest state with analyticsAllowedByAccount true and zero age lookups', async () => {
    const resolveAgeBand = vi.fn<(userId: string) => Promise<AgeBand | null>>();
    const load = _createLayoutLoad({ resolveAgeBand });

    const result = await load({
      locals: { user: undefined, roles: ['admin'] },
      cookies: makeCookies({}),
    });

    expect(result).toEqual({
      user: null,
      roles: [],
      isAdmin: false,
      initialTheme: 'system',
      learnLayout: 'default',
      analyticsAllowedByAccount: true,
    });
    expect('ageBand' in result).toBe(false);
    expect(resolveAgeBand).not.toHaveBeenCalled();
  });

  it('reads valid theme and learn layout cookies and ignores invalid values', async () => {
    const resolveAgeBand = vi.fn<(userId: string) => Promise<AgeBand | null>>();
    const load = _createLayoutLoad({ resolveAgeBand });

    const valid = await load({
      locals: { user: undefined, roles: [] },
      cookies: makeCookies({
        [_THEME_COOKIE]: 'dark',
        [_LEARN_LAYOUT_COOKIE]: 'compact',
      }),
    });
    expect(valid.initialTheme).toBe('dark');
    expect(valid.learnLayout).toBe('compact');

    const invalid = await load({
      locals: { user: undefined, roles: [] },
      cookies: makeCookies({
        [_THEME_COOKIE]: 'solarized',
        [_LEARN_LAYOUT_COOKIE]: 'grid-hack',
      }),
    });
    expect(invalid.initialTheme).toBe('system');
    expect(invalid.learnLayout).toBe('default');
    expect(resolveAgeBand).not.toHaveBeenCalled();
  });

  it('returns minimized user identity and never marks non-admins as admin', async () => {
    const resolveAgeBand = vi.fn<(userId: string) => Promise<AgeBand | null>>(
      async () => '18_plus',
    );
    const load = _createLayoutLoad({ resolveAgeBand });

    const learner = await load({
      locals: {
        user: makeSessionUser(),
        roles: ['parent', 'learner'],
      },
      cookies: makeCookies({ [_THEME_COOKIE]: 'light' }),
    });

    expect(learner.user).toEqual({
      id: 'usr_01',
      name: 'Maya Chen',
      email: 'maya@untrusted.example',
    });
    expect(learner.roles).toEqual(['learner', 'parent']);
    expect(learner.isAdmin).toBe(false);
    expect(learner.initialTheme).toBe('light');
    expect(learner.analyticsAllowedByAccount).toBe(true);
    expect('ageBand' in learner).toBe(false);

    const admin = await load({
      locals: {
        user: makeSessionUser({
          id: 'usr_02',
          name: 'Alex Rivera',
          email: 'alex@studytree.org',
        }),
        roles: ['learner', 'admin'],
      },
      cookies: makeCookies({}),
    });
    expect(admin.isAdmin).toBe(true);
    expect(admin.roles).toEqual(['learner', 'admin']);
    expect(admin.analyticsAllowedByAccount).toBe(true);
    expect('ageBand' in admin).toBe(false);
    expect(resolveAgeBand).toHaveBeenCalledTimes(2);
  });

  it('enables analytics only for verified 18_plus accounts and fails closed for minors, missing profiles, and errors', async () => {
    const cases: ReadonlyArray<{
      readonly label: string;
      readonly resolver: () => Promise<AgeBand | null>;
      readonly expected: boolean;
    }> = [
      { label: 'verified adult', resolver: async () => '18_plus', expected: true },
      { label: 'under_13 child', resolver: async () => 'under_13', expected: false },
      { label: '13_to_17 teen', resolver: async () => '13_to_17', expected: false },
      { label: 'missing profile', resolver: async () => null, expected: false },
      {
        label: 'lookup error',
        resolver: async () => {
          throw new Error('Tenant DB unavailable');
        },
        expected: false,
      },
    ];

    for (const testCase of cases) {
      const resolveAgeBand = vi.fn<(userId: string) => Promise<AgeBand | null>>(testCase.resolver);
      const load = _createLayoutLoad({ resolveAgeBand });

      const result = await load({
        locals: {
          user: makeSessionUser({ id: `usr_${testCase.label.replace(/\s+/g, '_')}` }),
          roles: ['learner'],
        },
        cookies: makeCookies({}),
      });

      expect(result.analyticsAllowedByAccount, testCase.label).toBe(testCase.expected);
      expect('ageBand' in result, testCase.label).toBe(false);
      expect(resolveAgeBand).toHaveBeenCalledTimes(1);
    }
  });
});
