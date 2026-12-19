import { createClient, type Client } from '@libsql/client/node';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { upsertLearnerProfile } from '#lib/server/auth/profile.ts';
import { createControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { rateLimitBucket, user as controlUserTable } from '#lib/server/db/control/schema.ts';
import { ensureTenantSchema } from '#lib/server/db/tenant/ddl.ts';
import { createTenantDb, type TenantDb } from '#lib/server/db/tenant/router.ts';
import type { TransactionalEmailMessage } from '#lib/server/email/index.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { createFeedbackThread, getUserFeedbackThreadDetail } from '#lib/server/feedback/store.ts';
import { createFeedbackUnsubscribeToken } from '#lib/server/feedback/tokens.ts';
import { _createFeedbackActions, _createFeedbackLoad } from './+page.server.ts';
import {
  _createFeedbackUnsubscribeAction,
  _createFeedbackUnsubscribeLoad,
} from './unsubscribe/+page.server.ts';

const TEST_SECRET = 'test-feedback-route-secret-32-chars-minimum';

function makeCookies(values: Record<string, string | undefined> = {}) {
  return {
    get: (name: string) => values[name],
    delete: vi.fn(),
  };
}

function makeFormRequest(
  fields: Record<string, string>,
  headers?: Record<string, string>,
): Request {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.set(key, value);
  }
  return new Request('https://studytree.org/feedback', {
    method: 'POST',
    body: form,
    headers,
  });
}

function makeLocals(input: {
  readonly userId: string;
  readonly name?: string;
  readonly email?: string;
  readonly emailVerified?: boolean;
  readonly roles?: readonly Role[];
}) {
  const now = new Date('2026-12-16T10:00:00.000Z');
  return {
    user: {
      id: input.userId,
      name: input.name ?? 'Alex Rivera',
      email: input.email ?? 'alex@example.com',
      emailVerified: input.emailVerified ?? true,
      createdAt: now,
      updatedAt: now,
    },
    session: {
      id: createEntityId('session'),
      userId: input.userId,
      token: 'tok_session_test',
      expiresAt: new Date(now.getTime() + 86_400_000),
      createdAt: now,
      updatedAt: now,
      ipAddress: null,
      userAgent: null,
    },
    roles: input.roles ?? (['learner'] as const),
  } as unknown as App.Locals;
}

