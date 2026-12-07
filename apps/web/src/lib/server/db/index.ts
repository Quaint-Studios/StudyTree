import { drizzle } from 'drizzle-orm/libsql';
import { createClient } from '@libsql/client';
import { DATABASE_AUTH_TOKEN, DATABASE_URL } from '$app/env/private';
import * as schema from './schema.ts';

const rawUrl = DATABASE_URL ?? '';
const databaseUrl = rawUrl.startsWith('turso://')
	? rawUrl.replace('turso://', 'libsql://')
	: rawUrl || 'file:local.db';
const databaseAuthToken = DATABASE_AUTH_TOKEN || undefined;

const client = createClient({ url: databaseUrl, authToken: databaseAuthToken });

export const db = drizzle(client, { schema });
