import { createClient, type Client } from '@libsql/client/node';
import { isHttpError, isRedirect } from '@sveltejs/kit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Role } from '#lib/domain/auth/index.ts';
import { REDACTED_MESSAGE_PLACEHOLDER } from '#lib/domain/feedback/index.ts';
import { createEntityId } from '#lib/domain/ids/index.ts';
import { createControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { user as controlUserTable, userRole } from '#lib/server/db/control/schema.ts';
import type { TransactionalEmailMessage } from '#lib/server/email/index.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { createFeedbackThread, getAdminFeedbackThreadDetail } from '#lib/server/feedback/store.ts';
import { _createAdminFeedbackActions, _createAdminFeedbackLoad } from './+page.server.ts';
import {
  _ADMIN_FEEDBACK_EXPORT_FILENAME,
  _createAdminFeedbackExportHandler,
} from './export/+server.ts';

const TEST_SECRET = 'test-admin-feedback-secret-32-chars-minimum';

function makeCookies(values: Record<string, string | undefined> = {}) {
  return {
    get: (name: string) => values[name],
    delete: vi.fn(),
  };
}

function makeFormRequest(fields: Record<string, string>): Request {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    form.set(key, value);
  }
  return new Request('https://studytree.org/admin/feedback', {
    method: 'POST',
    body: form,
  });
}

function makeLocals(input: {
  readonly userId: string;
  readonly email?: string;
  readonly name?: string;
  readonly roles: readonly Role[];
}) {
  const now = new Date('2026-12-16T10:00:00.000Z');
  return {
    user: {
      id: input.userId,
      name: input.name ?? 'Kris Admin',
      email: input.email ?? 'kris@studytree.org',
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    },
    session: {
      id: createEntityId('session'),
      userId: input.userId,
      token: 'tok_admin_session',
      expiresAt: new Date(now.getTime() + 86_400_000),
      createdAt: now,
      updatedAt: now,
      ipAddress: null,
      userAgent: null,
    },
    roles: input.roles,
  } as unknown as App.Locals;
}

