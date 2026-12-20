import { createClient } from '@libsql/client/node';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import type { Cookies } from '@sveltejs/kit';
import type { Session, User } from 'better-auth';
import { isAnalyticsAllowedByAccount } from '#lib/domain/analytics/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import type { Role } from '#lib/domain/auth/index.ts';
import { getUserLastSignInAt, recordUserSignIn } from '#lib/server/auth/activity.ts';
import {
  ADULT_ONLY_ROLES_MESSAGE,
  TERMS_ACCEPTANCE_REQUIRED_MESSAGE,
  UNDER_13_SIGNUP_BLOCKED_MESSAGE,
} from '#lib/server/auth/form-validation.ts';
import {
  CURRENT_TERMS_VERSION,
  getLearnerProfile,
  getUserProfile,
  upsertLearnerProfile,
  upsertUserProfileOnSignup,
} from '#lib/server/auth/profile.ts';
import { getUserRoles, grantRole, promoteUserToAdminByEmail } from '#lib/server/auth/roles.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { account, user, userTenant } from '#lib/server/db/control/schema.ts';
import { createLocalTenantDriver, createTenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { RATE_LIMIT_UNAVAILABLE_MESSAGE } from '#lib/server/security/rate-limit.ts';
import { _createSignupAction as createSignupAction } from './signup/+page.server.ts';
import {
  _createLoginAction as createLoginAction,
  _createLoginLoad as createLoginLoad,
} from './login/+page.server.ts';
import {
  _createLogoutAction as createLogoutAction,
  load as logoutLoad,
} from './logout/+page.server.ts';
import {
  _createAccountDeleteAction as createAccountDeleteAction,
  _createAccountLoad as createAccountLoad,
  _createAccountUpdateLayoutAction as createAccountUpdateLayoutAction,
  _createAccountUpdateRolesAction as createAccountUpdateRolesAction,
} from './account/+page.server.ts';
import {
  _createAdminLoad as createAdminLoad,
  _createAdminMutateRoleAction as createAdminMutateRoleAction,
} from './admin/+page.server.ts';

async function setupEnv() {
  const client = createClient({ url: ':memory:' });
  await client.execute('PRAGMA foreign_keys = ON');
  await ensureControlSchema(client);
  const db = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb: db, driver });
  return { client, db, tenantRouter };
}

function makeFormRequest(
  entries: readonly [string, string][],
  extraHeaders: Record<string, string> = {},
): Request {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return new Request('https://studytree.example/action', {
    method: 'POST',
    headers: extraHeaders,
    body: fd,
  });
}

function makeCookies(): { cookies: Cookies; store: Map<string, string> } {
  const store = new Map<string, string>();
  const cookies = {
    get: (name: string) => store.get(name),
    set: (name: string, value: string) => {
      store.set(name, value);
    },
    delete: (name: string) => {
      store.delete(name);
    },
    getAll: () => Array.from(store.entries()).map(([name, value]) => ({ name, value })),
    serialize: (name: string, value: string) => `${name}=${value}`,
  } as unknown as Cookies;
  return { cookies, store };
}

function makeAuthLocals(
  id: string,
  name: string,
  email: string,
  roles: readonly Role[],
): App.Locals {
  const now = new Date();
  const u: User = {
    id,
    name,
    email,
    emailVerified: false,
    image: null,
    createdAt: now,
    updatedAt: now,
  };
  const s: Session = {
    id: createEntityId('session'),
    userId: id,
    token: 'opaque-token',
    expiresAt: new Date(now.getTime() + 60_000),
    createdAt: now,
    updatedAt: now,
    ipAddress: null,
    userAgent: null,
  };
  return { user: u, session: s, roles };
}

async function catchRedirectOrError(fn: () => Promise<unknown> | unknown): Promise<{
  status?: number;
  location?: string;
  body?: { message?: string };
}> {
  try {
    await fn();
    return {};
  } catch (thrown) {
    return thrown as { status?: number; location?: string; body?: { message?: string } };
  }
}

