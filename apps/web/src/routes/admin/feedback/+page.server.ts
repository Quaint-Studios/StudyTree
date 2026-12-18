import { fail, redirect, type Cookies } from '@sveltejs/kit';
import { desc, eq, inArray } from 'drizzle-orm';
import { ORIGIN } from '$app/env/private';
import { normalizeRoles, type Role } from '#lib/domain/auth/index.ts';
import { isFeedbackThreadStatus, parseFeedbackMessageInput } from '#lib/domain/feedback/index.ts';
import { isEntityId } from '#lib/domain/ids/index.ts';
import { resolveTrustedAuthOrigin } from '#lib/server/auth/index.ts';
import { requireCapability, type GuardEvent } from '#lib/server/auth/guards.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { feedbackThread, user, userRole } from '#lib/server/db/control/schema.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import {
  buildFeedbackReplyEmail,
  emailSender,
  type TransactionalEmailMessage,
} from '#lib/server/email/index.ts';
import {
  CHILD_MODE_LOCKED_MESSAGE,
  resolveSessionFamilyState,
  type SessionFamilyState,
} from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import {
  addAdminReply,
  getAdminFeedbackThreadDetail,
  isFeedbackAutoPurgeEnabled,
  listAdminFeedbackThreads,
  redactFeedbackMessageBody,
  rollbackReplyEmailCooldownClaim,
  setFeedbackAutoPurgeEnabled,
  setThreadPreserved,
  setThreadStatus,
  type AdminFeedbackThreadDetail,
  type AdminFeedbackThreadSummary,
  type AdminFeedbackTriageCounts,
} from '#lib/server/feedback/store.ts';
import { createFeedbackUnsubscribeToken } from '#lib/server/feedback/tokens.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

export type AdminFeedbackQueueFilter = 'needs_reply' | 'all' | 'preserved' | 'closed';

const ALLOWED_FILTERS = new Set<AdminFeedbackQueueFilter>([
  'needs_reply',
  'all',
  'preserved',
  'closed',
]);
const ADMIN_QUEUE_PAGE_SIZE = 50;

type OptionalReadDeleteCookies = Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;

export interface AdminFeedbackDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter?: Pick<TenantDbRouter, 'getTenantDb'>;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
  readonly getOrigin?: () => string | undefined;
  readonly sendEmail?: (message: TransactionalEmailMessage) => Promise<unknown>;
  readonly resolveFamilyState?: (input: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
    readonly tenantRouter: Pick<TenantDbRouter, 'getTenantDb'>;
  }) => Promise<Pick<SessionFamilyState, 'activeLearner' | 'isChildModeLocked'>>;
}

export interface AdminFeedbackPageData {
  readonly filter: AdminFeedbackQueueFilter;
  readonly autoPurgeEnabled: boolean;
  readonly counts: AdminFeedbackTriageCounts;
  readonly queue: readonly AdminFeedbackThreadSummary[];
  readonly selectedThread: AdminFeedbackThreadDetail | null;
}

type AdminFeedbackEvent = GuardEvent & {
  readonly cookies?: OptionalReadDeleteCookies;
  readonly setHeaders?: (headers: Record<string, string>) => void;
};

type AdminFeedbackActionEvent = AdminFeedbackEvent & {
  readonly request: Request;
};

const defaultDeps: AdminFeedbackDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
  getOrigin: () => ORIGIN,
  sendEmail: (message) => emailSender.send(message),
};

function parseFilterParam(raw: string | null): AdminFeedbackQueueFilter {
  if (raw && ALLOWED_FILTERS.has(raw as AdminFeedbackQueueFilter)) {
    return raw as AdminFeedbackQueueFilter;
  }
  return 'needs_reply';
}

