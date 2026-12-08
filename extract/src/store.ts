import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import {
	AUTO_REVIEWER as AUTO,
	jurisdiction,
	slugify,
	type ExtractedBond
} from '../../app/src/lib/schema';
import { bondRequirement, reviewEvent, sourceDocument } from '../../app/src/lib/server/db/schema';
import { checkGrounding } from '../../app/src/lib/grounding';
import type { Source } from './source';

export type Outcome = {
	bondName: string;
	status: 'approved' | 'rejected' | 'unchanged';
	detail: string;
};

/** State code from the source key prefix, e.g. `mo-notary-public` -> `MO`, `us-...` -> `US`. */
export function stateOf(key: string) {
	return jurisdiction.parse(key.slice(0, 2).toUpperCase());
}

/**
 * A name no approved record in the state uses yet. Adds the citation, then a
 * number, so two "Surety bond" records from different statutes both publish.
 */
export function uniqueName(b: ExtractedBond, taken: Set<string>, fallback: string): string {
	if (!taken.has(slugify(b.bondName))) return b.bondName;
	const base = `${b.bondName} (${b.citation ?? fallback})`;
	if (!taken.has(slugify(base))) return base;
	for (let n = 2; ; n++) {
		if (!taken.has(slugify(`${base} ${n}`))) return `${base} ${n}`;
	}
}

/** Grade each record against the source and say how it would be stored. */
export function grade(source: Source, bonds: ExtractedBond[]): Outcome[] {
	return bonds.map((b) => {
		const g = checkGrounding(b, source.body);
		return g.ok
			? { bondName: b.bondName, status: 'approved', detail: g.warnings.join('; ') }
			: { bondName: b.bondName, status: 'rejected', detail: g.reason };
	});
}

/**
 * Save the source text and every record. Records that pass the grounding check
 * are published at once (status approved, reviewed by `auto`, one review_event
 * row each) under a name unique in the state. They stay in /admin/review, where
 * a person can confirm or reject them. Records that fail are stored as rejected
 * with the reason. A rerun skips records already published from this source.
 */
export async function store(
	db: PostgresJsDatabase,
	source: Source,
	bonds: ExtractedBond[],
	model: string
): Promise<Outcome[]> {
	const state = stateOf(source.key);
	const outcomes = grade(source, bonds);

	await db.transaction(async (tx) => {
		const values = {
			key: source.key,
			url: source.url,
			title: source.title,
			retrievedOn: source.retrievedOn,
			body: source.body,
			sha256: source.sha256
		};
		const [doc] = await tx
			.insert(sourceDocument)
			.values(values)
			.onConflictDoUpdate({ target: sourceDocument.key, set: values })
			.returning({ id: sourceDocument.id });

		// A rerun replaces this source's unreviewed records. Reviewed rows stay.
		await tx
			.delete(bondRequirement)
			.where(
				and(
					eq(bondRequirement.sourceId, doc!.id),
					inArray(bondRequirement.status, ['extracted', 'rejected']),
					isNull(bondRequirement.reviewedAt)
				)
			);

		const approved = await tx
			.select({
				sourceId: bondRequirement.sourceId,
				slug: bondRequirement.slug,
				evidenceQuote: bondRequirement.evidenceQuote,
				amountCents: bondRequirement.amountCents
			})
			.from(bondRequirement)
			.where(and(eq(bondRequirement.state, state), eq(bondRequirement.status, 'approved')));
		const taken = new Set(approved.map((r) => r.slug));
		const sameRecord = (b: ExtractedBond) =>
			approved.some(
				(r) =>
					r.sourceId === doc!.id &&
					r.evidenceQuote === b.evidenceQuote &&
					r.amountCents === (b.amountCents ?? null)
			);

		for (const [i, b] of bonds.entries()) {
			const o = outcomes[i]!;
			if (o.status === 'rejected') {
				await tx.insert(bondRequirement).values({
					...b,
					state,
					slug: slugify(b.bondName),
					sourceId: doc!.id,
					status: 'rejected',
					rejectReason: o.detail,
					model
				});
				continue;
			}
			if (sameRecord(b)) {
				outcomes[i] = { ...o, status: 'unchanged', detail: 'already published' };
				continue;
			}
			const bondName = uniqueName(b, taken, source.key);
			const slug = slugify(bondName);
			taken.add(slug);
			const [row] = await tx
				.insert(bondRequirement)
				.values({
					...b,
					bondName,
					state,
					slug,
					sourceId: doc!.id,
					status: 'approved',
					model,
					reviewedBy: AUTO,
					reviewedAt: new Date()
				})
				.returning({ id: bondRequirement.id });
			if (bondName !== b.bondName) {
				await tx.insert(reviewEvent).values({
					requirementId: row!.id,
					actor: AUTO,
					action: 'edit',
					field: 'bondName',
					fromValue: b.bondName,
					toValue: bondName
				});
				outcomes[i] = { ...o, bondName };
			}
			await tx.insert(reviewEvent).values({
				requirementId: row!.id,
				actor: AUTO,
				action: 'approve',
				field: 'status',
				fromValue: 'extracted',
				toValue: 'approved'
			});
		}
	});

	return outcomes;
}
