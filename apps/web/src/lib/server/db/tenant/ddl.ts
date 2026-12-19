import type { Client } from '@libsql/client';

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

/**
 * Single-round-trip tenant schema bootstrap. Avoid mutating SQLite header pragmas
 * such as PRAGMA user_version or PRAGMA journal_mode here, because remote libSQL
 * servers reject them over HTTP.
 */
export const TENANT_SCHEMA_BOOTSTRAP_SQL = [
  'PRAGMA foreign_keys = ON',
  'BEGIN IMMEDIATE',
  ...TENANT_DDL_STATEMENTS,
  'COMMIT',
].join(';\n');

export async function ensureTenantSchema(client: Client): Promise<void> {
  await client.executeMultiple(TENANT_SCHEMA_BOOTSTRAP_SQL);
}
