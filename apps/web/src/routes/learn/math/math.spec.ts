import { createClient } from '@libsql/client/node';
import type { Cookies } from '@sveltejs/kit';
import { describe, expect, it, vi } from 'vitest';
import { SUBITIZING_DEFAULT_SPEC } from '#lib/domain/exercises/subitizing/lesson-spec.ts';
import { createControlDb } from '#lib/server/db/control/client.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import { createTenantDb, type TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { ACTIVE_PROFILE_COOKIE, signActiveProfileCookie } from '#lib/server/family/session.ts';
import { recordLessonCompletion } from '#lib/server/progress/store.ts';
import { _createMathSubjectLoad } from './+page.server.ts';
import { _createMathCourseLoad } from './[course]/+page.server.ts';
import { _createMathLessonLoad } from './[course]/[lesson]/+page.server.ts';
import { _createMathPracticeLoad } from './[course]/[lesson]/practice/+page.server.ts';

type CookieDeleteOptions = Parameters<Cookies['delete']>[1];

function makeCookies(initial: Record<string, string | undefined> = {}) {
  const deleted = new Map<string, CookieDeleteOptions>();
  return {
    get: (name: string) => {
      if (deleted.has(name)) {
        return undefined;
      }
      return initial[name];
    },
    delete: (name: string, options: CookieDeleteOptions) => {
      deleted.set(name, options);
    },
    getDeleteCall: (name: string) => deleted.get(name),
  };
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

describe('/learn/math dynamic course, lesson, and practice server loads', () => {
  it('skips tenant DB for guests across /learn/math, course, lesson, and practice loads', async () => {
    const { client, router } = await createInMemoryTenantRouter();
    const getExistingSpy = vi.fn(router.getExistingTenantDb);
    const getOrProvisionSpy = vi.fn(router.getOrProvisionTenantDb);
    const deps = {
      tenantRouter: {
        ...router,
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
      },
    };

    const mathLoad = _createMathSubjectLoad(deps);
    const courseLoad = _createMathCourseLoad(deps);
    const lessonLoad = _createMathLessonLoad(deps);
    const practiceLoad = _createMathPracticeLoad();

    try {
      const mathData = await mathLoad({
        locals: { user: undefined },
        cookies: makeCookies(),
      });
      expect(mathData.lessonProgressById).toEqual({});
      expect(mathData.initialStageFilter).toBe('all');

      const courseData = await courseLoad({
        params: { course: 'subitizing' },
        locals: { user: undefined },
        cookies: makeCookies(),
      });
      expect(courseData.manifest.course.slug).toBe('subitizing');
      expect(courseData.lessonProgressById).toEqual({});

      const lessonData = await lessonLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
        locals: { user: undefined },
        cookies: makeCookies(),
      });
      expect(lessonData.lesson.progressLessonId).toBe(SUBITIZING_DEFAULT_SPEC.id);
      expect(lessonData.lessonProgress).toBeNull();

      const practiceData = await practiceLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      });
      expect(practiceData.lesson.progressLessonId).toBe(SUBITIZING_DEFAULT_SPEC.id);
      expect(practiceData.lessonHref).toBe('/learn/math/subitizing/flash-and-five-frames');
      expect(practiceData.practiceHref).toBe(
        '/learn/math/subitizing/flash-and-five-frames/practice',
      );

      expect(getExistingSpy).not.toHaveBeenCalled();
      expect(getOrProvisionSpy).not.toHaveBeenCalled();
    } finally {
      client.close();
    }
  });

  it('returns empty progress for signed-in users without a tenant DB and never provisions one', async () => {
    const getExistingSpy = vi.fn(async () => null);
    const getOrProvisionSpy = vi.fn(async () => {
      throw new Error('must not provision on read');
    });
    const deps = {
      tenantRouter: {
        getExistingTenantDb: getExistingSpy,
        getOrProvisionTenantDb: getOrProvisionSpy,
        getTenantDb: getOrProvisionSpy,
      },
    };

    const mathData = await _createMathSubjectLoad(deps)({
      locals: { user: sampleUser, session: sampleSession },
      cookies: makeCookies(),
    });
    expect(mathData.lessonProgressById).toEqual({});

    const courseData = await _createMathCourseLoad(deps)({
      params: { course: 'subitizing' },
      locals: { user: sampleUser, session: sampleSession },
      cookies: makeCookies(),
    });
    expect(courseData.lessonProgressById).toEqual({});

    const lessonData = await _createMathLessonLoad(deps)({
      params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
      locals: { user: sampleUser, session: sampleSession },
      cookies: makeCookies(),
    });
    expect(lessonData.lessonProgress).toBeNull();

    expect(getExistingSpy).toHaveBeenCalledTimes(3);
    expect(getOrProvisionSpy).not.toHaveBeenCalled();
  });

  it('loads prototype-safe progress on /learn/math, [course], and [course]/[lesson]', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
    const completedAt = new Date('2026-12-15T12:00:00.000Z');

    try {
      await recordLessonCompletion(
        db,
        {
          lessonId: SUBITIZING_DEFAULT_SPEC.id,
          completionTier: 'strong',
          practiceMode: 'flash',
        },
        { now: completedAt },
      );

      for (const badId of ['__proto__', 'constructor', 'prototype']) {
        await client.execute({
          sql: `INSERT INTO lesson_progress (
            profile_id, lesson_id, status, sessions_completed, best_tier, last_tier, last_mode,
            last_completed_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            'self',
            badId,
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

      const mathLoad = _createMathSubjectLoad({ tenantRouter: router });
      const mathData = await mathLoad({
        locals: { user: sampleUser, session: sampleSession },
        cookies: makeCookies(),
      });

      expect(Object.getPrototypeOf(mathData.lessonProgressById)).toBe(Object.prototype);
      expect(Object.keys(mathData.lessonProgressById)).toEqual([SUBITIZING_DEFAULT_SPEC.id]);
      expect(Object.hasOwn(mathData.lessonProgressById, '__proto__')).toBe(false);
      expect(Object.hasOwn(mathData.lessonProgressById, 'constructor')).toBe(false);
      expect(Object.hasOwn(mathData.lessonProgressById, 'prototype')).toBe(false);
      expect(mathData.lessonProgressById[SUBITIZING_DEFAULT_SPEC.id]?.status).toBe('mastered');

      const courseLoad = _createMathCourseLoad({ tenantRouter: router });
      const courseData = await courseLoad({
        params: { course: 'subitizing' },
        locals: { user: sampleUser, session: sampleSession },
        cookies: makeCookies(),
      });
      expect(courseData.lessonProgressById[SUBITIZING_DEFAULT_SPEC.id]?.status).toBe('mastered');

      const lessonLoad = _createMathLessonLoad({ tenantRouter: router });
      const lessonData = await lessonLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
        locals: { user: sampleUser, session: sampleSession },
        cookies: makeCookies(),
      });

      expect(lessonData.lessonProgress).toEqual({
        profileId: 'self',
        lessonId: SUBITIZING_DEFAULT_SPEC.id,
        status: 'mastered',
        sessionsCompleted: 1,
        bestTier: 'strong',
        lastTier: 'strong',
        lastMode: 'flash',
        lastCompletedAt: completedAt.toISOString(),
        updatedAt: completedAt.toISOString(),
      });
    } finally {
      client.close();
    }
  });

  it('fails closed on /learn/math, [course], and [course]/[lesson] during a child-mode Control DB outage', async () => {
    const { client, db, router } = await createInMemoryTenantRouter();
    const degradedControlClient = createClient({ url: ':memory:' });
    const degradedControlDb = createControlDb(degradedControlClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const secret = 'test-math-active-profile-secret-0123456789';

    try {
      await recordLessonCompletion(
        db,
        {
          lessonId: SUBITIZING_DEFAULT_SPEC.id,
          completionTier: 'strong',
          practiceMode: 'flash',
        },
        { profileId: 'self', now: new Date('2026-12-15T12:30:00.000Z') },
      );

      const signedChildCookie = await signActiveProfileCookie(
        sampleSession.id,
        'chd_0123456789abcdef0123456789abcdef',
        secret,
      );

      const deps = {
        tenantRouter: router,
        controlDb: degradedControlDb,
        secret,
      };
      const mathLoad = _createMathSubjectLoad(deps);
      const courseLoad = _createMathCourseLoad(deps);
      const lessonLoad = _createMathLessonLoad(deps);

      const mathOutageCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: signedChildCookie });
      const mathOutage = await mathLoad({
        locals: { user: sampleUser, session: sampleSession },
        cookies: mathOutageCookies,
      });
      expect(mathOutage.lessonProgressById).toEqual({});
      expect(mathOutageCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toBeUndefined();

      const courseOutageCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: signedChildCookie });
      const courseOutage = await courseLoad({
        params: { course: 'subitizing' },
        locals: { user: sampleUser, session: sampleSession },
        cookies: courseOutageCookies,
      });
      expect(courseOutage.lessonProgressById).toEqual({});
      expect(courseOutageCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toBeUndefined();

      const lessonOutageCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: signedChildCookie });
      const lessonOutage = await lessonLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
        locals: { user: sampleUser, session: sampleSession },
        cookies: lessonOutageCookies,
      });
      expect(lessonOutage.lessonProgress).toBeNull();
      expect(lessonOutageCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toBeUndefined();

      const missingSessionCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: signedChildCookie });
      const lessonMissingSession = await lessonLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
        locals: { user: sampleUser },
        cookies: missingSessionCookies,
      });
      expect(lessonMissingSession.lessonProgress).toBeNull();
      expect(missingSessionCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toBeUndefined();

      const tamperedCookies = makeCookies({
        [ACTIVE_PROFILE_COOKIE]: 'v1.chd_0123456789abcdef0123456789abcdef.tampered',
      });
      const lessonTampered = await lessonLoad({
        params: { course: 'subitizing', lesson: 'flash-and-five-frames' },
        locals: { user: sampleUser, session: sampleSession },
        cookies: tamperedCookies,
      });
      expect(tamperedCookies.getDeleteCall(ACTIVE_PROFILE_COOKIE)).toEqual({ path: '/' });
      expect(lessonTampered.lessonProgress?.status).toBe('mastered');
    } finally {
      warnSpy.mockRestore();
      degradedControlClient.close();
      client.close();
    }
  });

  it('parses valid ?stage=1..6 query parameters on /learn/math and fails closed to all on missing or hostile values', async () => {
    const mathLoad = _createMathSubjectLoad();

    for (const stage of [1, 2, 3, 4, 5, 6] as const) {
      const data = await mathLoad({
        locals: { user: undefined },
        cookies: makeCookies(),
        url: new URL(`https://studytree.org/learn/math?stage=${stage}`),
      });
      expect(data.initialStageFilter, String(stage)).toBe(stage);
    }

    const noStageParam = await mathLoad({
      locals: { user: undefined },
      cookies: makeCookies(),
      url: new URL('https://studytree.org/learn/math'),
    });
    expect(noStageParam.initialStageFilter).toBe('all');

    for (const hostile of [
      '',
      '0',
      '7',
      '01',
      '1.0',
      ' 1 ',
      '__proto__',
      'constructor',
      'prototype',
      '1\r\n',
    ]) {
      const data = await mathLoad({
        locals: { user: undefined },
        cookies: makeCookies(),
        url: new URL(`https://studytree.org/learn/math?stage=${encodeURIComponent(hostile)}`),
      });
      expect(data.initialStageFilter, hostile).toBe('all');
    }
  });
});
