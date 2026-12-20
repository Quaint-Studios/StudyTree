import { createClient } from '@libsql/client/node';
import { isActionFailure, type Cookies } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { isAnalyticsAllowedByAccount } from '#lib/domain/analytics/index.ts';
import {
  CURRENT_TERMS_VERSION,
  getUserProfile,
  upsertLearnerProfile,
  upsertUserProfileOnSignup,
} from '#lib/server/auth/profile.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { user as controlUser, userRole } from '#lib/server/db/control/schema.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import { createTenantDb, type TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { ACTIVE_PROFILE_COOKIE, signActiveProfileCookie } from '#lib/server/family/session.ts';
import {
  confirmParentalConsentByToken,
  createChildProfile,
  createOrRefreshPendingParentalConsent,
} from '#lib/server/family/store.ts';
import { recordLessonCompletion } from '#lib/server/progress/store.ts';
import { RATE_LIMIT_UNAVAILABLE_MESSAGE } from '#lib/server/security/rate-limit.ts';
import { _createLearnLoad, _createSetLayoutAction, _LEARN_LAYOUT_COOKIE } from './+page.server.ts';

type CookieSetOptions = Parameters<Cookies['set']>[2];
type CookieDeleteOptions = Parameters<Cookies['delete']>[1];

function makeCookies(initial: Record<string, string | undefined> = {}) {
  const store = new Map<string, { value: string; options: CookieSetOptions }>();
  const deleted = new Map<string, CookieDeleteOptions>();
  return {
    get: (name: string) => {
      if (deleted.has(name)) {
        return undefined;
      }
      return store.get(name)?.value ?? initial[name];
    },
    set: (name: string, value: string, options: CookieSetOptions) => {
      deleted.delete(name);
      store.set(name, { value, options });
    },
    delete: (name: string, options: CookieDeleteOptions) => {
      store.delete(name);
      deleted.set(name, options);
    },
    getSetCall: (name: string) => store.get(name),
    getDeleteCall: (name: string) => deleted.get(name),
  };
}

function makeLayoutRequest(value: string): Request {
  const formData = new FormData();
  formData.set('learnLayout', value);
  return new Request('http://localhost/learn?/setLayout', {
    method: 'POST',
    body: formData,
  });
}

async function createInMemoryTenantRouter() {
  const client = createClient({ url: ':memory:' });
  await ensureTenantSchema(client);
  const db = createTenantDb(client);

  const router: TenantDbRouter = {
    provisionTenantForUser: async () => {
      throw new Error('Not needed in test');
    },
    getExistingTenantDb: async () => db,
    getOrProvisionTenantDb: async () => db,
    getTenantDb: async () => db,
    dropTenantForUser: async () => false,
  };

  return { client, db, router };
}

async function createInMemoryControlDb() {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const db = createControlDb(client);
  await db.insert(controlUser).values({
    id: sampleUser.id,
    name: sampleUser.name,
    email: sampleUser.email,
    emailVerified: true,
  });
  return { client, db };
}

