import { BETTER_AUTH_SECRET } from '$app/env/private';
import { controlDb } from '#lib/server/db/control/client.ts';
import {
  handleOneClickUnsubscribe,
  type OneClickUnsubscribeDeps,
} from '#lib/server/feedback/one-click-unsubscribe.ts';
import type { RequestHandler } from './$types';

const VITEST_FALLBACK_SECRET =
  'vitest-feedback-unsubscribe-hmac-fallback-secret-do-not-use-in-prod';

function resolveDefaultSecret(): string {
  const configured = (BETTER_AUTH_SECRET ?? '').trim();
  if (configured.length > 0) {
    return configured;
  }
  return import.meta.env.VITEST ? VITEST_FALLBACK_SECRET : '';
}

export function _createOneClickUnsubscribeHandler(
  deps: Partial<OneClickUnsubscribeDeps> = {},
): RequestHandler {
  return async (event) =>
    handleOneClickUnsubscribe(event.request, {
      controlDb: deps.controlDb ?? controlDb,
      rateLimitDb: deps.rateLimitDb,
      secret: deps.secret ?? resolveDefaultSecret(),
      now: deps.now,
      getClientAddress: deps.getClientAddress ?? event.getClientAddress,
    });
}

export const POST: RequestHandler = _createOneClickUnsubscribeHandler();
