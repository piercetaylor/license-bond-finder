import { eq, inArray } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { afterAll, describe, expect, it } from 'vitest';
import type { ExtractedBond } from '../../app/src/lib/schema';
import { slugify } from '../../app/src/lib/schema';
import { bondRequirement, reviewEvent, sourceDocument } from '../../app/src/lib/server/db/schema';
import type { Source } from '../src/source';
import { store, uniqueName } from '../src/store';

const bond = (over: Partial<ExtractedBond> = {}): ExtractedBond => ({
	bondName: 'Surety bond',
	licenseType: 'Test license',
	activityKeywords: ['test'],
	amountCents: 1_000_000,
	amountText: 'ten thousand dollars',
	obligee: null,
	agency: null,
	citation: 'RSMo 1.010',
	evidenceQuote: 'The bond shall be in the amount of ten thousand dollars.',
	...over
});

describe('uniqueName', () => {
	it('keeps the name if free, then adds the citation, then a number', () => {
		const b = bond();
		expect(uniqueName(b, new Set(), 'k')).toBe('Surety bond');
		const taken = new Set([slugify('Surety bond')]);
		expect(uniqueName(b, taken, 'k')).toBe('Surety bond (RSMo 1.010)');
		taken.add(slugify('Surety bond (RSMo 1.010)'));
		expect(uniqueName(b, taken, 'k')).toBe('Surety bond (RSMo 1.010) 2');
		expect(uniqueName(bond({ citation: null }), new Set(['surety-bond']), 'mo-x')).toBe(
			'Surety bond (mo-x)'
		);
	});
});

const url = process.env.DATABASE_URL;
const sql = url ? postgres(url, { max: 1 }) : null;
const db = drizzle(sql ?? postgres('postgres://unused'), { casing: 'snake_case' });
afterAll(() => sql?.end());

describe.skipIf(!url)('store (Postgres)', () => {
	it('publishes grounded records under unique names, logs them, and skips them on rerun', async () => {
		const key = `mo-store-test-${Math.random().toString(36).slice(2)}`;
		const body =
			'The bond shall be in the amount of ten thousand dollars. A second bond shall be in the amount of five thousand dollars.';
		const source: Source = {
			key,
			url: 'https://revisor.mo.gov/t',
			title: 't',
			retrievedOn: '2026-12-08',
			scope: 'full section',
			sha256: '0'.repeat(64),
			body
		};
		const name = `Store test bond ${key}`;
		const bonds = [
			bond({ bondName: name }),
			bond({
				bondName: name,
				amountCents: 500_000,
				amountText: 'five thousand dollars',
				evidenceQuote: 'A second bond shall be in the amount of five thousand dollars.'
			}),
			bond({ bondName: 'Made up', evidenceQuote: 'Not in the text.' })
		];
		try {
			const first = await store(db, source, bonds, 'test');
			expect(first.map((o) => [o.bondName, o.status])).toEqual([
				[name, 'approved'],
				[`${name} (RSMo 1.010)`, 'approved'],
				['Made up', 'rejected']
			]);
			const [doc] = await db.select().from(sourceDocument).where(eq(sourceDocument.key, key));
			const rows = await db
				.select()
				.from(bondRequirement)
				.where(eq(bondRequirement.sourceId, doc!.id));
			const published = rows.filter((r) => r.status === 'approved');
			expect(published.map((r) => r.reviewedBy)).toEqual(['auto', 'auto']);
			const events = await db
				.select()
				.from(reviewEvent)
				.where(
					inArray(
						reviewEvent.requirementId,
						published.map((r) => r.id)
					)
				);
			expect(events.map((e) => [e.actor, e.action, e.field]).sort()).toEqual([
				['auto', 'approve', 'status'],
				['auto', 'approve', 'status'],
				['auto', 'edit', 'bondName']
			]);

			const again = await store(db, source, bonds, 'test');
			expect(again.map((o) => o.status)).toEqual(['unchanged', 'unchanged', 'rejected']);
		} finally {
			// Test cleanup only: lift the append-only trigger long enough to remove test rows.
			const [doc] = await db.select().from(sourceDocument).where(eq(sourceDocument.key, key));
			if (doc) {
				const ids = (
					await db
						.select({ id: bondRequirement.id })
						.from(bondRequirement)
						.where(eq(bondRequirement.sourceId, doc.id))
				).map((r) => r.id);
				await sql!.unsafe('ALTER TABLE review_event DISABLE TRIGGER review_event_append_only');
				if (ids.length) await db.delete(reviewEvent).where(inArray(reviewEvent.requirementId, ids));
				await sql!.unsafe('ALTER TABLE review_event ENABLE TRIGGER review_event_append_only');
				await db.delete(bondRequirement).where(eq(bondRequirement.sourceId, doc.id));
				await db.delete(sourceDocument).where(eq(sourceDocument.id, doc.id));
			}
		}
	});
});
