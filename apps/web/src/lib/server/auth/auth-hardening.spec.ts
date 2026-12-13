import { createClient } from '@libsql/client/node';
import { betterAuth } from 'better-auth/minimal';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { eq } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import {
  DISABLED_AUTH_API_PATHS,
  generateBetterAuthId,
  logSanitizedBetterAuthEvent,
  stripSessionClientMetadata,
} from '#lib/server/auth/index.ts';
import { createControlDb } from '#lib/server/db/control/client.ts';
import { ensureControlSchema } from '#lib/server/db/control/ddl.ts';
import { session as sessionTable } from '#lib/server/db/control/schema.ts';
import { _createLayoutLoad } from '../../../routes/+layout.server.ts';

async function createHardenedTestAuth() {
  const client = createClient({ url: ':memory:' });
  await client.execute('PRAGMA foreign_keys = ON');
  await ensureControlSchema(client);
  const db = createControlDb(client);

  const testAuth = betterAuth({
    baseURL: 'https://studytree.org',
    secret: 'vitest-hardening-secret-32-chars-minimum',
    database: drizzleAdapter(db, { provider: 'sqlite' }),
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
  });

  return { client, db, testAuth };
}

describe('Better Auth runtime hardening, IP/UA stripping, and sanitized logging', () => {
  it('blocks every path in DISABLED_AUTH_API_PATHS over HTTP while keeping in-process auth.api.* functional', async () => {
    const { client, db, testAuth } = await createHardenedTestAuth();
    try {
      const getPaths = new Set([
        '/get-session',
        '/list-sessions',
        '/list-accounts',
        '/account-info',
        '/ok',
        '/error',
        '/verify-email',
        '/delete-user/callback',
      ]);

      for (const path of DISABLED_AUTH_API_PATHS) {
        const method = getPaths.has(path) ? 'GET' : 'POST';
        const req = new Request(`https://studytree.org/api/auth${path}`, {
          method,
          headers: method === 'POST' ? { 'content-type': 'application/json' } : undefined,
          body: method === 'POST' ? '{}' : undefined,
        });
        const res = await testAuth.handler(req);
        expect(res.status, `${method} /api/auth${path}`).toBe(404);
      }

      const hostileHeaders = new Headers({
        'x-forwarded-for': '203.0.113.42, 198.51.100.1',
        'cf-connecting-ip': '198.51.100.7',
        'user-agent': 'Mozilla/5.0 (Linux; KidDevice/1.0)',
      });

      const signedUp = await testAuth.api.signUpEmail({
        body: {
          name: 'Maya Chen',
          email: 'maya@studytree.example',
          password: 'strong-password-123',
        },
        headers: hostileHeaders,
      });
      expect(signedUp.user.id).toMatch(/^usr_/);

      const signInResponse = await testAuth.api.signInEmail({
        body: {
          email: 'maya@studytree.example',
          password: 'strong-password-123',
        },
        headers: hostileHeaders,
        asResponse: true,
      });
      expect(signInResponse.status).toBe(200);

      const setCookie = signInResponse.headers.get('set-cookie');
      expect(setCookie).toBeTruthy();
      const cookiePair = setCookie!.split(';', 1)[0];

      const sessionRowsAfterCreate = await db
        .select()
        .from(sessionTable)
        .where(eq(sessionTable.userId, signedUp.user.id));
      expect(sessionRowsAfterCreate.length).toBeGreaterThanOrEqual(2);
      for (const row of sessionRowsAfterCreate) {
        expect(row.ipAddress).toBeNull();
        expect(row.userAgent).toBeNull();
      }

      const authContext = await testAuth.$context;
      const latestSession = sessionRowsAfterCreate[sessionRowsAfterCreate.length - 1]!;
      const updated = await authContext.internalAdapter.updateSession(latestSession.token, {
        expiresAt: new Date(Date.now() + 3_600_000),
        ipAddress: '203.0.113.99',
        userAgent: 'SpoofedAgent/2.0',
      });
      expect(updated?.ipAddress).toBeNull();
      expect(updated?.userAgent).toBeNull();

      const [refreshedRow] = await db
        .select()
        .from(sessionTable)
        .where(eq(sessionTable.token, latestSession.token));
      expect(refreshedRow?.ipAddress).toBeNull();
      expect(refreshedRow?.userAgent).toBeNull();

      const sessionHeaders = new Headers({
        cookie: cookiePair,
        'x-forwarded-for': '203.0.113.42',
        'user-agent': 'Mozilla/5.0 (Linux; KidDevice/1.0)',
      });
      const fetchedSession = await testAuth.api.getSession({ headers: sessionHeaders });
      expect(fetchedSession?.user.id).toBe(signedUp.user.id);
      expect(fetchedSession?.session.ipAddress).toBeNull();
      expect(fetchedSession?.session.userAgent).toBeNull();

      await testAuth.api.signOut({ headers: sessionHeaders });
      const afterSignOut = await testAuth.api.getSession({ headers: sessionHeaders });
      expect(afterSignOut).toBeNull();
    } finally {
      client.close();
    }
  });

  it('stripSessionClientMetadata nulls ipAddress and userAgent on both full and partial payloads', async () => {
    const createResult = await stripSessionClientMetadata({
      userId: 'usr_test',
      ipAddress: '203.0.113.42',
      userAgent: 'Chrome/130',
    });
    expect(createResult.data).toEqual({
      userId: 'usr_test',
      ipAddress: null,
      userAgent: null,
    });

    const updateResult = await stripSessionClientMetadata({
      expiresAt: new Date(0),
    });
    expect(updateResult.data.ipAddress).toBeNull();
    expect(updateResult.data.userAgent).toBeNull();
  });

  it('logSanitizedBetterAuthEvent drops raw messages and scrubs PII from error arguments', () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      const err = new Error('UNIQUE failed on user.email=kid@example.com') as Error & {
        code?: string;
      };
      err.code = 'SQLITE_CONSTRAINT_UNIQUE';

      logSanitizedBetterAuthEvent('error', 'Failed signup for kid@example.com', err, {
        email: 'kid@example.com',
      });
      logSanitizedBetterAuthEvent('warn', 'Warning for parent@example.com', 'raw-token-string');

      expect(errorSpy).toHaveBeenCalledTimes(1);
      expect(errorSpy.mock.calls[0]?.[1]).toEqual({
        level: 'error',
        name: 'Error',
        code: 'SQLITE_CONSTRAINT_UNIQUE',
      });
      expect(JSON.stringify(errorSpy.mock.calls)).not.toContain('kid@example.com');

      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(warnSpy.mock.calls[0]?.[1]).toEqual({
        level: 'warn',
        name: 'AuthEvent',
      });
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('parent@example.com');
      expect(JSON.stringify(warnSpy.mock.calls)).not.toContain('raw-token-string');
    } finally {
      errorSpy.mockRestore();
      warnSpy.mockRestore();
    }
  });

  it('root layout load never leaks ageBand to client layout data and fails closed on missing profile', async () => {
    const layoutLoad = _createLayoutLoad({
      resolveAgeBand: async () => null,
    });
    const cookies = {
      get: () => undefined,
    };

    const result = await layoutLoad({
      locals: {
        user: {
          id: 'usr_pending',
          name: 'Casey',
          email: 'casey@studytree.example',
          emailVerified: false,
          createdAt: new Date(),
          updatedAt: new Date(),
          image: null,
        },
        roles: ['learner'],
      },
      cookies,
    });

    expect(result.analyticsAllowedByAccount).toBe(false);
    expect('ageBand' in result).toBe(false);
  });
});
