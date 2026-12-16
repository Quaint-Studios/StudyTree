import { createClient, type Client } from '@libsql/client/node';
import { afterEach, describe, expect, it } from 'vitest';
import {
  FEEDBACK_REPLY_EMAIL_COOLDOWN_MS,
  FEEDBACK_TEAM_DISPLAY_NAME,
  MAX_MESSAGES_PER_THREAD,
  MAX_OPEN_FEEDBACK_THREADS,
  MAX_TOTAL_FEEDBACK_THREADS,
  REDACTED_MESSAGE_PLACEHOLDER,
} from '#lib/domain/feedback/index.ts';
import { createEntityId, isEntityId } from '#lib/domain/ids/index.ts';
import { promoteUserToAdminByEmail } from '#lib/server/auth/roles.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { user } from '#lib/server/db/control/schema.ts';
import {
  addAdminReply,
  addUserFeedbackReply,
  closeUserFeedbackThread,
  createFeedbackThread,
  exportAllFeedbackThreadsForAdmin,
  getAdminFeedbackThreadDetail,
  getUserFeedbackThreadDetail,
  isFeedbackAutoPurgeEnabled,
  listAdminFeedbackThreads,
  listUserFeedbackThreads,
  redactFeedbackMessageBody,
  rollbackReplyEmailCooldownClaim,
  rollbackThreadEmailNotifications,
  setFeedbackAutoPurgeEnabled,
  setThreadEmailNotifications,
  setThreadPreserved,
  setThreadStatus,
  unsubscribeThreadByToken,
} from './store.ts';
import {
  FEEDBACK_UNSUBSCRIBE_TOKEN_TTL_MS,
  createFeedbackUnsubscribeToken,
  verifyFeedbackUnsubscribeToken,
} from './tokens.ts';

interface FeedbackHarness {
  readonly client: Client;
  readonly db: ControlDb;
  close(): void;
}

const activeHarnesses: FeedbackHarness[] = [];

async function createFeedbackHarness(): Promise<FeedbackHarness> {
  const client = createClient({ url: ':memory:' });
  await ensureControlSchema(client);
  const db = createControlDb(client);
  const harness: FeedbackHarness = {
    client,
    db,
    close() {
      client.close();
    },
  };
  activeHarnesses.push(harness);
  return harness;
}

async function seedUser(
  db: ControlDb,
  input: { readonly email: string; readonly name: string; readonly emailVerified?: boolean },
): Promise<{ readonly id: string; readonly email: string; readonly name: string }> {
  const id = createEntityId('user');
  await db.insert(user).values({
    id,
    email: input.email,
    name: input.name,
    emailVerified: input.emailVerified ?? true,
  });
  return { id, email: input.email, name: input.name };
}

afterEach(() => {
  while (activeHarnesses.length > 0) {
    activeHarnesses.pop()?.close();
  }
});

describe('feedback stateless HMAC unsubscribe tokens', () => {
  it('signs and verifies tokens with constant-time HMAC and rejects tampering, wrong secret, and expiry', async () => {
    const threadId = createEntityId('feedbackThread');
    const userId = createEntityId('user');
    const t0 = new Date('2026-12-16T12:00:00.000Z');
    const optInAtMs = t0.getTime();

    const token = await createFeedbackUnsubscribeToken({
      threadId,
      userId,
      optInAtMs,
      now: t0,
      secret: 'unit-test-feedback-secret',
    });

    const verified = await verifyFeedbackUnsubscribeToken(token, {
      now: new Date(t0.getTime() + 60_000),
      secret: 'unit-test-feedback-secret',
    });
    expect(verified).toEqual({
      tid: threadId,
      uid: userId,
      optInMs: optInAtMs,
      exp: t0.getTime() + FEEDBACK_UNSUBSCRIBE_TOKEN_TTL_MS,
    });

    expect(
      await verifyFeedbackUnsubscribeToken(token, {
        now: new Date(t0.getTime() + FEEDBACK_UNSUBSCRIBE_TOKEN_TTL_MS),
        secret: 'unit-test-feedback-secret',
      }),
    ).toBeNull();

    expect(
      await verifyFeedbackUnsubscribeToken(token, {
        now: t0,
        secret: 'different-secret',
      }),
    ).toBeNull();

    const parts = token.split('.');
    const flippedSig = `${parts[2]!.slice(0, -1)}${parts[2]!.endsWith('a') ? 'b' : 'a'}`;
    expect(
      await verifyFeedbackUnsubscribeToken(`${parts[0]}.${parts[1]}.${flippedSig}`, {
        now: t0,
        secret: 'unit-test-feedback-secret',
      }),
    ).toBeNull();

    for (const badToken of [
      '',
      null,
      undefined,
      'v2.abc.def',
      `v1.${parts[1]}.${parts[2]}\n`,
      'not-a-token',
      'a'.repeat(600),
    ]) {
      expect(
        await verifyFeedbackUnsubscribeToken(badToken, {
          now: t0,
          secret: 'unit-test-feedback-secret',
        }),
      ).toBeNull();
    }
  });
});

