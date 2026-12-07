import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import { coveredStates, getBond, searchBonds } from './bonds';
import * as schema from './db/schema';

const url = process.env.DATABASE_URL;

/** Runs `fn` in a transaction that is always rolled back. */
async function inRollback(
	fn: (tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) => Promise<void>
) {
	await db
		.transaction(async (tx) => {
			await fn(tx);
			tx.rollback();
		})
		.catch((e: unknown) => {
			if (!(e instanceof Error && e.message === 'Rollback')) throw e;
		});
}

const sql = url ? postgres(url, { max: 1 }) : null;
const db = drizzle(sql ?? postgres('postgres://unused'), { schema, casing: 'snake_case' });
afterAll(() => sql?.end());

describe.skipIf(!url)('bond queries (Postgres)', () => {
	async function fixture(tx: Parameters<Parameters<typeof db.transaction>[0]>[0]) {
		const [src] = await tx
			.insert(schema.sourceDocument)
			.values({
				key: 'test-src',
				url: 'https://revisor.mo.gov/x',
				title: 'Test source',
				retrievedOn: '2026-12-07',
				body: 'body',
				sha256: '0'.repeat(64)
			})
			.returning();
		const base = {
			licenseType: 'License',
			sourceId: src!.id,
			evidenceQuote: 'q',
			model: 'test',
			reviewedBy: 'test',
			reviewedAt: new Date()
		};
		await tx.insert(schema.bondRequirement).values([
			{
				...base,
				state: 'ZZ',
				slug: 'car-dealer',
				bondName: 'Car dealer bond',
				activityKeywords: ['used car dealer'],
				status: 'approved'
			},
			{
				...base,
				state: 'ZZ',
				slug: 'notary',
				bondName: 'Notary bond',
				activityKeywords: ['notary'],
				status: 'approved'
			},
			{
				...base,
				state: 'ZZ',
				slug: 'draft',
				bondName: 'Draft dealer bond',
				activityKeywords: ['dealer'],
				status: 'extracted',
				reviewedBy: null,
				reviewedAt: null
			},
			{
				...base,
				state: 'YY',
				slug: 'other',
				bondName: 'Other state dealer bond',
				activityKeywords: ['dealer'],
				status: 'approved'
			}
		]);
	}

	// ZZ and YY are not real states, so these rows never collide with seed data.
	const ZZ = 'ZZ' as never;

	it('returns only approved rows for the state', async () => {
		await inRollback(async (tx) => {
			await fixture(tx);
			const all = (await searchBonds(tx, ZZ)).filter((b) => (b.state as string) === 'ZZ');
			expect(all.map((b) => b.slug)).toEqual(['car-dealer', 'notary']);
		});
	});

	it('matches activity keywords case-insensitively', async () => {
		await inRollback(async (tx) => {
			await fixture(tx);
			const hits = (await searchBonds(tx, ZZ, 'USED CAR')).filter(
				(b) => (b.state as string) === 'ZZ'
			);
			expect(hits.map((b) => b.slug)).toEqual(['car-dealer']);
		});
	});

	it('treats LIKE wildcards in the query as text', async () => {
		await inRollback(async (tx) => {
			await fixture(tx);
			const hits = (await searchBonds(tx, ZZ, '%')).filter((b) => (b.state as string) === 'ZZ');
			expect(hits).toEqual([]);
		});
	});

	it('gets one approved bond and hides drafts', async () => {
		await inRollback(async (tx) => {
			await fixture(tx);
			expect((await getBond(tx, ZZ, 'notary'))?.sourceTitle).toBe('Test source');
			expect(await getBond(tx, ZZ, 'draft')).toBeNull();
		});
	});

	it('counts approved rows per state', async () => {
		await inRollback(async (tx) => {
			await fixture(tx);
			const counts = await coveredStates(tx);
			expect(counts.find((c) => (c.state as string) === 'ZZ')?.count).toBe(2);
		});
	});
});
