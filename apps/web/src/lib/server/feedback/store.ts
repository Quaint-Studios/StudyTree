import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lte, or, sql } from 'drizzle-orm';
import { normalizeRoles, type Role } from '#lib/domain/auth/index.ts';
import {
  FEEDBACK_AUTO_PURGE_SETTING_KEY,
  FEEDBACK_REPLY_EMAIL_COOLDOWN_MS,
  FEEDBACK_TEAM_DISPLAY_NAME,
  MAX_MESSAGES_PER_THREAD,
  MAX_OPEN_FEEDBACK_THREADS,
  MAX_TOTAL_FEEDBACK_THREADS,
  REDACTED_MESSAGE_PLACEHOLDER,
  isFeedbackThreadStatus,
  isFeedbackTopic,
  sanitizeFeedbackBody,
  type FeedbackSenderRole,
  type FeedbackThreadStatus,
  type FeedbackTopic,
} from '#lib/domain/feedback/index.ts';
import { createEntityId, isEntityId } from '#lib/domain/ids/index.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import {
  controlSetting,
  feedbackMessage,
  feedbackThread,
  user,
  userRole,
} from '#lib/server/db/control/schema.ts';
import {
  verifyFeedbackUnsubscribeToken,
  type VerifyFeedbackUnsubscribeTokenOptions,
} from './tokens.ts';

const DEFAULT_ADMIN_PAGE_SIZE = 25;
const MAX_ADMIN_PAGE_SIZE = 50;
const MAX_SEARCH_LENGTH = 120;

export interface LearnerFeedbackMessage {
  readonly id: string;
  readonly threadId: string;
  readonly senderRole: FeedbackSenderRole;
  readonly senderLabel: 'You' | typeof FEEDBACK_TEAM_DISPLAY_NAME;
  readonly body: string;
  readonly redacted: boolean;
  readonly createdAt: string;
}

export interface LearnerFeedbackThreadSummary {
  readonly id: string;
  readonly topic: FeedbackTopic;
  readonly status: FeedbackThreadStatus;
  readonly notifyByEmail: boolean;
  readonly notifyOptInAt: string | null;
  readonly messageCount: number;
  readonly lastMessageAt: string;
  readonly lastSenderRole: FeedbackSenderRole;
  readonly hasUnreadReply: boolean;
  readonly closedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface LearnerFeedbackThreadDetail extends LearnerFeedbackThreadSummary {
  readonly messages: readonly LearnerFeedbackMessage[];
}

export interface AdminFeedbackMessage {
  readonly id: string;
  readonly threadId: string;
  readonly senderRole: FeedbackSenderRole;
  readonly senderUserId: string | null;
  readonly body: string;
  readonly redactedAt: string | null;
  readonly createdAt: string;
}

export interface AdminFeedbackThreadSummary {
  readonly id: string;
  readonly userId: string;
  readonly userName: string;
  readonly userEmail: string;
  readonly userEmailVerified: boolean;
  readonly userRoles: readonly Role[];
  readonly topic: FeedbackTopic;
  readonly status: FeedbackThreadStatus;
  readonly notifyByEmail: boolean;
  readonly notifyOptInAt: string | null;
  readonly preserved: boolean;
  readonly messageCount: number;
  readonly lastMessageAt: string;
  readonly lastSenderRole: FeedbackSenderRole;
  readonly needsReply: boolean;
  readonly unreadByAdmin: boolean;
  readonly closedAt: string | null;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AdminFeedbackThreadDetail extends AdminFeedbackThreadSummary {
  readonly messages: readonly AdminFeedbackMessage[];
}

export interface AdminFeedbackTriageCounts {
  readonly needsReply: number;
  readonly open: number;
  readonly closed: number;
  readonly preserved: number;
  readonly total: number;
}

export type AdminFeedbackStatusFilter = 'needs_reply' | 'open' | 'closed' | 'all';

export interface ListAdminFeedbackThreadsFilter {
  readonly status?: AdminFeedbackStatusFilter;
  readonly topic?: FeedbackTopic | 'all';
  readonly search?: string;
  readonly page?: number;
  readonly pageSize?: number;
}

export interface AdminFeedbackThreadPage {
  readonly items: readonly AdminFeedbackThreadSummary[];
  readonly totalMatching: number;
  readonly page: number;
  readonly pageSize: number;
  readonly totalPages: number;
  readonly counts: AdminFeedbackTriageCounts;
}

export interface CreateFeedbackThreadInput {
  readonly userId: string;
  readonly topic: FeedbackTopic;
  readonly body: string;
  readonly notifyByEmail?: boolean;
  readonly now?: Date;
}

export type CreateFeedbackThreadResult =
  | {
      readonly ok: true;
      readonly thread: LearnerFeedbackThreadDetail;
      readonly notifyOptInAtMs: number | null;
    }
  | {
      readonly ok: false;
      readonly code:
        | 'INVALID_INPUT'
        | 'USER_NOT_FOUND'
        | 'EMAIL_NOT_VERIFIED'
        | 'OPEN_THREAD_LIMIT'
        | 'TOTAL_THREAD_LIMIT';
      readonly message: string;
    };

export interface AddUserFeedbackReplyInput {
  readonly userId: string;
  readonly threadId: string;
  readonly body: string;
  readonly now?: Date;
}

export type AddUserFeedbackReplyResult =
  | {
      readonly ok: true;
      readonly message: LearnerFeedbackMessage;
      readonly thread: LearnerFeedbackThreadSummary;
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_INPUT' | 'NOT_FOUND' | 'THREAD_CLOSED' | 'MESSAGE_LIMIT_REACHED';
      readonly message: string;
    };

export interface SetThreadEmailNotificationsInput {
  readonly userId: string;
  readonly threadId: string;
  readonly enabled: boolean;
  readonly now?: Date;
}

export type SetThreadEmailNotificationsResult =
  | {
      readonly ok: true;
      readonly changed: boolean;
      readonly notifyByEmail: boolean;
      readonly notifyOptInAtMs: number | null;
    }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND' | 'EMAIL_NOT_VERIFIED';
      readonly message: string;
    };

export type UnsubscribeThreadByTokenResult =
  | {
      readonly ok: true;
      readonly updated: boolean;
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_OR_EXPIRED_TOKEN';
    };

export interface AddAdminReplyInput {
  readonly threadId: string;
  readonly adminUserId: string;
  readonly body: string;
  readonly closeAfterReply?: boolean;
  readonly now?: Date;
}

export interface AdminReplyEmailTarget {
  readonly threadId: string;
  readonly userId: string;
  readonly email: string;
  readonly displayName: string;
  readonly notifyOptInAtMs: number;
  readonly claimedAt: Date;
  readonly previousLastReplyEmailSentAt: Date | null;
}

export type AddAdminReplyResult =
  | {
      readonly ok: true;
      readonly message: AdminFeedbackMessage;
      readonly shouldSendReplyEmail: boolean;
      readonly emailTarget: AdminReplyEmailTarget | null;
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_INPUT' | 'NOT_FOUND' | 'MESSAGE_LIMIT_REACHED';
      readonly message: string;
    };

export type SetThreadStatusResult =
  | {
      readonly ok: true;
      readonly status: FeedbackThreadStatus;
      readonly closedAt: string | null;
    }
  | {
      readonly ok: false;
      readonly code: 'INVALID_INPUT' | 'NOT_FOUND';
      readonly message: string;
    };

export type SetThreadPreservedResult =
  | {
      readonly ok: true;
      readonly preserved: boolean;
    }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND';
      readonly message: string;
    };

