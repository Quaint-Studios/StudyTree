import { BETTER_AUTH_SECRET, ORIGIN } from '$app/env/private';
import { getRequestEvent } from '$app/server';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { createEntityId, type EntityKind } from '#lib/domain/ids/index.ts';
import { controlDb } from '#lib/server/db/control/client.ts';
import {
  emailSender,
  renderPasswordResetTemplate,
  renderVerifyEmailTemplate,
  type EmailSender,
} from '#lib/server/email/index.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';

export const EMAIL_VERIFICATION_TOKEN_EXPIRES_IN_SECONDS = 60 * 60;
export const PASSWORD_RESET_TOKEN_EXPIRES_IN_SECONDS = 60 * 60;

const DEV_FALLBACK_ORIGIN = 'http://localhost:5173';
const MAX_ORIGIN_LENGTH = 512;
const MAX_ACTION_TOKEN_LENGTH = 2048;

const BETTER_AUTH_MODEL_ID_KINDS: Record<string, EntityKind> = {
  user: 'user',
  session: 'session',
  account: 'account',
  verification: 'verification',
};

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

/**
 * Validates and normalizes the configured public application origin used to build
 * email verification and password reset links without trusting request host headers.
 */
export function resolveTrustedAuthOrigin(
  rawOrigin: string | undefined,
  options: { readonly allowDevFallback?: boolean } = {},
): string {
  const allowDevFallback =
    options.allowDevFallback ?? (Boolean(import.meta.env.DEV) || Boolean(import.meta.env.VITEST));

  const trimmed = typeof rawOrigin === 'string' ? rawOrigin.trim() : '';
  if (trimmed.length === 0) {
    if (allowDevFallback) {
      return DEV_FALLBACK_ORIGIN;
    }
    throw new Error('ORIGIN must be configured to build authentication links.');
  }

  if (hasControlChars(trimmed) || trimmed.length > MAX_ORIGIN_LENGTH) {
    throw new Error('Configured ORIGIN is invalid.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Configured ORIGIN is invalid.');
  }

  if (parsed.username !== '' || parsed.password !== '') {
    throw new Error('Configured ORIGIN must not contain credentials.');
  }

  if (
    parsed.search !== '' ||
    parsed.hash !== '' ||
    (parsed.pathname !== '/' && parsed.pathname !== '')
  ) {
    throw new Error('Configured ORIGIN must not include path, query, or hash.');
  }

  const isLocalHttp =
    allowDevFallback &&
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('Configured ORIGIN must use HTTPS.');
  }

  return parsed.origin;
}

function validateActionToken(token: string): string {
  if (typeof token !== 'string' || hasControlChars(token)) {
    throw new Error('Invalid authentication token.');
  }
  const trimmed = token.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_ACTION_TOKEN_LENGTH) {
    throw new Error('Invalid authentication token.');
  }
  return trimmed;
}

/**
 * Builds the public email verification page URL from the configured origin.
 */
export function buildVerifyEmailUrl(token: string, rawOrigin: string | undefined = ORIGIN): string {
  const safeOrigin = resolveTrustedAuthOrigin(rawOrigin);
  const safeToken = validateActionToken(token);
  return `${safeOrigin}/verify-email?token=${encodeURIComponent(safeToken)}`;
}

/**
 * Builds the public password reset page URL from the configured origin.
 */
export function buildResetPasswordUrl(
  token: string,
  rawOrigin: string | undefined = ORIGIN,
): string {
  const safeOrigin = resolveTrustedAuthOrigin(rawOrigin);
  const safeToken = validateActionToken(token);
  return `${safeOrigin}/reset-password?token=${encodeURIComponent(safeToken)}`;
}

export interface AuthEmailUser {
  readonly name: string;
  readonly email: string;
}

export interface AuthEmailHandlersConfig {
  readonly getOrigin?: () => string | undefined;
  readonly sender?: EmailSender;
}

/**
 * Creates Better Auth transactional email callbacks backed by the configured
 * email sender and validated application origin.
 */
export function createAuthEmailHandlers(config: AuthEmailHandlersConfig = {}) {
  const getOrigin = config.getOrigin ?? (() => ORIGIN);
  const sender = config.sender ?? emailSender;

  return {
    sendVerificationEmail: async ({
      user,
      token,
    }: {
      readonly user: AuthEmailUser;
      readonly url: string;
      readonly token: string;
    }): Promise<void> => {
      const verifyUrl = buildVerifyEmailUrl(token, getOrigin());
      const rendered = renderVerifyEmailTemplate({
        displayName: user.name,
        verifyUrl,
      });
      await sender.send({
        to: user.email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
    },

    sendResetPassword: async ({
      user,
      token,
    }: {
      readonly user: AuthEmailUser;
      readonly url: string;
      readonly token: string;
    }): Promise<void> => {
      const resetUrl = buildResetPasswordUrl(token, getOrigin());
      const rendered = renderPasswordResetTemplate({
        displayName: user.name,
        resetUrl,
      });
      await sender.send({
        to: user.email,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
    },
  };
}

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

const defaultAuthEmailHandlers = createAuthEmailHandlers();

export const auth = betterAuth({
  baseURL: ORIGIN || undefined,
  secret: resolvedBetterAuthSecret,
  database: drizzleAdapter(controlDb, { provider: 'sqlite' }),
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false,
    resetPasswordTokenExpiresIn: PASSWORD_RESET_TOKEN_EXPIRES_IN_SECONDS,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: defaultAuthEmailHandlers.sendResetPassword,
  },
  emailVerification: {
    sendOnSignUp: true,
    expiresIn: EMAIL_VERIFICATION_TOKEN_EXPIRES_IN_SECONDS,
    sendVerificationEmail: defaultAuthEmailHandlers.sendVerificationEmail,
  },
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
