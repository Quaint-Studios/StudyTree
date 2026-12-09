import { describe, expect, it } from 'vitest';
import { _createLayoutLoad, _LEARN_LAYOUT_COOKIE, _THEME_COOKIE } from './+layout.server.ts';

function makeCookies(values: Record<string, string | undefined>) {
  return {
    get: (name: string) => values[name],
  };
}

describe('root layout server load', () => {
  const load = _createLayoutLoad();

  it('returns guest state with safe defaults when unauthenticated', () => {
    const result = load({
      locals: { user: undefined, roles: ['admin'] },
      cookies: makeCookies({}),
    });

    expect(result).toEqual({
      user: null,
      roles: [],
      isAdmin: false,
      initialTheme: 'system',
      learnLayout: 'default',
    });
  });

  it('reads valid theme and learn layout cookies and ignores invalid values', () => {
    const valid = load({
      locals: { user: undefined, roles: [] },
      cookies: makeCookies({
        [_THEME_COOKIE]: 'dark',
        [_LEARN_LAYOUT_COOKIE]: 'compact',
      }),
    });
    expect(valid.initialTheme).toBe('dark');
    expect(valid.learnLayout).toBe('compact');

    const invalid = load({
      locals: { user: undefined, roles: [] },
      cookies: makeCookies({
        [_THEME_COOKIE]: 'solarized',
        [_LEARN_LAYOUT_COOKIE]: 'grid-hack',
      }),
    });
    expect(invalid.initialTheme).toBe('system');
    expect(invalid.learnLayout).toBe('default');
  });

  it('returns minimized user identity and never marks non-admins as admin', () => {
    const learner = load({
      locals: {
        user: {
          id: 'usr_01',
          name: 'Maya Chen',
          email: 'maya@untrusted.example',
          emailVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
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

    const admin = load({
      locals: {
        user: {
          id: 'usr_02',
          name: 'Alex Rivera',
          email: 'alex@studytree.org',
          emailVerified: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
        roles: ['learner', 'admin'],
      },
      cookies: makeCookies({}),
    });
    expect(admin.isAdmin).toBe(true);
    expect(admin.roles).toEqual(['learner', 'admin']);
  });
});