export type RedactFeedbackMessageResult =
  | {
      readonly ok: true;
      readonly messageId: string;
      readonly threadId: string;
      readonly redactedAt: string;
    }
  | {
      readonly ok: false;
      readonly code: 'NOT_FOUND';
      readonly message: string;
    };

export interface AdminFeedbackExportSnapshot {
  readonly exportedAt: string;
  readonly autoPurgeEnabled: boolean;
  readonly threadCount: number;
  readonly threads: readonly AdminFeedbackThreadDetail[];
}

function toLearnerMessage(row: {
  readonly id: string;
  readonly threadId: string;
  readonly senderRole: FeedbackSenderRole;
  readonly body: string;
  readonly redactedAt: Date | null;
  readonly createdAt: Date;
}): LearnerFeedbackMessage {
  const redacted = row.redactedAt !== null;
  return {
    id: row.id,
    threadId: row.threadId,
    senderRole: row.senderRole,
    senderLabel: row.senderRole === 'admin' ? FEEDBACK_TEAM_DISPLAY_NAME : 'You',
    body: redacted ? REDACTED_MESSAGE_PLACEHOLDER : row.body,
    redacted,
    createdAt: row.createdAt.toISOString(),
  };
}

function toLearnerThreadSummary(row: {
  readonly id: string;
  readonly topic: FeedbackTopic;
  readonly status: FeedbackThreadStatus;
  readonly notifyByEmail: boolean;
  readonly notifyOptInAt: Date | null;
  readonly messageCount: number;
  readonly lastMessageAt: Date;
  readonly lastSenderRole: FeedbackSenderRole;
  readonly userReadAt: Date | null;
  readonly closedAt: Date | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}): LearnerFeedbackThreadSummary {
  const hasUnreadReply =
    row.lastSenderRole === 'admin' &&
    (row.userReadAt === null || row.userReadAt.getTime() < row.lastMessageAt.getTime());

  return {
    id: row.id,
    topic: row.topic,
    status: row.status,
    notifyByEmail: row.notifyByEmail,
    notifyOptInAt: row.notifyOptInAt ? row.notifyOptInAt.toISOString() : null,
    messageCount: row.messageCount,
    lastMessageAt: row.lastMessageAt.toISOString(),
    lastSenderRole: row.lastSenderRole,
    hasUnreadReply,
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toAdminMessage(row: {
  readonly id: string;
  readonly threadId: string;
  readonly senderRole: FeedbackSenderRole;
  readonly senderUserId: string | null;
  readonly body: string;
  readonly redactedAt: Date | null;
  readonly createdAt: Date;
}): AdminFeedbackMessage {
  const redacted = row.redactedAt !== null;
  return {
    id: row.id,
    threadId: row.threadId,
    senderRole: row.senderRole,
    senderUserId: row.senderUserId,
    body: redacted ? REDACTED_MESSAGE_PLACEHOLDER : row.body,
    redactedAt: row.redactedAt ? row.redactedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

function toAdminThreadSummary(
  row: {
    readonly id: string;
    readonly userId: string;
    readonly userName: string;
    readonly userEmail: string;
    readonly userEmailVerified: boolean;
    readonly topic: FeedbackTopic;
    readonly status: FeedbackThreadStatus;
    readonly notifyByEmail: boolean;
    readonly notifyOptInAt: Date | null;
    readonly preserved: boolean;
    readonly messageCount: number;
    readonly lastMessageAt: Date;
    readonly lastSenderRole: FeedbackSenderRole;
    readonly adminReadAt: Date | null;
    readonly closedAt: Date | null;
    readonly createdAt: Date;
    readonly updatedAt: Date;
  },
  roles: readonly Role[],
): AdminFeedbackThreadSummary {
  const needsReply = row.status === 'open' && row.lastSenderRole === 'user';
  const unreadByAdmin =
    row.lastSenderRole === 'user' &&
    (row.adminReadAt === null || row.adminReadAt.getTime() < row.lastMessageAt.getTime());

  return {
    id: row.id,
    userId: row.userId,
    userName: row.userName,
    userEmail: row.userEmail,
    userEmailVerified: row.userEmailVerified,
    userRoles: roles,
    topic: row.topic,
    status: row.status,
    notifyByEmail: row.notifyByEmail,
    notifyOptInAt: row.notifyOptInAt ? row.notifyOptInAt.toISOString() : null,
    preserved: row.preserved,
    messageCount: row.messageCount,
    lastMessageAt: row.lastMessageAt.toISOString(),
    lastSenderRole: row.lastSenderRole,
    needsReply,
    unreadByAdmin,
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const IN_ARRAY_CHUNK_SIZE = 200;

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

function escapeSqlLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

async function readRolesByUserIds(
  db: ControlDb,
  userIds: readonly string[],
): Promise<Map<string, readonly Role[]>> {
  const uniqueIds = Array.from(new Set(userIds));
  const map = new Map<string, readonly Role[]>();
  if (uniqueIds.length === 0) {
    return map;
  }

  const grouped = new Map<string, Role[]>();
  for (const chunk of chunkArray(uniqueIds, IN_ARRAY_CHUNK_SIZE)) {
    const rows = await db
      .select({
        userId: userRole.userId,
        role: userRole.role,
      })
      .from(userRole)
      .where(inArray(userRole.userId, chunk));

    for (const row of rows) {
      const existing = grouped.get(row.userId);
      if (existing) {
        existing.push(row.role);
      } else {
        grouped.set(row.userId, [row.role]);
      }
    }
  }

  for (const id of uniqueIds) {
    map.set(id, normalizeRoles(grouped.get(id) ?? []));
  }
  return map;
}

/**
 * Lists feedback threads owned by a single user, newest activity first.
 * Excludes internal admin read/cooldown metadata and never exposes admin identities.
 */
export async function listUserFeedbackThreads(
  db: ControlDb,
  userId: string,
): Promise<readonly LearnerFeedbackThreadSummary[]> {
  const rows = await db
    .select({
      id: feedbackThread.id,
      topic: feedbackThread.topic,
      status: feedbackThread.status,
      notifyByEmail: feedbackThread.notifyByEmail,
      notifyOptInAt: feedbackThread.notifyOptInAt,
      messageCount: feedbackThread.messageCount,
      lastMessageAt: feedbackThread.lastMessageAt,
      lastSenderRole: feedbackThread.lastSenderRole,
      userReadAt: feedbackThread.userReadAt,
      closedAt: feedbackThread.closedAt,
      createdAt: feedbackThread.createdAt,
      updatedAt: feedbackThread.updatedAt,
    })
    .from(feedbackThread)
    .where(eq(feedbackThread.userId, userId))
    .orderBy(desc(feedbackThread.lastMessageAt), desc(feedbackThread.id))
    .limit(MAX_TOTAL_FEEDBACK_THREADS);

  return rows.map(toLearnerThreadSummary);
}

/**
 * Loads a single user-owned feedback thread and its plain-text messages.
 * Strictly scopes by (threadId, userId) and never selects or serializes senderUserId.
 */
export async function getUserFeedbackThreadDetail(
  db: ControlDb,
  userId: string,
  threadId: string,
  options: { readonly markRead?: boolean; readonly now?: Date } = {},
): Promise<LearnerFeedbackThreadDetail | null> {
  if (!isEntityId('feedbackThread', threadId)) {
    return null;
  }

  const [threadRow] = await db
    .select({
      id: feedbackThread.id,
      topic: feedbackThread.topic,
      status: feedbackThread.status,
      notifyByEmail: feedbackThread.notifyByEmail,
      notifyOptInAt: feedbackThread.notifyOptInAt,
      messageCount: feedbackThread.messageCount,
      lastMessageAt: feedbackThread.lastMessageAt,
      lastSenderRole: feedbackThread.lastSenderRole,
      userReadAt: feedbackThread.userReadAt,
      closedAt: feedbackThread.closedAt,
      createdAt: feedbackThread.createdAt,
      updatedAt: feedbackThread.updatedAt,
    })
    .from(feedbackThread)
    .where(and(eq(feedbackThread.id, threadId), eq(feedbackThread.userId, userId)))
    .limit(1);

  if (!threadRow) {
    return null;
  }

  let effectiveUserReadAt = threadRow.userReadAt;
  const shouldMarkRead =
    options.markRead !== false &&
    threadRow.lastSenderRole === 'admin' &&
    (threadRow.userReadAt === null ||
      threadRow.userReadAt.getTime() < threadRow.lastMessageAt.getTime());

  if (shouldMarkRead) {
    const readNow = options.now ?? new Date();
    await db
      .update(feedbackThread)
      .set({ userReadAt: readNow })
      .where(and(eq(feedbackThread.id, threadId), eq(feedbackThread.userId, userId)));
    effectiveUserReadAt = readNow;
  }

  const messageRows = await db
    .select({
      id: feedbackMessage.id,
      threadId: feedbackMessage.threadId,
      senderRole: feedbackMessage.senderRole,
      body: feedbackMessage.body,
      redactedAt: feedbackMessage.redactedAt,
      createdAt: feedbackMessage.createdAt,
    })
    .from(feedbackMessage)
    .where(eq(feedbackMessage.threadId, threadId))
    .orderBy(asc(feedbackMessage.createdAt), asc(feedbackMessage.id))
    .limit(MAX_MESSAGES_PER_THREAD + 1);

  return {
    ...toLearnerThreadSummary({
      ...threadRow,
      userReadAt: effectiveUserReadAt,
    }),
    messages: messageRows.map(toLearnerMessage),
  };
}

/**
 * Atomically creates a new adult feedback thread and its opening message after verifying
 * verified-email notification eligibility and structural open/total thread limits.
 */
export async function createFeedbackThread(
  db: ControlDb,
  input: CreateFeedbackThreadInput,
): Promise<CreateFeedbackThreadResult> {
  if (!isFeedbackTopic(input.topic)) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: 'Please choose a valid topic.',
    };
  }

  const bodyResult = sanitizeFeedbackBody(input.body);
  if (!bodyResult.ok) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: bodyResult.error,
    };
  }

  const notifyByEmail = input.notifyByEmail === true;
  const now = input.now ?? new Date();

  return db.transaction(async (tx) => {
    const [owner] = await tx
      .select({ id: user.id, emailVerified: user.emailVerified })
      .from(user)
      .where(eq(user.id, input.userId))
      .limit(1);

    if (!owner) {
      return {
        ok: false,
        code: 'USER_NOT_FOUND',
        message: 'Account not found.',
      };
    }

    if (notifyByEmail && !owner.emailVerified) {
      return {
        ok: false,
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Verify your email address in Account settings before turning on email alerts.',
      };
    }

    const [totals] = await tx
      .select({
        totalCount: count(),
        openCount: sql<number>`coalesce(sum(case when ${feedbackThread.status} = 'open' then 1 else 0 end), 0)`,
      })
      .from(feedbackThread)
      .where(eq(feedbackThread.userId, input.userId));

    const totalThreads = Number(totals?.totalCount ?? 0);
    const openThreads = Number(totals?.openCount ?? 0);

    if (totalThreads >= MAX_TOTAL_FEEDBACK_THREADS) {
      return {
        ok: false,
        code: 'TOTAL_THREAD_LIMIT',
        message: `You have reached the maximum of ${MAX_TOTAL_FEEDBACK_THREADS} saved feedback conversations.`,
      };
    }

    if (openThreads >= MAX_OPEN_FEEDBACK_THREADS) {
      return {
        ok: false,
        code: 'OPEN_THREAD_LIMIT',
        message: `You already have ${MAX_OPEN_FEEDBACK_THREADS} open conversations. Add a follow-up to an existing one or wait for one to close.`,
      };
    }

    const threadId = createEntityId('feedbackThread');
    const messageId = createEntityId('feedbackMessage');
    const notifyOptInAt = notifyByEmail ? now : null;

    await tx.insert(feedbackThread).values({
      id: threadId,
      userId: input.userId,
      topic: input.topic,
      status: 'open',
      notifyByEmail,
      notifyOptInAt,
      preserved: false,
      messageCount: 1,
      lastMessageAt: now,
      lastSenderRole: 'user',
      lastReplyEmailSentAt: null,
      adminReadAt: null,
      userReadAt: now,
      closedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(feedbackMessage).values({
      id: messageId,
      threadId,
      senderRole: 'user',
      senderUserId: input.userId,
      body: bodyResult.body,
      redactedAt: null,
      createdAt: now,
    });

    const summary = toLearnerThreadSummary({
      id: threadId,
      topic: input.topic,
      status: 'open',
      notifyByEmail,
      notifyOptInAt,
      messageCount: 1,
      lastMessageAt: now,
      lastSenderRole: 'user',
      userReadAt: now,
      closedAt: null,
      createdAt: now,
      updatedAt: now,
    });

    const message = toLearnerMessage({
      id: messageId,
      threadId,
      senderRole: 'user',
      body: bodyResult.body,
      redactedAt: null,
      createdAt: now,
    });

    return {
      ok: true,
      thread: {
        ...summary,
        messages: [message],
      },
      notifyOptInAtMs: notifyOptInAt ? notifyOptInAt.getTime() : null,
    };
  });
}

/**
 * Appends a follow-up message from the thread owner to an open feedback thread,
 * enforcing strict ownership scoping and the per-thread message ceiling.
 */
export async function addUserFeedbackReply(
  db: ControlDb,
  input: AddUserFeedbackReplyInput,
): Promise<AddUserFeedbackReplyResult> {
  if (!isEntityId('feedbackThread', input.threadId)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  const bodyResult = sanitizeFeedbackBody(input.body);
  if (!bodyResult.ok) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: bodyResult.error,
    };
  }

  const now = input.now ?? new Date();

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: feedbackThread.id,
        topic: feedbackThread.topic,
        status: feedbackThread.status,
        notifyByEmail: feedbackThread.notifyByEmail,
        notifyOptInAt: feedbackThread.notifyOptInAt,
        messageCount: feedbackThread.messageCount,
        closedAt: feedbackThread.closedAt,
        createdAt: feedbackThread.createdAt,
      })
      .from(feedbackThread)
      .where(and(eq(feedbackThread.id, input.threadId), eq(feedbackThread.userId, input.userId)))
      .limit(1);

    if (!existing) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Feedback conversation not found.',
      };
    }

    if (existing.status !== 'open') {
      return {
        ok: false,
        code: 'THREAD_CLOSED',
        message: 'This conversation is closed. Start a new note if something new comes up.',
      };
    }

    if (existing.messageCount >= MAX_MESSAGES_PER_THREAD) {
      return {
        ok: false,
        code: 'MESSAGE_LIMIT_REACHED',
        message: `This conversation has reached the ${MAX_MESSAGES_PER_THREAD}-message limit. Start a new note to continue.`,
      };
    }

    const messageId = createEntityId('feedbackMessage');
    await tx.insert(feedbackMessage).values({
      id: messageId,
      threadId: existing.id,
      senderRole: 'user',
      senderUserId: input.userId,
      body: bodyResult.body,
      redactedAt: null,
      createdAt: now,
    });

    const nextCount = existing.messageCount + 1;
    await tx
      .update(feedbackThread)
      .set({
        messageCount: nextCount,
        lastMessageAt: now,
        lastSenderRole: 'user',
        userReadAt: now,
        updatedAt: now,
      })
      .where(and(eq(feedbackThread.id, existing.id), eq(feedbackThread.userId, input.userId)));

    return {
      ok: true,
      message: toLearnerMessage({
        id: messageId,
        threadId: existing.id,
        senderRole: 'user',
        body: bodyResult.body,
        redactedAt: null,
        createdAt: now,
      }),
      thread: toLearnerThreadSummary({
        id: existing.id,
        topic: existing.topic,
        status: existing.status,
        notifyByEmail: existing.notifyByEmail,
        notifyOptInAt: existing.notifyOptInAt,
        messageCount: nextCount,
        lastMessageAt: now,
        lastSenderRole: 'user',
        userReadAt: now,
        closedAt: existing.closedAt,
        createdAt: existing.createdAt,
        updatedAt: now,
      }),
    };
  });
}

