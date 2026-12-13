import type { Cookies } from '@sveltejs/kit';
import {
  hasRole,
  isAgeBand,
  isLearnLayout,
  normalizeRoles,
  type AgeBand,
  type LearnLayout,
  type Role,
} from '#lib/domain/auth/index.ts';
import { isAnalyticsAllowedByAccount } from '#lib/domain/analytics/index.ts';
import type { ThemePreference } from '#lib/client/theme.svelte.ts';
import { getLearnerProfile } from '#lib/server/auth/profile.ts';
import { tenantDbRouter } from '#lib/server/db/tenant/router.ts';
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
  readonly analyticsAllowedByAccount: boolean;
}

export interface LayoutLoadDeps {
  readonly resolveAgeBand?: (userId: string) => Promise<AgeBand | null>;
}

function parseThemeCookie(raw: string | undefined): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

async function defaultResolveAgeBand(userId: string): Promise<AgeBand | null> {
  const tenantDb = await tenantDbRouter.getTenantDb(userId);
  const profile = await getLearnerProfile(tenantDb, userId);
  if (profile && isAgeBand(profile.ageBand)) {
    return profile.ageBand;
  }
  return null;
}

export function _createLayoutLoad(deps?: LayoutLoadDeps) {
  const resolveAgeBand = deps?.resolveAgeBand ?? defaultResolveAgeBand;

  return async ({
    locals,
    cookies,
  }: {
    locals: Pick<App.Locals, 'user' | 'roles'>;
    cookies: Pick<Cookies, 'get'>;
  }): Promise<RootLayoutData> => {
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
        analyticsAllowedByAccount: isAnalyticsAllowedByAccount(null, false),
      };
    }

    const roles = normalizeRoles(locals.roles ?? []);
    let ageBand: AgeBand | null = null;
    try {
      const resolved = await resolveAgeBand(locals.user.id);
      if (isAgeBand(resolved)) {
        ageBand = resolved;
      }
    } catch {
      // Fail closed when learner profile lookup is unavailable.
    }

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
      analyticsAllowedByAccount: isAnalyticsAllowedByAccount(ageBand, true),
    };
  };
}

export const load: LayoutServerLoad = _createLayoutLoad();
