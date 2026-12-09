import { BETTER_AUTH_SECRET, ORIGIN } from '$app/env/private';
import { getRequestEvent } from '$app/server';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { createEntityId, type EntityKind } from '#lib/domain/ids/index.ts';
import { controlDb } from '#lib/server/db/control/client.ts';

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

const resolvedBetterAuthSecret =
  BETTER_AUTH_SECRET ||
  (import.meta.env.VITEST ? 'vitest-placeholder-secret-32-chars-minimum' : BETTER_AUTH_SECRET);

export const auth = betterAuth({
  baseURL: ORIGIN || undefined,
  secret: resolvedBetterAuthSecret,
  database: drizzleAdapter(controlDb, { provider: 'sqlite' }),
  emailAndPassword: { enabled: true },
  advanced: {
    database: {
      generateId: ({ model }) => generateBetterAuthId(model),
    },
  },
  plugins: [
    sveltekitCookies(getRequestEvent), // Must remain the last plugin in the array.
  ],
});
