import type { Client } from '@libsql/client';

const SAFE_SQL_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;
const CREATE_TABLE_PATTERN = /^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+([A-Za-z_][A-Za-z0-9_]*)\b/i;
const CREATE_INDEX_PATTERN = /^CREATE\s+INDEX\s+IF\s+NOT\s+EXISTS\s+([A-Za-z_][A-Za-z0-9_]*)\b/i;

export interface ControlColumnMigration {
  readonly table: string;
  readonly column: string;
  readonly sql: string;
}

export interface ControlSchemaSyncPlan {
  readonly missingTables: readonly string[];
  readonly missingColumns: readonly string[];
  readonly missingIndexes: readonly string[];
}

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
  `CREATE TABLE IF NOT EXISTS user_profile (
		user_id TEXT PRIMARY KEY NOT NULL REFERENCES user(id) ON DELETE CASCADE,
		age_band TEXT,
		learn_layout TEXT NOT NULL DEFAULT 'default',
		terms_accepted_at INTEGER,
		terms_version TEXT,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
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
  `CREATE TABLE IF NOT EXISTS parental_consent (
		user_id TEXT PRIMARY KEY NOT NULL REFERENCES user(id) ON DELETE CASCADE,
		status TEXT NOT NULL,
		notice_version TEXT NOT NULL,
		token_hash TEXT,
		requested_at INTEGER NOT NULL,
		expires_at INTEGER,
		confirmed_at INTEGER,
		follow_up_due_at INTEGER,
		follow_up_sent_at INTEGER,
		updated_at INTEGER NOT NULL
	)`,
  `CREATE INDEX IF NOT EXISTS parental_consent_status_expires_idx ON parental_consent (status, expires_at)`,
  `CREATE INDEX IF NOT EXISTS parental_consent_followup_idx ON parental_consent (status, follow_up_sent_at, follow_up_due_at)`,
  `CREATE TABLE IF NOT EXISTS feedback_thread (
		id TEXT PRIMARY KEY NOT NULL,
		user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
		topic TEXT NOT NULL DEFAULT 'feedback',
		status TEXT NOT NULL DEFAULT 'open',
		notify_by_email INTEGER NOT NULL DEFAULT 0,
		notify_opt_in_at INTEGER,
		preserved INTEGER NOT NULL DEFAULT 0,
		message_count INTEGER NOT NULL DEFAULT 0,
		last_message_at INTEGER NOT NULL,
		last_sender_role TEXT NOT NULL,
		last_reply_email_sent_at INTEGER,
		admin_read_at INTEGER,
		user_read_at INTEGER,
		closed_at INTEGER,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)),
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE INDEX IF NOT EXISTS feedback_thread_user_last_msg_idx ON feedback_thread (user_id, last_message_at)`,
  `CREATE INDEX IF NOT EXISTS feedback_thread_admin_triage_idx ON feedback_thread (status, last_sender_role, last_message_at)`,
  `CREATE INDEX IF NOT EXISTS feedback_thread_retention_idx ON feedback_thread (preserved, last_message_at)`,
  `CREATE TABLE IF NOT EXISTS feedback_message (
		id TEXT PRIMARY KEY NOT NULL,
		thread_id TEXT NOT NULL REFERENCES feedback_thread(id) ON DELETE CASCADE,
		sender_role TEXT NOT NULL,
		sender_user_id TEXT REFERENCES user(id) ON DELETE SET NULL,
		body TEXT NOT NULL,
		redacted_at INTEGER,
		created_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE INDEX IF NOT EXISTS feedback_message_thread_created_idx ON feedback_message (thread_id, created_at, id)`,
  `CREATE INDEX IF NOT EXISTS feedback_message_sender_user_id_idx ON feedback_message (sender_user_id)`,
  `CREATE TABLE IF NOT EXISTS control_setting (
		key TEXT PRIMARY KEY NOT NULL,
		value TEXT NOT NULL,
		updated_by TEXT REFERENCES user(id) ON DELETE SET NULL,
		updated_at INTEGER NOT NULL DEFAULT (cast(unixepoch('subsecond') * 1000 as integer))
	)`,
  `CREATE INDEX IF NOT EXISTS control_setting_updated_by_idx ON control_setting (updated_by)`,
];

export const CONTROL_COLUMN_MIGRATIONS: readonly ControlColumnMigration[] = [
  {
    table: 'role_audit_log',
    column: 'actor_pii_scrubbed',
    sql: 'ALTER TABLE role_audit_log ADD COLUMN actor_pii_scrubbed INTEGER NOT NULL DEFAULT 0',
  },
];

function collectExpectedSchemaObjects(): {
  readonly tables: readonly string[];
  readonly indexes: readonly string[];
} {
  const tables: string[] = [];
  const indexes: string[] = [];

  for (const statement of CONTROL_DDL_STATEMENTS) {
    const trimmed = statement.trim();
    const tableMatch = CREATE_TABLE_PATTERN.exec(trimmed);
    if (tableMatch?.[1]) {
      tables.push(tableMatch[1]);
      continue;
    }
    const indexMatch = CREATE_INDEX_PATTERN.exec(trimmed);
    if (indexMatch?.[1]) {
      indexes.push(indexMatch[1]);
    }
  }

  return { tables, indexes };
}

const EXPECTED_SCHEMA_OBJECTS = collectExpectedSchemaObjects();

function readRowString(row: Record<string, unknown>, key: string): string | null {
  const value = row[key];
  return typeof value === 'string' ? value : null;
}

async function listTableColumns(client: Client, table: string): Promise<Set<string>> {
  if (!SAFE_SQL_IDENTIFIER.test(table)) {
    throw new Error('Invalid SQL identifier for column inspection.');
  }
  const result = await client.execute(`PRAGMA table_info(${table})`);
  const columns = new Set<string>();
  for (const row of result.rows) {
    const name = readRowString(row as Record<string, unknown>, 'name');
    if (name) {
      columns.add(name.toLowerCase());
    }
  }
  return columns;
}

/**
 * Inspects sqlite_master and PRAGMA table_info without modifying the database,
 * returning any missing additive tables, columns on existing tables, and indexes.
 */
export async function planControlSchemaSync(client: Client): Promise<ControlSchemaSyncPlan> {
  const masterResult = await client.execute(
    "SELECT type, name FROM sqlite_master WHERE type IN ('table', 'index') AND name IS NOT NULL",
  );

  const existingTables = new Set<string>();
  const existingIndexes = new Set<string>();

  for (const row of masterResult.rows) {
    const record = row as Record<string, unknown>;
    const type = readRowString(record, 'type');
    const name = readRowString(record, 'name');
    if (!name) {
      continue;
    }
    if (type === 'table') {
      existingTables.add(name.toLowerCase());
    } else if (type === 'index') {
      existingIndexes.add(name.toLowerCase());
    }
  }

  const missingTables = EXPECTED_SCHEMA_OBJECTS.tables.filter(
    (table) => !existingTables.has(table.toLowerCase()),
  );
  const missingIndexes = EXPECTED_SCHEMA_OBJECTS.indexes.filter(
    (index) => !existingIndexes.has(index.toLowerCase()),
  );

  const columnsByTable = new Map<string, Set<string>>();
  const missingColumns: string[] = [];

  for (const migration of CONTROL_COLUMN_MIGRATIONS) {
    const normalizedTable = migration.table.toLowerCase();
    if (!existingTables.has(normalizedTable)) {
      continue;
    }
    let columns = columnsByTable.get(normalizedTable);
    if (!columns) {
      columns = await listTableColumns(client, migration.table);
      columnsByTable.set(normalizedTable, columns);
    }
    if (!columns.has(migration.column.toLowerCase())) {
      missingColumns.push(`${migration.table}.${migration.column}`);
    }
  }

  return {
    missingTables,
    missingColumns,
    missingIndexes,
  };
}

/**
 * Applies strictly additive Control Plane DDL statements and column migrations
 * without dropping or truncating existing tables or rows.
 */
export async function ensureControlSchema(client: Client): Promise<void> {
  for (const statement of CONTROL_DDL_STATEMENTS) {
    await client.execute(statement);
  }

  const columnsByTable = new Map<string, Set<string>>();
  for (const migration of CONTROL_COLUMN_MIGRATIONS) {
    const normalizedTable = migration.table.toLowerCase();
    let columns = columnsByTable.get(normalizedTable);
    if (!columns) {
      columns = await listTableColumns(client, migration.table);
      columnsByTable.set(normalizedTable, columns);
    }
    if (!columns.has(migration.column.toLowerCase())) {
      await client.execute(migration.sql);
      columns.add(migration.column.toLowerCase());
    }
  }
}