/**
 * Allows the thread owner to close their own open thread.
 * Users cannot reopen an admin-closed thread through this operation.
 */
export async function closeUserFeedbackThread(
  db: ControlDb,
  userId: string,
  threadId: string,
  now: Date = new Date(),
): Promise<SetThreadStatusResult> {
  if (!isEntityId('feedbackThread', threadId)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  const [updated] = await db
    .update(feedbackThread)
    .set({
      status: 'closed',
      closedAt: now,
      updatedAt: now,
    })
    .where(and(eq(feedbackThread.id, threadId), eq(feedbackThread.userId, userId)))
    .returning({
      status: feedbackThread.status,
      closedAt: feedbackThread.closedAt,
    });

  if (!updated) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  return {
    ok: true,
    status: updated.status,
    closedAt: updated.closedAt ? updated.closedAt.toISOString() : null,
  };
}

/**
 * Enables or disables email reply notifications for a user-owned feedback thread.
 * Enabling requires a verified email address and updates notifyOptInAt monotonically
 * so any previously issued unsubscribe links for earlier opt-ins become invalid.
 */
export async function setThreadEmailNotifications(
  db: ControlDb,
  input: SetThreadEmailNotificationsInput,
): Promise<SetThreadEmailNotificationsResult> {
  if (!isEntityId('feedbackThread', input.threadId)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  const now = input.now ?? new Date();
  const nowMs = now.getTime();

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: feedbackThread.id,
        notifyByEmail: feedbackThread.notifyByEmail,
        notifyOptInAt: feedbackThread.notifyOptInAt,
        updatedAt: feedbackThread.updatedAt,
      })
      .from(feedbackThread)
      .where(and(eq(feedbackThread.id, input.threadId), eq(feedbackThread.userId, input.userId)))
      .limit(1);

    if (!existing) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Feedback conversation not found.',
      };
    }

    if (input.enabled) {
      const [owner] = await tx
        .select({ emailVerified: user.emailVerified })
        .from(user)
        .where(eq(user.id, input.userId))
        .limit(1);

      if (!owner || !owner.emailVerified) {
        return {
          ok: false,
          code: 'EMAIL_NOT_VERIFIED',
          message: 'Verify your email address in Account settings before turning on email alerts.',
        };
      }

      if (existing.notifyByEmail && existing.notifyOptInAt) {
        return {
          ok: true,
          changed: false,
          notifyByEmail: true,
          notifyOptInAtMs: existing.notifyOptInAt.getTime(),
        };
      }

      const nextOptInMs = Math.max(
        nowMs,
        (existing.notifyOptInAt?.getTime() ?? 0) + 1,
        existing.updatedAt.getTime() + 1,
      );
      const nextOptInDate = new Date(nextOptInMs);

      await tx
        .update(feedbackThread)
        .set({
          notifyByEmail: true,
          notifyOptInAt: nextOptInDate,
          updatedAt: nextOptInDate,
        })
        .where(and(eq(feedbackThread.id, existing.id), eq(feedbackThread.userId, input.userId)));

      return {
        ok: true,
        changed: true,
        notifyByEmail: true,
        notifyOptInAtMs: nextOptInMs,
      };
    }

    if (!existing.notifyByEmail && existing.notifyOptInAt === null) {
      return {
        ok: true,
        changed: false,
        notifyByEmail: false,
        notifyOptInAtMs: null,
      };
    }

    const nextUpdatedMs = Math.max(
      nowMs,
      existing.notifyOptInAt?.getTime() ?? 0,
      existing.updatedAt.getTime(),
    );

    await tx
      .update(feedbackThread)
      .set({
        notifyByEmail: false,
        notifyOptInAt: null,
        updatedAt: new Date(nextUpdatedMs),
      })
      .where(and(eq(feedbackThread.id, existing.id), eq(feedbackThread.userId, input.userId)));

    return {
      ok: true,
      changed: true,
      notifyByEmail: false,
      notifyOptInAtMs: null,
    };
  });
}