describe('route server actions & loaders integration', () => {
  it('signup rejects forged elevated roles with 400 and never creates a user', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      let signUpCalled = false;
      const action = createSignupAction({
        controlDb: db,
        tenantRouter,
        signUpEmail: async () => {
          signUpCalled = true;
          return { user: { id: createEntityId('user') } };
        },
      });

      const result = await action({
        request: makeFormRequest([
          ['displayName', 'Escalator'],
          ['email', 'esc@studytree.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', '18_plus'],
          ['admin', 'on'],
        ]),
      });

      expect(signUpCalled).toBe(false);
      expect(result.status).toBe(400);
    } finally {
      client.close();
    }
  });

  it('signup blocks under_13 and minor opt-in role tampering with zero auth, role, or tenant writes', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const signUpEmail = vi.fn(async () => ({ user: { id: createEntityId('user') } }));
      const provisionTenantForUser = vi.fn(tenantRouter.provisionTenantForUser);
      const trackedRouter = {
        ...tenantRouter,
        provisionTenantForUser,
      };
      const action = createSignupAction({
        controlDb: db,
        tenantRouter: trackedRouter,
        signUpEmail,
      });

      const blockedPayloads: readonly [string, string][][] = [
        [
          ['displayName', 'Sam Kid'],
          ['email', 'sam@family.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', 'under_13'],
        ],
        [
          ['displayName', 'Sam Kid'],
          ['email', 'sam@family.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', 'under_13'],
          ['guardianConfirmed', 'on'],
          ['parent', 'on'],
        ],
        [
          ['displayName', 'Sam Kid'],
          ['email', 'sam@family.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', 'UNDER_13'],
        ],
        [
          ['displayName', 'Sam Kid'],
          ['email', 'sam@family.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', ' under_13 '],
        ],
        [
          ['displayName', 'Alex Teen'],
          ['email', 'teen@studytree.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', '13_to_17'],
          ['parent', 'on'],
        ],
        [
          ['displayName', 'Alex Teen'],
          ['email', 'teen@studytree.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', '13_to_17'],
          ['instructor', 'on'],
        ],
      ];

      for (const payload of blockedPayloads) {
        const res = await action({ request: makeFormRequest(payload) });
        expect(res.status).toBe(400);
      }

      const under13Res = await action({
        request: makeFormRequest([
          ['displayName', 'Sam Kid'],
          ['email', 'sam@family.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', 'under_13'],
          ['guardianConfirmed', 'on'],
        ]),
      });
      expect(under13Res.status).toBe(400);
      expect(under13Res.data.errors.ageBand).toBe(UNDER_13_SIGNUP_BLOCKED_MESSAGE);

      expect(signUpEmail).not.toHaveBeenCalled();
      expect(provisionTenantForUser).not.toHaveBeenCalled();
      expect(await db.select().from(user)).toEqual([]);
    } finally {
      client.close();
    }
  });

  it('signup grants learner + opt-in roles for 18_plus, writes Control DB user_profile with Terms metadata, never provisions a Tenant DB, and redirects safely', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      let createdUserId = '';
      const fixedNow = new Date('2026-12-20T12:00:00.000Z');
      const provisionSpy = vi.fn(tenantRouter.provisionTenantForUser);
      const getOrProvisionSpy = vi.fn(tenantRouter.getOrProvisionTenantDb);
      const action = createSignupAction({
        controlDb: db,
        now: () => fixedNow,
        tenantRouter: {
          ...tenantRouter,
          provisionTenantForUser: provisionSpy,
          getOrProvisionTenantDb: getOrProvisionSpy,
        },
        signUpEmail: async ({ name, email }) => {
          createdUserId = createEntityId('user');
          await db.insert(user).values({ id: createdUserId, name, email });
          return { user: { id: createdUserId } };
        },
      });

      const thrown = await catchRedirectOrError(() =>
        action({
          request: makeFormRequest([
            ['displayName', 'Maya Chen'],
            ['email', 'maya@studytree.example'],
            ['password', 'strong-pass-123'],
            ['ageBand', '18_plus'],
            ['termsAccepted', 'on'],
            ['guardianConfirmed', 'on'],
            ['parent', 'on'],
            ['redirectTo', 'https://untrusted.example/evil'],
          ]),
        }),
      );

      expect(thrown.status).toBe(303);
      expect(thrown.location).toBe('/learn');
      expect(await getUserRoles(db, createdUserId)).toEqual(['learner', 'parent']);

      const profile = await getUserProfile(db, createdUserId);
      expect(profile?.ageBand).toBe('18_plus');
      expect(profile?.learnLayout).toBe('default');
      expect(profile?.termsAcceptedAt?.toISOString()).toBe(fixedNow.toISOString());
      expect(profile?.termsVersion).toBe(CURRENT_TERMS_VERSION);
      expect(provisionSpy).not.toHaveBeenCalled();
      expect(getOrProvisionSpy).not.toHaveBeenCalled();
      expect(await db.select().from(userTenant)).toEqual([]);
      expect(await getUserLastSignInAt(db, createdUserId)).not.toBeNull();
    } finally {
      client.close();
    }
  });

  it('signup allows plain 13_to_17 learner account with Control DB user_profile, only learner role, and zero tenant provisioning', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      let createdUserId = '';
      const fixedNow = new Date('2026-12-20T12:30:00.000Z');
      const provisionSpy = vi.fn(tenantRouter.provisionTenantForUser);
      const action = createSignupAction({
        controlDb: db,
        now: () => fixedNow,
        tenantRouter: { ...tenantRouter, provisionTenantForUser: provisionSpy },
        signUpEmail: async ({ name, email }) => {
          createdUserId = createEntityId('user');
          await db.insert(user).values({ id: createdUserId, name, email });
          return { user: { id: createdUserId } };
        },
      });

      const thrown = await catchRedirectOrError(() =>
        action({
          request: makeFormRequest([
            ['displayName', 'Jordan Teen'],
            ['email', 'jordan@studytree.example'],
            ['password', 'strong-pass-123'],
            ['ageBand', '13_to_17'],
            ['termsAccepted', 'on'],
          ]),
        }),
      );

      expect(thrown.status).toBe(303);
      expect(thrown.location).toBe('/learn');
      expect(await getUserRoles(db, createdUserId)).toEqual(['learner']);

      const profile = await getUserProfile(db, createdUserId);
      expect(profile?.ageBand).toBe('13_to_17');
      expect(profile?.learnLayout).toBe('default');
      expect(profile?.termsVersion).toBe(CURRENT_TERMS_VERSION);
      expect(provisionSpy).not.toHaveBeenCalled();
      expect(await db.select().from(userTenant)).toEqual([]);
    } finally {
      client.close();
    }
  });

  it('signup rolls back the created account and returns 503 when writing Control DB user_profile fails', async () => {
    const { client, db } = await setupEnv();
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      let createdUserId = '';
      const { cookies, store } = makeCookies();
      store.set('better-auth.session_token', 'temp-session');

      const action = createSignupAction({
        controlDb: db,
        signUpEmail: async ({ name, email }) => {
          createdUserId = createEntityId('user');
          await db.insert(user).values({ id: createdUserId, name, email });
          return { user: { id: createdUserId } };
        },
        upsertUserProfile: async () => {
          throw new Error('SQLITE_BUSY for rollback@studytree.example');
        },
      });

      const res = await action({
        request: makeFormRequest([
          ['displayName', 'Rollback User'],
          ['email', 'rollback@studytree.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', '18_plus'],
          ['termsAccepted', 'on'],
        ]),
        cookies,
      });

      expect(res.status).toBe(503);
      expect(await db.select().from(user).where(eq(user.id, createdUserId))).toEqual([]);
      expect(await getUserProfile(db, createdUserId)).toBeNull();
      expect(store.has('better-auth.session_token')).toBe(false);
      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('rollback@studytree.example');
    } finally {
      errorSpy.mockRestore();
      client.close();
    }
  });

  it('signup rejects missing termsAccepted with 400, preserves form values, and creates zero auth or tenant records', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const signUpEmail = vi.fn(async () => ({ user: { id: createEntityId('user') } }));
      const provisionSpy = vi.fn(tenantRouter.provisionTenantForUser);
      const action = createSignupAction({
        controlDb: db,
        tenantRouter: { ...tenantRouter, provisionTenantForUser: provisionSpy },
        signUpEmail,
      });

      const res = await action({
        request: makeFormRequest([
          ['displayName', 'Maya Chen'],
          ['email', 'maya-no-terms@studytree.example'],
          ['password', 'strong-pass-123'],
          ['ageBand', '18_plus'],
          ['parent', 'on'],
          ['redirectTo', '/account'],
        ]),
      });

      expect(res.status).toBe(400);
      expect(res.data.errors.termsAccepted).toBe(TERMS_ACCEPTANCE_REQUIRED_MESSAGE);
      expect(res.data.values).toEqual({
        displayName: 'Maya Chen',
        email: 'maya-no-terms@studytree.example',
        ageBand: '18_plus',
        guardianConfirmed: false,
        termsAccepted: false,
        parent: true,
        instructor: false,
        redirectTo: '/account',
      });
      expect(signUpEmail).not.toHaveBeenCalled();
      expect(provisionSpy).not.toHaveBeenCalled();
      expect(await db.select().from(user)).toEqual([]);
    } finally {
      client.close();
    }
  });

  it('login returns generic error on auth failure and redirects safely on success', async () => {
    const { client, db } = await setupEnv();
    try {
      const failingLogin = createLoginAction({
        controlDb: db,
        signInEmail: async () => {
          throw new Error('User not found');
        },
      });
      const failRes = await failingLogin({
        request: makeFormRequest([
          ['email', 'missing@studytree.example'],
          ['password', 'wrong-pass'],
        ]),
      });
      expect(failRes.status).toBe(400);
      expect(failRes.data.formError).toBe('Invalid email or password. Please try again.');

      const okLogin = createLoginAction({
        controlDb: db,
        signInEmail: async () => ({ ok: true }),
      });
      const okThrown = await catchRedirectOrError(() =>
        okLogin({
          request: makeFormRequest([
            ['email', 'maya@studytree.example'],
            ['password', 'valid-pass'],
            ['redirectTo', '/account'],
          ]),
        }),
      );
      expect(okThrown.status).toBe(303);
      expect(okThrown.location).toBe('/account');

      const uid = createEntityId('user');
      await db.insert(user).values({ id: uid, name: 'Maya', email: 'maya@studytree.example' });
      const trackedLogin = createLoginAction({
        controlDb: db,
        signInEmail: async () => ({ user: { id: uid } }),
      });
      const trackedThrown = await catchRedirectOrError(() =>
        trackedLogin({
          request: makeFormRequest([
            ['email', 'maya@studytree.example'],
            ['password', 'valid-pass'],
            ['redirectTo', '/learn'],
          ]),
        }),
      );
      expect(trackedThrown.status).toBe(303);
      expect(trackedThrown.location).toBe('/learn');
      expect(await getUserLastSignInAt(db, uid)).not.toBeNull();

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      const nonBlockingLogin = createLoginAction({
        controlDb: db,
        signInEmail: async () => ({ user: { id: uid } }),
        recordSignIn: async () => {
          throw new Error('Activity store offline');
        },
      });
      const nonBlockingThrown = await catchRedirectOrError(() =>
        nonBlockingLogin({
          request: makeFormRequest([
            ['email', 'maya@studytree.example'],
            ['password', 'valid-pass'],
          ]),
        }),
      );
      expect(nonBlockingThrown.status).toBe(303);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      warnSpy.mockRestore();
    } finally {
      client.close();
    }
  });

  it('logout is strictly POST-only (GET redirects without calling signOut) and clears st_active_profile on POST', async () => {
    const getThrown = await catchRedirectOrError(() => logoutLoad({} as never));
    expect(getThrown.status).toBe(303);
    expect(getThrown.location).toBe('/');

    let signedOut = false;
    const postAction = createLogoutAction({
      signOut: async () => {
        signedOut = true;
      },
    });
    const { cookies, store } = makeCookies();
    store.set('st_active_profile', 'signed-child-session-cookie');

    const postThrown = await catchRedirectOrError(() =>
      postAction({
        request: new Request('https://studytree.example/logout', { method: 'POST' }),
        cookies,
      }),
    );
    expect(signedOut).toBe(true);
    expect(store.has('st_active_profile')).toBe(false);
    expect(postThrown.status).toBe(303);
    expect(postThrown.location).toBe('/');
  });

  it('/account toggles opt-in roles for 18_plus, syncs learnLayout to cookie + Tenant DB, and hides admin flag from non-admins', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const uid = createEntityId('user');
      await db.insert(user).values({ id: uid, name: 'Sam Lee', email: 'sam@studytree.example' });
      await grantRole(db, {
        targetUserId: uid,
        role: 'learner',
        actorUserId: null,
        actorLabel: 'Account signup',
      });
      const { db: initialTenantDb } = await tenantRouter.provisionTenantForUser(uid);
      await upsertLearnerProfile(initialTenantDb, {
        userId: uid,
        ageBand: '18_plus',
        guardianConfirmed: false,
        learnLayout: 'default',
      });

      const locals = makeAuthLocals(uid, 'Sam Lee', 'sam@studytree.example', ['learner']);
      const { cookies, store } = makeCookies();

      const loadFn = createAccountLoad({ controlDb: db, tenantRouter });
      const loaded = await loadFn({
        locals,
        url: new URL('https://studytree.example/account'),
        cookies,
      });
      expect(loaded.isAdmin).toBe(false);
      expect(loaded.learnLayout).toBe('default');
      expect(loaded.ageBand).toBe('18_plus');
      expect(loaded.isAdult).toBe(true);

      const updateRoles = createAccountUpdateRolesAction({ controlDb: db, tenantRouter });
      const forgedRes = await updateRoles({
        locals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['admin', 'on']]),
      });
      expect('status' in forgedRes && forgedRes.status).toBe(403);

      const okRolesRes = await updateRoles({
        locals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['instructor', 'on']]),
      });
      expect('rolesSaved' in okRolesRes && okRolesRes.rolesSaved).toBe(true);
      expect(await getUserRoles(db, uid)).toEqual(['learner', 'instructor']);

      const evictUserProfile = vi.fn();
      const updateLayout = createAccountUpdateLayoutAction({ controlDb: db, tenantRouter });
      const layoutRes = await updateLayout({
        locals: { ...locals, evictUserProfile },
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['learnLayout', 'browse']]),
        cookies,
      });
      expect('layoutSaved' in layoutRes && layoutRes.layoutSaved).toBe(true);
      expect(store.get('st_learn_layout')).toBe('browse');
      expect(evictUserProfile).toHaveBeenCalledWith(uid);

      const controlProfile = await getUserProfile(db, uid);
      expect(controlProfile?.ageBand).toBe('18_plus');
      expect(controlProfile?.learnLayout).toBe('browse');
    } finally {
      client.close();
    }
  });

  it('/account load, updateRoles, and updateLayout work for zero-tenant adult parents with zero tenant provisioning', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const uid = createEntityId('user');
      await db.insert(user).values({
        id: uid,
        name: 'Zero Tenant Parent',
        email: 'zero-account@studytree.example',
        emailVerified: true,
      });
      await grantRole(db, {
        targetUserId: uid,
        role: 'learner',
        actorUserId: null,
        actorLabel: 'Account signup',
      });
      await grantRole(db, {
        targetUserId: uid,
        role: 'parent',
        actorUserId: uid,
        actorLabel: 'Self-service',
      });
      await upsertUserProfileOnSignup(db, {
        userId: uid,
        ageBand: '18_plus',
        learnLayout: 'default',
        termsAcceptedAt: new Date('2026-12-20T00:00:00.000Z'),
        termsVersion: CURRENT_TERMS_VERSION,
      });

      const provisionSpy = vi.spyOn(tenantRouter, 'getOrProvisionTenantDb');
      const provisionForUserSpy = vi.spyOn(tenantRouter, 'provisionTenantForUser');
      const locals = makeAuthLocals(uid, 'Zero Tenant Parent', 'zero-account@studytree.example', [
        'learner',
        'parent',
      ]);
      const { cookies } = makeCookies();

      const loaded = await createAccountLoad({ controlDb: db, tenantRouter })({
        locals,
        url: new URL('https://studytree.example/account'),
        cookies,
      });
      expect(loaded.ageBand).toBe('18_plus');
      expect(loaded.isAdult).toBe(true);
      expect(loaded.familySummary?.childCount).toBe(0);
      expect(loaded.familySummary?.consentStatus).toBe('none');

      const roleRes = await createAccountUpdateRolesAction({ controlDb: db, tenantRouter })({
        locals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([
          ['parent', 'on'],
          ['instructor', 'on'],
        ]),
      });
      expect('rolesSaved' in roleRes && roleRes.rolesSaved).toBe(true);

      const layoutRes = await createAccountUpdateLayoutAction({ controlDb: db, tenantRouter })({
        locals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['learnLayout', 'compact']]),
        cookies,
      });
      expect('layoutSaved' in layoutRes && layoutRes.layoutSaved).toBe(true);
      expect((await getUserProfile(db, uid))?.learnLayout).toBe('compact');

      expect(provisionSpy).not.toHaveBeenCalled();
      expect(provisionForUserSpy).not.toHaveBeenCalled();
      expect(await db.select().from(userTenant)).toEqual([]);
    } finally {
      client.close();
    }
  });

  it('/account fails closed on minor and deferred profiles for role grants and layout updates', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const teenId = createEntityId('user');
      const deferredId = createEntityId('user');
      await db.insert(user).values([
        { id: teenId, name: 'Riley Teen', email: 'riley@studytree.example' },
        { id: deferredId, name: 'Casey Pending', email: 'casey@studytree.example' },
      ]);
      for (const id of [teenId, deferredId]) {
        await grantRole(db, {
          targetUserId: id,
          role: 'learner',
          actorUserId: null,
          actorLabel: 'Account signup',
        });
      }

      const { db: teenTenantDb } = await tenantRouter.provisionTenantForUser(teenId);
      await upsertLearnerProfile(teenTenantDb, {
        userId: teenId,
        ageBand: '13_to_17',
        guardianConfirmed: false,
        learnLayout: 'default',
      });
      const { db: deferredTenantDb } = await tenantRouter.provisionTenantForUser(deferredId);

      const loadFn = createAccountLoad({ controlDb: db, tenantRouter });
      const updateRoles = createAccountUpdateRolesAction({ controlDb: db, tenantRouter });
      const updateLayout = createAccountUpdateLayoutAction({ controlDb: db, tenantRouter });

      const teenLocals = makeAuthLocals(teenId, 'Riley Teen', 'riley@studytree.example', [
        'learner',
      ]);
      const teenLoaded = await loadFn({
        locals: teenLocals,
        url: new URL('https://studytree.example/account'),
        cookies: makeCookies().cookies,
      });
      expect(teenLoaded.ageBand).toBe('13_to_17');
      expect(teenLoaded.isAdult).toBe(false);

      for (const roleKey of ['parent', 'instructor'] as const) {
        const blocked = await updateRoles({
          locals: teenLocals,
          url: new URL('https://studytree.example/account'),
          request: makeFormRequest([[roleKey, 'on']]),
        });
        expect('status' in blocked && blocked.status).toBe(400);
        if ('data' in blocked) {
          expect(blocked.data.roleError).toBe(ADULT_ONLY_ROLES_MESSAGE);
        }
      }
      expect(await getUserRoles(db, teenId)).toEqual(['learner']);

      await grantRole(db, {
        targetUserId: teenId,
        role: 'parent',
        actorUserId: null,
        actorLabel: 'Legacy migration',
      });
      const revokeStaleRes = await updateRoles({
        locals: teenLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([]),
      });
      expect('rolesSaved' in revokeStaleRes && revokeStaleRes.rolesSaved).toBe(true);
      expect(await getUserRoles(db, teenId)).toEqual(['learner']);

      const deferredLocals = makeAuthLocals(
        deferredId,
        'Casey Pending',
        'casey@studytree.example',
        ['learner'],
      );
      const { cookies: deferredCookies, store: deferredStore } = makeCookies();

      const deferredLoaded = await loadFn({
        locals: deferredLocals,
        url: new URL('https://studytree.example/account'),
        cookies: deferredCookies,
      });
      expect(deferredLoaded.ageBand).toBeNull();
      expect(deferredLoaded.isAdult).toBe(false);

      const deferredRoleBlocked = await updateRoles({
        locals: deferredLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['parent', 'on']]),
      });
      expect('status' in deferredRoleBlocked && deferredRoleBlocked.status).toBe(400);
      expect(await getUserRoles(db, deferredId)).toEqual(['learner']);

      const deferredLayoutRes = await updateLayout({
        locals: deferredLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['learnLayout', 'compact']]),
        cookies: deferredCookies,
      });
      expect('layoutSaved' in deferredLayoutRes && deferredLayoutRes.layoutSaved).toBe(true);
      expect(deferredStore.get('st_learn_layout')).toBe('compact');

      const stillMissing = await getLearnerProfile(deferredTenantDb, deferredId);
      expect(stillMissing).toBeNull();
      expect(isAnalyticsAllowedByAccount(stillMissing?.ageBand ?? null, true)).toBe(false);
    } finally {
      client.close();
    }
  });

  it('/admin enforces 403 for non-admins, 303 for guests, and blocks last-admin self-demotion', async () => {
    const { client, db } = await setupEnv();
    try {
      const adminId = createEntityId('user');
      const learnerId = createEntityId('user');
      await db.insert(user).values([
        { id: adminId, name: 'Alex Rivera', email: 'alex@studytree.example' },
        { id: learnerId, name: 'Jordan Patel', email: 'jordan@school.example' },
      ]);
      await grantRole(db, {
        targetUserId: adminId,
        role: 'learner',
        actorUserId: null,
        actorLabel: 'System seed',
      });
      await grantRole(db, {
        targetUserId: adminId,
        role: 'admin',
        actorUserId: null,
        actorLabel: 'System seed',
      });
      await grantRole(db, {
        targetUserId: learnerId,
        role: 'learner',
        actorUserId: null,
        actorLabel: 'Account signup',
      });

      const adminLoad = createAdminLoad({ controlDb: db });
      const mutateRole = createAdminMutateRoleAction({ controlDb: db });

      const guestThrown = await catchRedirectOrError(() =>
        adminLoad({
          locals: { roles: [] },
          url: new URL('https://studytree.example/admin'),
        }),
      );
      expect(guestThrown.status).toBe(303);
      expect(guestThrown.location).toBe('/login?redirectTo=%2Fadmin');

      const nonAdminLocals = makeAuthLocals(learnerId, 'Jordan Patel', 'jordan@school.example', [
        'learner',
      ]);
      const forbiddenLoad = await catchRedirectOrError(() =>
        adminLoad({
          locals: nonAdminLocals,
          url: new URL('https://studytree.example/admin'),
        }),
      );
      expect(forbiddenLoad.status).toBe(403);

      const forbiddenMutate = await catchRedirectOrError(() =>
        mutateRole({
          locals: nonAdminLocals,
          url: new URL('https://studytree.example/admin'),
          request: makeFormRequest([
            ['targetUserId', learnerId],
            ['role', 'admin'],
            ['action', 'grant'],
          ]),
        }),
      );
      expect(forbiddenMutate.status).toBe(403);

      const adminLocals = makeAuthLocals(adminId, 'Alex Rivera', 'alex@studytree.example', [
        'learner',
        'admin',
      ]);
      const lastAdminRes = await mutateRole({
        locals: adminLocals,
        url: new URL('https://studytree.example/admin'),
        request: makeFormRequest([
          ['targetUserId', adminId],
          ['role', 'admin'],
          ['action', 'revoke'],
        ]),
      });
      expect('status' in lastAdminRes && lastAdminRes.status).toBe(400);
      expect('data' in lastAdminRes && lastAdminRes.data.message).toBe(
        'Cannot remove the last active Admin account.',
      );

      const grantReviewerRes = await mutateRole({
        locals: adminLocals,
        url: new URL('https://studytree.example/admin'),
        request: makeFormRequest([
          ['targetUserId', learnerId],
          ['role', 'reviewer'],
          ['action', 'grant'],
          ['reason', 'Stage 1 math review'],
        ]),
      });
      expect('tone' in grantReviewerRes && grantReviewerRes.tone).toBe('success');
      expect(await getUserRoles(db, learnerId)).toEqual(['learner', 'reviewer']);
    } finally {
      client.close();
    }
  });

  it('/account?/deleteAccount validates password, fails closed on null password, preserves sole admin, and clears session cookies on success', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const learnerId = createEntityId('user');
      const noPassId = createEntityId('user');
      const soleAdminId = createEntityId('user');

      await db.insert(user).values([
        { id: learnerId, name: 'Maya Delete', email: 'maya-del@studytree.example' },
        { id: noPassId, name: 'No Password', email: 'nopass@studytree.example' },
        { id: soleAdminId, name: 'Sole Admin', email: 'sole-admin@studytree.example' },
      ]);

      const validPassword = 'correct-horse-battery-staple';
      const passwordHash = await hashPassword(validPassword);

      await db.insert(account).values([
        {
          id: createEntityId('account'),
          userId: learnerId,
          accountId: learnerId,
          providerId: 'credential',
          password: passwordHash,
        },
        {
          id: createEntityId('account'),
          userId: noPassId,
          accountId: noPassId,
          providerId: 'credential',
          password: null,
        },
        {
          id: createEntityId('account'),
          userId: soleAdminId,
          accountId: soleAdminId,
          providerId: 'credential',
          password: passwordHash,
        },
      ]);

      await grantRole(db, {
        targetUserId: learnerId,
        role: 'learner',
        actorUserId: null,
        actorLabel: 'Account signup',
      });
      await promoteUserToAdminByEmail(db, 'sole-admin@studytree.example');
      await recordUserSignIn(db, learnerId, new Date('2026-12-10T12:00:00.000Z'));

      await tenantRouter.provisionTenantForUser(learnerId);
      await tenantRouter.provisionTenantForUser(noPassId);
      const { db: adminTenantDb } = await tenantRouter.provisionTenantForUser(soleAdminId);
      await upsertLearnerProfile(adminTenantDb, {
        userId: soleAdminId,
        ageBand: '18_plus',
        guardianConfirmed: false,
        learnLayout: 'compact',
      });

      const signOutSpy = vi.fn(async () => undefined);
      const deleteAction = createAccountDeleteAction({
        controlDb: db,
        tenantRouter,
        signOut: signOutSpy,
      });

      const loadFn = createAccountLoad({ controlDb: db, tenantRouter });
      const loaded = await loadFn({
        locals: makeAuthLocals(learnerId, 'Maya Delete', 'maya-del@studytree.example', ['learner']),
        url: new URL('https://studytree.example/account'),
        cookies: makeCookies().cookies,
      });
      expect(loaded.lastSignInAt).toBe('2026-12-10T12:00:00.000Z');

      const guestThrown = await catchRedirectOrError(() =>
        deleteAction({
          locals: { roles: [] },
          url: new URL('https://studytree.example/account'),
          request: makeFormRequest([['password', validPassword]]),
          cookies: makeCookies().cookies,
        }),
      );
      expect(guestThrown.status).toBe(303);
      expect(guestThrown.location).toBe('/login?redirectTo=%2Faccount');

      const learnerLocals = makeAuthLocals(learnerId, 'Maya Delete', 'maya-del@studytree.example', [
        'learner',
      ]);
      const invalidPayloads: readonly [string, string][][] = [
        [],
        [['password', '']],
        [['password', 'wrong-password']],
        [['password', `${'a'.repeat(129)}`]],
        [['password', 'bad\0pass']],
      ];
      for (const payload of invalidPayloads) {
        const res = await deleteAction({
          locals: learnerLocals,
          url: new URL('https://studytree.example/account'),
          request: makeFormRequest(payload),
          cookies: makeCookies().cookies,
        });
        expect(res.status).toBe(400);
        expect(res.data.deleteError).toBeTruthy();
      }
      expect(await db.select().from(user).where(eq(user.id, learnerId))).toHaveLength(1);

      const noPassRes = await deleteAction({
        locals: makeAuthLocals(noPassId, 'No Password', 'nopass@studytree.example', ['learner']),
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['password', validPassword]]),
        cookies: makeCookies().cookies,
      });
      expect(noPassRes.status).toBe(400);
      expect(await db.select().from(user).where(eq(user.id, noPassId))).toHaveLength(1);

      const { cookies: adminCookies, store: adminCookieStore } = makeCookies();
      adminCookieStore.set('better-auth.session_token', 'admin-sess-tok');
      const soleAdminRes = await deleteAction({
        locals: makeAuthLocals(soleAdminId, 'Sole Admin', 'sole-admin@studytree.example', [
          'learner',
          'admin',
        ]),
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['password', validPassword]]),
        cookies: adminCookies,
      });
      expect(soleAdminRes.status).toBe(400);
      expect(soleAdminRes.data.deleteError).toBe(
        'Promote another administrator before deleting the last admin account.',
      );
      expect(adminCookieStore.get('better-auth.session_token')).toBe('admin-sess-tok');
      expect(await db.select().from(user).where(eq(user.id, soleAdminId))).toHaveLength(1);
      const [soleAdminTenant] = await db
        .select()
        .from(userTenant)
        .where(eq(userTenant.userId, soleAdminId));
      expect(soleAdminTenant?.status).toBe('active');
      expect(
        (await getLearnerProfile(await tenantRouter.getTenantDb(soleAdminId), soleAdminId))
          ?.learnLayout,
      ).toBe('compact');

      const { cookies: learnerCookies, store: learnerCookieStore } = makeCookies();
      learnerCookieStore.set('better-auth.session_token', 'learner-tok');
      learnerCookieStore.set('__Secure-better-auth.session_token', 'secure-learner-tok');

      const deleteThrown = await catchRedirectOrError(() =>
        deleteAction({
          locals: learnerLocals,
          url: new URL('https://studytree.example/account'),
          request: makeFormRequest([['password', validPassword]]),
          cookies: learnerCookies,
        }),
      );
      expect(deleteThrown.status).toBe(303);
      expect(deleteThrown.location).toBe('/?accountDeleted=1');
      expect(deleteThrown.location).not.toContain('maya');
      expect(signOutSpy).toHaveBeenCalledTimes(1);
      expect(learnerCookieStore.has('better-auth.session_token')).toBe(false);
      expect(learnerCookieStore.has('__Secure-better-auth.session_token')).toBe(false);
      expect(await db.select().from(user).where(eq(user.id, learnerId))).toHaveLength(0);
    } finally {
      client.close();
    }
  });

  it('login load exposes passwordReset flag only when query equals 1 and signup tolerates verification email failure', async () => {
    const loginLoad = createLoginLoad();
    expect(
      loginLoad({
        locals: { roles: [] },
        url: new URL('https://studytree.example/login?passwordReset=1'),
      }),
    ).toEqual({
      redirectTo: '/learn',
      passwordReset: true,
    });
    expect(
      loginLoad({
        locals: { roles: [] },
        url: new URL('https://studytree.example/login?passwordReset=yes'),
      }),
    ).toEqual({
      redirectTo: '/learn',
      passwordReset: false,
    });

    const { client, db, tenantRouter } = await setupEnv();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      let createdUserId = '';
      const action = createSignupAction({
        controlDb: db,
        tenantRouter,
        signUpEmail: async ({ name, email }) => {
          createdUserId = createEntityId('user');
          await db.insert(user).values({ id: createdUserId, name, email });
          return { user: { id: createdUserId } };
        },
        sendVerificationEmail: async () => {
          throw new Error('Mail relay unavailable');
        },
      });

      const thrown = await catchRedirectOrError(() =>
        action({
          request: makeFormRequest([
            ['displayName', 'Sam Resilient'],
            ['email', 'sam-resilient@studytree.example'],
            ['password', 'strong-pass-123'],
            ['ageBand', '18_plus'],
            ['termsAccepted', 'on'],
          ]),
        }),
      );
      expect(thrown.status).toBe(303);
      expect(thrown.location).toBe('/learn');
      expect(await getUserRoles(db, createdUserId)).toEqual(['learner']);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('sam-resilient@studytree.example');
    } finally {
      warnSpy.mockRestore();
      client.close();
    }
  });
});

