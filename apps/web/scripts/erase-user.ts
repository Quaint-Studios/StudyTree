import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client/node';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/libsql';
import { eraseUserAccount } from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import * as controlSchema from '#lib/server/db/control/schema.ts';
import type { TenantDbRouter } from '#lib/server/db/tenant/router.ts';
import { sanitizeErrorForLog } from '#lib/server/logging/sanitize.ts';
import {
  createLocalTenantDropHandler,
  createTenantDropRouter,
  createTursoTenantDropHandler,
} from '#lib/server/retention/tenant-drop.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MAX_USER_ID_LENGTH = 64;

export type EraseUserTarget =
  | { readonly kind: 'email'; readonly email: string }
  | { readonly kind: 'userId'; readonly userId: string };

export type ParseEraseUserArgsResult =
  | {
      readonly ok: true;
      readonly target: EraseUserTarget;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export interface RunEraseUserOptions {
  readonly db: ControlDb;
  readonly tenantRouter: Pick<TenantDbRouter, 'dropTenantForUser'>;
  readonly target: EraseUserTarget;
}

export type RunEraseUserResult =
  | {
      readonly ok: true;
      readonly exitCode: 0;
      readonly userId: string;
      readonly tenantDropped: boolean;
      readonly message: string;
    }
  | {
      readonly ok: false;
      readonly exitCode: 1;
      readonly code: 'USER_NOT_FOUND' | 'LAST_ADMIN_PROTECTED';
      readonly message: string;
    };

function normalizeDatabaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed || 'file:local.db';
}

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function parseEraseUserArgs(argv: readonly string[]): ParseEraseUserArgsResult {
  let emailArg: string | undefined;
  let userIdArg: string | undefined;
  let confirmed = false;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--') {
      continue;
    }
    if (token === '--confirm') {
      confirmed = true;
      continue;
    }
    if (token === '--email') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        return { ok: false, error: 'Missing value for --email.' };
      }
      emailArg = next;
      i += 1;
      continue;
    }
    if (token.startsWith('--email=')) {
      emailArg = token.slice('--email='.length);
      continue;
    }
    if (token === '--user-id') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        return { ok: false, error: 'Missing value for --user-id.' };
      }
      userIdArg = next;
      i += 1;
      continue;
    }
    if (token.startsWith('--user-id=')) {
      userIdArg = token.slice('--user-id='.length);
      continue;
    }
    return {
      ok: false,
      error: 'Unknown argument. Use --email <address> or --user-id <id> with --confirm.',
    };
  }

  if (emailArg !== undefined && userIdArg !== undefined) {
    return {
      ok: false,
      error: 'Specify either --email or --user-id, not both.',
    };
  }

  if (emailArg === undefined && userIdArg === undefined) {
    return {
      ok: false,
      error: 'A target is required via --email <address> or --user-id <id> along with --confirm.',
    };
  }

  if (!confirmed) {
    return {
      ok: false,
      error: 'Account erasure is irreversible. Pass --confirm to proceed.',
    };
  }

  if (emailArg !== undefined) {
    const normalizedEmail = emailArg.trim().toLowerCase();
    if (
      hasControlChars(emailArg) ||
      normalizedEmail.length === 0 ||
      normalizedEmail.length > MAX_EMAIL_LENGTH ||
      !EMAIL_PATTERN.test(normalizedEmail)
    ) {
      return {
        ok: false,
        error: 'A valid email address is required for --email.',
      };
    }
    return {
      ok: true,
      target: { kind: 'email', email: normalizedEmail },
    };
  }

  const trimmedId = (userIdArg ?? '').trim();
  if (
    hasControlChars(userIdArg ?? '') ||
    trimmedId.length === 0 ||
    trimmedId.length > MAX_USER_ID_LENGTH
  ) {
    return {
      ok: false,
      error: 'A valid user identifier is required for --user-id.',
    };
  }

  return {
    ok: true,
    target: { kind: 'userId', userId: trimmedId },
  };
}

export async function runEraseUser(options: RunEraseUserOptions): Promise<RunEraseUserResult> {
  let targetUserId: string;

  if (options.target.kind === 'email') {
    const normalizedEmail = options.target.email.trim().toLowerCase();
    const [found] = await options.db
      .select({ id: controlSchema.user.id })
      .from(controlSchema.user)
      .where(sql`lower(trim(${controlSchema.user.email})) = ${normalizedEmail}`)
      .limit(1);

    if (!found) {
      return {
        ok: false,
        exitCode: 1,
        code: 'USER_NOT_FOUND',
        message: 'No matching account found.',
      };
    }
    targetUserId = found.id;
  } else {
    targetUserId = options.target.userId;
  }

  const result = await eraseUserAccount(options.db, options.tenantRouter, targetUserId);
  if (!result.ok) {
    return {
      ok: false,
      exitCode: 1,
      code: result.code,
      message: result.message,
    };
  }

  return {
    ok: true,
    exitCode: 0,
    userId: result.userId,
    tenantDropped: result.tenantDropped,
    message: `Erased account ${result.userId} (tenantDropped=${result.tenantDropped}).`,
  };
}

function buildCliTenantDropRouter(
  db: ControlDb,
  env: Readonly<Record<string, string | undefined>>,
): Pick<TenantDbRouter, 'dropTenantForUser'> {
  if (env.TENANT_DB_DRIVER === 'turso') {
    return createTenantDropRouter(
      db,
      createTursoTenantDropHandler({
        org: env.TURSO_ORG ?? '',
        apiToken: env.TURSO_API_TOKEN ?? '',
      }),
    );
  }
  return createTenantDropRouter(db, createLocalTenantDropHandler());
}

function isDirectExecution(): boolean {
  if (process.env.VITEST) {
    return false;
  }
  const entry = process.argv[1];
  if (!entry) {
    return false;
  }
  try {
    return import.meta.url === pathToFileURL(resolve(entry)).href;
  } catch {
    return false;
  }
}

async function main(): Promise<void> {
  if (typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile();
    } catch {
      // Local .env file is optional when environment variables are supplied directly.
    }
  }

  const parsed = parseEraseUserArgs(process.argv.slice(2));
  if (!parsed.ok) {
    console.error(parsed.error);
    process.exitCode = 1;
    return;
  }

  const client = createClient({
    url: normalizeDatabaseUrl(process.env.DATABASE_URL),
    authToken: process.env.DATABASE_AUTH_TOKEN || undefined,
  });

  try {
    const db = drizzle(client, { schema: controlSchema });
    const tenantRouter = buildCliTenantDropRouter(db, process.env);
    const result = await runEraseUser({
      db,
      tenantRouter,
      target: parsed.target,
    });
    if (result.ok) {
      console.log(result.message);
    } else {
      console.error(result.message);
    }
    process.exitCode = result.exitCode;
  } catch (err) {
    console.error('Account erasure failed.', sanitizeErrorForLog(err));
    process.exitCode = 1;
  } finally {
    client.close();
  }
}

if (isDirectExecution()) {
  void main();
}
