import { error, fail, redirect, type Cookies } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { ORIGIN } from '$app/env/private';
import { isAgeBand, type AgeBand } from '#lib/domain/auth/index.ts';
import {
  MAX_MESSAGES_PER_THREAD,
  MAX_OPEN_FEEDBACK_THREADS,
  parseCreateThreadInput,
  parseFeedbackMessageInput,
} from '#lib/domain/feedback/index.ts';
import { resolveTrustedAuthOrigin } from '#lib/server/auth/index.ts';
import { requireUser, type GuardEvent } from '#lib/server/auth/guards.ts';
import {
  backfillUserProfileFromLegacy,
  getLearnerProfile,
  getUserProfile,
} from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { user as controlUserTable } from '#lib/server/db/control/schema.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
} from '#lib/server/db/tenant/router.ts';
import {
  buildFeedbackConfirmationEmail,
  emailSender,
  type TransactionalEmailMessage,
} from '#lib/server/email/index.ts';
import { resolveSessionFamilyState, type SessionFamilyState } from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE, type ExistingTenantRouter } from '#lib/server/family/session.ts';
import {
  addUserFeedbackReply,
  createFeedbackThread,
  getUserFeedbackThreadDetail,
  listUserFeedbackThreads,
  rollbackThreadEmailNotifications,
  setThreadEmailNotifications,
  type LearnerFeedbackThreadDetail,
  type LearnerFeedbackThreadSummary,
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

const CHILD_MODE_FEEDBACK_BLOCKED_MESSAGE =
  'Feedback is unavailable while a child learning profile is active.';
const ADULT_ONLY_FEEDBACK_MESSAGE =
  'Direct feedback notes are available to parents, instructors, and learners 18 and older.';
const FEEDBACK_UNAVAILABLE_MESSAGE =
  'Feedback inbox is temporarily unavailable. Please try again shortly.';

type OptionalReadDeleteCookies = Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;

export type FeedbackActionName = 'createThread' | 'replyThread' | 'setEmailAlerts';

export interface FeedbackPageDeps {
  readonly controlDb: ControlDb;
  readonly tenantRouter: ExistingTenantRouter;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
  readonly getOrigin?: () => string | undefined;
  readonly sendEmail?: (message: TransactionalEmailMessage) => Promise<unknown>;
  readonly resolveFamilyState?: (input: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
    readonly tenantRouter: ExistingTenantRouter;
  }) => Promise<Pick<SessionFamilyState, 'activeLearner' | 'isChildModeLocked'>>;
}

export interface FeedbackPageData {
  readonly accessStatus: 'allowed' | 'under_18';
  readonly emailVerified: boolean;
  readonly accountEmail: string;
  readonly threads: readonly LearnerFeedbackThreadSummary[];
  readonly activeThread: LearnerFeedbackThreadDetail | null;
  readonly openThreadCount: number;
  readonly maxOpenThreads: number;
  readonly maxMessagesPerThread: number;
}

type FeedbackActionEvent = {
  readonly locals: App.Locals;
  readonly url: URL;
  readonly request: Request;
  readonly cookies?: OptionalReadDeleteCookies;
  readonly setHeaders?: (headers: Record<string, string>) => void;
};

const defaultFeedbackDeps: FeedbackPageDeps = {
  controlDb,
  tenantRouter: tenantDbRouter,
  getOrigin: () => ORIGIN,
  sendEmail: (message) => emailSender.send(message),
};

function parseFormBoolean(raw: FormDataEntryValue | null): boolean | null {
  if (raw === 'true' || raw === 'on') {
    return true;
  }
  if (raw === 'false' || raw === 'off' || raw === null || raw === '') {
    return false;
  }
  return null;
}

async function openExistingTenantDb(
  router: ExistingTenantRouter,
  userId: string,
): Promise<TenantDb | null> {
  if ('getExistingTenantDb' in router && typeof router.getExistingTenantDb === 'function') {
    return router.getExistingTenantDb(userId);
  }
  if ('getTenantDb' in router && typeof router.getTenantDb === 'function') {
    return router.getTenantDb(userId);
  }
  return null;
}

async function isChildModeActiveForFeedback(
  deps: FeedbackPageDeps,
  event: {
    readonly locals: App.Locals;
    readonly cookies?: OptionalReadDeleteCookies;
  },
  tenantRouter: ExistingTenantRouter,
): Promise<boolean> {
  // Unconditionally block whenever the raw active-profile cookie is present,
  // regardless of childExitLock or transient DB state.
  if (event.cookies?.get(ACTIVE_PROFILE_COOKIE)) {
    return true;
  }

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
      '[Feedback] Family state resolution failed; failing closed:',
      sanitizeErrorForLog(err),
    );
    return true;
  }
}