/**
 * Reverts an email notification opt-in when the initial confirmation email fails to deliver.
 */
export async function rollbackThreadEmailNotifications(
  db: ControlDb,
  input: {
    readonly userId: string;
    readonly threadId: string;
    readonly expectedOptInAtMs: number;
    readonly now?: Date;
  },
): Promise<void> {
  if (!isEntityId('feedbackThread', input.threadId)) {
    return;
  }
  const nowMs = (input.now ?? new Date()).getTime();
  await db
    .update(feedbackThread)
    .set({
      notifyByEmail: false,
      notifyOptInAt: null,
      updatedAt: new Date(Math.max(nowMs, input.expectedOptInAtMs)),
    })
    .where(
      and(
        eq(feedbackThread.id, input.threadId),
        eq(feedbackThread.userId, input.userId),
        eq(feedbackThread.notifyOptInAt, new Date(input.expectedOptInAtMs)),
      ),
    );
}

/**
 * Verifies a stateless HMAC unsubscribe token and disables email notifications for the matching
 * thread opt-in generation. Stale tokens from prior opt-ins are ignored safely.
 */
export async function unsubscribeThreadByToken(
  db: ControlDb,
  token: string,
  options: VerifyFeedbackUnsubscribeTokenOptions = {},
): Promise<UnsubscribeThreadByTokenResult> {
  const payload = await verifyFeedbackUnsubscribeToken(token, options);
  if (!payload) {
    return {
      ok: false,
      code: 'INVALID_OR_EXPIRED_TOKEN',
    };
  }

  const nowMs = (options.now ?? new Date()).getTime();
  const updated = await db
    .update(feedbackThread)
    .set({
      notifyByEmail: false,
      notifyOptInAt: null,
      updatedAt: new Date(Math.max(nowMs, payload.optInMs)),
    })
    .where(
      and(
        eq(feedbackThread.id, payload.tid),
        eq(feedbackThread.userId, payload.uid),
        eq(feedbackThread.notifyByEmail, true),
        eq(feedbackThread.notifyOptInAt, new Date(payload.optInMs)),
      ),
    )
    .returning({ id: feedbackThread.id });

  return {
    ok: true,
    updated: updated.length > 0,
  };
}

