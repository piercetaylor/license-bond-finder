import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import type { ExtractedBond } from '../schema';
import * as schema from './db/schema';
import { decide } from './review';

const url = process.env.DATABASE_URL;
const sql = url ? postgres(url, { max: 1 }) : null;
const db = drizzle(sql ?? postgres('postgres://unused'), { schema, casing: 'snake_case' });
afterAll(() => sql?.end());

const body = 'The bond shall be in the amount of ten thousand dollars. It runs to the state.';
const bond: ExtractedBond = {
	bondName: 'Test bond',
	licenseType: 'Test license',
	activityKeywords: ['test'],
	amountCents: 1_000_000,
	amountText: 'ten thousand dollars',
	obligee: 'the state',
	agency: null,
	citation: null,
	evidenceQuote: 'The bond shall be in the amount of ten thousand dollars.'
};

/** Insert a draft under fake state XX, run `fn`, then delete everything it created. bonds.spec.ts uses ZZ and YY, and the files run in parallel. */
async function withDraft(fn: (id: number) => Promise<void>) {
	const key = `review-test-${Math.random().toString(36).slice(2)}`;
	const [src] = await db
		.insert(schema.sourceDocument)
		.values({
			key,
			url: 'https://revisor.mo.gov/t',
			title: 't',
			retrievedOn: '2026-12-07',
			body,
			sha256: '0'.repeat(64)
		})
		.returning();
	const [row] = await db
		.insert(schema.bondRequirement)
		.values({ ...bond, state: 'XX', slug: key, sourceId: src!.id, model: 'test' })
		.returning();
	try {
		await fn(row!.id);
	} finally {
		// Test cleanup only: lift the append-only trigger long enough to remove test rows.
		await sql!.unsafe('ALTER TABLE review_event DISABLE TRIGGER review_event_append_only');
		await db.delete(schema.reviewEvent).where(eq(schema.reviewEvent.requirementId, row!.id));
		await sql!.unsafe('ALTER TABLE review_event ENABLE TRIGGER review_event_append_only');
		await db.delete(schema.bondRequirement).where(eq(schema.bondRequirement.id, row!.id));
		await db.delete(schema.sourceDocument).where(eq(schema.sourceDocument.id, src!.id));
	}
}

const events = (id: number) =>
	db.select().from(schema.reviewEvent).where(eq(schema.reviewEvent.requirementId, id));

describe.skipIf(!url)('decide (Postgres)', () => {
	it('approves, logging each edited field and the decision', async () => {
		await withDraft(async (id) => {
			const r = await decide(db, id, 'alice', 'approve', {
				...bond,
				activityKeywords: ['test', 'demo']
			});
			expect(r).toEqual({ ok: true });
			const ev = await events(id);
			expect(ev.map((e) => [e.action, e.field, e.toValue])).toEqual([
				['edit', 'activityKeywords', 'test, demo'],
				['approve', 'status', 'approved']
			]);
			const [row] = await db
				.select()
				.from(schema.bondRequirement)
				.where(eq(schema.bondRequirement.id, id));
			expect(row).toMatchObject({ status: 'approved', reviewedBy: 'alice' });
		});
	});

	it('refuses an approval that fails grounding and writes nothing', async () => {
		await withDraft(async (id) => {
			const r = await decide(db, id, 'alice', 'approve', { ...bond, amountCents: 2_000_000 });
			expect(r).toMatchObject({ ok: false, message: expect.stringMatching(/Grounding/) });
			expect(await events(id)).toEqual([]);
		});
	});

	it('requires a reason to reject', async () => {
		await withDraft(async (id) => {
			expect((await decide(db, id, 'alice', 'reject', bond, ' ')).ok).toBe(false);
			expect(await decide(db, id, 'alice', 'reject', bond, 'wrong section')).toEqual({ ok: true });
			expect((await decide(db, id, 'alice', 'save', bond)).ok).toBe(false);
		});
	});

	it('takes the slug from the edited name, so a rename resolves a clash', async () => {
		await withDraft(async (a) => {
			await withDraft(async (b) => {
				const same = { ...bond, bondName: 'Corporate surety bond' };
				expect(await decide(db, a, 'alice', 'approve', same)).toEqual({ ok: true });
				expect(await decide(db, b, 'alice', 'approve', same)).toMatchObject({
					ok: false,
					message: expect.stringMatching(/already uses this name/)
				});
				const renamed = { ...bond, bondName: 'Title lender bond' };
				expect(await decide(db, b, 'alice', 'approve', renamed)).toEqual({ ok: true });
				const [row] = await db
					.select()
					.from(schema.bondRequirement)
					.where(eq(schema.bondRequirement.id, b));
				expect(row?.slug).toBe('title-lender-bond');
			});
		});
	});

	it('lets a person confirm or take down an auto-published record', async () => {
		await withDraft(async (a) => {
			await withDraft(async (b) => {
				for (const id of [a, b]) {
					await db
						.update(schema.bondRequirement)
						.set({ status: 'approved', reviewedBy: 'auto', reviewedAt: new Date() })
						.where(eq(schema.bondRequirement.id, id));
				}
				// Confirming does not clash with the record's own slug.
				expect(await decide(db, a, 'alice', 'approve', bond)).toEqual({ ok: true });
				expect(await decide(db, b, 'alice', 'reject', bond, 'Not a licence bond')).toEqual({
					ok: true
				});
				const [ra] = await db
					.select()
					.from(schema.bondRequirement)
					.where(eq(schema.bondRequirement.id, a));
				const [rb] = await db
					.select()
					.from(schema.bondRequirement)
					.where(eq(schema.bondRequirement.id, b));
				expect([ra?.status, ra?.reviewedBy]).toEqual(['approved', 'alice']);
				expect([rb?.status, rb?.reviewedBy]).toEqual(['rejected', 'alice']);
				// A confirmed record is closed again.
				expect(await decide(db, a, 'bob', 'reject', bond, 'x')).toMatchObject({ ok: false });
			});
		});
	});
});
