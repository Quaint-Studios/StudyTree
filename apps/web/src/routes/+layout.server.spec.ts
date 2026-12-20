import { createClient, type Client } from '@libsql/client/node';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AgeBand } from '#lib/domain/auth/index.ts';
import { DEFAULT_FAMILY_SETTINGS, type ChildProfileSummary } from '#lib/domain/family/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import {
  CURRENT_TERMS_VERSION,
  getUserProfile,
  upsertLearnerProfile,
  upsertUserProfileOnSignup,
} from '#lib/server/auth/profile.ts';
import { createControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { parentalConsent, user as controlUserTable } from '#lib/server/db/control/schema.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import {
  createLocalTenantDriver,
  createRequestTenantDbCache,
  createTenantDb,
  createTenantDbRouter,
  type TenantDb,
} from '#lib/server/db/tenant/router.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { createChildProfile } from '#lib/server/family/store.ts';
import { _createLearnLoad } from './learn/+page.server.ts';
import { _createLayoutLoad, _LEARN_LAYOUT_COOKIE, _THEME_COOKIE } from './+layout.server.ts';

function makeCookies(values: Record<string, string | undefined>) {
  const deleted: string[] = [];
  return {
    get: (name: string) => values[name],
    delete: (name: string) => {
      deleted.push(name);
    },
    deleted,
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
      activeLearner: {
        mode: 'self',
        profileId: DEFAULT_PROGRESS_PROFILE_ID,
        child: null,
      },
      canAccessFamily: false,
      canAccessFeedback: false,
      familySettings: DEFAULT_FAMILY_SETTINGS,
      childProfiles: [],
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
      expect(result.canAccessFeedback, testCase.label).toBe(testCase.expected);
      expect('ageBand' in result, testCase.label).toBe(false);
      expect(resolveAgeBand).toHaveBeenCalledTimes(1);
    }
  });

  it('hard-blocks analytics in child mode for 18_plus parents, hides siblings when locked with sibling switch off, and clears stale cookies', async () => {
    const mia: ChildProfileSummary = {
      id: 'chd_0123456789abcdef0123456789abcdef',
      nickname: 'Mia',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
      ageBand: 'under_13',
      createdAt: '2026-12-14T00:00:00.000Z',
      updatedAt: '2026-12-14T00:00:00.000Z',
    };
    const leo: ChildProfileSummary = {
      id: 'chd_fedcba9876543210fedcba9876543210',
      nickname: 'Leo',
      avatarIcon: 'star',
      avatarColor: 'sky',
      ageBand: 'under_13',
      createdAt: '2026-12-14T00:01:00.000Z',
      updatedAt: '2026-12-14T00:01:00.000Z',
    };

    const lockedLoad = _createLayoutLoad({
      resolveAgeBand: async () => '18_plus',
      resolveFamilyContext: async () => ({
        activeLearner: { mode: 'child', profileId: mia.id, child: mia },
        familySettings: { childExitLock: 'password', allowSiblingSwitch: false },
        childProfiles: [mia, leo],
        shouldClearCookie: false,
        isChildModeLocked: true,
      }),
    });

    const lockedResult = await lockedLoad({
      locals: {
        user: makeSessionUser(),
        roles: ['learner', 'parent'],
      },
      cookies: makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.signed.cookie' }),
    });
    expect(lockedResult.canAccessFamily).toBe(true);
    expect(lockedResult.canAccessFeedback).toBe(false);
    expect(lockedResult.analyticsAllowedByAccount).toBe(false);
    expect(lockedResult.activeLearner).toEqual({ mode: 'child', profileId: mia.id, child: mia });
    expect(lockedResult.childProfiles).toEqual([]);

    const siblingAllowedLoad = _createLayoutLoad({
      resolveAgeBand: async () => '18_plus',
      resolveFamilyContext: async () => ({
        activeLearner: { mode: 'child', profileId: mia.id, child: mia },
        familySettings: { childExitLock: 'math_check', allowSiblingSwitch: true },
        childProfiles: [mia, leo],
        shouldClearCookie: false,
        isChildModeLocked: true,
      }),
    });
    const siblingAllowedResult = await siblingAllowedLoad({
      locals: {
        user: makeSessionUser(),
        roles: ['learner', 'parent'],
      },
      cookies: makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.signed.cookie' }),
    });
    expect(siblingAllowedResult.analyticsAllowedByAccount).toBe(false);
    expect(siblingAllowedResult.canAccessFeedback).toBe(false);
    expect(siblingAllowedResult.childProfiles).toEqual([mia, leo]);

    const unlockedChildLoad = _createLayoutLoad({
      resolveAgeBand: async () => '18_plus',
      resolveFamilyContext: async () => ({
        activeLearner: { mode: 'child', profileId: mia.id, child: mia },
        familySettings: { childExitLock: 'none', allowSiblingSwitch: false },
        childProfiles: [mia, leo],
        shouldClearCookie: false,
        isChildModeLocked: false,
      }),
    });
    const unlockedChildResult = await unlockedChildLoad({
      locals: {
        user: makeSessionUser(),
        roles: ['learner', 'parent'],
      },
      cookies: makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.signed.cookie' }),
    });
    expect(unlockedChildResult.analyticsAllowedByAccount).toBe(false);
    expect(unlockedChildResult.canAccessFeedback).toBe(false);

    const staleCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.stale.cookie' });
    const staleLoad = _createLayoutLoad({
      resolveAgeBand: async () => '18_plus',
      resolveFamilyContext: async () => ({
        activeLearner: { mode: 'self', profileId: DEFAULT_PROGRESS_PROFILE_ID, child: null },
        familySettings: DEFAULT_FAMILY_SETTINGS,
        childProfiles: [],
        shouldClearCookie: true,
        isChildModeLocked: false,
      }),
    });
    const staleResult = await staleLoad({
      locals: {
        user: makeSessionUser(),
        roles: ['learner', 'parent'],
      },
      cookies: staleCookies,
    });
    expect(staleCookies.deleted).toEqual([ACTIVE_PROFILE_COOKIE]);
    expect(staleResult.analyticsAllowedByAccount).toBe(true);
    expect(staleResult.canAccessFeedback).toBe(false);
  });

  it('fails closed on analytics and logs a sanitized warning when an active child cookie is present and family context resolution throws', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const load = _createLayoutLoad({
        resolveAgeBand: async () => '18_plus',
        resolveFamilyContext: async () => {
          const err = new Error('Family context service unavailable for maya@untrusted.example');
          (err as Error & { code?: string }).code = 'FAMILY_OFFLINE';
          throw err;
        },
      });

      const childCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.signed.cookie' });
      const withChildCookie = await load({
        locals: {
          user: makeSessionUser(),
          roles: ['learner', 'parent'],
        },
        cookies: childCookies,
      });
      expect(withChildCookie.analyticsAllowedByAccount).toBe(false);
      expect(withChildCookie.canAccessFeedback).toBe(false);
      expect(withChildCookie.activeLearner).toEqual({
        mode: 'self',
        profileId: DEFAULT_PROGRESS_PROFILE_ID,
        child: null,
      });
      expect(childCookies.deleted).toEqual([]);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('maya@untrusted.example');

      const withoutChildCookie = await load({
        locals: {
          user: makeSessionUser(),
          roles: ['learner', 'parent'],
        },
        cookies: makeCookies({}),
      });
      expect(withoutChildCookie.analyticsAllowedByAccount).toBe(true);
      expect(withoutChildCookie.canAccessFeedback).toBe(true);
    } finally {
      warnSpy.mockRestore();
    }
  });
});

