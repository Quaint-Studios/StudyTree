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
];

export async function ensureTenantSchema(client: Client): Promise<void> {
  await client.execute('PRAGMA foreign_keys = ON');
  for (const statement of TENANT_DDL_STATEMENTS) {
    await client.execute(statement);
  }
}
