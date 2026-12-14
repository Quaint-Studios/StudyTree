import type { Client } from '@libsql/client';

export const CONTROL_DDL_STATEMENTS: readonly string[] = [
  `CREATE TABLE IF NOT EXISTS user (
		id TEXT PRIMARY KEY NOT NULL,
		name TEXT NOT NULL,
		email TEXT NOT NULL UNIQUE,
		email_verified INTEGER NOT NULL DEFAULT 0,
		image TEXT,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE TABLE IF NOT EXISTS session (
		id TEXT PRIMARY KEY NOT NULL,
		expires_at INTEGER NOT NULL,
		token TEXT NOT NULL UNIQUE,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		ip_address TEXT,
		user_agent TEXT,
		user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE
	)`,
  `CREATE INDEX IF NOT EXISTS session_userId_idx ON session (user_id)`,
  `CREATE TABLE IF NOT EXISTS account (
		id TEXT PRIMARY KEY NOT NULL,
		account_id TEXT NOT NULL,
		provider_id TEXT NOT NULL,
		user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
		access_token TEXT,
		refresh_token TEXT,
		id_token TEXT,
		access_token_expires_at INTEGER,
		refresh_token_expires_at INTEGER,
		scope TEXT,
		password TEXT,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE INDEX IF NOT EXISTS account_userId_idx ON account (user_id)`,
  `CREATE TABLE IF NOT EXISTS verification (
		id TEXT PRIMARY KEY NOT NULL,
		identifier TEXT NOT NULL,
		value TEXT NOT NULL,
		expires_at INTEGER NOT NULL,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE INDEX IF NOT EXISTS verification_identifier_idx ON verification (identifier)`,
  `CREATE TABLE IF NOT EXISTS user_role (
		user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
		role TEXT NOT NULL,
		granted_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		granted_by TEXT REFERENCES user(id) ON DELETE SET NULL,
		PRIMARY KEY (user_id, role)
	)`,
  `CREATE INDEX IF NOT EXISTS user_role_role_idx ON user_role (role)`,
  `CREATE INDEX IF NOT EXISTS user_role_user_id_idx ON user_role (user_id)`,
  `CREATE TABLE IF NOT EXISTS role_audit_log (
		id TEXT PRIMARY KEY NOT NULL,
		target_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
		target_email TEXT NOT NULL,
		target_name TEXT NOT NULL,
		action TEXT NOT NULL,
		role TEXT NOT NULL,
		actor_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
		actor_label TEXT NOT NULL,
		reason TEXT,
		pii_scrubbed INTEGER NOT NULL DEFAULT 0,
		actor_pii_scrubbed INTEGER NOT NULL DEFAULT 0,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE INDEX IF NOT EXISTS role_audit_log_created_at_idx ON role_audit_log (created_at)`,
  `CREATE INDEX IF NOT EXISTS role_audit_log_action_idx ON role_audit_log (action)`,
  `CREATE INDEX IF NOT EXISTS role_audit_log_role_idx ON role_audit_log (role)`,
  `CREATE INDEX IF NOT EXISTS role_audit_log_target_user_id_idx ON role_audit_log (target_user_id)`,
  `CREATE INDEX IF NOT EXISTS role_audit_log_target_email_idx ON role_audit_log (target_email)`,
  `CREATE INDEX IF NOT EXISTS role_audit_log_actor_user_id_idx ON role_audit_log (actor_user_id)`,
  `CREATE INDEX IF NOT EXISTS role_audit_log_actor_label_idx ON role_audit_log (actor_label)`,
  `CREATE TABLE IF NOT EXISTS user_tenant (
		user_id TEXT PRIMARY KEY NOT NULL REFERENCES user(id) ON DELETE CASCADE,
		tenant_id TEXT NOT NULL UNIQUE,
		db_name TEXT NOT NULL UNIQUE,
		db_url TEXT,
		region TEXT,
		status TEXT NOT NULL DEFAULT 'active',
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		deleted_at INTEGER
	)`,
  `CREATE INDEX IF NOT EXISTS user_tenant_status_idx ON user_tenant (status)`,
  `CREATE TABLE IF NOT EXISTS user_activity (
		user_id TEXT PRIMARY KEY NOT NULL REFERENCES user(id) ON DELETE CASCADE,
		last_sign_in_at INTEGER NOT NULL
	)`,
  `CREATE INDEX IF NOT EXISTS user_activity_last_sign_in_at_idx ON user_activity (last_sign_in_at)`,
  `CREATE TABLE IF NOT EXISTS rate_limit_bucket (
		bucket_key TEXT PRIMARY KEY NOT NULL,
		count INTEGER NOT NULL,
		window_end_at INTEGER NOT NULL
	)`,
  `CREATE INDEX IF NOT EXISTS rate_limit_bucket_window_end_at_idx ON rate_limit_bucket (window_end_at)`,
];

export async function ensureControlSchema(client: Client): Promise<void> {
  await client.execute('PRAGMA foreign_keys = ON');
  for (const statement of CONTROL_DDL_STATEMENTS) {
    await client.execute(statement);
  }
}