describe('root layout per-request tenant DB cache sharing and fail-closed errors', () => {
  const openClients: Client[] = [];

  afterEach(() => {
    while (openClients.length > 0) {
      openClients.pop()?.close();
    }
    vi.restoreAllMocks();
  });

  async function createBackedTenantFixture(userId: string) {
    const controlClient = createClient({ url: ':memory:' });
    openClients.push(controlClient);
    await ensureControlSchema(controlClient);
    const controlDb = createControlDb(controlClient);

    const tenantClient = createClient({ url: ':memory:' });
    openClients.push(tenantClient);
    await ensureTenantSchema(tenantClient);
    const tenantDb = createTenantDb(tenantClient);

    await controlDb.insert(controlUserTable).values({
      id: userId,
      email: 'parent@example.com',
      name: 'Parent Learner',
      emailVerified: true,
    });
    await controlDb.insert(parentalConsent).values({
      userId,
      status: 'active',
      noticeVersion: '2026-04-01',
      requestedAt: new Date('2026-12-01T00:00:00.000Z'),
      confirmedAt: new Date('2026-12-01T00:05:00.000Z'),
      updatedAt: new Date('2026-12-01T00:05:00.000Z'),
    });

    await upsertLearnerProfile(tenantDb, {
      userId,
      ageBand: '18_plus',
      guardianConfirmed: false,
      learnLayout: 'compact',
    });
    await createChildProfile(tenantDb, {
      nickname: 'Maya',
      avatarIcon: 'sprout',
      avatarColor: 'sage',
    });

    return { controlDb, tenantDb };
  }

  it('shares a single existing-tenant lookup across root layout and child route while preserving explicit deps.tenantRouter overrides and read-repairing legacy profiles', async () => {
    const userId = createEntityId('user');
    const { controlDb, tenantDb } = await createBackedTenantFixture(userId);

    const backingGetExistingTenantDb = vi.fn(
      async (requestedUserId: string): Promise<TenantDb | null> => {
        expect(requestedUserId).toBe(userId);
        return tenantDb;
      },
    );
    const backingGetOrProvisionTenantDb = vi.fn(async (): Promise<TenantDb> => {
      throw new Error('Must not provision on read');
    });
    const requestCache = createRequestTenantDbCache({
      getExistingTenantDb: backingGetExistingTenantDb,
      getOrProvisionTenantDb: backingGetOrProvisionTenantDb,
    });

    const sharedLocals = {
      user: makeSessionUser({ id: userId, name: 'Parent Learner', email: 'parent@example.com' }),
      roles: ['learner', 'parent'] as const,
      getExistingTenantDb: requestCache.getExistingTenantDb,
      getOrProvisionTenantDb: requestCache.getOrProvisionTenantDb,
      getTenantDb: requestCache.getTenantDb,
    };

    const layoutLoad = _createLayoutLoad({ controlDb });
    const learnLoad = _createLearnLoad({
      controlDb,
      tenantRouter: requestCache,
    });

    const layoutData = await layoutLoad({
      locals: sharedLocals,
      cookies: makeCookies({}),
    });
    const learnData = await learnLoad({
      locals: sharedLocals,
      cookies: makeCookies({}),
    });

    expect(layoutData.analyticsAllowedByAccount).toBe(true);
    expect(layoutData.canAccessFamily).toBe(true);
    expect(layoutData.childProfiles).toHaveLength(1);
    expect(layoutData.childProfiles[0]?.nickname).toBe('Maya');
    expect('ageBand' in layoutData).toBe(false);
    expect(learnData.learnLayout).toBe('compact');
    expect(backingGetExistingTenantDb).toHaveBeenCalledTimes(1);
    expect(backingGetExistingTenantDb).toHaveBeenCalledWith(userId);
    expect(backingGetOrProvisionTenantDb).not.toHaveBeenCalled();

    // Legacy tenant profile was seamlessly read-repaired into Control DB user_profile.
    const repaired = await getUserProfile(controlDb, userId);
    expect(repaired?.ageBand).toBe('18_plus');
    expect(repaired?.learnLayout).toBe('compact');

    // Explicit deps.tenantRouter overrides must never be hijacked by event.locals.getExistingTenantDb.
    const explicitGetExisting = vi.fn(async () => tenantDb);
    const localOverrideSpy = vi.fn(async () => {
      throw new Error(
        'event.locals.getExistingTenantDb should not hijack explicit deps.tenantRouter',
      );
    });
    const explicitLayoutLoad = _createLayoutLoad({
      controlDb,
      tenantRouter: { getExistingTenantDb: explicitGetExisting },
    });

    const explicitResult = await explicitLayoutLoad({
      locals: {
        user: makeSessionUser({ id: userId }),
        roles: ['learner', 'parent'],
        getExistingTenantDb: localOverrideSpy,
        getTenantDb: localOverrideSpy,
      },
      cookies: makeCookies({}),
    });

    expect(explicitResult.analyticsAllowedByAccount).toBe(true);
    expect(explicitGetExisting).toHaveBeenCalledTimes(2);
    expect(localOverrideSpy).not.toHaveBeenCalled();
  });

  it('never provisions a tenant DB for a zero-tenant adult parent with Control DB user_profile', async () => {
    const userId = createEntityId('user');
    const controlClient = createClient({ url: ':memory:' });
    openClients.push(controlClient);
    await ensureControlSchema(controlClient);
    const controlDb = createControlDb(controlClient);
    const driver = createLocalTenantDriver({ mode: 'memory' });
    const tenantRouter = createTenantDbRouter({ controlDb, driver });
    const provisionSpy = vi.spyOn(tenantRouter, 'getOrProvisionTenantDb');
    const provisionForUserSpy = vi.spyOn(tenantRouter, 'provisionTenantForUser');

    try {
      await controlDb.insert(controlUserTable).values({
        id: userId,
        email: 'zero-tenant-parent@example.com',
        name: 'Zero Tenant Parent',
        emailVerified: true,
      });
      await upsertUserProfileOnSignup(controlDb, {
        userId,
        ageBand: '18_plus',
        learnLayout: 'browse',
        termsAcceptedAt: new Date('2026-12-20T00:00:00.000Z'),
        termsVersion: CURRENT_TERMS_VERSION,
      });
      await controlDb.insert(parentalConsent).values({
        userId,
        status: 'active',
        noticeVersion: '2026-04-01',
        requestedAt: new Date('2026-12-20T00:00:00.000Z'),
        confirmedAt: new Date('2026-12-20T00:05:00.000Z'),
        updatedAt: new Date('2026-12-20T00:05:00.000Z'),
      });

      const layoutLoad = _createLayoutLoad({ controlDb, tenantRouter });
      const data = await layoutLoad({
        locals: {
          user: makeSessionUser({
            id: userId,
            name: 'Zero Tenant Parent',
            email: 'zero-tenant-parent@example.com',
          }),
          roles: ['learner', 'parent'],
        },
        cookies: makeCookies({}),
      });

      expect(data.analyticsAllowedByAccount).toBe(true);
      expect(data.canAccessFamily).toBe(true);
      expect(data.canAccessFeedback).toBe(true);
      expect(data.familySettings).toEqual(DEFAULT_FAMILY_SETTINGS);
      expect(data.childProfiles).toEqual([]);
      expect('ageBand' in data).toBe(false);
      expect(provisionSpy).not.toHaveBeenCalled();
      expect(provisionForUserSpy).not.toHaveBeenCalled();
      expect(await tenantRouter.getExistingTenantDb(userId)).toBeNull();
    } finally {
      driver.close?.();
    }
  });

  it('fails closed on analyticsAllowedByAccount and evicts rejected promises when event.locals.getExistingTenantDb fails transiently', async () => {
    const userId = createEntityId('user');
    const { controlDb, tenantDb } = await createBackedTenantFixture(userId);

    let shouldFail = true;
    const backingGetExisting = vi.fn(async (requestedUserId: string): Promise<TenantDb | null> => {
      expect(requestedUserId).toBe(userId);
      if (shouldFail) {
        shouldFail = false;
        throw new Error('Transient tenant DB outage');
      }
      return tenantDb;
    });
    const requestCache = createRequestTenantDbCache({
      getExistingTenantDb: backingGetExisting,
      getOrProvisionTenantDb: async () => tenantDb,
    });

    const locals = {
      user: makeSessionUser({ id: userId }),
      roles: ['learner', 'parent'] as const,
      getExistingTenantDb: requestCache.getExistingTenantDb,
      getOrProvisionTenantDb: requestCache.getOrProvisionTenantDb,
      getTenantDb: requestCache.getTenantDb,
    };
    const layoutLoad = _createLayoutLoad({ controlDb });

    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const failedResult = await layoutLoad({
      locals,
      cookies: makeCookies({}),
    });

    expect(failedResult.analyticsAllowedByAccount).toBe(false);
    expect(failedResult.canAccessFamily).toBe(false);
    expect(failedResult.canAccessFeedback).toBe(false);
    expect('ageBand' in failedResult).toBe(false);
    expect(backingGetExisting).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    // Because the failed promise was evicted from the request cache, a retry recovers cleanly.
    const recoveredDb = await requestCache.getExistingTenantDb(userId);
    expect(recoveredDb).toBe(tenantDb);
    expect(backingGetExisting).toHaveBeenCalledTimes(2);
  });
});