describe('/feedback and /feedback/unsubscribe route guards and workflows', () => {
  const openClients: Client[] = [];

  afterEach(() => {
    while (openClients.length > 0) {
      openClients.pop()?.close();
    }
    vi.restoreAllMocks();
  });

  async function createFixture() {
    const controlClient = createClient({ url: ':memory:' });
    openClients.push(controlClient);
    await ensureControlSchema(controlClient);
    const controlDb = createControlDb(controlClient);

    const tenants = new Map<string, TenantDb>();

    async function addUser(input: {
      readonly email: string;
      readonly name: string;
      readonly emailVerified: boolean;
      readonly ageBand: '18_plus' | '13_to_17' | 'under_13' | null;
    }) {
      const userId = createEntityId('user');
      await controlDb.insert(controlUserTable).values({
        id: userId,
        email: input.email,
        name: input.name,
        emailVerified: input.emailVerified,
      });

      const tenantClient = createClient({ url: ':memory:' });
      openClients.push(tenantClient);
      await ensureTenantSchema(tenantClient);
      const tenantDb = createTenantDb(tenantClient);
      if (input.ageBand !== null) {
        await upsertLearnerProfile(tenantDb, {
          userId,
          ageBand: input.ageBand,
          guardianConfirmed: false,
          learnLayout: 'default',
        });
      }
      tenants.set(userId, tenantDb);
      return { userId, tenantDb };
    }

    const tenantRouter = {
      getTenantDb: async (userId: string) => {
        const db = tenants.get(userId);
        if (!db) {
          throw new Error('Tenant DB unavailable');
        }
        return db;
      },
    };

    return { controlDb, tenantRouter, addUser };
  }

  it('requires authentication on load (303 to /login) and actions (401)', async () => {
    const { controlDb, tenantRouter } = await createFixture();
    const load = _createFeedbackLoad({ controlDb, tenantRouter, secret: TEST_SECRET });
    const actions = _createFeedbackActions({ controlDb, tenantRouter, secret: TEST_SECRET });

    try {
      await load({
        locals: { user: undefined, session: undefined, roles: [] } as unknown as App.Locals,
        url: new URL('https://studytree.org/feedback'),
        cookies: makeCookies(),
      });
      expect.unreachable('Expected redirect');
    } catch (err) {
      expect(isRedirect(err)).toBe(true);
      if (isRedirect(err)) {
        expect(err.status).toBe(303);
        expect(err.location).toBe('/login?redirectTo=%2Ffeedback');
      }
    }

    const res = await actions.createThread({
      locals: { user: undefined, session: undefined, roles: [] } as unknown as App.Locals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({ topic: 'feedback', body: 'Hello' }),
      cookies: makeCookies(),
    });
    expect(res && 'status' in res ? res.status : 0).toBe(401);
  });

  it('unconditionally blocks child mode (raw cookie or childExitLock none) on load and all actions', async () => {
    const { controlDb, tenantRouter, addUser } = await createFixture();
    const { userId } = await addUser({
      email: 'parent@example.com',
      name: 'Parent User',
      emailVerified: true,
      ageBand: '18_plus',
    });

    const load = _createFeedbackLoad({ controlDb, tenantRouter, secret: TEST_SECRET });
    const actions = _createFeedbackActions({ controlDb, tenantRouter, secret: TEST_SECRET });
    const locals = makeLocals({
      userId,
      email: 'parent@example.com',
      roles: ['learner', 'parent'],
    });

    // Even a raw st_active_profile cookie blocks unconditionally without hitting childExitLock.
    try {
      await load({
        locals,
        url: new URL('https://studytree.org/feedback'),
        cookies: makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.any.cookie' }),
      });
      expect.unreachable('Expected redirect in child mode');
    } catch (err) {
      expect(isRedirect(err)).toBe(true);
      if (isRedirect(err)) {
        expect(err.status).toBe(303);
        expect(err.location).toBe('/learn');
      }
    }

    for (const actionName of ['createThread', 'replyThread', 'setEmailAlerts'] as const) {
      const res = await actions[actionName]({
        locals,
        url: new URL('https://studytree.org/feedback'),
        request: makeFormRequest({ topic: 'feedback', body: 'Child attempt', enabled: 'true' }),
        cookies: makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.any.cookie' }),
      });
      expect(res && 'status' in res ? res.status : 0, actionName).toBe(403);
    }

    // Also block when resolveFamilyState reports child mode with childExitLock = none.
    const unlockedChildLoad = _createFeedbackLoad({
      controlDb,
      tenantRouter,
      secret: TEST_SECRET,
      resolveFamilyState: async () => ({
        activeLearner: {
          mode: 'child',
          profileId: 'chd_0123456789abcdef0123456789abcdef',
          child: {
            id: 'chd_0123456789abcdef0123456789abcdef',
            nickname: 'Sprout',
            avatarIcon: 'sprout',
            avatarColor: 'sage',
            ageBand: 'under_13',
            createdAt: '2026-12-16T00:00:00.000Z',
            updatedAt: '2026-12-16T00:00:00.000Z',
          },
        },
        isChildModeLocked: false,
      }),
    });

    try {
      await unlockedChildLoad({
        locals,
        url: new URL('https://studytree.org/feedback'),
        cookies: makeCookies(),
      });
      expect.unreachable('Expected redirect for unlocked child mode');
    } catch (err) {
      expect(isRedirect(err)).toBe(true);
      if (isRedirect(err)) {
        expect(err.location).toBe('/learn');
      }
    }
  });

  it('blocks under-18 / missing ageBand accounts and fails closed with 503 on tenant DB outage', async () => {
    const { controlDb, tenantRouter, addUser } = await createFixture();
    const teen = await addUser({
      email: 'teen@example.com',
      name: 'Jordan Teen',
      emailVerified: true,
      ageBand: '13_to_17',
    });
    const missing = await addUser({
      email: 'missing@example.com',
      name: 'Missing Band',
      emailVerified: true,
      ageBand: null,
    });

    const load = _createFeedbackLoad({ controlDb, tenantRouter, secret: TEST_SECRET });
    const actions = _createFeedbackActions({ controlDb, tenantRouter, secret: TEST_SECRET });

    for (const userId of [teen.userId, missing.userId]) {
      const locals = makeLocals({ userId });
      const data = await load({
        locals,
        url: new URL('https://studytree.org/feedback'),
        cookies: makeCookies(),
      });
      expect(data.accessStatus).toBe('under_18');
      expect(data.threads).toEqual([]);
      expect(data.activeThread).toBeNull();

      const actionRes = await actions.createThread({
        locals,
        url: new URL('https://studytree.org/feedback'),
        request: makeFormRequest({ topic: 'feedback', body: 'Teen attempt' }),
        cookies: makeCookies(),
      });
      expect(actionRes && 'status' in actionRes ? actionRes.status : 0).toBe(403);
    }

    // Tenant outage returns 503 on both load and actions.
    const failingRouter = {
      getTenantDb: async () => {
        throw new Error('Turso outage');
      },
    };
    const failingLoad = _createFeedbackLoad({ controlDb, tenantRouter: failingRouter });
    const failingActions = _createFeedbackActions({ controlDb, tenantRouter: failingRouter });
    const outageLocals = makeLocals({ userId: teen.userId });

    try {
      await failingLoad({
        locals: outageLocals,
        url: new URL('https://studytree.org/feedback'),
        cookies: makeCookies(),
      });
      expect.unreachable('Expected 503 error');
    } catch (err) {
      expect(isHttpError(err)).toBe(true);
      if (isHttpError(err)) {
        expect(err.status).toBe(503);
      }
    }

    const outageAction = await failingActions.createThread({
      locals: outageLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({ topic: 'feedback', body: 'Hello' }),
      cookies: makeCookies(),
    });
    expect(outageAction && 'status' in outageAction ? outageAction.status : 0).toBe(503);
  });

  it('enforces verified-email gate, zero-echo confirmation emails, rollback on setEmailAlerts failure, and IDOR isolation', async () => {
    const { controlDb, tenantRouter, addUser } = await createFixture();
    const verified = await addUser({
      email: 'verified@example.com',
      name: 'Alex Rivera',
      emailVerified: true,
      ageBand: '18_plus',
    });
    const unverified = await addUser({
      email: 'unverified@example.com',
      name: 'Taylor Unverified',
      emailVerified: false,
      ageBand: '18_plus',
    });
    const otherAdult = await addUser({
      email: 'other@example.com',
      name: 'Other Adult',
      emailVerified: true,
      ageBand: '18_plus',
    });

    const sentEmails: TransactionalEmailMessage[] = [];
    let shouldFailEmail = false;
    let currentTime = new Date('2026-12-16T12:00:00.000Z');

    const deps = {
      controlDb,
      tenantRouter,
      secret: TEST_SECRET,
      now: () => currentTime,
      getOrigin: () => 'https://studytree.org',
      sendEmail: async (msg: TransactionalEmailMessage) => {
        if (shouldFailEmail) {
          throw new Error('Plunk temporary error');
        }
        sentEmails.push(msg);
      },
    };
    const load = _createFeedbackLoad(deps);
    const actions = _createFeedbackActions(deps);

    const unverifiedLocals = makeLocals({
      userId: unverified.userId,
      email: 'unverified@example.com',
      emailVerified: false,
    });
    const deniedOptIn = await actions.createThread({
      locals: unverifiedLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({
        topic: 'feedback',
        body: 'Cannot turn on alerts yet',
        notifyByEmail: 'true',
      }),
      cookies: makeCookies(),
    });
    expect(deniedOptIn && 'status' in deniedOptIn ? deniedOptIn.status : 0).toBe(403);

    const unverifiedAllowed = await actions.createThread({
      locals: unverifiedLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({
        topic: 'hello',
        body: 'Notes work without email alerts!',
        notifyByEmail: 'false',
      }),
      cookies: makeCookies(),
    });
    expect(
      unverifiedAllowed && 'success' in unverifiedAllowed ? unverifiedAllowed.success : false,
    ).toBe(true);

    const verifiedLocals = makeLocals({
      userId: verified.userId,
      email: 'verified@example.com',
      emailVerified: true,
    });
    const secretMessageText = 'UNIQUE_PRIVATE_NOTE_BODY_9912';
    const actionHeaders: Record<string, string> = {};
    const created = await actions.createThread({
      locals: verifiedLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({
        topic: 'curriculum',
        body: secretMessageText,
        notifyByEmail: 'true',
      }),
      cookies: makeCookies(),
      setHeaders: (headers) => Object.assign(actionHeaders, headers),
    });
    expect(actionHeaders['Cache-Control']).toBe('no-store');
    expect(created && 'success' in created ? created.success : false).toBe(true);
    const threadId = created && 'threadId' in created ? String(created.threadId) : '';
    expect(threadId.startsWith('fbt_')).toBe(true);
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toBe('verified@example.com');
    expect(sentEmails[0]?.html).not.toContain(secretMessageText);
    expect(sentEmails[0]?.text).not.toContain(secretMessageText);
    expect(sentEmails[0]?.text).toContain('/feedback/unsubscribe?token=');

    // Cross-user IDOR attempts fail with 404.
    const otherLocals = makeLocals({ userId: otherAdult.userId, email: 'other@example.com' });
    const idorReply = await actions.replyThread({
      locals: otherLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({ threadId, body: 'Hijack attempt' }),
      cookies: makeCookies(),
    });
    expect(idorReply && 'status' in idorReply ? idorReply.status : 0).toBe(404);

    const idorToggle = await actions.setEmailAlerts({
      locals: otherLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({ threadId, enabled: 'false' }),
      cookies: makeCookies(),
    });
    expect(idorToggle && 'status' in idorToggle ? idorToggle.status : 0).toBe(404);

    // Turn off email alerts in 1 click, then attempt re-enabling while mail fails -> rolls back cleanly.
    const turnedOff = await actions.setEmailAlerts({
      locals: verifiedLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({ threadId, enabled: 'false' }),
      cookies: makeCookies(),
    });
    expect(turnedOff && 'notifyByEmail' in turnedOff ? turnedOff.notifyByEmail : true).toBe(false);

    currentTime = new Date(currentTime.getTime() + 120_000);
    shouldFailEmail = true;
    const failedTurnOn = await actions.setEmailAlerts({
      locals: verifiedLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({ threadId, enabled: 'true' }),
      cookies: makeCookies(),
    });
    expect(failedTurnOn && 'status' in failedTurnOn ? failedTurnOn.status : 0).toBe(503);

    const afterRollback = await getUserFeedbackThreadDetail(controlDb, verified.userId, threadId);
    expect(afterRollback?.notifyByEmail).toBe(false);

    // Creating a new thread with email alerts while mail fails keeps the saved note
    // and rolls back notifyByEmail so unconfirmed alerts never stay enabled.
    currentTime = new Date(currentTime.getTime() + 120_000);
    const createdWithFailedEmail = await actions.createThread({
      locals: verifiedLocals,
      url: new URL('https://studytree.org/feedback'),
      request: makeFormRequest({
        topic: 'feedback',
        body: 'Saved even when mail fails',
        notifyByEmail: 'true',
      }),
      cookies: makeCookies(),
    });
    expect(
      createdWithFailedEmail && 'success' in createdWithFailedEmail
        ? createdWithFailedEmail.success
        : false,
    ).toBe(true);
    expect(
      createdWithFailedEmail && 'tone' in createdWithFailedEmail ? createdWithFailedEmail.tone : '',
    ).toBe('warning');
    const failedEmailThreadId =
      createdWithFailedEmail && 'threadId' in createdWithFailedEmail
        ? String(createdWithFailedEmail.threadId)
        : '';
    const rolledBackCreate = await getUserFeedbackThreadDetail(
      controlDb,
      verified.userId,
      failedEmailThreadId,
    );
    expect(rolledBackCreate?.messages[0]?.body).toBe('Saved even when mail fails');
    expect(rolledBackCreate?.notifyByEmail).toBe(false);

    // Load sets Cache-Control: no-store and never leaks senderUserId on messages.
    const loadHeaders: Record<string, string> = {};
    const pageData = await load({
      locals: verifiedLocals,
      url: new URL(`https://studytree.org/feedback?thread=${threadId}`),
      cookies: makeCookies(),
      setHeaders: (headers) => Object.assign(loadHeaders, headers),
    });
    expect(loadHeaders['Cache-Control']).toBe('no-store');
    expect(pageData.accessStatus).toBe('allowed');
    expect(pageData.activeThread?.id).toBe(threadId);
    expect('senderUserId' in (pageData.activeThread?.messages[0] ?? {})).toBe(false);
  });

  it('keeps GET /feedback/unsubscribe strictly read-only and mutates only on POST without login', async () => {
    const { controlDb, addUser } = await createFixture();
    const { userId } = await addUser({
      email: 'notify@example.com',
      name: 'Alex Notify',
      emailVerified: true,
      ageBand: '18_plus',
    });

    const now = new Date('2026-12-16T14:00:00.000Z');
    const created = await createFeedbackThread(controlDb, {
      userId,
      topic: 'feedback',
      body: 'Please alert me on reply.',
      notifyByEmail: true,
      now,
    });
    expect(created.ok).toBe(true);
    if (!created.ok || created.notifyOptInAtMs === null) {
      throw new Error('Expected thread');
    }

    const token = await createFeedbackUnsubscribeToken({
      threadId: created.thread.id,
      userId,
      optInAtMs: created.notifyOptInAtMs,
      now,
      secret: TEST_SECRET,
    });

    const unsubLoad = _createFeedbackUnsubscribeLoad({
      controlDb,
      secret: TEST_SECRET,
      now: () => now,
    });
    const unsubAction = _createFeedbackUnsubscribeAction({
      controlDb,
      secret: TEST_SECRET,
      now: () => now,
    });

    const loadHeaders: Record<string, string> = {};
    const loadResult = await unsubLoad({
      url: new URL(`https://studytree.org/feedback/unsubscribe?token=${encodeURIComponent(token)}`),
      setHeaders: (headers) => Object.assign(loadHeaders, headers),
    });

    expect(loadResult).toEqual({ status: 'ready', token });
    expect(loadHeaders['Cache-Control']).toBe('no-store');
    expect(loadHeaders['Referrer-Policy']).toBe('same-origin');

    // Scanner-safe invariant: GET performs zero DB writes (no thread mutation, no rate-limit rows).
    const afterGet = await getUserFeedbackThreadDetail(controlDb, userId, created.thread.id);
    expect(afterGet?.notifyByEmail).toBe(true);
    const rateLimitRowsAfterGet = await controlDb.select().from(rateLimitBucket);
    expect(rateLimitRowsAfterGet).toHaveLength(0);

    // Invalid token on GET returns invalid cleanly with zero DB writes.
    const invalidGet = await unsubLoad({
      url: new URL('https://studytree.org/feedback/unsubscribe?token=tampered.token.value'),
      setHeaders: () => {},
    });
    expect(invalidGet).toEqual({ status: 'invalid', token: '' });
    expect(await controlDb.select().from(rateLimitBucket)).toHaveLength(0);

    // POST with valid token disables notifications with no login required.
    const postHeaders: Record<string, string> = {};
    const postResult = await unsubAction({
      request: makeFormRequest({ token }, { 'cf-connecting-ip': '203.0.113.10' }),
      setHeaders: (headers) => Object.assign(postHeaders, headers),
    });
    expect(postResult).toEqual({ unsubscribed: true });
    expect(postHeaders['Cache-Control']).toBe('no-store');
    expect(postHeaders['Referrer-Policy']).toBe('same-origin');

    const afterPost = await getUserFeedbackThreadDetail(controlDb, userId, created.thread.id);
    expect(afterPost?.notifyByEmail).toBe(false);

    // POST with tampered token returns 400.
    const invalidPost = await unsubAction({
      request: makeFormRequest({ token: 'bad-token' }, { 'cf-connecting-ip': '203.0.113.12' }),
      setHeaders: () => {},
    });
    expect(invalidPost && 'status' in invalidPost ? invalidPost.status : 0).toBe(400);
  });
});
