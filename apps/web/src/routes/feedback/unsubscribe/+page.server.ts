import { fail } from '@sveltejs/kit';
import { controlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { unsubscribeThreadByToken } from '#lib/server/feedback/store.ts';
import { verifyFeedbackUnsubscribeToken } from '#lib/server/feedback/tokens.ts';
import {
  RATE_LIMIT_POLICIES,
  applyRetryAfterHeader,
  evaluateRateLimit,
  extractClientRateLimitSubject,
  resolveRateLimitError,
} from '#lib/server/security/rate-limit.ts';
import type { Actions, PageServerLoad } from './$types';

const SENSITIVE_RESPONSE_HEADERS: Record<string, string> = {
  'Cache-Control': 'no-store',
  'Referrer-Policy': 'same-origin',
};

const MAX_TOKEN_LENGTH = 512;

export interface FeedbackUnsubscribeDeps {
  readonly controlDb: ControlDb;
  readonly rateLimitDb?: ControlDb;
  readonly now?: () => Date;
  readonly secret?: string;
}

export interface FeedbackUnsubscribePageData {
  readonly status: 'ready' | 'invalid';
  readonly token: string;
}

const defaultDeps: FeedbackUnsubscribeDeps = {
  controlDb,
};

function sanitizeTokenParam(raw: unknown): string {
  if (typeof raw !== 'string') {
    return '';
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_TOKEN_LENGTH) {
    return '';
  }
  for (let i = 0; i < trimmed.length; i += 1) {
    const code = trimmed.charCodeAt(i);
    if (code <= 0x1f || (code >= 0x7f && code <= 0x9f)) {
      return '';
    }
  }
  return trimmed;
}

export function _createFeedbackUnsubscribeLoad(deps: FeedbackUnsubscribeDeps = defaultDeps) {
  return async (event: {
    readonly url: URL;
    readonly setHeaders: (headers: Record<string, string>) => void;
  }): Promise<FeedbackUnsubscribePageData> => {
    event.setHeaders(SENSITIVE_RESPONSE_HEADERS);

    // Keep GET strictly read-only with zero Control DB writes so email scanners and
    // prefetchers cannot mutate state or consume the POST unsubscribe rate-limit budget.
    const now = deps.now ? deps.now() : new Date();
    const token = sanitizeTokenParam(event.url.searchParams.get('token'));
    if (token.length === 0) {
      return {
        status: 'invalid',
        token: '',
      };
    }

    const payload = await verifyFeedbackUnsubscribeToken(token, {
      now,
      secret: deps.secret,
    });
    if (!payload) {
      return {
        status: 'invalid',
        token: '',
      };
    }

    return {
      status: 'ready',
      token,
    };
  };
}

export function _createFeedbackUnsubscribeAction(deps: FeedbackUnsubscribeDeps = defaultDeps) {
  return async (event: {
    readonly request: Request;
    readonly url?: URL;
    readonly getClientAddress?: () => string;
    readonly setHeaders?: (headers: Record<string, string>) => void;
  }) => {
    event.setHeaders?.(SENSITIVE_RESPONSE_HEADERS);

    const now = deps.now ? deps.now() : new Date();
    const rateLimitDb = deps.rateLimitDb ?? deps.controlDb;
    const ipSubject = extractClientRateLimitSubject(event.request, event.getClientAddress);
    const rateLimit = await evaluateRateLimit(
      rateLimitDb,
      [
        {
          ...RATE_LIMIT_POLICIES.feedbackUnsubscribeIp,
          subject: ipSubject,
          now,
        },
      ],
      { failMode: 'closed', logPrefix: '[FeedbackUnsubscribe]' },
    );
    if (!rateLimit.allowed) {
      applyRetryAfterHeader(event.setHeaders, rateLimit.retryAfterSeconds);
      const rateLimitError = resolveRateLimitError(
        rateLimit,
        'Too many requests. Please wait a few minutes and try again.',
      );
      return fail(rateLimitError.status, {
        unsubscribed: false,
        error: rateLimitError.message,
      });
    }

    const formData = await event.request.formData();
    const formToken = sanitizeTokenParam(formData.get('token'));
    const isOneClick = formData.get('List-Unsubscribe') === 'One-Click';
    const requestUrl = event.url ?? new URL(event.request.url);
    const token =
      formToken.length > 0
        ? formToken
        : isOneClick
          ? sanitizeTokenParam(requestUrl.searchParams.get('token'))
          : '';
    if (token.length === 0) {
      return fail(400, {
        unsubscribed: false,
        error: 'This turn-off link is invalid or has expired.',
      });
    }

    const result = await unsubscribeThreadByToken(deps.controlDb, token, {
      now,
      secret: deps.secret,
    });
    if (!result.ok) {
      return fail(400, {
        unsubscribed: false,
        error: 'This turn-off link is invalid or has expired.',
      });
    }

    return {
      unsubscribed: true,
    };
  };
}

export const load: PageServerLoad = _createFeedbackUnsubscribeLoad();

export const actions: Actions = {
  default: _createFeedbackUnsubscribeAction(),
};
