import { defineConfig } from 'drizzle-kit';

if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is not set');

const databaseUrl = process.env.DATABASE_URL.trim().replace(/^turso:\/\//, 'libsql://');

export default defineConfig({
  schema: './src/lib/server/db/control/schema.ts',
  dialect: 'turso',
  dbCredentials: {
    authToken: process.env.DATABASE_AUTH_TOKEN,
    url: databaseUrl,
  },
  tablesFilter: ['*', '!__*'],
  verbose: true,
  strict: true,
});
