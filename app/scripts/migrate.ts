/**
 * Production migration runner, bundled to build/migrate.js. Prints "applied N"
 * when it ran migrations and "up to date" otherwise, so Ansible can report change.
 */
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { join } from 'node:path';
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is not set');

const client = postgres(url, { max: 1, onnotice: () => {} });
const db = drizzle(client);

async function count(): Promise<number> {
	const [row] = await db.execute<{ n: number }>(
		sql`select count(*)::int as n from drizzle.__drizzle_migrations`
	);
	return row?.n ?? 0;
}

try {
	const before = await count().catch(() => 0);
	await migrate(db, { migrationsFolder: join(import.meta.dirname, 'drizzle') });
	const applied = (await count()) - before;
	console.log(applied > 0 ? `applied ${applied}` : 'up to date');
} finally {
	await client.end();
}
