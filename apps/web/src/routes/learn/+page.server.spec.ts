import { createClient } from '@libsql/client/node';
import { isActionFailure, type Cookies } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { isAnalyticsAllowedByAccount } from '#lib/domain/analytics/index.ts';
import { getLearnerProfile, upsertLearnerProfile } from '#lib/server/auth/profile.ts';
import { createControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import { createTenantDb, type TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { recordLessonCompletion } from '#lib/server/progress/store.ts';
import { RATE_LIMIT_UNAVAILABLE_MESSAGE } from '#lib/server/security/rate-limit.ts';
import { _createLearnLoad, _createSetLayoutAction, _LEARN_LAYOUT_COOKIE } from './+page.server.ts';

type CookieSetOptions = Parameters<Cookies['set']>[2];

function makeCookies(initial: Record<string, string | undefined> = {}) {
  const store = new Map<string, { value: string; options: CookieSetOptions }>();
  return {
    get: (name: string) => store.get(name)?.value ?? initial[name],
    set: (name: string, value: string, options: CookieSetOptions) => {
      store.set(name, { value, options });
    },
    getSetCall: (name: string) => store.get(name),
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
    getTenantDb: async () => db,
    dropTenantForUser: async () => false,
  };

  return { client, db, router };
}

const sampleUser = {
  id: 'usr_01j9x7k0000000000000000001',
  name: 'Maya Chen',
  email: 'maya@studytree.example',
  emailVerified: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('/learn server load and setLayout action', () => {
  it('allows guests with canonical default layout, respects valid cookie values, and skips tenant DB calls', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const getTenantSpy = vi.fn(router.getTenantDb);
    const load = _createLearnLoad({
      tenantRouter: { ...router, getTenantDb: getTenantSpy },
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
      expect(getTenantSpy).not.toHaveBeenCalled();
    } finally {
      client.close();
    }
  });

  it('resolves signed-in learner_profile.learnLayout and lessonProgressById from tenant DB and falls back safely on errors', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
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

      const getTenantSpy = vi.fn(router.getTenantDb);
      const load = _createLearnLoad({
        tenantRouter: { ...router, getTenantDb: getTenantSpy },
      });
      const loaded = await load({
        locals: { user: sampleUser, roles: ['parent', 'learner'] },
        cookies: makeCookies({}),
      });

      expect(getTenantSpy).toHaveBeenCalledTimes(1);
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

      const failingLoad = _createLearnLoad({
        tenantRouter: {
          provisionTenantForUser: async () => {
            throw new Error('offline');
          },
          getTenantDb: async () => {
            throw new Error('tenant offline');
          },
          dropTenantForUser: async () => false,
        },
      });
      const fallback = await failingLoad({
        locals: { user: sampleUser, roles: ['learner'] },
        cookies: makeCookies({ [_LEARN_LAYOUT_COOKIE]: 'compact' }),
      });
      expect(fallback.initialLayout).toBe('compact');
      expect(fallback.lessonProgressById).toEqual({});
    } finally {
      warnSpy.mockRestore();
      client.close();
    }
  });

  it('normalizes legacy subitizing progress rows into canonical lessonProgressById on /learn load', async () => {
    const { client, router } = await createInMemoryTenantRouter();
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

      const load = _createLearnLoad({ tenantRouter: router });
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
      client.close();
    }
  });

  it('persists layout cookie for guests and syncs tenant DB for signed-in users', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
    const setLayout = _createSetLayoutAction({ tenantRouter: router });

    try {
      const guestCookies = makeCookies();
      const guestResult = await setLayout({
        locals: { user: undefined },
        request: makeLayoutRequest('compact'),
        cookies: guestCookies,
      });

      expect(guestResult).toEqual({ layoutSaved: true, learnLayout: 'compact' });
      expect(guestCookies.getSetCall(_LEARN_LAYOUT_COOKIE)).toEqual({
        value: 'compact',
        options: {
          path: '/',
          sameSite: 'lax',
          httpOnly: false,
          maxAge: 60 * 60 * 24 * 365,
        },
      });

      await upsertLearnerProfile(db, {
        userId: sampleUser.id,
        ageBand: 'under_13',
        guardianConfirmed: true,
        learnLayout: 'default',
      });

      const userCookies = makeCookies();
      const userResult = await setLayout({
        locals: { user: sampleUser },
        request: makeLayoutRequest('browse'),
        cookies: userCookies,
      });

      expect(userResult).toEqual({ layoutSaved: true, learnLayout: 'browse' });
      expect(userCookies.getSetCall(_LEARN_LAYOUT_COOKIE)?.value).toBe('browse');

      const synced = await getLearnerProfile(db, sampleUser.id);
      expect(synced?.learnLayout).toBe('browse');
      expect(synced?.ageBand).toBe('under_13');
      expect(synced?.guardianConfirmed).toBe(true);
    } finally {
      client.close();
    }
  });

  it('never inserts a synthetic adult learner_profile row when setLayout runs for a user with a deferred profile', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
    const setLayout = _createSetLayoutAction({ tenantRouter: router });

    try {
      const cookies = makeCookies();
      const result = await setLayout({
        locals: { user: sampleUser },
        request: makeLayoutRequest('compact'),
        cookies,
      });

      expect(result).toEqual({ layoutSaved: true, learnLayout: 'compact' });
      expect(cookies.getSetCall(_LEARN_LAYOUT_COOKIE)?.value).toBe('compact');

      const profile = await getLearnerProfile(db, sampleUser.id);
      expect(profile).toBeNull();
      expect(isAnalyticsAllowedByAccount(profile?.ageBand ?? null, true)).toBe(false);
    } finally {
      client.close();
    }
  });

  it('sanitizes tenant DB sync warnings so raw emails and SQL text are never logged', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const setLayout = _createSetLayoutAction({
        tenantRouter: {
          provisionTenantForUser: async () => {
            throw new Error('unused');
          },
          getTenantDb: async () => {
            const err = new Error('SQLITE_BUSY: failed for kid@example.com');
            (err as Error & { code?: string }).code = 'SQLITE_BUSY';
            throw err;
          },
          dropTenantForUser: async () => false,
        },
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
      warnSpy.mockRestore();
    }
  });

  it('rejects invalid and adversarial layout payloads without writing cookies', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const setLayout = _createSetLayoutAction({ tenantRouter: router });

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
      client.close();
    }
  });

  it('rate-limits signed-in /learn?/setLayout after 20 requests in 5 minutes while exempting guests', async () => {
    const { client: tenantClient, router } = await createInMemoryTenantRouter();
    const controlClient = createClient({ url: ':memory:' });
    await ensureControlSchema(controlClient);
    const controlDb = createControlDb(controlClient);
    const now = new Date('2026-12-14T22:00:00.000Z');
    const getTenantSpy = vi.fn(router.getTenantDb);

    const setLayout = _createSetLayoutAction({
      tenantRouter: { ...router, getTenantDb: getTenantSpy },
      rateLimitDb: controlDb,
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
      expect(getTenantSpy).not.toHaveBeenCalled();

      for (let i = 0; i < 20; i += 1) {
        const okRes = await setLayout({
          locals: { user: sampleUser },
          request: makeLayoutRequest(i % 2 === 0 ? 'compact' : 'browse'),
          cookies: makeCookies(),
        });
        expect(isActionFailure(okRes)).toBe(false);
      }
      expect(getTenantSpy).toHaveBeenCalledTimes(20);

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
      expect(getTenantSpy).toHaveBeenCalledTimes(20);
    } finally {
      controlClient.close();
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