describe('feedback store ownership scoping, limits, notifications, and admin triage', () => {
  it('enforces verified-email opt-in gate, strict user ownership scoping, and never leaks admin senderUserId to learners', async () => {
    const { db } = await createFeedbackHarness();
    const alice = await seedUser(db, {
      email: 'alice@studytree.example',
      name: 'Alice Parent',
      emailVerified: true,
    });
    const bob = await seedUser(db, {
      email: 'bob@studytree.example',
      name: 'Bob Unverified',
      emailVerified: false,
    });
    const admin = await seedUser(db, {
      email: 'admin@studytree.example',
      name: 'Kris Admin',
      emailVerified: true,
    });
    await promoteUserToAdminByEmail(db, admin.email);

    const t0 = new Date('2026-12-16T10:00:00.000Z');
    const unverifiedOptIn = await createFeedbackThread(db, {
      userId: bob.id,
      topic: 'feedback',
      body: 'Trying to opt in while unverified.',
      notifyByEmail: true,
      now: t0,
    });
    expect(unverifiedOptIn).toMatchObject({ ok: false, code: 'EMAIL_NOT_VERIFIED' });

    const bobCreated = await createFeedbackThread(db, {
      userId: bob.id,
      topic: 'hello',
      body: 'Hello without email notifications.',
      notifyByEmail: false,
      now: t0,
    });
    expect(bobCreated.ok).toBe(true);

    const created = await createFeedbackThread(db, {
      userId: alice.id,
      topic: 'curriculum',
      body: '  Would love fractions next!\r\nThanks  ',
      notifyByEmail: true,
      now: t0,
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const threadId = created.thread.id;
    expect(isEntityId('feedbackThread', threadId)).toBe(true);
    expect(created.thread.messages[0]?.body).toBe('Would love fractions next!\nThanks');
    expect(created.thread.notifyByEmail).toBe(true);
    expect(created.notifyOptInAtMs).toBe(t0.getTime());

    expect(await getUserFeedbackThreadDetail(db, bob.id, threadId)).toBeNull();
    expect(
      await addUserFeedbackReply(db, {
        userId: bob.id,
        threadId,
        body: 'Cross-user injection attempt',
      }),
    ).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(
      await setThreadEmailNotifications(db, {
        userId: bob.id,
        threadId,
        enabled: false,
      }),
    ).toMatchObject({ ok: false, code: 'NOT_FOUND' });
    expect(await closeUserFeedbackThread(db, bob.id, threadId)).toMatchObject({
      ok: false,
      code: 'NOT_FOUND',
    });

    const t1 = new Date('2026-12-16T10:05:00.000Z');
    const adminReply = await addAdminReply(db, {
      threadId,
      adminUserId: admin.id,
      body: 'Thanks Alice! Fractions are on our roadmap.',
      now: t1,
    });
    expect(adminReply.ok).toBe(true);
    if (adminReply.ok) {
      expect(adminReply.shouldSendReplyEmail).toBe(true);
      expect(adminReply.emailTarget?.email).toBe(alice.email);
      expect(adminReply.message.senderUserId).toBe(admin.id);
    }

    const aliceThreadsBeforeRead = await listUserFeedbackThreads(db, alice.id);
    expect(aliceThreadsBeforeRead).toHaveLength(1);
    expect(aliceThreadsBeforeRead[0]?.hasUnreadReply).toBe(true);

    const aliceDetail = await getUserFeedbackThreadDetail(db, alice.id, threadId, {
      now: new Date('2026-12-16T10:06:00.000Z'),
    });
    expect(aliceDetail).not.toBeNull();
    expect(aliceDetail?.hasUnreadReply).toBe(false);
    expect(aliceDetail?.messages).toHaveLength(2);
    expect(aliceDetail?.messages[1]?.senderRole).toBe('admin');
    expect(aliceDetail?.messages[1]?.senderLabel).toBe(FEEDBACK_TEAM_DISPLAY_NAME);

    const serializedLearnerDetail = JSON.stringify(aliceDetail);
    expect(serializedLearnerDetail).not.toContain(admin.id);
    expect(serializedLearnerDetail).not.toContain(admin.email);
    expect(serializedLearnerDetail).not.toContain('senderUserId');
  });

  it('enforces structural caps (3 open threads, 20 total threads, 50 messages/thread) and closed-thread immutability for users', async () => {
    const { db } = await createFeedbackHarness();
    const learner = await seedUser(db, {
      email: 'caps@studytree.example',
      name: 'Cap Learner',
    });

    const t0 = new Date('2026-12-16T08:00:00.000Z');
    const openIds: string[] = [];

    for (let i = 0; i < MAX_OPEN_FEEDBACK_THREADS; i += 1) {
      const res = await createFeedbackThread(db, {
        userId: learner.id,
        topic: 'feedback',
        body: `Open thread #${i + 1}`,
        now: new Date(t0.getTime() + i * 1000),
      });
      expect(res.ok).toBe(true);
      if (res.ok) {
        openIds.push(res.thread.id);
      }
    }

    const blockedOpen = await createFeedbackThread(db, {
      userId: learner.id,
      topic: 'feedback',
      body: 'Fourth open thread should fail',
      now: new Date(t0.getTime() + 10_000),
    });
    expect(blockedOpen).toMatchObject({ ok: false, code: 'OPEN_THREAD_LIMIT' });

    const firstThreadId = openIds[0]!;
    for (let m = 2; m <= MAX_MESSAGES_PER_THREAD; m += 1) {
      const reply = await addUserFeedbackReply(db, {
        userId: learner.id,
        threadId: firstThreadId,
        body: `Message #${m}`,
        now: new Date(t0.getTime() + 20_000 + m * 1000),
      });
      expect(reply.ok).toBe(true);
    }

    const blockedMsg = await addUserFeedbackReply(db, {
      userId: learner.id,
      threadId: firstThreadId,
      body: '51st message should fail',
      now: new Date(t0.getTime() + 200_000),
    });
    expect(blockedMsg).toMatchObject({ ok: false, code: 'MESSAGE_LIMIT_REACHED' });

    for (const id of openIds) {
      const closed = await closeUserFeedbackThread(
        db,
        learner.id,
        id,
        new Date(t0.getTime() + 300_000),
      );
      expect(closed).toMatchObject({ ok: true, status: 'closed' });
    }

    const replyOnClosed = await addUserFeedbackReply(db, {
      userId: learner.id,
      threadId: openIds[1]!,
      body: 'Cannot reply on closed thread',
    });
    expect(replyOnClosed).toMatchObject({ ok: false, code: 'THREAD_CLOSED' });

    for (let i = MAX_OPEN_FEEDBACK_THREADS; i < MAX_TOTAL_FEEDBACK_THREADS; i += 1) {
      const created = await createFeedbackThread(db, {
        userId: learner.id,
        topic: 'bug',
        body: `Thread total #${i + 1}`,
        now: new Date(t0.getTime() + 400_000 + i * 2000),
      });
      expect(created.ok).toBe(true);
      if (created.ok) {
        await closeUserFeedbackThread(
          db,
          learner.id,
          created.thread.id,
          new Date(t0.getTime() + 400_000 + i * 2000 + 500),
        );
      }
    }

    const blockedTotal = await createFeedbackThread(db, {
      userId: learner.id,
      topic: 'feedback',
      body: '21st total thread should fail',
      now: new Date(t0.getTime() + 900_000),
    });
    expect(blockedTotal).toMatchObject({ ok: false, code: 'TOTAL_THREAD_LIMIT' });
  });

  it('invalidates stale unsubscribe links on monotonic re-opt-in and enforces 15-minute admin reply email cooldown', async () => {
    const { db } = await createFeedbackHarness();
    const learner = await seedUser(db, {
      email: 'notify@studytree.example',
      name: 'Notify User',
      emailVerified: true,
    });
    const admin = await seedUser(db, {
      email: 'team@studytree.example',
      name: 'Admin User',
      emailVerified: true,
    });

    const t0 = new Date('2026-12-16T12:00:00.000Z');
    const created = await createFeedbackThread(db, {
      userId: learner.id,
      topic: 'feedback',
      body: 'Notify me please.',
      notifyByEmail: true,
      now: t0,
    });
    expect(created.ok).toBe(true);
    if (!created.ok || created.notifyOptInAtMs === null) {
      return;
    }

    const threadId = created.thread.id;
    const token1 = await createFeedbackUnsubscribeToken({
      threadId,
      userId: learner.id,
      optInAtMs: created.notifyOptInAtMs,
      now: t0,
    });

    const offRes = await setThreadEmailNotifications(db, {
      userId: learner.id,
      threadId,
      enabled: false,
      now: t0,
    });
    expect(offRes).toEqual({
      ok: true,
      changed: true,
      notifyByEmail: false,
      notifyOptInAtMs: null,
    });

    const reOnRes = await setThreadEmailNotifications(db, {
      userId: learner.id,
      threadId,
      enabled: true,
      now: t0,
    });
    expect(reOnRes.ok).toBe(true);
    if (!reOnRes.ok || reOnRes.notifyOptInAtMs === null) {
      return;
    }
    expect(reOnRes.notifyOptInAtMs).toBeGreaterThan(created.notifyOptInAtMs);

    const staleAttempt = await unsubscribeThreadByToken(db, token1, { now: t0 });
    expect(staleAttempt).toEqual({ ok: true, updated: false });

    const stillOn = await getUserFeedbackThreadDetail(db, learner.id, threadId);
    expect(stillOn?.notifyByEmail).toBe(true);

    const token2 = await createFeedbackUnsubscribeToken({
      threadId,
      userId: learner.id,
      optInAtMs: reOnRes.notifyOptInAtMs,
      now: t0,
    });

    const firstReplyTime = new Date(t0.getTime() + 60_000);
    const reply1 = await addAdminReply(db, {
      threadId,
      adminUserId: admin.id,
      body: 'First reply triggers email.',
      now: firstReplyTime,
    });
    expect(reply1.ok).toBe(true);
    if (reply1.ok) {
      expect(reply1.shouldSendReplyEmail).toBe(true);
    }

    const reply2 = await addAdminReply(db, {
      threadId,
      adminUserId: admin.id,
      body: 'Second reply inside 15m cooldown skips email.',
      now: new Date(firstReplyTime.getTime() + FEEDBACK_REPLY_EMAIL_COOLDOWN_MS - 1_000),
    });
    expect(reply2.ok).toBe(true);
    if (reply2.ok) {
      expect(reply2.shouldSendReplyEmail).toBe(false);
    }

    const reply3Time = new Date(firstReplyTime.getTime() + FEEDBACK_REPLY_EMAIL_COOLDOWN_MS);
    const reply3 = await addAdminReply(db, {
      threadId,
      adminUserId: admin.id,
      body: 'Third reply at 15m boundary sends email again.',
      now: reply3Time,
    });
    expect(reply3.ok).toBe(true);
    if (reply3.ok && reply3.emailTarget) {
      expect(reply3.shouldSendReplyEmail).toBe(true);
      await rollbackReplyEmailCooldownClaim(db, {
        threadId,
        claimedAt: reply3.emailTarget.claimedAt,
        previousLastReplyEmailSentAt: reply3.emailTarget.previousLastReplyEmailSentAt,
      });
    }

    const reply4 = await addAdminReply(db, {
      threadId,
      adminUserId: admin.id,
      body: 'Retry after failed email rollback can claim again.',
      now: new Date(reply3Time.getTime() + 5_000),
    });
    expect(reply4.ok).toBe(true);
    if (reply4.ok) {
      expect(reply4.shouldSendReplyEmail).toBe(true);
    }

    const freshUnsub = await unsubscribeThreadByToken(db, token2, {
      now: new Date(reply3Time.getTime() + 10_000),
    });
    expect(freshUnsub).toEqual({ ok: true, updated: true });

    const afterUnsub = await getUserFeedbackThreadDetail(db, learner.id, threadId);
    expect(afterUnsub?.notifyByEmail).toBe(false);

    const optInForRollback = await setThreadEmailNotifications(db, {
      userId: learner.id,
      threadId,
      enabled: true,
      now: new Date(reply3Time.getTime() + 20_000),
    });
    expect(optInForRollback.ok).toBe(true);
    if (optInForRollback.ok && optInForRollback.notifyOptInAtMs !== null) {
      await rollbackThreadEmailNotifications(db, {
        userId: learner.id,
        threadId,
        expectedOptInAtMs: optInForRollback.notifyOptInAtMs,
      });
      const afterRollback = await getUserFeedbackThreadDetail(db, learner.id, threadId);
      expect(afterRollback?.notifyByEmail).toBe(false);
    }
  });

  it('supports admin triage filtering, search, redaction, preservation, global auto-purge toggle, and snapshot export', async () => {
    const { db } = await createFeedbackHarness();
    const parent = await seedUser(db, {
      email: 'parent@studytree.example',
      name: 'Maya Parent',
    });
    const admin = await seedUser(db, {
      email: 'founder@studytree.example',
      name: 'Kris Founder',
    });
    await promoteUserToAdminByEmail(db, admin.email);

    expect(await isFeedbackAutoPurgeEnabled(db)).toBe(true);
    const paused = await setFeedbackAutoPurgeEnabled(
      db,
      false,
      admin.id,
      new Date('2026-12-16T14:00:00.000Z'),
    );
    expect(paused.enabled).toBe(false);
    expect(await isFeedbackAutoPurgeEnabled(db)).toBe(false);

    const created = await createFeedbackThread(db, {
      userId: parent.id,
      topic: 'bug',
      body: 'My child accidentally typed a private detail here.',
      now: new Date('2026-12-16T14:05:00.000Z'),
    });
    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }

    const threadId = created.thread.id;
    const messageId = created.thread.messages[0]!.id;

    const needsReplyPage = await listAdminFeedbackThreads(db, {
      status: 'needs_reply',
      topic: 'bug',
      search: 'private detail',
    });
    expect(needsReplyPage.items).toHaveLength(1);
    expect(needsReplyPage.counts).toEqual({
      needsReply: 1,
      open: 1,
      closed: 0,
      preserved: 0,
      total: 1,
    });

    const preservedRes = await setThreadPreserved(db, threadId, true);
    expect(preservedRes).toEqual({ ok: true, preserved: true });

    const redacted = await redactFeedbackMessageBody(
      db,
      messageId,
      new Date('2026-12-16T14:10:00.000Z'),
    );
    expect(redacted.ok).toBe(true);

    const searchAfterRedact = await listAdminFeedbackThreads(db, {
      status: 'all',
      search: 'private detail',
    });
    expect(searchAfterRedact.items).toHaveLength(0);

    const adminDetail = await getAdminFeedbackThreadDetail(db, threadId);
    expect(adminDetail?.preserved).toBe(true);
    expect(adminDetail?.messages[0]?.body).toBe(REDACTED_MESSAGE_PLACEHOLDER);
    expect(adminDetail?.messages[0]?.redactedAt).not.toBeNull();

    const closed = await setThreadStatus(db, threadId, 'closed');
    expect(closed.ok).toBe(true);
    const reopened = await setThreadStatus(db, threadId, 'open');
    expect(reopened).toEqual({ ok: true, status: 'open', closedAt: null });

    const snapshot = await exportAllFeedbackThreadsForAdmin(
      db,
      new Date('2026-12-16T14:15:00.000Z'),
    );
    expect(snapshot.autoPurgeEnabled).toBe(false);
    expect(snapshot.threadCount).toBe(1);
    expect(snapshot.threads[0]?.messages[0]?.body).toBe(REDACTED_MESSAGE_PLACEHOLDER);
  });
});
