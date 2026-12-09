import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client/node';
import { drizzle } from 'drizzle-orm/libsql';
import type { Role } from '#lib/domain/auth/index.ts';
import { promoteUserToAdminByEmail } from '#lib/server/auth/roles.ts';
import type { ControlDb } from '#lib/server/db/control/client.ts';
import * as controlSchema from '#lib/server/db/control/schema.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const DEFAULT_REASON = 'Local CLI admin bootstrap';

export type ParseBootstrapArgsResult =
  | {
      readonly ok: true;
      readonly email: string;
      readonly reason: string;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export interface RunBootstrapAdminOptions {
  readonly db: ControlDb;
  readonly email: string;
  readonly reason?: string;
}

export type RunBootstrapAdminResult =
  | {
      readonly ok: true;
      readonly exitCode: 0;
      readonly userId: string;
      readonly email: string;
      readonly grantedRoles: readonly Role[];
      readonly roles: readonly Role[];
      readonly message: string;
    }
  | {
      readonly ok: false;
      readonly exitCode: 1;
      readonly code: 'INVALID_EMAIL' | 'USER_NOT_FOUND';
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

export function parseBootstrapArgs(
  argv: readonly string[],
  env: Readonly<Record<string, string | undefined>> = process.env,
): ParseBootstrapArgsResult {
  let emailArg: string | undefined;
  let reasonArg: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--') {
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
    if (token === '--reason') {
      const next = argv[i + 1];
      if (!next || next.startsWith('--')) {
        return { ok: false, error: 'Missing value for --reason.' };
      }
      reasonArg = next;
      i += 1;
      continue;
    }
    if (token.startsWith('--reason=')) {
      reasonArg = token.slice('--reason='.length);
      continue;
    }
    return {
      ok: false,
      error: `Unknown argument "${token}". Use --email <address>.`,
    };
  }

  const rawEmail = emailArg ?? env.ADMIN_BOOTSTRAP_EMAIL ?? '';
  const normalizedEmail = rawEmail.trim().toLowerCase();

  if (
    hasControlChars(rawEmail) ||
    normalizedEmail.length === 0 ||
    normalizedEmail.length > MAX_EMAIL_LENGTH ||
    !EMAIL_PATTERN.test(normalizedEmail)
  ) {
    return {
      ok: false,
      error: 'A valid email address is required via --email <address> or ADMIN_BOOTSTRAP_EMAIL.',
    };
  }

  const reason = (reasonArg ?? DEFAULT_REASON).trim() || DEFAULT_REASON;
  return {
    ok: true,
    email: normalizedEmail,
    reason,
  };
}

export async function runBootstrapAdmin(
  options: RunBootstrapAdminOptions,
): Promise<RunBootstrapAdminResult> {
  const result = await promoteUserToAdminByEmail(options.db, options.email, {
    reason: options.reason,
  });

  if (!result.ok) {
    return {
      ok: false,
      exitCode: 1,
      code: result.code,
      message: result.message,
    };
  }

  const grantedList = result.grantedRoles.join(', ');
  const summary =
    result.grantedRoles.length > 0
      ? `Promoted ${result.email} (${result.userId}); granted roles: ${grantedList}.`
      : `User ${result.email} (${result.userId}) already holds learner and admin roles.`;

  return {
    ok: true,
    exitCode: 0,
    userId: result.userId,
    email: result.email,
    grantedRoles: result.grantedRoles,
    roles: result.roles,
    message: summary,
  };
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

  const parsed = parseBootstrapArgs(process.argv.slice(2), process.env);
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
    const result = await runBootstrapAdmin({
      db,
      email: parsed.email,
      reason: parsed.reason,
    });
    if (result.ok) {
      console.log(result.message);
    } else {
      console.error(result.message);
    }
    process.exitCode = result.exitCode;
  } finally {
    client.close();
  }
}

if (isDirectExecution()) {
  void main();
}