async function resolveUserAgeBandStrict(
  deps: FeedbackPageDeps,
  locals: App.Locals,
  tenantRouter: ExistingTenantRouter,
  userId: string,
): Promise<{ readonly ok: true; readonly ageBand: AgeBand | null } | { readonly ok: false }> {
  const canUseLocalsProfile =
    deps.controlDb === controlDb &&
    deps.tenantRouter === tenantDbRouter &&
    deps.secret === undefined &&
    !deps.resolveFamilyState &&
    typeof locals.getUserProfile === 'function';

  try {
    if (canUseLocalsProfile) {
      const profile = await locals.getUserProfile!(userId);
      if (profile && isAgeBand(profile.ageBand)) {
        return { ok: true, ageBand: profile.ageBand };
      }
      return { ok: true, ageBand: null };
    }

    const existing = await getUserProfile(deps.controlDb, userId);
    if (existing && (existing.ageBand !== null || existing.termsAcceptedAt !== null)) {
      return { ok: true, ageBand: isAgeBand(existing.ageBand) ? existing.ageBand : null };
    }

    const tenantDb = await openExistingTenantDb(tenantRouter, userId);
    if (!tenantDb) {
      return { ok: true, ageBand: existing?.ageBand ?? null };
    }

    const legacy = await getLearnerProfile(tenantDb, userId);
    if (!legacy) {
      return { ok: true, ageBand: existing?.ageBand ?? null };
    }

    const repaired = await backfillUserProfileFromLegacy(deps.controlDb, userId, legacy);
    return { ok: true, ageBand: isAgeBand(repaired.ageBand) ? repaired.ageBand : null };
  } catch (err) {
    console.warn('[Feedback] Age-band lookup failed:', sanitizeErrorForLog(err));
    return { ok: false };
  }
}

async function loadAuthoritativeAccountEmailState(
  db: ControlDb,
  fallbackUser: NonNullable<App.Locals['user']>,
): Promise<{ readonly email: string; readonly name: string; readonly emailVerified: boolean }> {
  const [row] = await db
    .select({
      email: controlUserTable.email,
      name: controlUserTable.name,
      emailVerified: controlUserTable.emailVerified,
    })
    .from(controlUserTable)
    .where(eq(controlUserTable.id, fallbackUser.id))
    .limit(1);

  if (row) {
    return {
      email: row.email,
      name: row.name,
      emailVerified: Boolean(row.emailVerified),
    };
  }

  return {
    email: fallbackUser.email,
    name: fallbackUser.name,
    emailVerified: Boolean(fallbackUser.emailVerified),
  };
}

