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
import {
  DEFAULT_FAMILY_SETTINGS,
  type ActiveLearnerContext,
  type ChildProfileSummary,
  type FamilySettings,
} from '#lib/domain/family/index.ts';
import type { ThemePreference } from '#lib/client/theme.svelte.ts';
import { getLearnerProfile } from '#lib/server/auth/profile.ts';
import { controlDb as defaultControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter as defaultTenantDbRouter,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import {
  SELF_ACTIVE_LEARNER_CONTEXT,
  clearActiveProfileCookie,
  resolveSessionFamilyState,
} from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { getParentalConsent, listChildProfiles } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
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
  readonly activeLearner: ActiveLearnerContext;
  readonly canAccessFamily: boolean;
  readonly canAccessFeedback: boolean;
  readonly familySettings: FamilySettings;
  readonly childProfiles: readonly ChildProfileSummary[];
}

export interface LayoutFamilyContext {
  readonly activeLearner: ActiveLearnerContext;
  readonly familySettings: FamilySettings;
  readonly childProfiles: readonly ChildProfileSummary[];
  readonly shouldClearCookie: boolean;
  readonly isChildModeLocked?: boolean;
}

export interface LayoutLoadDeps {
  readonly controlDb?: ControlDb;
  readonly tenantRouter?: Pick<TenantDbRouter, 'getTenantDb'>;
  readonly secret?: string;
  readonly resolveAgeBand?: (userId: string) => Promise<AgeBand | null>;
  readonly resolveFamilyContext?: (input: {
    readonly userId: string;
    readonly sessionId: string | undefined;
    readonly cookieValue: string | undefined;
    readonly canAccessFamily: boolean;
  }) => Promise<LayoutFamilyContext>;
}

function parseThemeCookie(raw: string | undefined): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

function canExposeSiblingProfiles(
  canAccessFamily: boolean,
  activeLearner: ActiveLearnerContext,
  familySettings: FamilySettings,
): boolean {
  if (!canAccessFamily) {
    return false;
  }
  if (activeLearner.mode !== 'child') {
    return true;
  }
  return familySettings.allowSiblingSwitch || familySettings.childExitLock === 'none';
}

async function defaultResolveAgeBand(
  tenantRouter: Pick<TenantDbRouter, 'getTenantDb'>,
  userId: string,
): Promise<AgeBand | null> {
  const tenantDb = await tenantRouter.getTenantDb(userId);
  const profile = await getLearnerProfile(tenantDb, userId);
  if (profile && isAgeBand(profile.ageBand)) {
    return profile.ageBand;
  }
  return null;
}

