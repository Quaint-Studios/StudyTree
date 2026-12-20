import type { Cookies } from '@sveltejs/kit';
import {
  DEFAULT_PROGRESS_PROFILE_ID,
  parseRecordLessonCompletionPayload,
} from '#lib/domain/progress/index.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDb,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import { clearActiveProfileCookie } from '#lib/server/family/guard.ts';
import { ACTIVE_PROFILE_COOKIE, resolveActiveLearnerContext } from '#lib/server/family/session.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { recordLessonCompletion } from '#lib/server/progress/store.ts';
import {
  RATE_LIMIT_POLICIES,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { RequestHandler } from './$types';

export const _MAX_PROGRESS_PAYLOAD_BYTES = 2048;

const textEncoder = new TextEncoder();

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

export type ProgressTenantRouter =
  | Pick<TenantDbRouter, 'getExistingTenantDb' | 'getOrProvisionTenantDb'>
  | (Pick<TenantDbRouter, 'getTenantDb'> &
      Partial<Pick<TenantDbRouter, 'getExistingTenantDb' | 'getOrProvisionTenantDb'>>);

export interface RecordProgressDeps {
  readonly tenantRouter: ProgressTenantRouter;
  readonly controlDb?: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
}

export interface RecordProgressEvent {
  readonly locals: Pick<App.Locals, 'user' | 'session'> &
    Partial<
      Pick<
        App.Locals,
        | 'getExistingTenantDb'
        | 'getOrProvisionTenantDb'
        | 'getTenantDb'
        | 'getActiveLearnerContext'
        | 'invalidateFamilyRequestCache'
        | 'roles'
      >
    >;
  readonly request: Request;
  readonly cookies?: Pick<Cookies, 'get'> & Partial<Pick<Cookies, 'delete'>>;
}

const defaultRecordProgressDeps: RecordProgressDeps = {
  tenantRouter: tenantDbRouter,
  controlDb,
};

async function openExistingTenantDb(
  router: ProgressTenantRouter,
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

async function openOrProvisionTenantDb(
  router: ProgressTenantRouter,
  userId: string,
): Promise<TenantDb> {
  if ('getOrProvisionTenantDb' in router && typeof router.getOrProvisionTenantDb === 'function') {
    return router.getOrProvisionTenantDb(userId);
  }
  if ('getTenantDb' in router && typeof router.getTenantDb === 'function') {
    return router.getTenantDb(userId);
  }
  throw new Error('Tenant router does not support provisioning.');
}

function exceedsDeclaredContentLength(request: Request): boolean {
  const rawLength = request.headers.get('content-length');
  if (rawLength === null) {
    return false;
  }
  const trimmed = rawLength.trim();
  if (!/^\d+$/.test(trimmed)) {
    return false;
  }
  const declaredBytes = Number(trimmed);
  return !Number.isSafeInteger(declaredBytes) || declaredBytes > _MAX_PROGRESS_PAYLOAD_BYTES;
}

export function _createRecordProgressHandler(deps: RecordProgressDeps = defaultRecordProgressDeps) {
  return async ({ locals, request, cookies }: RecordProgressEvent): Promise<Response> => {
    if (!locals.user || !locals.session) {
      return Response.json(
        { error: 'Authentication required.' },
        { status: 401, headers: BASE_HEADERS },
      );
    }

    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const now = deps.now ? deps.now() : new Date();
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.progressSync,
          subject: locals.user.id,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[Progress]' },
    );

    if (!rateLimit.allowed) {
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many progress updates in a short time. Please try again shortly.',
      );
      return Response.json(
        { error: rateLimitError.message },
        {
          status: rateLimitError.status,
          headers: {
            ...BASE_HEADERS,
            'Retry-After': String(Math.max(1, Math.ceil(rateLimit.retryAfterSeconds))),
          },
        },
      );
    }

    if (exceedsDeclaredContentLength(request)) {
      return Response.json({ error: 'Payload too large.' }, { status: 413, headers: BASE_HEADERS });
    }

    let rawBody: string;
    try {
      rawBody = await request.text();
    } catch {
      return Response.json(
        { error: 'Invalid JSON payload.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    if (textEncoder.encode(rawBody).byteLength > _MAX_PROGRESS_PAYLOAD_BYTES) {
      return Response.json({ error: 'Payload too large.' }, { status: 413, headers: BASE_HEADERS });
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return Response.json(
        { error: 'Invalid JSON payload.' },
        { status: 400, headers: BASE_HEADERS },
      );
    }

    const validated = parseRecordLessonCompletionPayload(parsedJson);
    if (!validated.ok) {
      return Response.json({ error: validated.error }, { status: 400, headers: BASE_HEADERS });
    }

    try {
      const requestTenantRouter = resolveRequestTenantRouter(deps.tenantRouter, locals);
      const canUseRequestLocalsCache =
        (deps.controlDb === undefined || deps.controlDb === controlDb) &&
        deps.tenantRouter === tenantDbRouter &&
        deps.secret === undefined;

      let activeProfileId: string = DEFAULT_PROGRESS_PROFILE_ID;
      let tenantDb: TenantDb | null = null;
      const activeProfileCookie = cookies?.get(ACTIVE_PROFILE_COOKIE);
      if (activeProfileCookie) {
        const resolved =
          canUseRequestLocalsCache && typeof locals.getActiveLearnerContext === 'function'
            ? await locals.getActiveLearnerContext()
            : await resolveActiveLearnerContext(
                {
                  controlDb: deps.controlDb ?? controlDb,
                  tenantRouter: {
                    getExistingTenantDb: (uid) => openExistingTenantDb(requestTenantRouter, uid),
                  },
                  secret: deps.secret,
                },
                {
                  userId: locals.user.id,
                  sessionId: locals.session.id,
                  cookieValue: activeProfileCookie,
                  roles: locals.roles,
                },
              );
        if (resolved.shouldClearCookie) {
          clearActiveProfileCookie(cookies);
          locals.invalidateFamilyRequestCache?.();
        } else if (resolved.context.mode === 'self') {
          return Response.json(
            { error: 'Unable to save lesson progress right now.' },
            { status: 500, headers: BASE_HEADERS },
          );
        }
        activeProfileId = resolved.context.profileId;
        if (resolved.context.mode === 'child') {
          tenantDb = await openExistingTenantDb(requestTenantRouter, locals.user.id);
          if (!tenantDb) {
            clearActiveProfileCookie(cookies);
            locals.invalidateFamilyRequestCache?.();
            return Response.json(
              { error: 'Unable to save lesson progress right now.' },
              { status: 500, headers: BASE_HEADERS },
            );
          }
        }
      }

      if (!tenantDb) {
        tenantDb = await openOrProvisionTenantDb(requestTenantRouter, locals.user.id);
      }

      const progress = await recordLessonCompletion(tenantDb, validated.data, {
        profileId: activeProfileId,
        now,
      });
      return Response.json({ progress }, { status: 200, headers: BASE_HEADERS });
    } catch (err) {
      console.warn('[Progress] Failed saving lesson progress:', sanitizeErrorForLog(err));
      return Response.json(
        { error: 'Unable to save lesson progress right now.' },
        { status: 500, headers: BASE_HEADERS },
      );
    }
  };
}

export const POST: RequestHandler = _createRecordProgressHandler();