/**
 * Queries the admin feedback triage queue with bounded pagination, status/topic filters,
 * parameterized search, and aggregate triage counts.
 */
export async function listAdminFeedbackThreads(
  db: ControlDb,
  filter: ListAdminFeedbackThreadsFilter = {},
): Promise<AdminFeedbackThreadPage> {
  const statusFilter: AdminFeedbackStatusFilter = filter.status ?? 'needs_reply';
  const topicFilter =
    filter.topic && filter.topic !== 'all' && isFeedbackTopic(filter.topic) ? filter.topic : 'all';
  const page = Math.max(1, Math.trunc(filter.page ?? 1));
  const pageSize = Math.min(
    MAX_ADMIN_PAGE_SIZE,
    Math.max(1, Math.trunc(filter.pageSize ?? DEFAULT_ADMIN_PAGE_SIZE)),
  );
  const searchTrimmed = (filter.search ?? '').trim().slice(0, MAX_SEARCH_LENGTH);

  const conditions = [];
  if (statusFilter === 'needs_reply') {
    conditions.push(eq(feedbackThread.status, 'open'), eq(feedbackThread.lastSenderRole, 'user'));
  } else if (statusFilter === 'open') {
    conditions.push(eq(feedbackThread.status, 'open'));
  } else if (statusFilter === 'closed') {
    conditions.push(eq(feedbackThread.status, 'closed'));
  }

  if (topicFilter !== 'all') {
    conditions.push(eq(feedbackThread.topic, topicFilter));
  }

  if (searchTrimmed.length > 0) {
    const likePattern = `%${escapeSqlLikePattern(searchTrimmed.toLowerCase())}%`;
    conditions.push(
      or(
        sql`lower(${user.name}) LIKE ${likePattern} ESCAPE '\\'`,
        sql`lower(${user.email}) LIKE ${likePattern} ESCAPE '\\'`,
        sql`EXISTS (
          SELECT 1
          FROM ${feedbackMessage}
          WHERE ${feedbackMessage.threadId} = ${feedbackThread.id}
            AND ${feedbackMessage.redactedAt} IS NULL
            AND lower(${feedbackMessage.body}) LIKE ${likePattern} ESCAPE '\\'
        )`,
      ),
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [[countsRow], [matchingRow]] = await Promise.all([
    db
      .select({
        total: count(),
        open: sql<number>`coalesce(sum(case when ${feedbackThread.status} = 'open' then 1 else 0 end), 0)`,
        closed: sql<number>`coalesce(sum(case when ${feedbackThread.status} = 'closed' then 1 else 0 end), 0)`,
        needsReply: sql<number>`coalesce(sum(case when ${feedbackThread.status} = 'open' and ${feedbackThread.lastSenderRole} = 'user' then 1 else 0 end), 0)`,
        preserved: sql<number>`coalesce(sum(case when ${feedbackThread.preserved} = 1 then 1 else 0 end), 0)`,
      })
      .from(feedbackThread),
    db
      .select({ total: count() })
      .from(feedbackThread)
      .innerJoin(user, eq(user.id, feedbackThread.userId))
      .where(whereClause),
  ]);

  const totalMatching = Number(matchingRow?.total ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalMatching / pageSize));
  const clampedPage = Math.min(page, totalPages);
  const offset = (clampedPage - 1) * pageSize;

  const rows = await db
    .select({
      id: feedbackThread.id,
      userId: feedbackThread.userId,
      userName: user.name,
      userEmail: user.email,
      userEmailVerified: user.emailVerified,
      topic: feedbackThread.topic,
      status: feedbackThread.status,
      notifyByEmail: feedbackThread.notifyByEmail,
      notifyOptInAt: feedbackThread.notifyOptInAt,
      preserved: feedbackThread.preserved,
      messageCount: feedbackThread.messageCount,
      lastMessageAt: feedbackThread.lastMessageAt,
      lastSenderRole: feedbackThread.lastSenderRole,
      adminReadAt: feedbackThread.adminReadAt,
      closedAt: feedbackThread.closedAt,
      createdAt: feedbackThread.createdAt,
      updatedAt: feedbackThread.updatedAt,
    })
    .from(feedbackThread)
    .innerJoin(user, eq(user.id, feedbackThread.userId))
    .where(whereClause)
    .orderBy(desc(feedbackThread.lastMessageAt), desc(feedbackThread.id))
    .limit(pageSize)
    .offset(offset);

  const rolesByUser = await readRolesByUserIds(
    db,
    rows.map((row) => row.userId),
  );

  return {
    items: rows.map((row) => toAdminThreadSummary(row, rolesByUser.get(row.userId) ?? [])),
    totalMatching,
    page: clampedPage,
    pageSize,
    totalPages,
    counts: {
      needsReply: Number(countsRow?.needsReply ?? 0),
      open: Number(countsRow?.open ?? 0),
      closed: Number(countsRow?.closed ?? 0),
      preserved: Number(countsRow?.preserved ?? 0),
      total: Number(countsRow?.total ?? 0),
    },
  };
}

/**
 * Loads full thread details and message history for the admin triage view.
 */
export async function getAdminFeedbackThreadDetail(
  db: ControlDb,
  threadId: string,
  options: { readonly markRead?: boolean; readonly now?: Date } = {},
): Promise<AdminFeedbackThreadDetail | null> {
  if (!isEntityId('feedbackThread', threadId)) {
    return null;
  }

  const [row] = await db
    .select({
      id: feedbackThread.id,
      userId: feedbackThread.userId,
      userName: user.name,
      userEmail: user.email,
      userEmailVerified: user.emailVerified,
      topic: feedbackThread.topic,
      status: feedbackThread.status,
      notifyByEmail: feedbackThread.notifyByEmail,
      notifyOptInAt: feedbackThread.notifyOptInAt,
      preserved: feedbackThread.preserved,
      messageCount: feedbackThread.messageCount,
      lastMessageAt: feedbackThread.lastMessageAt,
      lastSenderRole: feedbackThread.lastSenderRole,
      adminReadAt: feedbackThread.adminReadAt,
      closedAt: feedbackThread.closedAt,
      createdAt: feedbackThread.createdAt,
      updatedAt: feedbackThread.updatedAt,
    })
    .from(feedbackThread)
    .innerJoin(user, eq(user.id, feedbackThread.userId))
    .where(eq(feedbackThread.id, threadId))
    .limit(1);

  if (!row) {
    return null;
  }

  let effectiveAdminReadAt = row.adminReadAt;
  const shouldMarkRead =
    options.markRead !== false &&
    row.lastSenderRole === 'user' &&
    (row.adminReadAt === null || row.adminReadAt.getTime() < row.lastMessageAt.getTime());

  if (shouldMarkRead) {
    const readNow = options.now ?? new Date();
    await db
      .update(feedbackThread)
      .set({ adminReadAt: readNow })
      .where(eq(feedbackThread.id, threadId));
    effectiveAdminReadAt = readNow;
  }

  const [rolesByUser, messageRows] = await Promise.all([
    readRolesByUserIds(db, [row.userId]),
    db
      .select({
        id: feedbackMessage.id,
        threadId: feedbackMessage.threadId,
        senderRole: feedbackMessage.senderRole,
        senderUserId: feedbackMessage.senderUserId,
        body: feedbackMessage.body,
        redactedAt: feedbackMessage.redactedAt,
        createdAt: feedbackMessage.createdAt,
      })
      .from(feedbackMessage)
      .where(eq(feedbackMessage.threadId, threadId))
      .orderBy(asc(feedbackMessage.createdAt), asc(feedbackMessage.id))
      .limit(MAX_MESSAGES_PER_THREAD + 1),
  ]);

  return {
    ...toAdminThreadSummary(
      {
        ...row,
        adminReadAt: effectiveAdminReadAt,
      },
      rolesByUser.get(row.userId) ?? [],
    ),
    messages: messageRows.map(toAdminMessage),
  };
}

/**
 * Atomically records an admin reply and claims the per-thread 15-minute reply email cooldown
 * when the thread owner has opted into email notifications with a verified email address.
 */
export async function addAdminReply(
  db: ControlDb,
  input: AddAdminReplyInput,
): Promise<AddAdminReplyResult> {
  if (!isEntityId('feedbackThread', input.threadId)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  const bodyResult = sanitizeFeedbackBody(input.body);
  if (!bodyResult.ok) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: bodyResult.error,
    };
  }

  const now = input.now ?? new Date();
  const cooldownCutoff = new Date(now.getTime() - FEEDBACK_REPLY_EMAIL_COOLDOWN_MS);

  return db.transaction(async (tx) => {
    const [existing] = await tx
      .select({
        id: feedbackThread.id,
        userId: feedbackThread.userId,
        messageCount: feedbackThread.messageCount,
        notifyByEmail: feedbackThread.notifyByEmail,
        notifyOptInAt: feedbackThread.notifyOptInAt,
        lastReplyEmailSentAt: feedbackThread.lastReplyEmailSentAt,
        ownerEmail: user.email,
        ownerName: user.name,
        ownerEmailVerified: user.emailVerified,
      })
      .from(feedbackThread)
      .innerJoin(user, eq(user.id, feedbackThread.userId))
      .where(eq(feedbackThread.id, input.threadId))
      .limit(1);

    if (!existing) {
      return {
        ok: false,
        code: 'NOT_FOUND',
        message: 'Feedback conversation not found.',
      };
    }

    if (existing.messageCount >= MAX_MESSAGES_PER_THREAD) {
      return {
        ok: false,
        code: 'MESSAGE_LIMIT_REACHED',
        message: `This conversation has reached the ${MAX_MESSAGES_PER_THREAD}-message limit.`,
      };
    }

    const messageId = createEntityId('feedbackMessage');
    await tx.insert(feedbackMessage).values({
      id: messageId,
      threadId: existing.id,
      senderRole: 'admin',
      senderUserId: input.adminUserId,
      body: bodyResult.body,
      redactedAt: null,
      createdAt: now,
    });

    await tx
      .update(feedbackThread)
      .set({
        messageCount: existing.messageCount + 1,
        lastMessageAt: now,
        lastSenderRole: 'admin',
        adminReadAt: now,
        updatedAt: now,
        ...(input.closeAfterReply === true ? { status: 'closed' as const, closedAt: now } : {}),
      })
      .where(eq(feedbackThread.id, existing.id));

    let emailTarget: AdminReplyEmailTarget | null = null;
    if (existing.ownerEmailVerified && existing.notifyByEmail && existing.notifyOptInAt) {
      const claimed = await tx
        .update(feedbackThread)
        .set({ lastReplyEmailSentAt: now })
        .where(
          and(
            eq(feedbackThread.id, existing.id),
            eq(feedbackThread.notifyByEmail, true),
            isNotNull(feedbackThread.notifyOptInAt),
            or(
              isNull(feedbackThread.lastReplyEmailSentAt),
              lte(feedbackThread.lastReplyEmailSentAt, cooldownCutoff),
            ),
          ),
        )
        .returning({
          id: feedbackThread.id,
          notifyOptInAt: feedbackThread.notifyOptInAt,
        });

      if (claimed.length === 1 && claimed[0]?.notifyOptInAt) {
        emailTarget = {
          threadId: existing.id,
          userId: existing.userId,
          email: existing.ownerEmail,
          displayName: existing.ownerName,
          notifyOptInAtMs: claimed[0].notifyOptInAt.getTime(),
          claimedAt: now,
          previousLastReplyEmailSentAt: existing.lastReplyEmailSentAt,
        };
      }
    }

    return {
      ok: true,
      message: toAdminMessage({
        id: messageId,
        threadId: existing.id,
        senderRole: 'admin',
        senderUserId: input.adminUserId,
        body: bodyResult.body,
        redactedAt: null,
        createdAt: now,
      }),
      shouldSendReplyEmail: emailTarget !== null,
      emailTarget,
    };
  });
}