async function sendConfirmationEmail(
  deps: FeedbackPageDeps,
  input: {
    readonly threadId: string;
    readonly userId: string;
    readonly email: string;
    readonly displayName: string;
    readonly optInAtMs: number;
    readonly now: Date;
  },
): Promise<boolean> {
  try {
    const token = await createFeedbackUnsubscribeToken({
      threadId: input.threadId,
      userId: input.userId,
      optInAtMs: input.optInAtMs,
      now: input.now,
      secret: deps.secret,
    });
    const origin = resolveTrustedAuthOrigin(deps.getOrigin?.() ?? ORIGIN);
    const feedbackUrl = `${origin}/feedback?thread=${encodeURIComponent(input.threadId)}`;
    const encodedToken = encodeURIComponent(token);
    const unsubscribeUrl = `${origin}/feedback/unsubscribe?token=${encodedToken}`;
    const oneClickUnsubscribeUrl = `${origin}/feedback/unsubscribe/one-click?token=${encodedToken}`;
    const rendered = buildFeedbackConfirmationEmail({
      displayName: input.displayName,
      feedbackUrl,
      unsubscribeUrl,
    });
    const send = deps.sendEmail ?? ((message) => emailSender.send(message));
    await send({
      to: input.email,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
      headers: {
        'List-Unsubscribe': `<${oneClickUnsubscribeUrl}>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
    });
    return true;
  } catch (err) {
    console.warn('[Feedback] Failed sending confirmation email:', sanitizeErrorForLog(err));
    return false;
  }
}

export function _createFeedbackLoad(deps: FeedbackPageDeps = defaultFeedbackDeps) {
  return async (
    event: GuardEvent & {
      readonly cookies?: OptionalReadDeleteCookies;
      readonly setHeaders?: (headers: Record<string, string>) => void;
    },
  ): Promise<FeedbackPageData> => {
    event.setHeaders?.({ 'Cache-Control': 'no-store' });
    const { user } = requireUser(event);
    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);

    if (await isChildModeActiveForFeedback(deps, event, requestTenantRouter)) {
      redirect(303, '/learn');
    }

    const ageResult = await resolveUserAgeBandStrict(
      deps,
      event.locals,
      requestTenantRouter,
      user.id,
    );
    if (!ageResult.ok) {
      error(503, FEEDBACK_UNAVAILABLE_MESSAGE);
    }

    if (ageResult.ageBand !== '18_plus') {
      return {
        accessStatus: 'under_18',
        emailVerified: false,
        accountEmail: '',
        threads: [],
        activeThread: null,
        openThreadCount: 0,
        maxOpenThreads: MAX_OPEN_FEEDBACK_THREADS,
        maxMessagesPerThread: MAX_MESSAGES_PER_THREAD,
      };
    }

    const now = deps.now ? deps.now() : new Date();
    const [accountState, threads] = await Promise.all([
      loadAuthoritativeAccountEmailState(deps.controlDb, user),
      listUserFeedbackThreads(deps.controlDb, user.id),
    ]);

    const requestedThreadId = event.url.searchParams.get('thread')?.trim() ?? '';
    const matchedThread = requestedThreadId
      ? threads.find((item) => item.id === requestedThreadId)
      : undefined;
    const selectedThreadId = matchedThread?.id ?? threads[0]?.id ?? null;

    const activeThread = selectedThreadId
      ? await getUserFeedbackThreadDetail(deps.controlDb, user.id, selectedThreadId, {
          markRead: true,
          now,
        })
      : null;

    const normalizedThreads = activeThread
      ? threads.map((item) =>
          item.id === activeThread.id ? { ...item, hasUnreadReply: false } : item,
        )
      : threads;

    const openThreadCount = normalizedThreads.filter((item) => item.status === 'open').length;

    return {
      accessStatus: 'allowed',
      emailVerified: accountState.emailVerified,
      accountEmail: accountState.email,
      threads: normalizedThreads,
      activeThread,
      openThreadCount,
      maxOpenThreads: MAX_OPEN_FEEDBACK_THREADS,
      maxMessagesPerThread: MAX_MESSAGES_PER_THREAD,
    };
  };
}

export function _createFeedbackActions(deps: FeedbackPageDeps = defaultFeedbackDeps) {
  async function authorizeAdultAction(
    event: FeedbackActionEvent,
    action: FeedbackActionName,
  ): Promise<
    | {
        readonly ok: true;
        readonly user: NonNullable<App.Locals['user']>;
        readonly accountState: {
          readonly email: string;
          readonly name: string;
          readonly emailVerified: boolean;
        };
      }
    | { readonly ok: false; readonly response: ReturnType<typeof fail> }
  > {
    event.setHeaders?.({ 'Cache-Control': 'no-store' });
    const sessionUser = event.locals.user;
    if (!sessionUser || !event.locals.session) {
      return {
        ok: false,
        response: fail(401, {
          action,
          error: 'Please sign in to send or manage feedback notes.',
        }),
      };
    }

    const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, event.locals);
    if (await isChildModeActiveForFeedback(deps, event, requestTenantRouter)) {
      return {
        ok: false,
        response: fail(403, {
          action,
          error: CHILD_MODE_FEEDBACK_BLOCKED_MESSAGE,
        }),
      };
    }

    const ageResult = await resolveUserAgeBandStrict(
      deps,
      event.locals,
      requestTenantRouter,
      sessionUser.id,
    );
    if (!ageResult.ok) {
      return {
        ok: false,
        response: fail(503, {
          action,
          error: FEEDBACK_UNAVAILABLE_MESSAGE,
        }),
      };
    }

    if (ageResult.ageBand !== '18_plus') {
      return {
        ok: false,
        response: fail(403, {
          action,
          error: ADULT_ONLY_FEEDBACK_MESSAGE,
        }),
      };
    }

    const accountState = await loadAuthoritativeAccountEmailState(deps.controlDb, sessionUser);
    return {
      ok: true,
      user: sessionUser,
      accountState,
    };
  }

  return {
    createThread: async (event: FeedbackActionEvent) => {
      const auth = await authorizeAdultAction(event, 'createThread');
      if (!auth.ok) {
        return auth.response;
      }

      const formData = await event.request.formData();
      const rawTopic = formData.get('topic');
      const rawBody = formData.get('body');
      const notifyFlag = parseFormBoolean(formData.get('notifyByEmail'));
      if (notifyFlag === null) {
        return fail(400, {
          action: 'createThread' as const,
          error: 'Invalid email notification setting.',
        });
      }

      const parsed = parseCreateThreadInput({
        topic: typeof rawTopic === 'string' && rawTopic.length > 0 ? rawTopic : undefined,
        body: typeof rawBody === 'string' ? rawBody : '',
        notifyByEmail: notifyFlag,
      });
      if (!parsed.ok) {
        return fail(400, {
          action: 'createThread' as const,
          error: parsed.error,
          values: {
            topic: typeof rawTopic === 'string' ? rawTopic : 'feedback',
            body: typeof rawBody === 'string' ? rawBody : '',
            notifyByEmail: notifyFlag,
          },
        });
      }

      if (parsed.data.notifyByEmail && !auth.accountState.emailVerified) {
        return fail(403, {
          action: 'createThread' as const,
          error: 'Verify your email address in Account Settings before turning on email alerts.',
          values: parsed.data,
        });
      }

      const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
      const now = deps.now ? deps.now() : new Date();
      const checks = [
        { ...RATE_LIMIT_POLICIES.feedbackCreateThreadBurst, subject: auth.user.id, now },
        { ...RATE_LIMIT_POLICIES.feedbackCreateThreadDay, subject: auth.user.id, now },
        ...(parsed.data.notifyByEmail
          ? [
              { ...RATE_LIMIT_POLICIES.feedbackNotifyOptInBurst, subject: auth.user.id, now },
              { ...RATE_LIMIT_POLICIES.feedbackNotifyOptInDay, subject: auth.user.id, now },
            ]
          : []),
      ];

      const rateLimit = await evaluateRateLimit(rateLimitDb, checks, {
        failMode: 'closed',
        logPrefix: '[FeedbackCreate]',
      });
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'You have sent several notes recently. Please wait a bit before starting a new conversation.',
        );
        return fail(rateLimitError.status, {
          action: 'createThread' as const,
          error: rateLimitError.message,
          values: parsed.data,
        });
      }

      const created = await createFeedbackThread(deps.controlDb, {
        userId: auth.user.id,
        topic: parsed.data.topic,
        body: parsed.data.body,
        notifyByEmail: parsed.data.notifyByEmail,
        now,
      });
      if (!created.ok) {
        const status =
          created.code === 'EMAIL_NOT_VERIFIED'
            ? 403
            : created.code === 'USER_NOT_FOUND'
              ? 404
              : 400;
        return fail(status, {
          action: 'createThread' as const,
          error: created.message,
          values: parsed.data,
        });
      }

      if (parsed.data.notifyByEmail && created.notifyOptInAtMs !== null) {
        const emailSent = await sendConfirmationEmail(deps, {
          threadId: created.thread.id,
          userId: auth.user.id,
          email: auth.accountState.email,
          displayName: auth.accountState.name,
          optInAtMs: created.notifyOptInAtMs,
          now,
        });

        if (!emailSent) {
          await rollbackThreadEmailNotifications(deps.controlDb, {
            userId: auth.user.id,
            threadId: created.thread.id,
            expectedOptInAtMs: created.notifyOptInAtMs,
            now,
          });
          return {
            action: 'createThread' as const,
            success: true,
            threadId: created.thread.id,
            tone: 'warning' as const,
            notice:
              'Your note was saved, though we could not send the confirmation email right now, so email alerts remain off. You can turn them on later or read replies here anytime.',
          };
        }

        return {
          action: 'createThread' as const,
          success: true,
          threadId: created.thread.id,
          tone: 'success' as const,
          notice:
            'Your note was sent and a confirmation email is on its way (with a 1-click turn-off link).',
        };
      }

      return {
        action: 'createThread' as const,
        success: true,
        threadId: created.thread.id,
        tone: 'success' as const,
        notice: 'Your note was sent to the StudyTree team.',
      };
    },

    replyThread: async (event: FeedbackActionEvent) => {
      const auth = await authorizeAdultAction(event, 'replyThread');
      if (!auth.ok) {
        return auth.response;
      }

      const formData = await event.request.formData();
      const threadId =
        typeof formData.get('threadId') === 'string' ? String(formData.get('threadId')).trim() : '';
      const rawBody = formData.get('body');

      const parsed = parseFeedbackMessageInput({
        body: typeof rawBody === 'string' ? rawBody : '',
      });
      if (!parsed.ok) {
        return fail(400, {
          action: 'replyThread' as const,
          threadId,
          error: parsed.error,
          replyBody: typeof rawBody === 'string' ? rawBody : '',
        });
      }

      const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
      const now = deps.now ? deps.now() : new Date();
      const rateLimit = await evaluateRateLimit(
        rateLimitDb,
        [
          { ...RATE_LIMIT_POLICIES.feedbackReplyBurst, subject: auth.user.id, now },
          { ...RATE_LIMIT_POLICIES.feedbackReplyHour, subject: auth.user.id, now },
        ],
        { failMode: 'closed', logPrefix: '[FeedbackReply]' },
      );
      if (!rateLimit.allowed) {
        applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
        const rateLimitError = resolveRateLimitError(
          rateLimit,
          'You are sending follow-up notes quickly. Please pause for a moment and try again.',
        );
        return fail(rateLimitError.status, {
          action: 'replyThread' as const,
          threadId,
          error: rateLimitError.message,
          replyBody: parsed.data.body,
        });
      }

      const result = await addUserFeedbackReply(deps.controlDb, {
        userId: auth.user.id,
        threadId,
        body: parsed.data.body,
        now,
      });
      if (!result.ok) {
        const status = result.code === 'NOT_FOUND' ? 404 : 400;
        return fail(status, {
          action: 'replyThread' as const,
          threadId,
          error: result.message,
          replyBody: parsed.data.body,
        });
      }

      return {
        action: 'replyThread' as const,
        success: true,
        threadId,
        tone: 'success' as const,
        notice: 'Your follow-up note was added to the conversation.',
      };
    },

    setEmailAlerts: async (event: FeedbackActionEvent) => {
      const auth = await authorizeAdultAction(event, 'setEmailAlerts');
      if (!auth.ok) {
        return auth.response;
      }

      const formData = await event.request.formData();
      const threadId =
        typeof formData.get('threadId') === 'string' ? String(formData.get('threadId')).trim() : '';
      const rawEnabled = formData.get('enabled');
      const enabled = rawEnabled === 'true' ? true : rawEnabled === 'false' ? false : null;
      if (enabled === null) {
        return fail(400, {
          action: 'setEmailAlerts' as const,
          threadId,
          error: 'Invalid email notification setting.',
        });
      }

      if (enabled && !auth.accountState.emailVerified) {
        return fail(403, {
          action: 'setEmailAlerts' as const,
          threadId,
          error: 'Verify your email address in Account Settings before turning on email alerts.',
        });
      }

      const now = deps.now ? deps.now() : new Date();
      if (enabled) {
        const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
        const rateLimit = await evaluateRateLimit(
          rateLimitDb,
          [
            { ...RATE_LIMIT_POLICIES.feedbackNotifyOptInBurst, subject: auth.user.id, now },
            { ...RATE_LIMIT_POLICIES.feedbackNotifyOptInDay, subject: auth.user.id, now },
          ],
          { failMode: 'closed', logPrefix: '[FeedbackNotifyOptIn]' },
        );
        if (!rateLimit.allowed) {
          applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
          const rateLimitError = resolveRateLimitError(
            rateLimit,
            'Too many email alert changes recently. Please wait a bit and try again.',
          );
          return fail(rateLimitError.status, {
            action: 'setEmailAlerts' as const,
            threadId,
            error: rateLimitError.message,
          });
        }
      }

      const updated = await setThreadEmailNotifications(deps.controlDb, {
        userId: auth.user.id,
        threadId,
        enabled,
        now,
      });
      if (!updated.ok) {
        const status = updated.code === 'EMAIL_NOT_VERIFIED' ? 403 : 404;
        return fail(status, {
          action: 'setEmailAlerts' as const,
          threadId,
          error: updated.message,
        });
      }

      if (enabled && updated.changed && updated.notifyOptInAtMs !== null) {
        const emailSent = await sendConfirmationEmail(deps, {
          threadId,
          userId: auth.user.id,
          email: auth.accountState.email,
          displayName: auth.accountState.name,
          optInAtMs: updated.notifyOptInAtMs,
          now,
        });
        if (!emailSent) {
          await rollbackThreadEmailNotifications(deps.controlDb, {
            userId: auth.user.id,
            threadId,
            expectedOptInAtMs: updated.notifyOptInAtMs,
            now,
          });
          return fail(503, {
            action: 'setEmailAlerts' as const,
            threadId,
            error:
              'We could not send the confirmation email right now, so email alerts remain off. Please try again shortly.',
          });
        }
      }

      return {
        action: 'setEmailAlerts' as const,
        success: true,
        threadId,
        notifyByEmail: updated.notifyByEmail,
        tone: 'success' as const,
        notice: updated.notifyByEmail
          ? 'Email alerts turned on for this conversation.'
          : 'Email alerts turned off for this conversation.',
      };
    },
  };
}

export const load: PageServerLoad = _createFeedbackLoad();

export const actions: Actions = _createFeedbackActions();
