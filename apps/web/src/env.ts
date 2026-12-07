import { defineEnvVars } from '@sveltejs/kit/env';
import { building } from '$app/env';

const requiredAtRuntime = (name: string) => (value: string | undefined) => {
	if (building) return value ?? '';
	if (!value) throw new Error(`${name} is not set`);
	return value;
};

const optionalString = (value: string | undefined) => value ?? '';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Turso/libSQL connection URL (or local file:local.db in development)',
		schema: requiredAtRuntime('DATABASE_URL')
	},
	DATABASE_AUTH_TOKEN: {
		description: 'Turso/libSQL auth token (optional for local file databases)',
		schema: optionalString
	},
	ORIGIN: {
		description: 'Public app origin used by Better Auth',
		schema: optionalString
	},
	BETTER_AUTH_SECRET: {
		description: 'High-entropy signing secret for Better Auth sessions',
		schema: requiredAtRuntime('BETTER_AUTH_SECRET')
	}
});
