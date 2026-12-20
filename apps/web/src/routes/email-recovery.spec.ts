import { createClient } from '@libsql/client/node';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { hashPassword } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import type { Cookies } from '@sveltejs/kit';
import type { Session, User } from 'better-auth';
import { createEntityId } from '#lib/domain/ids/index.ts';
import type { Role } from '#lib/domain/auth/index.ts';
import {
  DISABLED_AUTH_API_PATHS,
  EMAIL_VERIFICATION_TOKEN_EXPIRES_IN_SECONDS,
  PASSWORD_RESET_TOKEN_EXPIRES_IN_SECONDS,
  buildResetPasswordUrl,
  buildVerifyEmailUrl,
  createAuthEmailHandlers,
  generateBetterAuthId,
  logSanitizedBetterAuthEvent,
  resolveTrustedAuthOrigin,
  stripSessionClientMetadata,
} from '#lib/server/auth/index.ts';
import { grantRole } from '#lib/server/auth/roles.ts';
import { createControlDb, type ControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import {
  account,
  session as sessionTable,
  user as userTable,
} from '#lib/server/db/control/schema.ts';
import { createLocalTenantDriver, createTenantDbRouter } from '#lib/server/db/tenant/router.ts';
import {
  CANONICAL_POSTAL_FOOTER,
  EmailDeliveryError,
  createMockEmailSender,
  renderAccountDeletedTemplate,
} from '#lib/server/email/index.ts';
import { RATE_LIMIT_UNAVAILABLE_MESSAGE } from '#lib/server/security/rate-limit.ts';
import { isBlockedAuthApiRequest } from '../hooks.server.ts';
import {
  _createAccountDeleteAction as createAccountDeleteAction,
  _createAccountResendVerificationAction as createAccountResendVerificationAction,
} from './account/+page.server.ts';
import {
  _FORGOT_PASSWORD_GENERIC_MESSAGE,
  _createForgotPasswordAction as createForgotPasswordAction,
  _createForgotPasswordLoad as createForgotPasswordLoad,
} from './forgot-password/+page.server.ts';
import {
  _RESET_PASSWORD_TOKEN_COOKIE,
  _createResetPasswordAction as createResetPasswordAction,
  _createResetPasswordLoad as createResetPasswordLoad,
} from './reset-password/+page.server.ts';
import {
  _VERIFY_EMAIL_TOKEN_COOKIE,
  _createVerifyEmailAction as createVerifyEmailAction,
  _createVerifyEmailLoad as createVerifyEmailLoad,
} from './verify-email/+page.server.ts';

const TEST_ORIGIN = 'https://studytree.org';

async function setupEmailAuthEnv() {
  const client = createClient({ url: ':memory:' });
  await client.execute('PRAGMA foreign_keys = ON');
  await ensureControlSchema(client);
  const db = createControlDb(client);
  const driver = createLocalTenantDriver({ mode: 'memory' });
  const tenantRouter = createTenantDbRouter({ controlDb: db, driver });
  const mockEmail = createMockEmailSender();
  const handlers = createAuthEmailHandlers({
    getOrigin: () => TEST_ORIGIN,
    sender: mockEmail,
  });

  const testAuth = betterAuth({
    baseURL: TEST_ORIGIN,
    secret: 'vitest-email-recovery-secret-32-chars-minimum',
    database: drizzleAdapter(db, { provider: 'sqlite' }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
      resetPasswordTokenExpiresIn: PASSWORD_RESET_TOKEN_EXPIRES_IN_SECONDS,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: handlers.sendResetPassword,
    },
    emailVerification: {
      sendOnSignUp: true,
      expiresIn: EMAIL_VERIFICATION_TOKEN_EXPIRES_IN_SECONDS,
      sendVerificationEmail: handlers.sendVerificationEmail,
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
  });

  return { client, db, tenantRouter, mockEmail, testAuth };
}

function makeFormRequest(
  entries: readonly [string, string][],
  extraHeaders: Record<string, string> = {},
): Request {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return new Request(`${TEST_ORIGIN}/action`, {
    method: 'POST',
    headers: extraHeaders,
    body: fd,
  });
}

function makeCookies(): {
  cookies: Cookies;
  store: Map<string, string>;
  setCalls: Array<{ name: string; value: string; opts: unknown }>;
  deleteCalls: Array<{ name: string; opts: unknown }>;
} {
  const store = new Map<string, string>();
  const setCalls: Array<{ name: string; value: string; opts: unknown }> = [];
  const deleteCalls: Array<{ name: string; opts: unknown }> = [];
  const cookies = {
    get: (name: string) => store.get(name),
    set: (name: string, value: string, opts?: unknown) => {
      store.set(name, value);
      setCalls.push({ name, value, opts });
    },
    delete: (name: string, opts?: unknown) => {
      store.delete(name);
      deleteCalls.push({ name, opts });
    },
    getAll: () => Array.from(store.entries()).map(([name, value]) => ({ name, value })),
    serialize: (name: string, value: string) => `${name}=${value}`,
  } as unknown as Cookies;
  return { cookies, store, setCalls, deleteCalls };
}

function makeAuthLocals(
  id: string,
  name: string,
  email: string,
  roles: readonly Role[],
  emailVerified = false,
): App.Locals {
  const now = new Date();
  const u: User = {
    id,
    name,
    email,
    emailVerified,
    image: null,
    createdAt: now,
    updatedAt: now,
  };
  const s: Session = {
    id: createEntityId('session'),
    userId: id,
    token: 'opaque-token',
    expiresAt: new Date(now.getTime() + 60_000),
    createdAt: now,
    updatedAt: now,
    ipAddress: null,
    userAgent: null,
  };
  return { user: u, session: s, roles };
}

function extractUrlFromText(text: string, routePath: string): URL {
  const escapedPath = routePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`https://[^\\s]+${escapedPath}\\?token=[^\\s]+`).exec(text);
  expect(match, `Expected link matching ${routePath} in email body`).not.toBeNull();
  return new URL(match![0]);
}

async function catchRedirectOrError(fn: () => Promise<unknown> | unknown): Promise<{
  status?: number;
  location?: string;
}> {
  try {
    await fn();
    return {};
  } catch (thrown) {
    return thrown as { status?: number; location?: string };
  }
}

describe('trusted auth origin and host-header poisoning defense', () => {
  it('enforces strict HTTPS origin in production and ignores Better Auth raw callback URLs', async () => {
    expect(resolveTrustedAuthOrigin('https://studytree.org/', { allowDevFallback: false })).toBe(
      'https://studytree.org',
    );
    expect(resolveTrustedAuthOrigin('http://localhost:5173', { allowDevFallback: true })).toBe(
      'http://localhost:5173',
    );
    expect(resolveTrustedAuthOrigin('', { allowDevFallback: true })).toBe('http://localhost:5173');

    const invalidProdOrigins = [
      '',
      undefined,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://studytree.org',
      'javascript:alert(1)',
      'https://user:pass@studytree.org',
      'https://studytree.org/subpath',
      'https://studytree.org?x=1',
      'https://studytree.org#frag',
      'https://studytree.org\r\nX-Evil: 1',
    ];
    for (const candidate of invalidProdOrigins) {
      expect(
        () => resolveTrustedAuthOrigin(candidate, { allowDevFallback: false }),
        String(candidate),
      ).toThrow();
    }

    expect(buildVerifyEmailUrl('tok_abc', 'https://studytree.org/')).toBe(
      'https://studytree.org/verify-email?token=tok_abc',
    );
    expect(buildResetPasswordUrl('tok_xyz', 'https://studytree.org/')).toBe(
      'https://studytree.org/reset-password?token=tok_xyz',
    );
    expect(() => buildVerifyEmailUrl('tok\r\nbad', 'https://studytree.org')).toThrow();
    expect(() => buildResetPasswordUrl('', 'https://studytree.org')).toThrow();

    const mockEmail = createMockEmailSender();
    const handlers = createAuthEmailHandlers({
      getOrigin: () => 'https://studytree.org',
      sender: mockEmail,
    });

    await handlers.sendVerificationEmail({
      user: { name: 'Maya', email: 'maya@example.org' },
      url: 'https://evil.attacker.com/api/auth/verify-email?token=tok_1',
      token: 'tok_1',
    });
    await handlers.sendResetPassword({
      user: { name: 'Maya', email: 'maya@example.org' },
      url: 'https://evil.attacker.com/api/auth/reset-password/tok_2',
      token: 'tok_2',
    });

    const sent = mockEmail.getMessages();
    expect(sent).toHaveLength(2);
    expect(sent[0]!.text).toContain('https://studytree.org/verify-email?token=tok_1');
    expect(sent[0]!.text).not.toContain('evil.attacker.com');
    expect(sent[1]!.text).toContain('https://studytree.org/reset-password?token=tok_2');
    expect(sent[1]!.text).not.toContain('evil.attacker.com');
  });
});

describe('end-to-end email verification, password reset, session revocation, and HTTP lockdown', () => {
  it('completes verification via POST only, resists host poisoning, and preserves /api/auth HTTP lockdown', async () => {
    const { client, db, mockEmail, testAuth } = await setupEmailAuthEnv();
    try {
      for (const blockedPath of [
        '/api/auth/verify-email',
        '/api/auth/send-verification-email',
        '/api/auth/request-password-reset',
        '/api/auth/reset-password',
        '/api/auth/reset-password/some-token',
      ]) {
        expect(isBlockedAuthApiRequest(blockedPath, 'POST'), blockedPath).toBe(true);
        expect(isBlockedAuthApiRequest(blockedPath, 'GET'), blockedPath).toBe(true);
      }

      const hostileHostHeaders = new Headers({
        host: 'evil.attacker.com',
        'x-forwarded-host': 'evil.attacker.com',
        origin: 'https://evil.attacker.com',
      });

      const signedUp = await testAuth.api.signUpEmail({
        body: {
          name: 'Maya Chen',
          email: 'maya@example.org',
          password: 'initial-password-123',
        },
        headers: hostileHostHeaders,
      });

      expect(mockEmail.getMessages()).toHaveLength(1);
      const verificationEmail = mockEmail.getMessages()[0]!;
      expect(verificationEmail.to).toBe('maya@example.org');
      expect(verificationEmail.html).toContain(CANONICAL_POSTAL_FOOTER);
      expect(verificationEmail.html).not.toContain('evil.attacker.com');

      const verifyLink = extractUrlFromText(verificationEmail.text, '/verify-email');
      expect(verifyLink.origin).toBe(TEST_ORIGIN);
      const token = verifyLink.searchParams.get('token');
      expect(token).toBeTruthy();

      const verifyJar = makeCookies();
      const loadHeaders: Record<string, string> = {};
      const verifyLoad = createVerifyEmailLoad();
      const scrubRedirect = await catchRedirectOrError(() =>
        verifyLoad({
          locals: { roles: [] },
          url: verifyLink,
          cookies: verifyJar.cookies,
          setHeaders: (h) => Object.assign(loadHeaders, h),
        }),
      );
      expect(scrubRedirect.status).toBe(303);
      expect(scrubRedirect.location).toBe('/verify-email');
      expect(loadHeaders['Cache-Control']).toBe('no-store');
      expect(loadHeaders['Referrer-Policy']).toBe('same-origin');
      expect(verifyJar.store.get(_VERIFY_EMAIL_TOKEN_COOKIE)).toBe(token!);
      expect(verifyJar.setCalls[0]?.opts).toMatchObject({
        path: '/verify-email',
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        maxAge: 600,
      });

      const cleanLoadHeaders: Record<string, string> = {};
      const loaded = verifyLoad({
        locals: { roles: [] },
        url: new URL(`${TEST_ORIGIN}/verify-email`),
        cookies: verifyJar.cookies,
        setHeaders: (h) => Object.assign(cleanLoadHeaders, h),
      });
      expect(cleanLoadHeaders['Cache-Control']).toBe('no-store');
      expect(cleanLoadHeaders['Referrer-Policy']).toBe('same-origin');
      expect(loaded).toEqual({
        hasToken: true,
        token: '',
        alreadyVerified: false,
      });

      const [beforePost] = await db
        .select({ emailVerified: userTable.emailVerified })
        .from(userTable)
        .where(eq(userTable.id, signedUp.user.id));
      expect(beforePost?.emailVerified).toBe(false);

      const verifyAction = createVerifyEmailAction({
        rateLimitDb: db,
        verifyEmail: ({ token: submittedToken, headers }) =>
          testAuth.api.verifyEmail({
            query: { token: submittedToken },
            headers,
          }),
      });

      const badRes = await verifyAction({
        request: makeFormRequest([['token', 'forged.invalid.token']]),
      });
      expect('status' in badRes && badRes.status).toBe(400);

      const postHeaders: Record<string, string> = {};
      const okRes = await verifyAction({
        request: makeFormRequest([['token', '']]),
        cookies: verifyJar.cookies,
        setHeaders: (h) => Object.assign(postHeaders, h),
      });
      expect(postHeaders['Cache-Control']).toBe('no-store');
      expect(postHeaders['Referrer-Policy']).toBe('same-origin');
      expect(okRes).toEqual({ verified: true });
      expect(verifyJar.store.has(_VERIFY_EMAIL_TOKEN_COOKIE)).toBe(false);

      const [afterPost] = await db
        .select({ emailVerified: userTable.emailVerified })
        .from(userTable)
        .where(eq(userTable.id, signedUp.user.id));
      expect(afterPost?.emailVerified).toBe(true);
    } finally {
      client.close();
    }
  });

  it('enforces zero enumeration on /forgot-password and revokes all active sessions atomically on /reset-password', async () => {
    const { client, db, mockEmail, testAuth } = await setupEmailAuthEnv();
    try {
      const signedUp = await testAuth.api.signUpEmail({
        body: {
          name: 'Alex Rivera',
          email: 'alex@example.org',
          password: 'old-password-123',
        },
        headers: new Headers(),
      });
      mockEmail.clear();

      const signIn1 = await testAuth.api.signInEmail({
        body: { email: 'alex@example.org', password: 'old-password-123' },
        headers: new Headers(),
        asResponse: true,
      });
      const signIn2 = await testAuth.api.signInEmail({
        body: { email: 'alex@example.org', password: 'old-password-123' },
        headers: new Headers(),
        asResponse: true,
      });
      const cookie1 = signIn1.headers.get('set-cookie')!.split(';', 1)[0]!;
      const cookie2 = signIn2.headers.get('set-cookie')!.split(';', 1)[0]!;

      expect(
        await testAuth.api.getSession({ headers: new Headers({ cookie: cookie1 }) }),
      ).not.toBeNull();
      expect(
        await testAuth.api.getSession({ headers: new Headers({ cookie: cookie2 }) }),
      ).not.toBeNull();

      const forgotLoadHeaders: Record<string, string> = {};
      const forgotLoad = createForgotPasswordLoad();
      expect(forgotLoad({ setHeaders: (h) => Object.assign(forgotLoadHeaders, h) })).toEqual({});
      expect(forgotLoadHeaders['Cache-Control']).toBe('no-store');
      expect(forgotLoadHeaders['Referrer-Policy']).toBe('same-origin');

      const forgotAction = createForgotPasswordAction({
        rateLimitDb: db,
        requestPasswordReset: ({ email, headers }) =>
          testAuth.api.requestPasswordReset({ body: { email }, headers }),
      });

      const invalidEmailRes = await forgotAction({
        request: makeFormRequest([['email', 'not-an-email']]),
      });
      expect('status' in invalidEmailRes && invalidEmailRes.status).toBe(400);

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      let existingRes: unknown;
      let missingRes: unknown;
      let throwingRes: unknown;
      try {
        existingRes = await forgotAction({
          request: makeFormRequest([['email', 'alex@example.org']], {
            host: 'evil.attacker.com',
            'x-forwarded-host': 'evil.attacker.com',
          }),
        });
        missingRes = await forgotAction({
          request: makeFormRequest([['email', 'nobody-here@example.org']]),
        });

        const throwingForgot = createForgotPasswordAction({
          rateLimitDb: db,
          requestPasswordReset: async () => {
            throw new EmailDeliveryError('EMAIL_HTTP_ERROR', 'Plunk 500');
          },
        });
        throwingRes = await throwingForgot({
          request: makeFormRequest([['email', 'alex@example.org']]),
        });
      } finally {
        warnSpy.mockRestore();
      }

      const expectedGeneric = {
        submitted: true,
        message: _FORGOT_PASSWORD_GENERIC_MESSAGE,
      };
      expect(existingRes).toEqual(expectedGeneric);
      expect(missingRes).toEqual(expectedGeneric);
      expect(throwingRes).toEqual(expectedGeneric);

      expect(mockEmail.getMessages()).toHaveLength(1);
      const resetEmail = mockEmail.getMessages()[0]!;
      expect(resetEmail.to).toBe('alex@example.org');
      expect(resetEmail.html).not.toContain('evil.attacker.com');

      const resetLink = extractUrlFromText(resetEmail.text, '/reset-password');
      expect(resetLink.origin).toBe(TEST_ORIGIN);
      const resetToken = resetLink.searchParams.get('token')!;
      expect(resetToken.length).toBeGreaterThan(10);

      const resetJar = makeCookies();
      const resetLoadHeaders: Record<string, string> = {};
      const resetLoad = createResetPasswordLoad();
      const resetScrubRedirect = await catchRedirectOrError(() =>
        resetLoad({
          url: resetLink,
          cookies: resetJar.cookies,
          setHeaders: (h) => Object.assign(resetLoadHeaders, h),
        }),
      );
      expect(resetScrubRedirect.status).toBe(303);
      expect(resetScrubRedirect.location).toBe('/reset-password');
      expect(resetLoadHeaders['Cache-Control']).toBe('no-store');
      expect(resetLoadHeaders['Referrer-Policy']).toBe('same-origin');
      expect(resetJar.store.get(_RESET_PASSWORD_TOKEN_COOKIE)).toBe(resetToken);
      expect(resetJar.setCalls[0]?.opts).toMatchObject({
        path: '/reset-password',
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        maxAge: 600,
      });

      const resetPageData = resetLoad({
        url: new URL(`${TEST_ORIGIN}/reset-password`),
        cookies: resetJar.cookies,
        setHeaders: () => {},
      });
      expect(resetPageData).toEqual({ hasToken: true, token: '' });

      const badTokenJar = makeCookies();
      const badTokenScrub = await catchRedirectOrError(() =>
        resetLoad({
          url: new URL(`${TEST_ORIGIN}/reset-password?token=bad%0Atoken`),
          cookies: badTokenJar.cookies,
          setHeaders: () => {},
        }),
      );
      expect(badTokenScrub.status).toBe(303);
      expect(badTokenScrub.location).toBe('/reset-password');
      expect(badTokenJar.store.has(_RESET_PASSWORD_TOKEN_COOKIE)).toBe(false);
      expect(
        resetLoad({
          url: new URL(`${TEST_ORIGIN}/reset-password`),
          cookies: badTokenJar.cookies,
          setHeaders: () => {},
        }),
      ).toEqual({ hasToken: false, token: '' });

      const resetAction = createResetPasswordAction({
        rateLimitDb: db,
        resetPassword: ({ token, newPassword, headers }) =>
          testAuth.api.resetPassword({ body: { token, newPassword }, headers }),
      });

      const invalidPayloads: readonly [string, string][][] = [
        [
          ['token', ''],
          ['password', 'new-strong-pass-123'],
          ['confirmPassword', 'new-strong-pass-123'],
        ],
        [
          ['token', resetToken],
          ['password', 'short'],
          ['confirmPassword', 'short'],
        ],
        [
          ['token', resetToken],
          ['password', 'new-strong-pass-123'],
          ['confirmPassword', 'different-pass-123'],
        ],
        [
          ['token', resetToken],
          ['password', 'bad\0password'],
          ['confirmPassword', 'bad\0password'],
        ],
        [
          ['token', 'invalid-reset-token'],
          ['password', 'new-strong-pass-123'],
          ['confirmPassword', 'new-strong-pass-123'],
        ],
      ];

      for (const payload of invalidPayloads) {
        const res = await resetAction({ request: makeFormRequest(payload) });
        expect('status' in res && res.status).toBe(400);
      }

      const resetPostHeaders: Record<string, string> = {};
      const redirectResult = await catchRedirectOrError(() =>
        resetAction({
          request: makeFormRequest([
            ['token', ''],
            ['password', 'new-strong-pass-456'],
            ['confirmPassword', 'new-strong-pass-456'],
          ]),
          cookies: resetJar.cookies,
          setHeaders: (h) => Object.assign(resetPostHeaders, h),
        }),
      );
      expect(resetPostHeaders['Cache-Control']).toBe('no-store');
      expect(resetPostHeaders['Referrer-Policy']).toBe('same-origin');
      expect(redirectResult.status).toBe(303);
      expect(redirectResult.location).toBe('/login?passwordReset=1');
      expect(resetJar.store.has(_RESET_PASSWORD_TOKEN_COOKIE)).toBe(false);

      const remainingSessions = await db
        .select()
        .from(sessionTable)
        .where(eq(sessionTable.userId, signedUp.user.id));
      expect(remainingSessions).toHaveLength(0);
      expect(
        await testAuth.api.getSession({ headers: new Headers({ cookie: cookie1 }) }),
      ).toBeNull();
      expect(
        await testAuth.api.getSession({ headers: new Headers({ cookie: cookie2 }) }),
      ).toBeNull();

      const replayRes = await resetAction({
        request: makeFormRequest([
          ['token', resetToken],
          ['password', 'another-pass-789'],
          ['confirmPassword', 'another-pass-789'],
        ]),
      });
      expect('status' in replayRes && replayRes.status).toBe(400);

      await expect(
        testAuth.api.signInEmail({
          body: { email: 'alex@example.org', password: 'old-password-123' },
          headers: new Headers(),
        }),
      ).rejects.toThrow();

      const newSignIn = await testAuth.api.signInEmail({
        body: { email: 'alex@example.org', password: 'new-strong-pass-456' },
        headers: new Headers(),
      });
      expect(newSignIn.user.id).toBe(signedUp.user.id);
    } finally {
      client.close();
    }
  });
});

describe('/account verification resend and non-blocking account deletion email', () => {
  it('guards /account?/resendVerification, skips verified accounts, and returns sanitized 502 on outage', async () => {
    const { client, db, mockEmail, testAuth } = await setupEmailAuthEnv();
    try {
      const signedUp = await testAuth.api.signUpEmail({
        body: {
          name: 'Jordan Lee',
          email: 'jordan@example.org',
          password: 'strong-password-123',
        },
        headers: new Headers(),
      });
      mockEmail.clear();

      const signInRes = await testAuth.api.signInEmail({
        body: { email: 'jordan@example.org', password: 'strong-password-123' },
        headers: new Headers(),
        asResponse: true,
      });
      const cookieHeader = signInRes.headers.get('set-cookie')!.split(';', 1)[0]!;

      let resendNowMs = Date.parse('2026-12-14T13:00:00.000Z');
      const sendSpy = vi.fn(({ email, headers }: { email: string; headers: Headers }) =>
        testAuth.api.sendVerificationEmail({ body: { email }, headers }),
      );
      const resendAction = createAccountResendVerificationAction({
        rateLimitDb: db,
        now: () => new Date(resendNowMs),
        sendVerificationEmail: sendSpy,
      });

      const guestRedirect = await catchRedirectOrError(() =>
        resendAction({
          locals: { roles: [] },
          url: new URL(`${TEST_ORIGIN}/account`),
          request: new Request(`${TEST_ORIGIN}/account?/resendVerification`, { method: 'POST' }),
        }),
      );
      expect(guestRedirect.status).toBe(303);
      expect(guestRedirect.location).toBe('/login?redirectTo=%2Faccount');

      const alreadyVerifiedRes = await resendAction({
        locals: makeAuthLocals(
          signedUp.user.id,
          'Jordan Lee',
          'jordan@example.org',
          ['learner'],
          true,
        ),
        url: new URL(`${TEST_ORIGIN}/account`),
        request: new Request(`${TEST_ORIGIN}/account?/resendVerification`, {
          method: 'POST',
          headers: { cookie: cookieHeader },
        }),
      });
      expect(alreadyVerifiedRes).toEqual({
        verifyMessage: 'Your email address is already verified.',
      });
      expect(sendSpy).not.toHaveBeenCalled();

      const sentRes = await resendAction({
        locals: makeAuthLocals(
          signedUp.user.id,
          'Jordan Lee',
          'jordan@example.org',
          ['learner'],
          false,
        ),
        url: new URL(`${TEST_ORIGIN}/account`),
        request: new Request(`${TEST_ORIGIN}/account?/resendVerification`, {
          method: 'POST',
          headers: { cookie: cookieHeader },
        }),
      });
      expect(sentRes).toEqual({
        verifyMessage: 'Verification email sent. Check your inbox for the link.',
      });
      expect(mockEmail.getMessages()).toHaveLength(1);
      expect(mockEmail.getMessages()[0]!.to).toBe('jordan@example.org');

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        resendNowMs += 65_000;
        const outageAction = createAccountResendVerificationAction({
          rateLimitDb: db,
          now: () => new Date(resendNowMs),
          sendVerificationEmail: async () => {
            throw new EmailDeliveryError('EMAIL_HTTP_ERROR', 'Internal secret outage');
          },
        });
        const outageRes = await outageAction({
          locals: makeAuthLocals(
            signedUp.user.id,
            'Jordan Lee',
            'jordan@example.org',
            ['learner'],
            false,
          ),
          url: new URL(`${TEST_ORIGIN}/account`),
          request: new Request(`${TEST_ORIGIN}/account?/resendVerification`, { method: 'POST' }),
        });
        expect('status' in outageRes && outageRes.status).toBe(502);
        if ('data' in outageRes) {
          expect(outageRes.data.verifyError).toBe(
            'We could not send a verification email right now. Please try again later.',
          );
          expect(outageRes.data.verifyError).not.toContain('secret');
        }
        expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('secret');
      } finally {
        warnSpy.mockRestore();
      }
    } finally {
      client.close();
    }
  });

  it('sends account deletion confirmation email without blocking erasure when Plunk fails', async () => {
    const { client, db, tenantRouter, mockEmail } = await setupEmailAuthEnv();
    try {
      const uid1 = createEntityId('user');
      const uid2 = createEntityId('user');
      const pw = 'delete-me-password-123';
      const hash = await hashPassword(pw);

      await db.insert(userTable).values([
        { id: uid1, name: 'Casey One', email: 'casey1@example.org' },
        { id: uid2, name: 'Casey Two', email: 'casey2@example.org' },
      ]);
      await db.insert(account).values([
        {
          id: createEntityId('account'),
          userId: uid1,
          accountId: uid1,
          providerId: 'credential',
          password: hash,
        },
        {
          id: createEntityId('account'),
          userId: uid2,
          accountId: uid2,
          providerId: 'credential',
          password: hash,
        },
      ]);
      for (const uid of [uid1, uid2]) {
        await grantRole(db, {
          targetUserId: uid,
          role: 'learner',
          actorUserId: null,
          actorLabel: 'Account signup',
        });
        await tenantRouter.provisionTenantForUser(uid);
      }

      const deleteWithMockEmail = createAccountDeleteAction({
        controlDb: db,
        tenantRouter,
        signOut: async () => undefined,
        sendAccountDeletedEmail: async ({ email, displayName }) => {
          const tpl = renderAccountDeletedTemplate({ displayName });
          await mockEmail.send({
            to: email,
            subject: tpl.subject,
            html: tpl.html,
            text: tpl.text,
          });
        },
      });

      const okThrown = await catchRedirectOrError(() =>
        deleteWithMockEmail({
          locals: makeAuthLocals(uid1, 'Casey One', 'casey1@example.org', ['learner']),
          url: new URL(`${TEST_ORIGIN}/account`),
          request: makeFormRequest([['password', pw]]),
          cookies: makeCookies().cookies,
        }),
      );
      expect(okThrown.status).toBe(303);
      expect(okThrown.location).toBe('/?accountDeleted=1');
      expect(await db.select().from(userTable).where(eq(userTable.id, uid1))).toHaveLength(0);
      expect(mockEmail.getMessages()).toHaveLength(1);
      expect(mockEmail.getMessages()[0]!.to).toBe('casey1@example.org');
      expect(mockEmail.getMessages()[0]!.html).toContain(CANONICAL_POSTAL_FOOTER);

      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      try {
        const deleteWithOutage = createAccountDeleteAction({
          controlDb: db,
          tenantRouter,
          signOut: async () => undefined,
          sendAccountDeletedEmail: async () => {
            throw new EmailDeliveryError('EMAIL_NETWORK_ERROR', 'Plunk unreachable for casey2');
          },
        });
        const { cookies, store } = makeCookies();
        store.set('better-auth.session_token', 'tok_casey2');

        const outageThrown = await catchRedirectOrError(() =>
          deleteWithOutage({
            locals: makeAuthLocals(uid2, 'Casey Two', 'casey2@example.org', ['learner']),
            url: new URL(`${TEST_ORIGIN}/account`),
            request: makeFormRequest([['password', pw]]),
            cookies,
          }),
        );
        expect(outageThrown.status).toBe(303);
        expect(outageThrown.location).toBe('/?accountDeleted=1');
        expect(store.has('better-auth.session_token')).toBe(false);
        expect(await db.select().from(userTable).where(eq(userTable.id, uid2))).toHaveLength(0);
        expect(warnSpy).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('casey2');
      } finally {
        warnSpy.mockRestore();
      }
    } finally {
      client.close();
    }
  });
});