describe('auth, account, and admin rate-limiting abuse resistance', () => {
  it('/signup rate-limits on the 6th valid signup per IP before signUpEmail or tenant provisioning, ignoring spoofed XFF', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const now = new Date('2026-12-14T17:00:00.000Z');
      const signUpEmail = vi.fn(async ({ name, email }: { name: string; email: string }) => {
        const id = createEntityId('user');
        await db.insert(user).values({ id, name, email });
        return { user: { id } };
      });
      const provisionSpy = vi.fn(tenantRouter.provisionTenantForUser);
      const trackedRouter = { ...tenantRouter, provisionTenantForUser: provisionSpy };

      const action = createSignupAction({
        controlDb: db,
        rateLimitDb: db,
        now: () => now,
        tenantRouter: trackedRouter,
        signUpEmail,
      });

      for (let i = 0; i < 3; i += 1) {
        const invalidRes = await action({
          request: makeFormRequest(
            [
              ['displayName', 'Kid'],
              ['email', `kid${i}@example.org`],
              ['password', 'strong-pass-123'],
              ['ageBand', 'under_13'],
            ],
            { 'cf-connecting-ip': '203.0.113.51' },
          ),
        });
        expect(invalidRes.status).toBe(400);
      }
      expect(signUpEmail).toHaveBeenCalledTimes(0);

      for (let i = 0; i < 5; i += 1) {
        const thrown = await catchRedirectOrError(() =>
          action({
            request: makeFormRequest(
              [
                ['displayName', `Adult ${i}`],
                ['email', `adult-${i}@example.org`],
                ['password', 'strong-pass-123'],
                ['ageBand', '18_plus'],
                ['termsAccepted', 'on'],
              ],
              {
                'cf-connecting-ip': '203.0.113.51',
                'x-forwarded-for': `198.51.100.${i + 1}`,
              },
            ),
          }),
        );
        expect(thrown.status).toBe(303);
      }
      expect(signUpEmail).toHaveBeenCalledTimes(5);
      expect(provisionSpy).toHaveBeenCalledTimes(0);

      const headers: Record<string, string> = {};
      const blocked = await action({
        request: makeFormRequest(
          [
            ['displayName', 'Adult Six'],
            ['email', 'adult-6@example.org'],
            ['password', 'strong-pass-123'],
            ['ageBand', '18_plus'],
            ['termsAccepted', 'on'],
          ],
          {
            'cf-connecting-ip': '203.0.113.51',
            'x-forwarded-for': '198.51.100.200',
          },
        ),
        setHeaders: (h) => Object.assign(headers, h),
      });
      expect(blocked.status).toBe(429);
      expect(blocked.data.formError).toContain('Too many signup attempts');
      expect(Number(headers['Retry-After'])).toBeGreaterThan(0);
      expect(signUpEmail).toHaveBeenCalledTimes(5);
      expect(provisionSpy).toHaveBeenCalledTimes(0);
    } finally {
      client.close();
    }
  });

  it('/login returns identical neutral 429 messages for IP and email limits before calling signInEmail', async () => {
    const { client, db } = await setupEnv();
    try {
      const now = new Date('2026-12-14T18:00:00.000Z');
      const signInSpy = vi.fn(async () => {
        throw new Error('Bad credentials');
      });

      const loginAction = createLoginAction({
        controlDb: db,
        rateLimitDb: db,
        now: () => now,
        signInEmail: signInSpy,
      });

      for (let i = 0; i < 8; i += 1) {
        const res = await loginAction({
          request: makeFormRequest(
            [
              ['email', i % 2 === 0 ? 'target@example.org' : 'TARGET@EXAMPLE.ORG'],
              ['password', `guess-${i}`],
            ],
            { 'cf-connecting-ip': `203.0.113.${i + 1}` },
          ),
        });
        expect(res.status).toBe(400);
      }
      expect(signInSpy).toHaveBeenCalledTimes(8);

      const emailHeaders: Record<string, string> = {};
      const emailLimited = await loginAction({
        request: makeFormRequest(
          [
            ['email', 'target@example.org'],
            ['password', 'guess-9'],
          ],
          { 'cf-connecting-ip': '203.0.113.99' },
        ),
        setHeaders: (h) => Object.assign(emailHeaders, h),
      });
      expect(emailLimited.status).toBe(429);
      expect(Number(emailHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(signInSpy).toHaveBeenCalledTimes(8);

      for (let i = 0; i < 15; i += 1) {
        const res = await loginAction({
          request: makeFormRequest(
            [
              ['email', `sprayed-${i}@example.org`],
              ['password', 'guess-pass'],
            ],
            { 'cf-connecting-ip': '203.0.113.200' },
          ),
        });
        expect(res.status).toBe(400);
      }
      expect(signInSpy).toHaveBeenCalledTimes(23);

      const ipHeaders: Record<string, string> = {};
      const ipLimited = await loginAction({
        request: makeFormRequest(
          [
            ['email', 'fresh-victim@example.org'],
            ['password', 'guess-pass'],
          ],
          { 'cf-connecting-ip': '203.0.113.200' },
        ),
        setHeaders: (h) => Object.assign(ipHeaders, h),
      });
      expect(ipLimited.status).toBe(429);
      expect(Number(ipHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(ipLimited.data.formError).toBe(emailLimited.data.formError);
      expect(signInSpy).toHaveBeenCalledTimes(23);
    } finally {
      client.close();
    }
  });

  it('/account?/deleteAccount returns 429 on the 6th bad password before running scrypt verifyPassword', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const now = new Date('2026-12-14T19:00:00.000Z');
      const uid = createEntityId('user');
      await db.insert(user).values({ id: uid, name: 'Maya Lock', email: 'maya-lock@example.org' });
      await db.insert(account).values({
        id: createEntityId('account'),
        userId: uid,
        accountId: uid,
        providerId: 'credential',
        password: 'stored-scrypt-hash',
      });

      const verifySpy = vi.fn(async () => false);
      const deleteAction = createAccountDeleteAction({
        controlDb: db,
        rateLimitDb: db,
        now: () => now,
        tenantRouter,
        verifyPassword: verifySpy,
      });

      const locals = makeAuthLocals(uid, 'Maya Lock', 'maya-lock@example.org', ['learner']);
      for (let i = 0; i < 5; i += 1) {
        const res = await deleteAction({
          locals,
          url: new URL('https://studytree.example/account'),
          request: makeFormRequest([['password', `wrong-${i}`]]),
          cookies: makeCookies().cookies,
        });
        expect(res.status).toBe(400);
      }
      expect(verifySpy).toHaveBeenCalledTimes(5);

      const headers: Record<string, string> = {};
      const blocked = await deleteAction({
        locals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['password', 'sixth-attempt']]),
        cookies: makeCookies().cookies,
        setHeaders: (h) => Object.assign(headers, h),
      });
      expect(blocked.status).toBe(429);
      expect(blocked.data.deleteError).toContain('Too many deletion attempts');
      expect(Number(headers['Retry-After'])).toBeGreaterThan(0);
      expect(verifySpy).toHaveBeenCalledTimes(5);
    } finally {
      client.close();
    }
  });

  it('enforces shared 20/5m account mutation limits and 30/5m admin mutation limits with Retry-After', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    try {
      const now = new Date('2026-12-14T20:00:00.000Z');
      const adminId = createEntityId('user');
      const learnerId = createEntityId('user');
      await db.insert(user).values([
        { id: adminId, name: 'Admin Rate', email: 'admin-rate@example.org' },
        { id: learnerId, name: 'Learner Rate', email: 'learner-rate@example.org' },
      ]);
      await grantRole(db, {
        targetUserId: adminId,
        role: 'admin',
        actorUserId: null,
        actorLabel: 'System seed',
      });
      const { db: tenantDb } = await tenantRouter.provisionTenantForUser(learnerId);
      await upsertLearnerProfile(tenantDb, {
        userId: learnerId,
        ageBand: '18_plus',
        guardianConfirmed: false,
        learnLayout: 'default',
      });

      const updateRoles = createAccountUpdateRolesAction({
        controlDb: db,
        rateLimitDb: db,
        now: () => now,
        tenantRouter,
      });
      const updateLayout = createAccountUpdateLayoutAction({
        controlDb: db,
        rateLimitDb: db,
        now: () => now,
        tenantRouter,
      });
      const learnerLocals = makeAuthLocals(learnerId, 'Learner Rate', 'learner-rate@example.org', [
        'learner',
      ]);

      for (let i = 0; i < 10; i += 1) {
        const r = await updateRoles({
          locals: learnerLocals,
          url: new URL('https://studytree.example/account'),
          request: makeFormRequest(i % 2 === 0 ? [['parent', 'on']] : []),
        });
        expect('rolesSaved' in r && r.rolesSaved).toBe(true);
      }
      for (let i = 0; i < 10; i += 1) {
        const l = await updateLayout({
          locals: learnerLocals,
          url: new URL('https://studytree.example/account'),
          request: makeFormRequest([['learnLayout', i % 2 === 0 ? 'compact' : 'browse']]),
          cookies: makeCookies().cookies,
        });
        expect('layoutSaved' in l && l.layoutSaved).toBe(true);
      }

      const roleHeaders: Record<string, string> = {};
      const blockedRole = await updateRoles({
        locals: learnerLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['parent', 'on']]),
        setHeaders: (h) => Object.assign(roleHeaders, h),
      });
      expect('status' in blockedRole && blockedRole.status).toBe(429);
      expect(Number(roleHeaders['Retry-After'])).toBeGreaterThan(0);

      const layoutHeaders: Record<string, string> = {};
      const blockedLayout = await updateLayout({
        locals: learnerLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['learnLayout', 'default']]),
        cookies: makeCookies().cookies,
        setHeaders: (h) => Object.assign(layoutHeaders, h),
      });
      expect('status' in blockedLayout && blockedLayout.status).toBe(429);
      expect(Number(layoutHeaders['Retry-After'])).toBeGreaterThan(0);

      const mutateRole = createAdminMutateRoleAction({
        controlDb: db,
        rateLimitDb: db,
        now: () => now,
      });
      const adminLocals = makeAuthLocals(adminId, 'Admin Rate', 'admin-rate@example.org', [
        'learner',
        'admin',
      ]);

      for (let i = 0; i < 30; i += 1) {
        const res = await mutateRole({
          locals: adminLocals,
          url: new URL('https://studytree.example/admin'),
          request: makeFormRequest([
            ['targetUserId', learnerId],
            ['role', 'reviewer'],
            ['action', i % 2 === 0 ? 'grant' : 'revoke'],
          ]),
        });
        expect('tone' in res && res.tone).toBe('success');
      }

      const adminHeaders: Record<string, string> = {};
      const blockedAdmin = await mutateRole({
        locals: adminLocals,
        url: new URL('https://studytree.example/admin'),
        request: makeFormRequest([
          ['targetUserId', learnerId],
          ['role', 'reviewer'],
          ['action', 'grant'],
        ]),
        setHeaders: (h) => Object.assign(adminHeaders, h),
      });
      expect('status' in blockedAdmin && blockedAdmin.status).toBe(429);
      if ('data' in blockedAdmin) {
        expect(blockedAdmin.data.tone).toBe('error');
        expect(blockedAdmin.data.message).toContain('Too many role changes');
      }
      expect(Number(adminHeaders['Retry-After'])).toBeGreaterThan(0);
    } finally {
      client.close();
    }
  });

  it('returns truthful 503 with Retry-After and unavailable message on degraded rate-limit DB across /signup, /login, /account, and /admin', async () => {
    const { client, db, tenantRouter } = await setupEnv();
    const emptyRateLimitClient = createClient({ url: ':memory:' });
    const missingTableRateLimitDb: ControlDb = createControlDb(emptyRateLimitClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const signUpSpy = vi.fn(async () => ({ user: { id: createEntityId('user') } }));
      const signupAction = createSignupAction({
        controlDb: db,
        rateLimitDb: missingTableRateLimitDb,
        tenantRouter,
        signUpEmail: signUpSpy,
      });

      const signupHeaders: Record<string, string> = {};
      const signupRes = await signupAction({
        request: makeFormRequest([
          ['displayName', 'Degraded Signup'],
          ['email', 'degraded-signup@example.org'],
          ['password', 'strong-pass-123'],
          ['ageBand', '18_plus'],
          ['termsAccepted', 'on'],
        ]),
        setHeaders: (h) => Object.assign(signupHeaders, h),
      });
      expect(signupRes.status).toBe(503);
      expect(signupRes.data.formError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      expect(signupRes.data.formError).not.toContain('Too many');
      expect(Number(signupHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(signUpSpy).not.toHaveBeenCalled();

      const throwingRateLimitDb = {
        insert() {
          throw new Error('SQLITE_BUSY: database is locked');
        },
      } as unknown as ControlDb;
      const signInSpy = vi.fn(async () => ({ ok: true }));
      const loginAction = createLoginAction({
        controlDb: db,
        rateLimitDb: throwingRateLimitDb,
        signInEmail: signInSpy,
      });

      const loginHeaders: Record<string, string> = {};
      const loginRes = await loginAction({
        request: makeFormRequest([
          ['email', 'degraded-login@example.org'],
          ['password', 'strong-pass-123'],
        ]),
        setHeaders: (h) => Object.assign(loginHeaders, h),
      });
      expect(loginRes.status).toBe(503);
      expect(loginRes.data.formError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      expect(loginRes.data.formError).not.toContain('Too many');
      expect(Number(loginHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(signInSpy).not.toHaveBeenCalled();

      const userId = createEntityId('user');
      const learnerLocals = makeAuthLocals(userId, 'Maya Degraded', 'maya@example.org', [
        'learner',
      ]);

      const updateRoles = createAccountUpdateRolesAction({
        controlDb: db,
        rateLimitDb: missingTableRateLimitDb,
        tenantRouter,
      });
      const roleHeaders: Record<string, string> = {};
      const roleRes = await updateRoles({
        locals: learnerLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['parent', 'on']]),
        setHeaders: (h) => Object.assign(roleHeaders, h),
      });
      expect('status' in roleRes && roleRes.status).toBe(503);
      if ('data' in roleRes) {
        expect(roleRes.data.roleError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      }
      expect(Number(roleHeaders['Retry-After'])).toBeGreaterThan(0);

      const updateLayout = createAccountUpdateLayoutAction({
        controlDb: db,
        rateLimitDb: missingTableRateLimitDb,
        tenantRouter,
      });
      const layoutHeaders: Record<string, string> = {};
      const layoutRes = await updateLayout({
        locals: learnerLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['learnLayout', 'compact']]),
        cookies: makeCookies().cookies,
        setHeaders: (h) => Object.assign(layoutHeaders, h),
      });
      expect('status' in layoutRes && layoutRes.status).toBe(503);
      if ('data' in layoutRes) {
        expect(layoutRes.data.layoutError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      }
      expect(Number(layoutHeaders['Retry-After'])).toBeGreaterThan(0);

      const verifySpy = vi.fn(async () => true);
      const deleteAction = createAccountDeleteAction({
        controlDb: db,
        rateLimitDb: missingTableRateLimitDb,
        tenantRouter,
        verifyPassword: verifySpy,
      });
      const deleteHeaders: Record<string, string> = {};
      const deleteRes = await deleteAction({
        locals: learnerLocals,
        url: new URL('https://studytree.example/account'),
        request: makeFormRequest([['password', 'strong-pass-123']]),
        cookies: makeCookies().cookies,
        setHeaders: (h) => Object.assign(deleteHeaders, h),
      });
      expect(deleteRes.status).toBe(503);
      expect(deleteRes.data.deleteError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      expect(Number(deleteHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(verifySpy).not.toHaveBeenCalled();

      const adminLocals = makeAuthLocals(userId, 'Admin Degraded', 'admin@example.org', [
        'learner',
        'admin',
      ]);
      const mutateRole = createAdminMutateRoleAction({
        controlDb: db,
        rateLimitDb: missingTableRateLimitDb,
      });
      const adminHeaders: Record<string, string> = {};
      const adminRes = await mutateRole({
        locals: adminLocals,
        url: new URL('https://studytree.example/admin'),
        request: makeFormRequest([
          ['targetUserId', createEntityId('user')],
          ['role', 'reviewer'],
          ['action', 'grant'],
        ]),
        setHeaders: (h) => Object.assign(adminHeaders, h),
      });
      expect('status' in adminRes && adminRes.status).toBe(503);
      if ('data' in adminRes) {
        expect(adminRes.data.tone).toBe('error');
        expect(adminRes.data.message).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      }
      expect(Number(adminHeaders['Retry-After'])).toBeGreaterThan(0);
    } finally {
      warnSpy.mockRestore();
      emptyRateLimitClient.close();
      client.close();
    }
  });
});