export function _createLayoutLoad(deps?: LayoutLoadDeps) {
  const resolvedControlDb = deps?.controlDb ?? defaultControlDb;
  const resolvedTenantRouter = deps?.tenantRouter ?? defaultTenantDbRouter;

  const useIsolatedAgeBandStub =
    Boolean(deps?.resolveAgeBand) &&
    !deps?.resolveFamilyContext &&
    !deps?.controlDb &&
    !deps?.tenantRouter;

  async function resolveDefaultFamilyContext(input: {
    readonly locals: Pick<App.Locals, 'user' | 'roles'> &
      Partial<Pick<App.Locals, 'session' | 'getTenantDb'>>;
    readonly cookies: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
    readonly canAccessFamily: boolean;
    readonly tenantRouter: Pick<TenantDbRouter, 'getTenantDb'>;
  }): Promise<LayoutFamilyContext> {
    const userId = input.locals.user?.id;
    if (!userId) {
      return {
        activeLearner: SELF_ACTIVE_LEARNER_CONTEXT,
        familySettings: { ...DEFAULT_FAMILY_SETTINGS },
        childProfiles: [],
        shouldClearCookie: false,
      };
    }

    const cookieValue = input.cookies.get(ACTIVE_PROFILE_COOKIE);
    if (!input.canAccessFamily && !cookieValue) {
      return {
        activeLearner: SELF_ACTIVE_LEARNER_CONTEXT,
        familySettings: { ...DEFAULT_FAMILY_SETTINGS },
        childProfiles: [],
        shouldClearCookie: false,
      };
    }

    if (useIsolatedAgeBandStub && !cookieValue) {
      return {
        activeLearner: SELF_ACTIVE_LEARNER_CONTEXT,
        familySettings: { ...DEFAULT_FAMILY_SETTINGS },
        childProfiles: [],
        shouldClearCookie: false,
      };
    }

    const state = await resolveSessionFamilyState(
      {
        controlDb: resolvedControlDb,
        tenantRouter: input.tenantRouter,
        secret: deps?.secret,
      },
      {
        locals: input.locals,
        cookies: input.cookies,
        loadSettingsWhenSelf: input.canAccessFamily,
      },
    );

    let childProfiles: readonly ChildProfileSummary[] = [];
    if (
      canExposeSiblingProfiles(input.canAccessFamily, state.activeLearner, state.familySettings)
    ) {
      try {
        const consent = await getParentalConsent(resolvedControlDb, userId);
        if (consent.status === 'active') {
          const tenantDb = await input.tenantRouter.getTenantDb(userId);
          childProfiles = await listChildProfiles(tenantDb);
        }
      } catch (err) {
        console.warn('[Layout] Failed loading child profiles for shell:', sanitizeErrorForLog(err));
      }
    }

    return {
      activeLearner: state.activeLearner,
      familySettings: state.familySettings,
      childProfiles,
      shouldClearCookie: state.shouldClearCookie,
      isChildModeLocked: state.isChildModeLocked,
    };
  }

  return async ({
    locals,
    cookies,
  }: {
    locals: Pick<App.Locals, 'user' | 'roles'> &
      Partial<Pick<App.Locals, 'session' | 'getTenantDb'>>;
    cookies: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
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
        activeLearner: SELF_ACTIVE_LEARNER_CONTEXT,
        canAccessFamily: false,
        canAccessFeedback: false,
        familySettings: { ...DEFAULT_FAMILY_SETTINGS },
        childProfiles: [],
      };
    }

    const requestTenantRouter = resolveRequestTenantRouter(resolvedTenantRouter, locals);
    const roles = normalizeRoles(locals.roles ?? []);
    let ageBand: AgeBand | null = null;
    try {
      const resolved = deps?.resolveAgeBand
        ? await deps.resolveAgeBand(locals.user.id)
        : await defaultResolveAgeBand(requestTenantRouter, locals.user.id);
      if (isAgeBand(resolved)) {
        ageBand = resolved;
      }
    } catch (err) {
      console.warn('[Layout] Failed resolving learner age band:', sanitizeErrorForLog(err));
    }

    const canAccessFamily = ageBand === '18_plus' && hasRole(roles, 'parent');
    const hasActiveProfileCookie = Boolean(cookies.get(ACTIVE_PROFILE_COOKIE));

    let familyContext: LayoutFamilyContext = {
      activeLearner: SELF_ACTIVE_LEARNER_CONTEXT,
      familySettings: { ...DEFAULT_FAMILY_SETTINGS },
      childProfiles: [],
      shouldClearCookie: false,
    };
    try {
      familyContext = deps?.resolveFamilyContext
        ? await deps.resolveFamilyContext({
            userId: locals.user.id,
            sessionId: locals.session?.id,
            cookieValue: cookies.get(ACTIVE_PROFILE_COOKIE),
            canAccessFamily,
          })
        : await resolveDefaultFamilyContext({
            locals,
            cookies,
            canAccessFamily,
            tenantRouter: requestTenantRouter,
          });
    } catch (err) {
      console.warn('[Layout] Failed resolving family context:', sanitizeErrorForLog(err));
      if (hasActiveProfileCookie) {
        familyContext = {
          ...familyContext,
          isChildModeLocked: true,
        };
      }
    }

    if (familyContext.shouldClearCookie) {
      clearActiveProfileCookie(cookies);
    }

    const activeLearner = familyContext.activeLearner;
    const familySettings = familyContext.familySettings;
    const childProfiles = canExposeSiblingProfiles(canAccessFamily, activeLearner, familySettings)
      ? familyContext.childProfiles
      : [];

    const blockAnalyticsForChild =
      activeLearner.mode === 'child' || familyContext.isChildModeLocked === true;
    const analyticsAllowedByAccount = blockAnalyticsForChild
      ? false
      : isAnalyticsAllowedByAccount(ageBand, true);
    const canAccessFeedback =
      ageBand === '18_plus' &&
      activeLearner.mode === 'self' &&
      !hasActiveProfileCookie &&
      familyContext.isChildModeLocked !== true;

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
      analyticsAllowedByAccount,
      activeLearner,
      canAccessFamily,
      canAccessFeedback,
      familySettings,
      childProfiles,
    };
  };
}

export const load: LayoutServerLoad = _createLayoutLoad();
