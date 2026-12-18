import type { Cookies } from '@sveltejs/kit';
import { hasRole, isAgeBand, normalizeRoles } from '#lib/domain/auth/index.ts';
import { parseClaimGuestProgressPayload } from '#lib/domain/progress/guest.ts';
import { DEFAULT_PROGRESS_PROFILE_ID } from '#lib/domain/progress/index.ts';
import { getLearnerProfile } from '#lib/server/auth/profile.ts';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import {
  resolveRequestTenantRouter,
  tenantDbRouter,
  type TenantDbRouter,
} from '#lib/server/db/tenant/router.ts';
import { ACTIVE_PROFILE_COOKIE } from '#lib/server/family/session.ts';
import { getChildProfile, getParentalConsent } from '#lib/server/family/store.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import { claimGuestLessonProgress } from '#lib/server/progress/store.ts';
import {
  RATE_LIMIT_POLICIES,
  evaluateRateLimit,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { RequestHandler } from './$types';

export const _MAX_CLAIM_PAYLOAD_BYTES = 4096;

const textEncoder = new TextEncoder();

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
} as const;

export interface ClaimProgressDeps {
  readonly tenantRouter: Pick<TenantDbRouter, 'getTenantDb'>;
  readonly controlDb?: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
}

export interface ClaimProgressEvent {
  readonly locals: Pick<App.Locals, 'user' | 'session'> &
    Partial<Pick<App.Locals, 'roles' | 'getTenantDb'>>;
  readonly request: Request;
  readonly cookies?: Pick<Cookies, 'get'>;
}

const defaultClaimProgressDeps: ClaimProgressDeps = {
  tenantRouter: tenantDbRouter,
  controlDb,
};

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
  return !Number.isSafeInteger(declaredBytes) || declaredBytes > _MAX_CLAIM_PAYLOAD_BYTES;
}

export function _createClaimProgressHandler(deps: ClaimProgressDeps = defaultClaimProgressDeps) {
  return async ({ locals, request, cookies }: ClaimProgressEvent): Promise<Response> => {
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
      { failMode: 'closed', logPrefix: '[ProgressClaim]' },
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

    const activeProfileCookie = cookies?.get(ACTIVE_PROFILE_COOKIE);
    if (typeof activeProfileCookie === 'string' && activeProfileCookie.length > 0) {
      return Response.json(
        { error: 'Guest progress cannot be claimed while using a child profile.' },
        { status: 403, headers: BASE_HEADERS },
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

    if (textEncoder.encode(rawBody).byteLength > _MAX_CLAIM_PAYLOAD_BYTES) {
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

    const validated = parseClaimGuestProgressPayload(parsedJson);
    if (!validated.ok) {
      return Response.json({ error: validated.error }, { status: 400, headers: BASE_HEADERS });
    }

    try {
      const targetProfileId = validated.data.targetProfileId;

      if (targetProfileId !== DEFAULT_PROGRESS_PROFILE_ID) {
        const normalizedRoles = normalizeRoles(locals.roles ?? []);
        if (!hasRole(normalizedRoles, 'parent')) {
          return Response.json(
            { error: 'Only adult parent accounts can save progress to a child profile.' },
            { status: 403, headers: BASE_HEADERS },
          );
        }
      }

      const tenantDb = await resolveRequestTenantRouter(deps.tenantRouter, locals).getTenantDb(
        locals.user.id,
      );

      if (targetProfileId !== DEFAULT_PROGRESS_PROFILE_ID) {
        const learnerProfile = await getLearnerProfile(tenantDb, locals.user.id);
        if (
          !learnerProfile ||
          !isAgeBand(learnerProfile.ageBand) ||
          learnerProfile.ageBand !== '18_plus'
        ) {
          return Response.json(
            { error: 'Only adult parent accounts can save progress to a child profile.' },
            { status: 403, headers: BASE_HEADERS },
          );
        }

        const consent = await getParentalConsent(deps.controlDb ?? controlDb, locals.user.id);
        if (consent.status !== 'active') {
          return Response.json(
            { error: 'Verified parental consent is required to save progress to a child profile.' },
            { status: 403, headers: BASE_HEADERS },
          );
        }

        const child = await getChildProfile(tenantDb, targetProfileId);
        if (!child) {
          return Response.json(
            { error: 'Child profile not found.' },
            { status: 404, headers: BASE_HEADERS },
          );
        }
      }

      const progress = await claimGuestLessonProgress(tenantDb, validated.data.entries, {
        profileId: targetProfileId,
        now,
      });

      return Response.json(
        {
          claimedCount: progress.length,
          profileId: targetProfileId,
          progress,
        },
        { status: 200, headers: BASE_HEADERS },
      );
    } catch (err) {
      console.warn('[ProgressClaim] Failed claiming guest progress:', sanitizeErrorForLog(err));
      return Response.json(
        { error: 'Unable to save guest progress right now.' },
        { status: 500, headers: BASE_HEADERS },
      );
    }
  };
}

export const POST: RequestHandler = _createClaimProgressHandler();
