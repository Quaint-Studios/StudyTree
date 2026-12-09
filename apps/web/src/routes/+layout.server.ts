import type { Cookies } from '@sveltejs/kit';
import {
  hasRole,
  isLearnLayout,
  normalizeRoles,
  type LearnLayout,
  type Role,
} from '#lib/domain/auth/index.ts';
import type { ThemePreference } from '#lib/client/theme.svelte.ts';
import type { LayoutServerLoad } from './$types';

export const _THEME_COOKIE = 'st_theme';
export const _LEARN_LAYOUT_COOKIE = 'st_learn_layout';

export interface ShellUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
}

export interface RootLayoutData {
  readonly user: ShellUser | null;
  readonly roles: readonly Role[];
  readonly isAdmin: boolean;
  readonly initialTheme: ThemePreference;
  readonly learnLayout: LearnLayout;
}

function parseThemeCookie(raw: string | undefined): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

export function _createLayoutLoad() {
  return ({
    locals,
    cookies,
  }: {
    locals: Pick<App.Locals, 'user' | 'roles'>;
    cookies: Pick<Cookies, 'get'>;
  }): RootLayoutData => {
    const initialTheme = parseThemeCookie(cookies.get(_THEME_COOKIE));
    const rawLayout = cookies.get(_LEARN_LAYOUT_COOKIE);
    const learnLayout: LearnLayout = isLearnLayout(rawLayout) ? rawLayout : 'default';

    if (!locals.user) {
      return {
        user: null,
        roles: [],
        isAdmin: false,
        initialTheme,
        learnLayout,
      };
    }

    const roles = normalizeRoles(locals.roles ?? []);

    return {
      user: {
        id: locals.user.id,
        name: locals.user.name,
        email: locals.user.email,
      },
      roles,
      isAdmin: hasRole(roles, 'admin'),
      initialTheme,
      learnLayout,
    };
  };
}

export const load: LayoutServerLoad = _createLayoutLoad();