async function isChildModeBlockedForAdminFeedback(
  deps: AdminFeedbackDeps,
  event: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
  },
): Promise<boolean> {
  if (event.cookies?.get(ACTIVE_PROFILE_COOKIE)) {
    return true;
  }

  const tenantRouter = resolveRequestTenantRouter(
    deps.tenantRouter ?? tenantDbRouter,
    event.locals,
  );
  try {
    const familyState = deps.resolveFamilyState
      ? await deps.resolveFamilyState({
          locals: event.locals,
          cookies: event.cookies,
          tenantRouter,
        })
      : await resolveSessionFamilyState(
          {
            controlDb: deps.controlDb,
            tenantRouter,
            secret: deps.secret,
          },
          {
            locals: event.locals,
            cookies: event.cookies,
          },
        );
    return familyState.activeLearner.mode !== 'self' || familyState.isChildModeLocked === true;
  } catch (err) {
    console.warn(
      '[AdminFeedback] Family state resolution failed; failing closed:',
      sanitizeErrorForLog(err),
    );
    return true;
  }
}

async function listPreservedThreads(db: ControlDb): Promise<readonly AdminFeedbackThreadSummary[]> {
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
    .where(eq(feedbackThread.preserved, true))
    .orderBy(desc(feedbackThread.lastMessageAt), desc(feedbackThread.id))
    .limit(ADMIN_QUEUE_PAGE_SIZE);

  if (rows.length === 0) {
    return [];
  }

  const uniqueUserIds = Array.from(new Set(rows.map((row) => row.userId)));
  const roleRows = await db
    .select({ userId: userRole.userId, role: userRole.role })
    .from(userRole)
    .where(inArray(userRole.userId, uniqueUserIds));

  const rolesByUser = new Map<string, Role[]>();
  for (const roleRow of roleRows) {
    const existing = rolesByUser.get(roleRow.userId);
    if (existing) {
      existing.push(roleRow.role);
    } else {
      rolesByUser.set(roleRow.userId, [roleRow.role]);
    }
  }

  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    userName: row.userName,
    userEmail: row.userEmail,
    userEmailVerified: row.userEmailVerified,
    userRoles: normalizeRoles(rolesByUser.get(row.userId) ?? []),
    topic: row.topic,
    status: row.status,
    notifyByEmail: row.notifyByEmail,
    notifyOptInAt: row.notifyOptInAt ? row.notifyOptInAt.toISOString() : null,
    preserved: row.preserved,
    messageCount: row.messageCount,
    lastMessageAt: row.lastMessageAt.toISOString(),
    lastSenderRole: row.lastSenderRole,
    needsReply: row.status === 'open' && row.lastSenderRole === 'user',
    unreadByAdmin:
      row.lastSenderRole === 'user' &&
      (row.adminReadAt === null || row.adminReadAt.getTime() < row.lastMessageAt.getTime()),
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export function _createAdminFeedbackLoad(deps: AdminFeedbackDeps = defaultDeps) {
  return async (event: AdminFeedbackEvent): Promise<AdminFeedbackPageData> => {
    event.setHeaders?.({ 'Cache-Control': 'no-store' });
    requireCapability(event, 'admin:feedback');
    if (await isChildModeBlockedForAdminFeedback(deps, event)) {
      redirect(303, '/learn');
    }

    const filter = parseFilterParam(event.url.searchParams.get('filter'));
    const requestedThreadId = event.url.searchParams.get('thread')?.trim() ?? '';
    const now = deps.now ? deps.now() : new Date();

    const [autoPurgeEnabled, pageResult, preservedItems] = await Promise.all([
      isFeedbackAutoPurgeEnabled(deps.controlDb),
      listAdminFeedbackThreads(deps.controlDb, {
        status: filter === 'preserved' ? 'all' : filter,
        page: 1,
        pageSize: filter === 'preserved' ? 1 : ADMIN_QUEUE_PAGE_SIZE,
      }),
      filter === 'preserved' ? listPreservedThreads(deps.controlDb) : Promise.resolve(null),
    ]);

    const queue = preservedItems ?? pageResult.items;
    const candidateThreadId =
      requestedThreadId && isEntityId('feedbackThread', requestedThreadId)
        ? requestedThreadId
        : (queue[0]?.id ?? null);

    const selectedThread = candidateThreadId
      ? await getAdminFeedbackThreadDetail(deps.controlDb, candidateThreadId, {
          markRead: true,
          now,
        })
      : null;

    return {
      filter,
      autoPurgeEnabled,
      counts: pageResult.counts,
      queue,
      selectedThread,
    };
  };
}

export function _createAdminFeedbackActions(deps: AdminFeedbackDeps = defaultDeps) {
  async function guardAdminMutation(event: AdminFeedbackActionEvent) {
    event.setHeaders?.({ 'Cache-Control': 'no-store' });
    const { user: actor } = requireCapability(event, 'admin:feedback');
    if (await isChildModeBlockedForAdminFeedback(deps, event)) {
      return {
        ok: false as const,
        response: fail(403, {
          tone: 'error' as const,
          message: CHILD_MODE_LOCKED_MESSAGE,
        }),
      };
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.adminFeedbackMutations,
          subject: actor.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[AdminFeedback]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many admin feedback actions in a short time. Please wait a few minutes and try again.',
      );
      return {
        ok: false as const,
        response: fail(rateLimitError.status, {
          tone: 'error' as const,
          message: rateLimitError.message,
        }),
      };
    }

    return {
      ok: true as const,
      actor,
      now,
    };
  }

  return {
    reply: async (event: AdminFeedbackActionEvent) => {
      const guarded = await guardAdminMutation(event);
      if (!guarded.ok) {
        return guarded.response;
      }

      const formData = await event.request.formData();
      const threadId =
        typeof formData.get('threadId') === 'string' ? String(formData.get('threadId')).trim() : '';
      const rawBody = formData.get('body');
      const closeAfterReply = formData.get('closeAfterReply') === 'true';

      const parsed = parseFeedbackMessageInput({
        body: typeof rawBody === 'string' ? rawBody : '',
      });
      if (!parsed.ok) {
        return fail(400, {
          action: 'reply' as const,
          tone: 'error' as const,
          message: parsed.error,
        });
      }

      const result = await addAdminReply(deps.controlDb, {
        threadId,
        adminUserId: guarded.actor.id,
        body: parsed.data.body,
        closeAfterReply,
        now: guarded.now,
      });
      if (!result.ok) {
        return fail(result.code === 'NOT_FOUND' ? 404 : 400, {
          action: 'reply' as const,
          tone: 'error' as const,
          message: result.message,
        });
      }

      if (result.shouldSendReplyEmail && result.emailTarget) {
        const target = result.emailTarget;
        try {
          const token = await createFeedbackUnsubscribeToken({
            threadId: target.threadId,
            userId: target.userId,
            optInAtMs: target.notifyOptInAtMs,
            now: guarded.now,
            secret: deps.secret,
          });
          const origin = resolveTrustedAuthOrigin(deps.getOrigin?.() ?? ORIGIN);
          const feedbackUrl = `${origin}/feedback?thread=${encodeURIComponent(target.threadId)}`;
          const unsubscribeUrl = `${origin}/feedback/unsubscribe?token=${encodeURIComponent(token)}`;
          const rendered = buildFeedbackReplyEmail({
            displayName: target.displayName,
            feedbackUrl,
            unsubscribeUrl,
          });
          const send = deps.sendEmail ?? ((message) => emailSender.send(message));
          await send({
            to: target.email,
            subject: rendered.subject,
            html: rendered.html,
            text: rendered.text,
            headers: {
              'List-Unsubscribe': `<${unsubscribeUrl}>`,
              'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
            },
          });

          return {
            action: 'reply' as const,
            tone: 'success' as const,
            message: closeAfterReply
              ? 'Reply sent, conversation closed, and zero-echo email alert sent.'
              : 'Reply sent and zero-echo email alert sent.',
          };
        } catch (err) {
          console.warn('[AdminFeedback] Failed sending reply email:', sanitizeErrorForLog(err));
          await rollbackReplyEmailCooldownClaim(deps.controlDb, {
            threadId: target.threadId,
            claimedAt: target.claimedAt,
            previousLastReplyEmailSentAt: target.previousLastReplyEmailSentAt,
          });

          return {
            action: 'reply' as const,
            tone: 'warning' as const,
            message: closeAfterReply
              ? 'Reply saved and conversation closed, though the email alert could not be sent right now.'
              : 'Reply saved, though the email alert could not be sent right now. A later reply can retry the notification.',
          };
        }
      }

      return {
        action: 'reply' as const,
        tone: 'success' as const,
        message: closeAfterReply
          ? 'Reply saved and conversation closed.'
          : 'Reply saved to conversation.',
      };
    },

    togglePreserve: async (event: AdminFeedbackActionEvent) => {
      const guarded = await guardAdminMutation(event);
      if (!guarded.ok) {
        return guarded.response;
      }

      const formData = await event.request.formData();
      const threadId =
        typeof formData.get('threadId') === 'string' ? String(formData.get('threadId')).trim() : '';
      const rawPreserved = formData.get('preserved');
      const preserved = rawPreserved === 'true' ? true : rawPreserved === 'false' ? false : null;
      if (preserved === null) {
        return fail(400, {
          action: 'togglePreserve' as const,
          tone: 'error' as const,
          message: 'Invalid preserve setting.',
        });
      }

      const result = await setThreadPreserved(deps.controlDb, threadId, preserved, guarded.now);
      if (!result.ok) {
        return fail(404, {
          action: 'togglePreserve' as const,
          tone: 'error' as const,
          message: result.message,
        });
      }

      return {
        action: 'togglePreserve' as const,
        tone: 'success' as const,
        message: result.preserved
          ? 'Thread marked as preserved past the 365-day auto-purge window.'
          : 'Thread returned to the standard 365-day inactivity auto-purge schedule.',
      };
    },

    setStatus: async (event: AdminFeedbackActionEvent) => {
      const guarded = await guardAdminMutation(event);
      if (!guarded.ok) {
        return guarded.response;
      }

      const formData = await event.request.formData();
      const threadId =
        typeof formData.get('threadId') === 'string' ? String(formData.get('threadId')).trim() : '';
      const rawStatus = formData.get('status');
      if (!isFeedbackThreadStatus(rawStatus)) {
        return fail(400, {
          action: 'setStatus' as const,
          tone: 'error' as const,
          message: 'Invalid thread status.',
        });
      }

      const result = await setThreadStatus(deps.controlDb, threadId, rawStatus, guarded.now);
      if (!result.ok) {
        return fail(result.code === 'NOT_FOUND' ? 404 : 400, {
          action: 'setStatus' as const,
          tone: 'error' as const,
          message: result.message,
        });
      }

      return {
        action: 'setStatus' as const,
        tone: 'success' as const,
        message:
          result.status === 'closed' ? 'Conversation marked as closed.' : 'Conversation reopened.',
      };
    },

    purgeMessage: async (event: AdminFeedbackActionEvent) => {
      const guarded = await guardAdminMutation(event);
      if (!guarded.ok) {
        return guarded.response;
      }

      const formData = await event.request.formData();
      const messageId =
        typeof formData.get('messageId') === 'string'
          ? String(formData.get('messageId')).trim()
          : '';
      const result = await redactFeedbackMessageBody(deps.controlDb, messageId, guarded.now);
      if (!result.ok) {
        return fail(404, {
          action: 'purgeMessage' as const,
          tone: 'error' as const,
          message: result.message,
        });
      }

      return {
        action: 'purgeMessage' as const,
        tone: 'success' as const,
        message: 'Message body permanently replaced with a redacted tombstone.',
      };
    },

    setAutoPurge: async (event: AdminFeedbackActionEvent) => {
      const guarded = await guardAdminMutation(event);
      if (!guarded.ok) {
        return guarded.response;
      }

      const formData = await event.request.formData();
      const rawEnabled = formData.get('enabled');
      const enabled = rawEnabled === 'true' ? true : rawEnabled === 'false' ? false : null;
      if (enabled === null) {
        return fail(400, {
          action: 'setAutoPurge' as const,
          tone: 'error' as const,
          message: 'Invalid auto-purge setting.',
        });
      }

      const updated = await setFeedbackAutoPurgeEnabled(
        deps.controlDb,
        enabled,
        guarded.actor.id,
        guarded.now,
      );

      return {
        action: 'setAutoPurge' as const,
        tone: 'success' as const,
        message: updated.enabled
          ? '365-day inactivity auto-purge resumed.'
          : 'Global 365-day auto-purge paused (Save All). Account deletion still removes user threads immediately.',
      };
    },
  };
}

export const load: PageServerLoad = _createAdminFeedbackLoad();

export const actions: Actions = _createAdminFeedbackActions();