/**
 * Best-effort restoration of lastReplyEmailSentAt when a claimed admin reply notification fails
 * to send, allowing a subsequent reply to retry without waiting 15 minutes.
 */
export async function rollbackReplyEmailCooldownClaim(
  db: ControlDb,
  input: {
    readonly threadId: string;
    readonly claimedAt: Date;
    readonly previousLastReplyEmailSentAt: Date | null;
  },
): Promise<void> {
  if (!isEntityId('feedbackThread', input.threadId)) {
    return;
  }
  await db
    .update(feedbackThread)
    .set({ lastReplyEmailSentAt: input.previousLastReplyEmailSentAt })
    .where(
      and(
        eq(feedbackThread.id, input.threadId),
        eq(feedbackThread.lastReplyEmailSentAt, input.claimedAt),
      ),
    );
}

/**
 * Toggles the per-thread preservation flag so daily inactivity retention skips the thread.
 * Right-to-erasure on account deletion still deletes preserved threads immediately.
 */
export async function setThreadPreserved(
  db: ControlDb,
  threadId: string,
  preserved: boolean,
  now: Date = new Date(),
): Promise<SetThreadPreservedResult> {
  if (!isEntityId('feedbackThread', threadId)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  const [updated] = await db
    .update(feedbackThread)
    .set({
      preserved,
      updatedAt: now,
    })
    .where(eq(feedbackThread.id, threadId))
    .returning({ preserved: feedbackThread.preserved });

  if (!updated) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  return {
    ok: true,
    preserved: updated.preserved,
  };
}

/**
 * Updates thread status ('open' or 'closed') from the admin triage console.
 */
export async function setThreadStatus(
  db: ControlDb,
  threadId: string,
  status: FeedbackThreadStatus,
  now: Date = new Date(),
): Promise<SetThreadStatusResult> {
  if (!isFeedbackThreadStatus(status)) {
    return {
      ok: false,
      code: 'INVALID_INPUT',
      message: 'Invalid thread status.',
    };
  }
  if (!isEntityId('feedbackThread', threadId)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  const closedAt = status === 'closed' ? now : null;
  const [updated] = await db
    .update(feedbackThread)
    .set({
      status,
      closedAt,
      updatedAt: now,
    })
    .where(eq(feedbackThread.id, threadId))
    .returning({
      status: feedbackThread.status,
      closedAt: feedbackThread.closedAt,
    });

  if (!updated) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback conversation not found.',
    };
  }

  return {
    ok: true,
    status: updated.status,
    closedAt: updated.closedAt ? updated.closedAt.toISOString() : null,
  };
}