const sampleUser = {
  id: 'usr_01j9x7k0000000000000000001',
  name: 'Maya Chen',
  email: 'maya@studytree.example',
  emailVerified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const sampleSession = {
  id: 'ses_01j9x7k0000000000000000001',
  userId: sampleUser.id,
  token: 'test-session-token',
  expiresAt: new Date(Date.now() + 3_600_000),
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('/learn server load and setLayout action', () => {
  it('allows guests with canonical default layout, respects valid cookie values, and skips tenant DB calls', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    const getExistingSpy = vi.fn(router.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(router.getOrProvisionTenantDb);
    const mockRouter: TenantDbRouter = {
      ...router,
      getExistingTenantDb: getExistingSpy,
      getOrProvisionTenantDb: getOrProvisionSpy,
    };
    const load = _createLearnLoad({
      controlDb: control.db,
      tenantRouter: mockRouter,
    });

    try {
      const firstVisit = await load({
        locals: { user: undefined, roles: [] },
        cookies: makeCookies({}),
      });
      expect(firstVisit.user).toBeNull();
      expect(firstVisit.initialLayout).toBe('default');
      expect(firstVisit.learnLayout).toBe('default');
      expect(firstVisit.lessonProgressById).toEqual({});

      const withCookie = await load({
        locals: { user: undefined, roles: [] },
        cookies: makeCookies({ [_LEARN_LAYOUT_COOKIE]: 'compact' }),
      });
      expect(withCookie.initialLayout).toBe('compact');
      expect(withCookie.lessonProgressById).toEqual({});

      const tampered = await load({
        locals: { user: undefined, roles: [] },
        cookies: makeCookies({ [_LEARN_LAYOUT_COOKIE]: 'invalid-layout' }),
      });
      expect(tampered.initialLayout).toBe('default');
      expect(tampered.lessonProgressById).toEqual({});
      expect(getExistingSpy).not.toHaveBeenCalled();
      expect(getOrProvisionSpy).not.toHaveBeenCalled();
    } finally {
      control.client.close();
      client.close();
    }
  });

  it('resolves signed-in learnLayout via Control DB (with legacy read-repair) and lessonProgressById via getExistingTenantDb without provisioning', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      await upsertLearnerProfile(db, {
        userId: sampleUser.id,
        ageBand: '18_plus',
        guardianConfirmed: false,
        learnLayout: 'browse',
      });
      const completedAt = new Date('2026-12-14T16:00:00.000Z');
      await recordLessonCompletion(
        db,
        {
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        },
        { now: completedAt },
      );

      const getExistingSpy = vi.fn(router.getExistingTenantDb);
      const getOrProvisionSpy = vi.fn(router.getOrProvisionTenantDb);
      const mockRouter: TenantDbRouter = {
        ...router,
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      };
      const load = _createLearnLoad({
        controlDb: control.db,
        tenantRouter: mockRouter,
      });
      const loaded = await load({
        locals: { user: sampleUser, roles: ['parent', 'learner'] },
        cookies: makeCookies({}),
      });

      expect(getExistingSpy).toHaveBeenCalledTimes(1);
      expect(getOrProvisionSpy).not.toHaveBeenCalled();
      expect(loaded.user).toEqual({
        id: sampleUser.id,
        name: 'Maya Chen',
        email: 'maya@studytree.example',
      });
      expect(loaded.roles).toEqual(['learner', 'parent']);
      expect(loaded.initialLayout).toBe('browse');
      expect(loaded.lessonProgressById).toEqual({
        'math-s1-01-subitizing': {
          profileId: 'self',
          lessonId: 'math-s1-01-subitizing',
          status: 'mastered',
          sessionsCompleted: 1,
          bestTier: 'strong',
          lastTier: 'strong',
          lastMode: 'flash',
          lastCompletedAt: completedAt.toISOString(),
          updatedAt: completedAt.toISOString(),
        },
      });

      // Zero-tenant account with Control DB user_profile returns empty progress and never provisions.
      const zeroTenantExistingSpy = vi.fn(async () => null);
      const zeroTenantProvisionSpy = vi.fn(async () => {
        throw new Error('must not provision');
      });
      const zeroTenantRouter: TenantDbRouter = {
        provisionTenantForUser: async () => {
          throw new Error('must not provision');
        },
        getExistingTenantDb: zeroTenantExistingSpy,
        getOrProvisionTenantDb: zeroTenantProvisionSpy,
        getTenantDb: zeroTenantProvisionSpy,
        dropTenantForUser: async () => false,
      };
      const zeroTenantLoad = _createLearnLoad({
        controlDb: control.db,
        tenantRouter: zeroTenantRouter,
      });
      const zeroTenantLoaded = await zeroTenantLoad({
        locals: { user: sampleUser, roles: ['learner'] },
        cookies: makeCookies({}),
      });
      expect(zeroTenantLoaded.initialLayout).toBe('browse');
      expect(zeroTenantLoaded.lessonProgressById).toEqual({});
      expect(zeroTenantExistingSpy).toHaveBeenCalledTimes(1);
      expect(zeroTenantProvisionSpy).not.toHaveBeenCalled();

      const emptyControlClient = createClient({ url: ':memory:' });
      const brokenControlDb = createControlDb(emptyControlClient);
      try {
        const failingRouter: TenantDbRouter = {
          provisionTenantForUser: async () => {
            throw new Error('offline');
          },
          getExistingTenantDb: async () => {
            throw new Error('tenant offline');
          },
          getOrProvisionTenantDb: async () => {
            throw new Error('tenant offline');
          },
          getTenantDb: async () => {
            throw new Error('tenant offline');
          },
          dropTenantForUser: async () => false,
        };
        const failingLoad = _createLearnLoad({
          controlDb: brokenControlDb,
          tenantRouter: failingRouter,
        });
        const fallback = await failingLoad({
          locals: { user: sampleUser, roles: ['learner'] },
          cookies: makeCookies({ [_LEARN_LAYOUT_COOKIE]: 'compact' }),
        });
        expect(fallback.initialLayout).toBe('compact');
        expect(fallback.lessonProgressById).toEqual({});
      } finally {
        emptyControlClient.close();
      }
    } finally {
      warnSpy.mockRestore();
      control.client.close();
      client.close();
    }
  });

  it('normalizes legacy subitizing progress rows into canonical lessonProgressById on /learn load', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    try {
      const completedAt = new Date('2026-12-12T14:00:00.000Z');
      await client.execute({
        sql: `INSERT INTO lesson_progress (
          profile_id, lesson_id, status, sessions_completed, best_tier, last_tier, last_mode,
          last_completed_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          'self',
          'subitizing',
          'completed',
          2,
          'developing',
          'struggle',
          'steady',
          completedAt.getTime(),
          completedAt.getTime(),
          completedAt.getTime(),
        ],
      });

      const load = _createLearnLoad({ controlDb: control.db, tenantRouter: router });
      const loaded = await load({
        locals: { user: sampleUser, roles: ['learner'] },
        cookies: makeCookies({}),
      });

      expect(loaded.lessonProgressById).toEqual({
        'math-s1-01-subitizing': {
          profileId: 'self',
          lessonId: 'math-s1-01-subitizing',
          status: 'completed',
          sessionsCompleted: 2,
          bestTier: 'growing',
          lastTier: 'tricky',
          lastMode: 'steady',
          lastCompletedAt: completedAt.toISOString(),
          updatedAt: completedAt.toISOString(),
        },
      });
    } finally {
      control.client.close();
      client.close();
    }
  });

  it('fails closed without exposing parent progress when a signed child cookie encounters a transient Control DB outage', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
    const degradedControlClient = createClient({ url: ':memory:' });
    const degradedControlDb = createControlDb(degradedControlClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const secret = 'test-learn-active-profile-secret-0123456789';

    try {
      const completedAt = new Date('2026-12-14T16:30:00.000Z');
      await recordLessonCompletion(
        db,
        {
          lessonId: 'math-s1-01-subitizing',
          completionTier: 'strong',
          practiceMode: 'flash',
        },
        { profileId: 'self', now: completedAt },
      );

      const signedChildCookie = await signActiveProfileCookie(
        sampleSession.id,
        'chd_0123456789abcdef0123456789abcdef',
        secret,
      );

      const load = _createLearnLoad({
        tenantRouter: router,
        controlDb: degradedControlDb,
        secret,
      });

      const outageCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: signedChildCookie });
      const outageLoaded = await load({
        locals: { user: sampleUser, session: sampleSession, roles: ['parent', 'learner'] },
        cookies: outageCookies,
      });
      expect(outageLoaded.lessonProgressById).toEqual({});
      expect(Object.getPrototypeOf(outageLoaded.lessonProgressById)).toBe(Object.prototype);
      expect(outageCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toBeUndefined();

      const missingSessionCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: signedChildCookie });
      const missingSessionLoaded = await load({
        locals: { user: sampleUser, roles: ['parent', 'learner'] },
        cookies: missingSessionCookies,
      });
      expect(missingSessionLoaded.lessonProgressById).toEqual({});
      expect(missingSessionCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toBeUndefined();

      const tamperedCookies = makeCookies({
        [ACTIVE_PROFILE_COOKIE]: 'v1.chd_0123456789abcdef0123456789abcdef.tampered',
      });
      const tamperedLoaded = await load({
        locals: { user: sampleUser, session: sampleSession, roles: ['parent', 'learner'] },
        cookies: tamperedCookies,
      });
      expect(tamperedCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toEqual({ path: '/' });
      expect(tamperedLoaded.lessonProgressById['math-s1-01-subitizing']?.status).toBe('mastered');

      const normalLoaded = await load({
        locals: { user: sampleUser, session: sampleSession, roles: ['parent', 'learner'] },
        cookies: makeCookies({}),
      });
      expect(normalLoaded.lessonProgressById['math-s1-01-subitizing']?.status).toBe('mastered');
    } finally {
      warnSpy.mockRestore();
      degradedControlClient.close();
      client.close();
    }
  });

  it('keeps lessonProgressById a plain devalue-safe object and skips forbidden prototype keys', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    try {
      const completedAt = new Date('2026-12-14T17:00:00.000Z');
      for (const lessonId of ['__proto__', 'constructor', 'prototype', 'math-s1-01-subitizing']) {
        await client.execute({
          sql: `INSERT INTO lesson_progress (
            profile_id, lesson_id, status, sessions_completed, best_tier, last_tier, last_mode,
            last_completed_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            'self',
            lessonId,
            'mastered',
            1,
            'strong',
            'strong',
            'flash',
            completedAt.getTime(),
            completedAt.getTime(),
            completedAt.getTime(),
          ],
        });
      }

      const load = _createLearnLoad({ controlDb: control.db, tenantRouter: router });
      const loaded = await load({
        locals: { user: sampleUser, session: sampleSession, roles: ['learner'] },
        cookies: makeCookies({}),
      });

      expect(Object.getPrototypeOf(loaded.lessonProgressById)).toBe(Object.prototype);
      expect(Object.keys(loaded.lessonProgressById)).toEqual(['math-s1-01-subitizing']);
      expect(Object.hasOwn(loaded.lessonProgressById, '__proto__')).toBe(false);
      expect(Object.hasOwn(loaded.lessonProgressById, 'constructor')).toBe(false);
      expect(Object.hasOwn(loaded.lessonProgressById, 'prototype')).toBe(false);
      expect(loaded.lessonProgressById['math-s1-01-subitizing']?.status).toBe('mastered');
    } finally {
      control.client.close();
      client.close();
    }
  });

  it('persists layout cookie with protocol-aware secure flag for guests and syncs Control DB user_profile for signed-in users without touching tenant DB', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    const getExistingSpy = vi.fn(router.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(router.getOrProvisionTenantDb);
    const mockRouter: TenantDbRouter = {
      ...router,
      getExistingTenantDb: getExistingSpy,
      getOrProvisionTenantDb: getOrProvisionSpy,
    };
    const setLayout = _createSetLayoutAction({
      tenantRouter: mockRouter,
      controlDb: control.db,
    });

    try {
      const guestCookies = makeCookies();
      const guestResult = await setLayout({
        locals: { user: undefined },
        request: makeLayoutRequest('compact'),
        url: new URL('http://localhost/learn?/setLayout'),
        cookies: guestCookies,
      });

      expect(guestResult).toEqual({ layoutSaved: true, learnLayout: 'compact' });
      expect(guestCookies.getSetCall(_LEARN_LAYOUT_COOKIE)).toEqual({
        value: 'compact',
        options: {
          path: '/',
          sameSite: 'lax',
          httpOnly: false,
          secure: false,
          maxAge: 60 * 60 * 24 * 365,
        },
      });

      const acceptedAt = new Date('2026-12-20T00:00:00.000Z');
      await upsertUserProfileOnSignup(control.db, {
        userId: sampleUser.id,
        ageBand: '13_to_17',
        learnLayout: 'default',
        termsAcceptedAt: acceptedAt,
        termsVersion: CURRENT_TERMS_VERSION,
      });

      const evictUserProfile = vi.fn();
      const userCookies = makeCookies();
      const userResult = await setLayout({
        locals: { user: sampleUser, evictUserProfile },
        request: makeLayoutRequest('browse'),
        url: new URL('https://studytree.org/learn?/setLayout'),
        cookies: userCookies,
      });

      expect(userResult).toEqual({ layoutSaved: true, learnLayout: 'browse' });
      expect(userCookies.getSetCall(_LEARN_LAYOUT_COOKIE)).toEqual({
        value: 'browse',
        options: {
          path: '/',
          sameSite: 'lax',
          httpOnly: false,
          secure: true,
          maxAge: 60 * 60 * 24 * 365,
        },
      });

      const synced = await getUserProfile(control.db, sampleUser.id);
      expect(synced?.learnLayout).toBe('browse');
      expect(synced?.ageBand).toBe('13_to_17');
      expect(synced?.termsVersion).toBe(CURRENT_TERMS_VERSION);
      expect(evictUserProfile).toHaveBeenCalledWith(sampleUser.id);
      expect(getExistingSpy).not.toHaveBeenCalled();
      expect(getOrProvisionSpy).not.toHaveBeenCalled();
    } finally {
      control.client.close();
      client.close();
    }
  });

  it('skips persisted learnLayout writes while child mode is locked so a child cannot mutate the parent profile', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    const secret = 'test-learn-child-lock-layout-secret-0123456789';
    const now = new Date('2026-12-14T18:00:00.000Z');

    try {
      await control.db.insert(userRole).values([
        { userId: sampleUser.id, role: 'learner' },
        { userId: sampleUser.id, role: 'parent' },
      ]);
      const pending = await createOrRefreshPendingParentalConsent(control.db, sampleUser.id, now);
      expect(pending.ok).toBe(true);
      if (!pending.ok) return;
      await confirmParentalConsentByToken(control.db, sampleUser.id, pending.rawToken, now);

      await upsertUserProfileOnSignup(control.db, {
        userId: sampleUser.id,
        ageBand: '18_plus',
        learnLayout: 'browse',
        termsAcceptedAt: now,
        termsVersion: CURRENT_TERMS_VERSION,
      });
      const childRes = await createChildProfile(
        db,
        { nickname: 'Mia', avatarIcon: 'sprout', avatarColor: 'sage' },
        now,
      );
      expect(childRes.ok).toBe(true);
      if (!childRes.ok) return;

      const signedChildCookie = await signActiveProfileCookie(
        sampleSession.id,
        childRes.child.id,
        secret,
      );
      const setLayout = _createSetLayoutAction({
        tenantRouter: router,
        controlDb: control.db,
        secret,
      });

      const cookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: signedChildCookie });
      const result = await setLayout({
        locals: {
          user: sampleUser,
          session: sampleSession,
          roles: ['learner', 'parent'],
        },
        request: makeLayoutRequest('compact'),
        url: new URL('https://studytree.org/learn?/setLayout'),
        cookies,
      });

      expect(result).toEqual({ layoutSaved: true, learnLayout: 'compact' });
      expect(cookies.getSetCall(_LEARN_LAYOUT_COOKIE)?.value).toBe('compact');
      expect(cookies.getSetCall(_LEARN_LAYOUT_COOKIE)?.options?.secure).toBe(true);

      // Parent's persisted Control DB learnLayout remains untouched while child mode is locked.
      const parentProfile = await getUserProfile(control.db, sampleUser.id);
      expect(parentProfile?.learnLayout).toBe('browse');
    } finally {
      control.client.close();
      client.close();
    }
  });

  it('keeps ageBand fail-closed null when setLayout runs for a user with a missing profile', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    const setLayout = _createSetLayoutAction({ tenantRouter: router, controlDb: control.db });

    try {
      const cookies = makeCookies();
      const result = await setLayout({
        locals: { user: sampleUser },
        request: makeLayoutRequest('compact'),
        cookies,
      });

      expect(result).toEqual({ layoutSaved: true, learnLayout: 'compact' });
      expect(cookies.getSetCall(_LEARN_LAYOUT_COOKIE)?.value).toBe('compact');

      const profile = await getUserProfile(control.db, sampleUser.id);
      expect(profile?.learnLayout).toBe('compact');
      expect(profile?.ageBand).toBeNull();
      expect(isAnalyticsAllowedByAccount(profile?.ageBand ?? null, true)).toBe(false);
    } finally {
      control.client.close();
      client.close();
    }
  });

  it('sanitizes Control DB sync warnings so raw emails and SQL text are never logged', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const control = await createInMemoryControlDb();
    const { client, router } = await createInMemoryTenantRouter();
    try {
      const brokenControlDb = {
        insert() {
          const err = new Error('SQLITE_BUSY: failed for kid@example.com');
          (err as Error & { code?: string }).code = 'SQLITE_BUSY';
          throw err;
        },
      } as unknown as ControlDb;

      const setLayout = _createSetLayoutAction({
        controlDb: brokenControlDb,
        rateLimitDb: control.db,
        tenantRouter: router,
      });

      const cookies = makeCookies();
      const result = await setLayout({
        locals: { user: sampleUser },
        request: makeLayoutRequest('browse'),
        cookies,
      });

      expect(result).toEqual({ layoutSaved: true, learnLayout: 'browse' });
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('kid@example.com');
      expect(warnSpy.mock.calls[0]?.[1]).toEqual({ name: 'Error', code: 'SQLITE_BUSY' });
    } finally {
      client.close();
      control.client.close();
      warnSpy.mockRestore();
    }
  });

  it('rejects invalid and adversarial layout payloads without writing cookies', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    const setLayout = _createSetLayoutAction({ tenantRouter: router, controlDb: control.db });

    try {
      const badPayloads = ['', 'grid', 'default\0', '../browse', 'x'.repeat(256)];
      for (const payload of badPayloads) {
        const cookies = makeCookies();
        const result = await setLayout({
          locals: { user: undefined },
          request: makeLayoutRequest(payload),
          cookies,
        });

        expect(isActionFailure(result)).toBe(true);
        if (isActionFailure(result)) {
          expect(result.status).toBe(400);
          const data = result.data as unknown as { learnLayout?: string };
          expect(data.learnLayout).toBe('default');
        }
        expect(cookies.getSetCall(_LEARN_LAYOUT_COOKIE)).toBeUndefined();
      }
    } finally {
      control.client.close();
      client.close();
    }
  });

  it('rate-limits signed-in /learn?/setLayout after 20 requests in 5 minutes while exempting guests and never touching tenant DB', async () => {
    const { client: tenantClient, router } = await createInMemoryTenantRouter();
    const control = await createInMemoryControlDb();
    const now = new Date('2026-12-14T22:00:00.000Z');
    const getOrProvisionSpy = vi.fn(router.getOrProvisionTenantDb);

    const mockRouter: TenantDbRouter = { ...router, getOrProvisionTenantDb: getOrProvisionSpy };
    const setLayout = _createSetLayoutAction({
      controlDb: control.db,
      tenantRouter: mockRouter,
      rateLimitDb: control.db,
      now: () => now,
    });

    try {
      for (let i = 0; i < 25; i += 1) {
        const guestRes = await setLayout({
          locals: { user: undefined },
          request: makeLayoutRequest(i % 2 === 0 ? 'compact' : 'browse'),
          cookies: makeCookies(),
        });
        expect(isActionFailure(guestRes)).toBe(false);
      }
      expect(getOrProvisionSpy).not.toHaveBeenCalled();

      for (let i = 0; i < 20; i += 1) {
        const okRes = await setLayout({
          locals: { user: sampleUser },
          request: makeLayoutRequest(i % 2 === 0 ? 'compact' : 'browse'),
          cookies: makeCookies(),
        });
        expect(isActionFailure(okRes)).toBe(false);
      }
      expect(getOrProvisionSpy).not.toHaveBeenCalled();

      const limitedCookies = makeCookies();
      const headers: Record<string, string> = {};
      const limitedRes = await setLayout({
        locals: { user: sampleUser },
        request: makeLayoutRequest('default'),
        cookies: limitedCookies,
        setHeaders: (h) => Object.assign(headers, h),
      });
      expect(isActionFailure(limitedRes)).toBe(true);
      if (isActionFailure(limitedRes)) {
        expect(limitedRes.status).toBe(429);
        const data = limitedRes.data as unknown as { layoutError?: string };
        expect(data.layoutError).toContain('Too many layout changes');
      }
      expect(Number(headers['Retry-After'])).toBeGreaterThan(0);
      expect(limitedCookies.getSetCall(_LEARN_LAYOUT_COOKIE)).toBeUndefined();
      expect(getOrProvisionSpy).not.toHaveBeenCalled();
    } finally {
      control.client.close();
      tenantClient.close();
    }
  });

  it('returns 503 with Retry-After and unavailable message for signed-in /learn?/setLayout when rate-limit DB is degraded', async () => {
    const { client: tenantClient, router } = await createInMemoryTenantRouter();
    const emptyControlClient = createClient({ url: ':memory:' });
    const degradedRateLimitDb = createControlDb(emptyControlClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const getTenantSpy = vi.fn(router.getTenantDb);

    const setLayout = _createSetLayoutAction({
      tenantRouter: { ...router, getTenantDb: getTenantSpy },
      rateLimitDb: degradedRateLimitDb,
    });

    try {
      const guestCookies = makeCookies();
      const guestRes = await setLayout({
        locals: { user: undefined },
        request: makeLayoutRequest('compact'),
        cookies: guestCookies,
      });
      expect(guestRes).toEqual({ layoutSaved: true, learnLayout: 'compact' });

      const userCookies = makeCookies();
      const headers: Record<string, string> = {};
      const degradedRes = await setLayout({
        locals: { user: sampleUser },
        request: makeLayoutRequest('browse'),
        cookies: userCookies,
        setHeaders: (h) => Object.assign(headers, h),
      });

      expect(isActionFailure(degradedRes)).toBe(true);
      if (isActionFailure(degradedRes)) {
        expect(degradedRes.status).toBe(503);
        const data = degradedRes.data as unknown as { layoutError?: string };
        expect(data.layoutError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
        expect(data.layoutError).not.toContain('Too many');
      }
      expect(Number(headers['Retry-After'])).toBeGreaterThan(0);
      expect(userCookies.getSetCall(_LEARN_LAYOUT_COOKIE)).toBeUndefined();
      expect(getTenantSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      emptyControlClient.close();
      tenantClient.close();
    }
  });
});