describe('/admin/feedback console, actions, and JSON export', () => {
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

    const adminId = createEntityId('user');
    const learnerId = createEntityId('user');

    await controlDb.insert(controlUserTable).values([
      { id: adminId, email: 'kris@studytree.org', name: 'Kris Admin', emailVerified: true },
      { id: learnerId, email: 'alex@example.com', name: 'Alex Rivera', emailVerified: true },
    ]);
    await controlDb.insert(userRole).values([
      { userId: adminId, role: 'learner' },
      { userId: adminId, role: 'admin' },
      { userId: learnerId, role: 'learner' },
      { userId: learnerId, role: 'parent' },
    ]);

    return { controlDb, adminId, learnerId };
  }

  it('enforces admin:feedback capability and unconditional child-mode block on load, actions, and export', async () => {
    const { controlDb, adminId, learnerId } = await createFixture();
    const load = _createAdminFeedbackLoad({ controlDb, secret: TEST_SECRET });
    const actions = _createAdminFeedbackActions({ controlDb, secret: TEST_SECRET });
    const exportHandler = _createAdminFeedbackExportHandler({ controlDb, secret: TEST_SECRET });

    // Non-admin receives 403 across load, actions, and export.
    const nonAdminLocals = makeLocals({
      userId: learnerId,
      email: 'alex@example.com',
      roles: ['learner', 'parent', 'moderator', 'reviewer'],
    });
    for (const run of [
      () =>
        load({
          locals: nonAdminLocals,
          url: new URL('https://studytree.org/admin/feedback'),
          cookies: makeCookies(),
        }),
      () =>
        actions.togglePreserve({
          locals: nonAdminLocals,
          url: new URL('https://studytree.org/admin/feedback'),
          request: makeFormRequest({
            threadId: 'fbt_01jfeedbackdemo000000000001',
            preserved: 'true',
          }),
          cookies: makeCookies(),
        }),
      () =>
        exportHandler({
          locals: nonAdminLocals,
          url: new URL('https://studytree.org/admin/feedback/export'),
          cookies: makeCookies(),
        }),
    ]) {
      try {
        await run();
        expect.unreachable('Expected 403');
      } catch (err) {
        expect(isHttpError(err)).toBe(true);
        if (isHttpError(err)) {
          expect(err.status).toBe(403);
        }
      }
    }

    // Admin in child mode (raw cookie present, even without exit lock) is blocked unconditionally.
    const adminLocals = makeLocals({ userId: adminId, roles: ['learner', 'admin'] });
    const childCookies = makeCookies({ [ACTIVE_PROFILE_COOKIE]: 'v1.child.cookie' });

    try {
      await load({
        locals: adminLocals,
        url: new URL('https://studytree.org/admin/feedback'),
        cookies: childCookies,
      });
      expect.unreachable('Expected redirect to /learn');
    } catch (err) {
      expect(isRedirect(err)).toBe(true);
      if (isRedirect(err)) {
        expect(err.status).toBe(303);
        expect(err.location).toBe('/learn');
      }
    }

    const blockedAction = await actions.togglePreserve({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback'),
      request: makeFormRequest({ threadId: 'fbt_01jfeedbackdemo000000000001', preserved: 'true' }),
      cookies: childCookies,
    });
    expect(blockedAction && 'status' in blockedAction ? blockedAction.status : 0).toBe(403);
    expect('setAutoPurge' in actions).toBe(false);

    const blockedExport = await exportHandler({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback/export'),
      cookies: childCookies,
    });
    expect(blockedExport.status).toBe(403);
    expect(blockedExport.headers.get('Cache-Control')).toBe('no-store');
  });

  it('supports reply with 15-min email cooldown + rollback, preserve, status, PII purge, and JSON export', async () => {
    const { controlDb, adminId, learnerId } = await createFixture();
    const sentEmails: TransactionalEmailMessage[] = [];
    let shouldFailEmail = true;
    let currentTime = new Date('2026-12-16T15:00:00.000Z');

    const created = await createFeedbackThread(controlDb, {
      userId: learnerId,
      topic: 'bug',
      body: 'My son Sam Smith saw a flicker on older iPad.',
      notifyByEmail: true,
      now: currentTime,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      throw new Error('Expected thread');
    }
    const threadId = created.thread.id;
    const firstMsgId = created.thread.messages[0]!.id;

    const deps = {
      controlDb,
      secret: TEST_SECRET,
      now: () => currentTime,
      getOrigin: () => 'https://studytree.org',
      sendEmail: async (msg: TransactionalEmailMessage) => {
        if (shouldFailEmail) {
          throw new Error('Temporary SES failure');
        }
        sentEmails.push(msg);
      },
    };
    const load = _createAdminFeedbackLoad(deps);
    const actions = _createAdminFeedbackActions(deps);
    const exportHandler = _createAdminFeedbackExportHandler(deps);
    const adminLocals = makeLocals({ userId: adminId, roles: ['learner', 'admin'] });

    // Reply while email fails: saves reply, sets Cache-Control: no-store, and rolls back cooldown claim.
    currentTime = new Date(currentTime.getTime() + 60_000);
    const actionHeaders: Record<string, string> = {};
    const firstReply = await actions.reply({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback'),
      request: makeFormRequest({ threadId, body: 'ADMIN_SECRET_REPLY_BODY_1' }),
      cookies: makeCookies(),
      setHeaders: (headers) => Object.assign(actionHeaders, headers),
    });
    expect(actionHeaders['Cache-Control']).toBe('no-store');
    expect(firstReply && 'tone' in firstReply ? firstReply.tone : '').toBe('warning');
    expect(sentEmails).toHaveLength(0);

    // Retry reply 1 minute later after email recovers: cooldown was rolled back, so email sends.
    currentTime = new Date(currentTime.getTime() + 60_000);
    shouldFailEmail = false;
    const secondReply = await actions.reply({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback'),
      request: makeFormRequest({ threadId, body: 'ADMIN_SECRET_REPLY_BODY_2' }),
      cookies: makeCookies(),
    });
    expect(secondReply && 'tone' in secondReply ? secondReply.tone : '').toBe('success');
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0]?.to).toBe('alex@example.com');
    expect(sentEmails[0]?.html).not.toContain('ADMIN_SECRET_REPLY_BODY_2');
    expect(sentEmails[0]?.text).not.toContain('ADMIN_SECRET_REPLY_BODY_2');
    expect(sentEmails[0]?.text).toContain('/feedback/unsubscribe?token=');
    expect(sentEmails[0]?.headers?.['List-Unsubscribe']).toMatch(
      /^<https:\/\/studytree\.org\/feedback\/unsubscribe\/one-click\?token=[^>\s]+>$/,
    );
    expect(sentEmails[0]?.headers?.['List-Unsubscribe-Post']).toBe('List-Unsubscribe=One-Click');

    // Follow-up reply 2 minutes later (within 15-min cooldown): saves reply without duplicate email.
    currentTime = new Date(currentTime.getTime() + 120_000);
    await actions.reply({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback'),
      request: makeFormRequest({
        threadId,
        body: 'Quick follow-up inside cooldown',
        closeAfterReply: 'true',
      }),
      cookies: makeCookies(),
    });
    expect(sentEmails).toHaveLength(1);

    // Preserve individual thread and purge user message PII (no global auto-purge pause).
    await actions.togglePreserve({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback'),
      request: makeFormRequest({ threadId, preserved: 'true' }),
      cookies: makeCookies(),
    });
    await actions.purgeMessage({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback'),
      request: makeFormRequest({ messageId: firstMsgId }),
      cookies: makeCookies(),
    });

    const detail = await getAdminFeedbackThreadDetail(controlDb, threadId);
    expect(detail?.status).toBe('closed');
    expect(detail?.preserved).toBe(true);
    expect(detail?.messages[0]?.body).toBe(REDACTED_MESSAGE_PLACEHOLDER);
    expect(detail?.messages[0]?.redactedAt).not.toBeNull();

    // Preserved filter lists the preserved thread cleanly and sets Cache-Control: no-store.
    const loadHeaders: Record<string, string> = {};
    const preservedView = await load({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback?filter=preserved'),
      cookies: makeCookies(),
      setHeaders: (headers) => Object.assign(loadHeaders, headers),
    });
    expect(loadHeaders['Cache-Control']).toBe('no-store');
    expect('autoPurgeEnabled' in preservedView).toBe(false);
    expect(preservedView.counts.preserved).toBe(1);
    expect(preservedView.queue).toHaveLength(1);
    expect(preservedView.queue[0]?.id).toBe(threadId);

    // Reopen status action works.
    await actions.setStatus({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback'),
      request: makeFormRequest({ threadId, status: 'open' }),
      cookies: makeCookies(),
    });
    const reopened = await getAdminFeedbackThreadDetail(controlDb, threadId);
    expect(reopened?.status).toBe('open');

    // Export returns exact security headers and JSON snapshot.
    const exportRes = await exportHandler({
      locals: adminLocals,
      url: new URL('https://studytree.org/admin/feedback/export'),
      cookies: makeCookies(),
    });
    expect(exportRes.status).toBe(200);
    expect(exportRes.headers.get('Content-Type')).toBe('application/json; charset=utf-8');
    expect(exportRes.headers.get('Content-Disposition')).toBe(
      `attachment; filename="${_ADMIN_FEEDBACK_EXPORT_FILENAME}"`,
    );
    expect(exportRes.headers.get('Cache-Control')).toBe('no-store');
    expect(exportRes.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const snapshot = (await exportRes.json()) as {
      autoPurgeEnabled: boolean;
      threadCount: number;
      threads: { id: string; preserved: boolean; messages: { body: string }[] }[];
    };
    expect(snapshot.autoPurgeEnabled).toBe(true);
    expect(snapshot.threadCount).toBe(1);
    expect(snapshot.threads[0]?.id).toBe(threadId);
    expect(snapshot.threads[0]?.preserved).toBe(true);
    expect(snapshot.threads[0]?.messages[0]?.body).toBe(REDACTED_MESSAGE_PLACEHOLDER);
  });
});