/**
 * Permanently replaces a feedback message body with the standard redaction tombstone and stamps
 * redactedAt so accidental child or sensitive personal information is removed immediately.
 */
export async function redactFeedbackMessageBody(
  db: ControlDb,
  messageId: string,
  now: Date = new Date(),
): Promise<RedactFeedbackMessageResult> {
  if (!isEntityId('feedbackMessage', messageId)) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback message not found.',
    };
  }

  const [updated] = await db
    .update(feedbackMessage)
    .set({
      body: REDACTED_MESSAGE_PLACEHOLDER,
      redactedAt: now,
    })
    .where(eq(feedbackMessage.id, messageId))
    .returning({
      id: feedbackMessage.id,
      threadId: feedbackMessage.threadId,
      redactedAt: feedbackMessage.redactedAt,
    });

  if (!updated || !updated.redactedAt) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: 'Feedback message not found.',
    };
  }

  return {
    ok: true,
    messageId: updated.id,
    threadId: updated.threadId,
    redactedAt: updated.redactedAt.toISOString(),
  };
}

/**
 * Reads the global feedback auto-purge toggle from control_setting.
 * Defaults to true when no explicit setting row exists.
 */
export async function isFeedbackAutoPurgeEnabled(db: ControlDb): Promise<boolean> {
  const [row] = await db
    .select({ value: controlSetting.value })
    .from(controlSetting)
    .where(eq(controlSetting.key, FEEDBACK_AUTO_PURGE_SETTING_KEY))
    .limit(1);

  if (!row) {
    return true;
  }
  return row.value !== 'false';
}

