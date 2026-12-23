import type { Client } from '@libsql/client';

export const EXPECTED_TENANT_TABLES = [
  'learner_profile',
  'lesson_progress',
  'child_profile',
  'family_settings',
] as const;

export const EXPECTED_TENANT_INDEXES = ['lesson_progress_updated_at_idx'] as const;

export const TENANT_DDL_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS learner_profile (
		user_id TEXT PRIMARY KEY NOT NULL,
		age_band TEXT NOT NULL,
		guardian_confirmed INTEGER NOT NULL DEFAULT 0,
		learn_layout TEXT NOT NULL DEFAULT 'default',
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE TABLE IF NOT EXISTS lesson_progress (
		profile_id TEXT NOT NULL,
		lesson_id TEXT NOT NULL,
		status TEXT NOT NULL,
		sessions_completed INTEGER NOT NULL DEFAULT 0,
		best_tier TEXT NOT NULL,
		last_tier TEXT NOT NULL,
		last_mode TEXT NOT NULL,
		last_completed_at INTEGER NOT NULL,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		PRIMARY KEY (profile_id, lesson_id)
	)`,
  `CREATE INDEX IF NOT EXISTS lesson_progress_updated_at_idx ON lesson_progress (updated_at)`,
  `CREATE TABLE IF NOT EXISTS child_profile (
		id TEXT PRIMARY KEY NOT NULL,
		nickname TEXT NOT NULL,
		avatar_icon TEXT NOT NULL,
		avatar_color TEXT NOT NULL,
		age_band TEXT NOT NULL DEFAULT 'under_13',
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE TABLE IF NOT EXISTS family_settings (
		user_id TEXT PRIMARY KEY NOT NULL,
		child_exit_lock TEXT NOT NULL DEFAULT 'password',
		allow_sibling_switch INTEGER NOT NULL DEFAULT 0,
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
];

function formatSqlStringList(values: readonly string[]): string {
  return values.map((value) => `'${value}'`).join(', ');
}

/**
 * Read-only sqlite_master probe used to verify whether all expected tenant
 * tables and indexes already exist before acquiring a write transaction.
 */
export const TENANT_SCHEMA_CHECK_SQL =
  `SELECT type, name FROM sqlite_master ` +
  `WHERE (type = 'table' AND name IN (${formatSqlStringList(EXPECTED_TENANT_TABLES)})) ` +
  `OR (type = 'index' AND name IN (${formatSqlStringList(EXPECTED_TENANT_INDEXES)}))`;

/**
 * Single-round-trip tenant schema bootstrap. Avoid PRAGMA statements here:
 * remote libSQL servers reject mutating header pragmas and close HTTP streams
 * after each executeMultiple call.
 */
export const TENANT_SCHEMA_BOOTSTRAP_SQL = [
  'BEGIN IMMEDIATE',
  ...TENANT_DDL_STATEMENTS,
  'COMMIT',
].join(';\n');

function readRowString(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' ? value : null;
}

function hasCompleteTenantSchema(rows: readonly Record<string, unknown>[]): boolean {
  const existingTables = new Set<string>();
  const existingIndexes = new Set<string>();

  for (const row of rows) {
    const type = readRowString(row, 'type');
    const name = readRowString(row, 'name');
    if (!name) {
      continue;
    }
    if (type === 'table') {
      existingTables.add(name.toLowerCase());
    } else if (type === 'index') {
      existingIndexes.add(name.toLowerCase());
    }
  }

  return (
    EXPECTED_TENANT_TABLES.every((table) => existingTables.has(table.toLowerCase())) &&
    EXPECTED_TENANT_INDEXES.every((index) => existingIndexes.has(index.toLowerCase()))
  );
}

/**
 * Ensures all expected tenant tables and indexes exist. Runs a read-only
 * sqlite_master check first so initialized databases skip the BEGIN IMMEDIATE
 * write lock on cold starts. If additive column migrations are added to tenant
 * tables in the future, those columns must also be verified before skipping
 * bootstrap because sqlite_master only checks table and index presence.
 */
export async function ensureTenantSchema(client: Client): Promise<void> {
  const result = await client.execute(TENANT_SCHEMA_CHECK_SQL);
  if (hasCompleteTenantSchema(result.rows as readonly Record<string, unknown>[])) {
    return;
  }
  await client.executeMultiple(TENANT_SCHEMA_BOOTSTRAP_SQL);
}
