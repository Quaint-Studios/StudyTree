import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient, type Client } from '@libsql/client/node';
import {
  ensureControlSchema,
  planControlSchemaSync,
  type ControlSchemaSyncPlan,
} from '../src/lib/server/db/control/ddl.ts';
import { sanitizeErrorForLog } from '../src/lib/server/logging/sanitize.ts';

export type ParseSyncControlSchemaArgsResult =
  | {
      readonly ok: true;
      readonly dryRun: boolean;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

export interface RunSyncControlSchemaOptions {
  readonly client: Client;
  readonly dryRun?: boolean;
}

export interface RunSyncControlSchemaResult {
  readonly ok: boolean;
  readonly exitCode: 0 | 1;
  readonly dryRun: boolean;
  readonly plan: ControlSchemaSyncPlan;
  readonly remaining: ControlSchemaSyncPlan;
  readonly applied: boolean;
  readonly message: string;
}

export function normalizeDatabaseUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (trimmed.startsWith('turso://')) {
    return `libsql://${trimmed.slice('turso://'.length)}`;
  }
  return trimmed || 'file:local.db';
}

export function parseSyncControlSchemaArgs(
  argv: readonly string[],
): ParseSyncControlSchemaArgsResult {
  let dryRun = false;

  for (const token of argv) {
    if (token === '--') {
      continue;
    }
    if (token === '--dry-run') {
      dryRun = true;
      continue;
    }
    return {
      ok: false,
      error: 'Unknown argument. Optional usage: --dry-run.',
    };
  }

  return { ok: true, dryRun };
}

export function hasPendingSchemaChanges(plan: ControlSchemaSyncPlan): boolean {
  return (
    plan.missingTables.length > 0 ||
    plan.missingColumns.length > 0 ||
    plan.missingIndexes.length > 0
  );
}

export function formatSchemaSyncPlan(plan: ControlSchemaSyncPlan): string {
  const lines: string[] = [
    `  Missing tables (${plan.missingTables.length}): ${plan.missingTables.length > 0 ? plan.missingTables.join(', ') : 'none'}`,
    `  Missing columns (${plan.missingColumns.length}): ${plan.missingColumns.length > 0 ? plan.missingColumns.join(', ') : 'none'}`,
    `  Missing indexes (${plan.missingIndexes.length}): ${plan.missingIndexes.length > 0 ? plan.missingIndexes.join(', ') : 'none'}`,
  ];
  return lines.join('\n');
}

export async function runSyncControlSchema(
  options: RunSyncControlSchemaOptions,
): Promise<RunSyncControlSchemaResult> {
  const dryRun = options.dryRun === true;
  const plan = await planControlSchemaSync(options.client);
  const pending = hasPendingSchemaChanges(plan);

  if (dryRun) {
    const message = pending
      ? `Dry run: pending additive Control DB schema items:\n${formatSchemaSyncPlan(plan)}`
      : 'Dry run: Control schema is already up to date.';
    return {
      ok: true,
      exitCode: 0,
      dryRun: true,
      plan,
      remaining: plan,
      applied: false,
      message,
    };
  }

  await ensureControlSchema(options.client);
  const remaining = await planControlSchemaSync(options.client);

  if (hasPendingSchemaChanges(remaining)) {
    return {
      ok: false,
      exitCode: 1,
      dryRun: false,
      plan,
      remaining,
      applied: pending,
      message: `Control schema sync left pending items:\n${formatSchemaSyncPlan(remaining)}`,
    };
  }

  if (!pending) {
    return {
      ok: true,
      exitCode: 0,
      dryRun: false,
      plan,
      remaining,
      applied: false,
      message: 'Control schema is already up to date.',
    };
  }

  return {
    ok: true,
    exitCode: 0,
    dryRun: false,
    plan,
    remaining,
    applied: true,
    message: `Applied additive Control DB schema items:\n${formatSchemaSyncPlan(plan)}\nControl schema sync verified with zero missing items.`,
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

  const parsed = parseSyncControlSchemaArgs(process.argv.slice(2));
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
    const result = await runSyncControlSchema({
      client,
      dryRun: parsed.dryRun,
    });
    if (result.ok) {
      console.log(result.message);
    } else {
      console.error(result.message);
    }
    process.exitCode = result.exitCode;
  } catch (err) {
    console.error('Control schema sync failed.', sanitizeErrorForLog(err));
    process.exitCode = 1;
  } finally {
    client.close();
  }
}

if (isDirectExecution()) {
  void main();
}