/**
 * Updates the global feedback auto-purge toggle in control_setting.
 */
export async function setFeedbackAutoPurgeEnabled(
  db: ControlDb,
  enabled: boolean,
  updatedBy: string | null,
  now: Date = new Date(),
): Promise<{ readonly enabled: boolean; readonly updatedAt: string }> {
  const value = enabled ? 'true' : 'false';
  await db
    .insert(controlSetting)
    .values({
      key: FEEDBACK_AUTO_PURGE_SETTING_KEY,
      value,
      updatedBy,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: controlSetting.key,
      set: {
        value,
        updatedBy,
        updatedAt: now,
      },
    });

  return {
    enabled,
    updatedAt: now.toISOString(),
  };
}

/**
 * Builds a structured JSON export of all stored feedback threads and messages for admin backup.
 */
export async function exportAllFeedbackThreadsForAdmin(
  db: ControlDb,
  now: Date = new Date(),
): Promise<AdminFeedbackExportSnapshot> {
  const [autoPurgeEnabled, threadRows] = await Promise.all([
    isFeedbackAutoPurgeEnabled(db),
    db
      .select({
        id: feedbackThread.id,
        userId: feedbackThread.userId,
        userName: user.name,
        userEmail: user.email,
        userEmailVerified: user.emailVerified,
        topic: feedbackThread.topic,
        status: feedbackThread.status,
        notifyByEmail: feedbackThread.notifyByEmail,
        notifyOptInAt: feedbackThread.notifyOptInAt,
        preserved: feedbackThread.preserved,
        messageCount: feedbackThread.messageCount,
        lastMessageAt: feedbackThread.lastMessageAt,
        lastSenderRole: feedbackThread.lastSenderRole,
        adminReadAt: feedbackThread.adminReadAt,
        closedAt: feedbackThread.closedAt,
        createdAt: feedbackThread.createdAt,
        updatedAt: feedbackThread.updatedAt,
      })
      .from(feedbackThread)
      .innerJoin(user, eq(user.id, feedbackThread.userId))
      .orderBy(desc(feedbackThread.lastMessageAt), desc(feedbackThread.id)),
  ]);

  if (threadRows.length === 0) {
    return {
      exportedAt: now.toISOString(),
      autoPurgeEnabled,
      threadCount: 0,
      threads: [],
    };
  }

  const threadIds = threadRows.map((row) => row.id);
  const rolesByUser = await readRolesByUserIds(
    db,
    threadRows.map((row) => row.userId),
  );

  const messagesByThread = new Map<string, AdminFeedbackMessage[]>();
  for (const chunk of chunkArray(threadIds, IN_ARRAY_CHUNK_SIZE)) {
    const messageRows = await db
      .select({
        id: feedbackMessage.id,
        threadId: feedbackMessage.threadId,
        senderRole: feedbackMessage.senderRole,
        senderUserId: feedbackMessage.senderUserId,
        body: feedbackMessage.body,
        redactedAt: feedbackMessage.redactedAt,
        createdAt: feedbackMessage.createdAt,
      })
      .from(feedbackMessage)
      .where(inArray(feedbackMessage.threadId, chunk))
      .orderBy(asc(feedbackMessage.createdAt), asc(feedbackMessage.id));

    for (const row of messageRows) {
      const mapped = toAdminMessage(row);
      const list = messagesByThread.get(row.threadId);
      if (list) {
        list.push(mapped);
      } else {
        messagesByThread.set(row.threadId, [mapped]);
      }
    }
  }

  const threads: AdminFeedbackThreadDetail[] = threadRows.map((row) => ({
    ...toAdminThreadSummary(row, rolesByUser.get(row.userId) ?? []),
    messages: messagesByThread.get(row.id) ?? [],
  }));

  return {
    exportedAt: now.toISOString(),
    autoPurgeEnabled,
    threadCount: threads.length,
    threads,
  };
}
