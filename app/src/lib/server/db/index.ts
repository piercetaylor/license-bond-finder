import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '$env/dynamic/private';
import * as schema from './schema';

let instance: ReturnType<typeof create> | undefined;

function create(url: string) {
	return drizzle(postgres(url), { schema, casing: 'snake_case' });
}

/** Shared client, created on first use so builds do not need DATABASE_URL. */
export function db() {
	if (!instance) {
		if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
		instance = create(env.DATABASE_URL);
	}
	return instance;
}