describe('email and recovery abuse rate-limiting contracts', () => {
  it('throttles spam-clicking /account?/resendVerification with 1/60s burst and 3/15m window without burning window budget on rapid clicks', async () => {
    const { client, db } = await setupEmailAuthEnv();
    try {
      const uid = createEntityId('user');
      let nowMs = Date.parse('2026-12-14T14:00:00.000Z');
      const sendSpy = vi.fn(async () => ({ ok: true }));

      const resendAction = createAccountResendVerificationAction({
        rateLimitDb: db,
        now: () => new Date(nowMs),
        sendVerificationEmail: sendSpy,
      });

      const locals = makeAuthLocals(uid, 'Jordan Lee', 'jordan@example.org', ['learner'], false);
      const runResend = () => {
        const headers: Record<string, string> = {};
        return resendAction({
          locals,
          url: new URL(`${TEST_ORIGIN}/account`),
          request: new Request(`${TEST_ORIGIN}/account?/resendVerification`, { method: 'POST' }),
          setHeaders: (h) => Object.assign(headers, h),
        }).then((result) => ({ result, headers }));
      };

      const first = await runResend();
      expect(first.result).toEqual({
        verifyMessage: 'Verification email sent. Check your inbox for the link.',
      });
      expect(sendSpy).toHaveBeenCalledTimes(1);

      nowMs += 5_000;
      const burstDenied = await runResend();
      expect('status' in burstDenied.result && burstDenied.result.status).toBe(429);
      expect(Number(burstDenied.headers['Retry-After'])).toBeGreaterThanOrEqual(50);
      expect(sendSpy).toHaveBeenCalledTimes(1);

      nowMs += 60_000;
      const second = await runResend();
      expect(second.result).toEqual({
        verifyMessage: 'Verification email sent. Check your inbox for the link.',
      });
      expect(sendSpy).toHaveBeenCalledTimes(2);

      nowMs += 65_000;
      const third = await runResend();
      expect(third.result).toEqual({
        verifyMessage: 'Verification email sent. Check your inbox for the link.',
      });
      expect(sendSpy).toHaveBeenCalledTimes(3);

      nowMs += 65_000;
      const windowDenied = await runResend();
      expect('status' in windowDenied.result && windowDenied.result.status).toBe(429);
      expect(Number(windowDenied.headers['Retry-After'])).toBeGreaterThan(600);
      expect(sendSpy).toHaveBeenCalledTimes(3);
    } finally {
      client.close();
    }
  });

  it('silently suppresses per-email spam on /forgot-password while returning 429 with sensitive headers on IP limit', async () => {
    const { client, db } = await setupEmailAuthEnv();
    try {
      let nowMs = Date.parse('2026-12-14T15:00:00.000Z');
      const resetSpy = vi.fn(async () => ({ ok: true }));
      const forgotAction = createForgotPasswordAction({
        rateLimitDb: db,
        now: () => new Date(nowMs),
        requestPasswordReset: resetSpy,
      });

      const expectedNeutral = {
        submitted: true,
        message: _FORGOT_PASSWORD_GENERIC_MESSAGE,
      };

      const submit = async (email: string, cfIp: string, spoofedXff: string) => {
        const headers: Record<string, string> = {};
        const result = await forgotAction({
          request: makeFormRequest([['email', email]], {
            'cf-connecting-ip': cfIp,
            'x-forwarded-for': spoofedXff,
          }),
          setHeaders: (h) => Object.assign(headers, h),
        });
        return { result, headers };
      };

      const first = await submit('victim@example.org', '203.0.113.70', '198.51.100.1');
      expect(first.result).toEqual(expectedNeutral);
      expect(resetSpy).toHaveBeenCalledTimes(1);

      nowMs += 10_000;
      const burstSuppressed = await submit('VICTIM@EXAMPLE.ORG', '203.0.113.70', '198.51.100.2');
      expect(burstSuppressed.result).toEqual(expectedNeutral);
      expect(burstSuppressed.headers['Retry-After']).toBeUndefined();
      expect(resetSpy).toHaveBeenCalledTimes(1);

      nowMs += 60_000;
      const second = await submit('victim@example.org', '203.0.113.70', '198.51.100.3');
      expect(second.result).toEqual(expectedNeutral);
      expect(resetSpy).toHaveBeenCalledTimes(2);

      nowMs += 65_000;
      const third = await submit('victim@example.org', '203.0.113.70', '198.51.100.4');
      expect(third.result).toEqual(expectedNeutral);
      expect(resetSpy).toHaveBeenCalledTimes(3);

      nowMs += 65_000;
      const windowSuppressed = await submit('victim@example.org', '203.0.113.70', '198.51.100.5');
      expect(windowSuppressed.result).toEqual(expectedNeutral);
      expect(windowSuppressed.headers['Retry-After']).toBeUndefined();
      expect(resetSpy).toHaveBeenCalledTimes(3);

      nowMs += 65_000;
      const ipBlocked = await submit('other@example.org', '203.0.113.70', '198.51.100.6');
      expect('status' in ipBlocked.result && ipBlocked.result.status).toBe(429);
      if ('data' in ipBlocked.result) {
        expect(
          'formError' in ipBlocked.result.data ? ipBlocked.result.data.formError : '',
        ).toContain('Too many requests');
        expect(ipBlocked.result.data.email).toBe('other@example.org');
      }
      expect(Number(ipBlocked.headers['Retry-After'])).toBeGreaterThan(0);
      expect(ipBlocked.headers['Cache-Control']).toBe('no-store');
      expect(ipBlocked.headers['Referrer-Policy']).toBe('same-origin');
      expect(resetSpy).toHaveBeenCalledTimes(3);
    } finally {
      client.close();
    }
  });

  it('enforces 10/15m IP rate limits on /reset-password and /verify-email before invoking Better Auth', async () => {
    const { client, db } = await setupEmailAuthEnv();
    try {
      const now = new Date('2026-12-14T16:00:00.000Z');
      const resetSpy = vi.fn(async () => {
        throw new Error('Invalid token');
      });
      const verifySpy = vi.fn(async () => {
        throw new Error('Invalid token');
      });

      const resetAction = createResetPasswordAction({
        rateLimitDb: db,
        now: () => now,
        resetPassword: resetSpy,
      });
      const verifyAction = createVerifyEmailAction({
        rateLimitDb: db,
        now: () => now,
        verifyEmail: verifySpy,
      });

      for (let i = 0; i < 10; i += 1) {
        const res = await resetAction({
          request: makeFormRequest(
            [
              ['token', `bad-token-${i}`],
              ['password', 'strong-pass-123'],
              ['confirmPassword', 'strong-pass-123'],
            ],
            {
              'cf-connecting-ip': '203.0.113.88',
              'x-forwarded-for': `198.51.100.${i + 1}`,
            },
          ),
        });
        expect('status' in res && res.status).toBe(400);
      }
      expect(resetSpy).toHaveBeenCalledTimes(10);

      const resetHeaders: Record<string, string> = {};
      const resetBlocked = await resetAction({
        request: makeFormRequest(
          [
            ['token', 'valid-looking-token'],
            ['password', 'strong-pass-123'],
            ['confirmPassword', 'strong-pass-123'],
          ],
          {
            'cf-connecting-ip': '203.0.113.88',
            'x-forwarded-for': '198.51.100.250',
          },
        ),
        setHeaders: (h) => Object.assign(resetHeaders, h),
      });
      expect('status' in resetBlocked && resetBlocked.status).toBe(429);
      expect(Number(resetHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(resetHeaders['Cache-Control']).toBe('no-store');
      expect(resetHeaders['Referrer-Policy']).toBe('same-origin');
      expect(resetSpy).toHaveBeenCalledTimes(10);

      for (let i = 0; i < 10; i += 1) {
        const res = await verifyAction({
          request: makeFormRequest([['token', `bad-verify-${i}`]], {
            'cf-connecting-ip': '203.0.113.89',
            'x-forwarded-for': `198.51.100.${i + 1}`,
          }),
        });
        expect('status' in res && res.status).toBe(400);
      }
      expect(verifySpy).toHaveBeenCalledTimes(10);

      const verifyHeaders: Record<string, string> = {};
      const verifyBlocked = await verifyAction({
        request: makeFormRequest([['token', 'another-token']], {
          'cf-connecting-ip': '203.0.113.89',
          'x-forwarded-for': '198.51.100.251',
        }),
        setHeaders: (h) => Object.assign(verifyHeaders, h),
      });
      expect('status' in verifyBlocked && verifyBlocked.status).toBe(429);
      expect(Number(verifyHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(verifyHeaders['Cache-Control']).toBe('no-store');
      expect(verifyHeaders['Referrer-Policy']).toBe('same-origin');
      expect(verifySpy).toHaveBeenCalledTimes(10);
    } finally {
      client.close();
    }
  });

  it('returns truthful 503 with Retry-After on degraded rate-limit DB for /forgot-password (IP and email checks), /reset-password, /verify-email, and /account?/resendVerification', async () => {
    const { client, db } = await setupEmailAuthEnv();
    const emptyRateLimitClient = createClient({ url: ':memory:' });
    const missingTableRateLimitDb: ControlDb = createControlDb(emptyRateLimitClient);
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    try {
      const resetRequestSpy = vi.fn(async () => ({ ok: true }));
      const ipDegradedForgot = createForgotPasswordAction({
        rateLimitDb: missingTableRateLimitDb,
        requestPasswordReset: resetRequestSpy,
      });

      const ipOutageHeaders: Record<string, string> = {};
      const ipOutageRes = await ipDegradedForgot({
        request: makeFormRequest([['email', 'learner@example.org']], {
          'cf-connecting-ip': '203.0.113.90',
        }),
        setHeaders: (h) => Object.assign(ipOutageHeaders, h),
      });
      expect('status' in ipOutageRes && ipOutageRes.status).toBe(503);
      if ('data' in ipOutageRes && 'formError' in ipOutageRes.data) {
        expect(ipOutageRes.data.formError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
        expect(ipOutageRes.data.email).toBe('learner@example.org');
      }
      expect(Number(ipOutageHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(ipOutageHeaders['Cache-Control']).toBe('no-store');
      expect(ipOutageHeaders['Referrer-Policy']).toBe('same-origin');
      expect(resetRequestSpy).not.toHaveBeenCalled();

      let insertCount = 0;
      const emailCheckFailingDb = new Proxy(db, {
        get(target, prop, receiver) {
          if (prop === 'insert') {
            return (...args: Parameters<ControlDb['insert']>) => {
              insertCount += 1;
              if (insertCount >= 2) {
                throw new Error('Transient SQLITE_BUSY during email bucket upsert');
              }
              return target.insert(...args);
            };
          }
          return Reflect.get(target, prop, receiver);
        },
      }) as ControlDb;

      const emailDegradedForgot = createForgotPasswordAction({
        rateLimitDb: emailCheckFailingDb,
        requestPasswordReset: resetRequestSpy,
      });
      const emailOutageHeaders: Record<string, string> = {};
      const emailOutageRes = await emailDegradedForgot({
        request: makeFormRequest([['email', 'learner@example.org']], {
          'cf-connecting-ip': '203.0.113.91',
        }),
        setHeaders: (h) => Object.assign(emailOutageHeaders, h),
      });
      expect('status' in emailOutageRes && emailOutageRes.status).toBe(503);
      if ('data' in emailOutageRes && 'formError' in emailOutageRes.data) {
        expect(emailOutageRes.data.formError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
        expect(emailOutageRes.data.email).toBe('learner@example.org');
      }
      expect(Number(emailOutageHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(emailOutageHeaders['Cache-Control']).toBe('no-store');
      expect(emailOutageHeaders['Referrer-Policy']).toBe('same-origin');
      expect(resetRequestSpy).not.toHaveBeenCalled();

      const resetSpy = vi.fn(async () => ({ ok: true }));
      const resetDegraded = createResetPasswordAction({
        rateLimitDb: missingTableRateLimitDb,
        resetPassword: resetSpy,
      });
      const resetHeaders: Record<string, string> = {};
      const resetRes = await resetDegraded({
        request: makeFormRequest([
          ['token', 'some-token'],
          ['password', 'strong-pass-123'],
          ['confirmPassword', 'strong-pass-123'],
        ]),
        setHeaders: (h) => Object.assign(resetHeaders, h),
      });
      expect('status' in resetRes && resetRes.status).toBe(503);
      if ('data' in resetRes) {
        expect(resetRes.data.formError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      }
      expect(Number(resetHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(resetSpy).not.toHaveBeenCalled();

      const verifySpy = vi.fn(async () => ({ ok: true }));
      const verifyDegraded = createVerifyEmailAction({
        rateLimitDb: missingTableRateLimitDb,
        verifyEmail: verifySpy,
      });
      const verifyHeaders: Record<string, string> = {};
      const verifyRes = await verifyDegraded({
        request: makeFormRequest([['token', 'some-verify-token']]),
        setHeaders: (h) => Object.assign(verifyHeaders, h),
      });
      expect('status' in verifyRes && verifyRes.status).toBe(503);
      if ('data' in verifyRes) {
        expect(verifyRes.data.verifyError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      }
      expect(Number(verifyHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(verifySpy).not.toHaveBeenCalled();

      const resendSpy = vi.fn(async () => ({ ok: true }));
      const resendDegraded = createAccountResendVerificationAction({
        rateLimitDb: missingTableRateLimitDb,
        sendVerificationEmail: resendSpy,
      });
      const resendHeaders: Record<string, string> = {};
      const resendRes = await resendDegraded({
        locals: makeAuthLocals(
          createEntityId('user'),
          'Jordan Degraded',
          'jordan-degraded@example.org',
          ['learner'],
          false,
        ),
        url: new URL(`${TEST_ORIGIN}/account`),
        request: new Request(`${TEST_ORIGIN}/account?/resendVerification`, { method: 'POST' }),
        setHeaders: (h) => Object.assign(resendHeaders, h),
      });
      expect('status' in resendRes && resendRes.status).toBe(503);
      if ('data' in resendRes) {
        expect(resendRes.data.verifyError).toBe(RATE_LIMIT_UNAVAILABLE_MESSAGE);
      }
      expect(Number(resendHeaders['Retry-After'])).toBeGreaterThan(0);
      expect(resendSpy).not.toHaveBeenCalled();
    } finally {
      warnSpy.mockRestore();
      emptyRateLimitClient.close();
      client.close();
    }
  });
});
