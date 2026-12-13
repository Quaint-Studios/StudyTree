import { BETTER_AUTH_SECRET, ORIGIN } from '$app/env/private';
import { getRequestEvent } from '$app/server';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { createEntityId, type EntityKind } from '#lib/domain/ids/index.ts';
import { controlDb } from '#lib/server/db/control/client.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

const BETTER_AUTH_MODEL_ID_KINDS: Record<string, EntityKind> = {
  user: 'user',
  session: 'session',
  account: 'account',
  verification: 'verification',
};

/**
 * Maps Better Auth entity models to prefixed Crockford-Base32 UUIDv7 primary keys.
 * Session bearer tokens remain high-entropy CSPRNG secrets managed by Better Auth.
 */
export function generateBetterAuthId(model: string): string {
  if (Object.hasOwn(BETTER_AUTH_MODEL_ID_KINDS, model)) {
    return createEntityId(BETTER_AUTH_MODEL_ID_KINDS[model]);
  }
  return crypto.randomUUID();
}

export const DISABLED_AUTH_API_PATHS: readonly string[] = [
  '/sign-up/email',
  '/sign-in/email',
  '/sign-in/social',
  '/sign-out',
  '/update-user',
  '/change-email',
  '/change-password',
  '/delete-user',
  '/delete-user/callback',
  '/request-password-reset',
  '/reset-password',
  '/verify-password',
  '/send-verification-email',
  '/verify-email',
  '/get-session',
  '/list-sessions',
  '/list-accounts',
  '/account-info',
  '/ok',
  '/error',
  '/update-session',
  '/revoke-session',
  '/revoke-sessions',
  '/revoke-other-sessions',
  '/link-social',
  '/unlink-account',
  '/get-access-token',
  '/refresh-token',
];

/**
 * Emits only non-PII error metadata for Better Auth internal logs.
 */
export function logSanitizedBetterAuthEvent(
  level: 'debug' | 'info' | 'warn' | 'error',
  message: string,
  ...args: unknown[]
): void {
  void message;
  const errorArg = args.find((arg) => typeof arg === 'object' && arg !== null);
  const summary = errorArg !== undefined ? sanitizeErrorForLog(errorArg) : { name: 'AuthEvent' };
  const payload = { level, ...summary };
  if (level === 'error') {
    console.error('[Better Auth] Auth operation error.', payload);
    return;
  }
  if (level === 'warn') {
    console.warn('[Better Auth] Auth operation warning.', payload);
    return;
  }
  console.warn('[Better Auth] Auth event.', payload);
}

/**
 * Strips client IP address and User-Agent metadata before session persistence.
 */
export async function stripSessionClientMetadata<T extends Record<string, unknown>>(
  session: T,
): Promise<{ readonly data: T & { readonly ipAddress: null; readonly userAgent: null } }> {
  return {
    data: {
      ...session,
      ipAddress: null,
      userAgent: null,
    },
  };
}

const resolvedBetterAuthSecret =
  BETTER_AUTH_SECRET ||
  (import.meta.env.VITEST ? 'vitest-placeholder-secret-32-chars-minimum' : BETTER_AUTH_SECRET);

export const auth = betterAuth({
  baseURL: ORIGIN || undefined,
  secret: resolvedBetterAuthSecret,
  database: drizzleAdapter(controlDb, { provider: 'sqlite' }),
  emailAndPassword: { enabled: true },
  disabledPaths: [...DISABLED_AUTH_API_PATHS],
  logger: {
    level: 'warn',
    log: logSanitizedBetterAuthEvent,
  },
  advanced: {
    ipAddress: {
      disableIpTracking: true,
    },
    database: {
      generateId: ({ model }) => generateBetterAuthId(model),
    },
  },
  databaseHooks: {
    session: {
      create: {
        before: async (session) => stripSessionClientMetadata(session),
      },
      update: {
        before: async (session) => stripSessionClientMetadata(session),
      },
    },
  },
  plugins: [
    sveltekitCookies(getRequestEvent), // Must remain the last plugin in the array.
  ],
});
