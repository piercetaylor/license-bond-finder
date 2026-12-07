import { and, eq, inArray, isNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { jurisdiction, slugify, type ExtractedBond } from '../../app/src/lib/schema';
import { bondRequirement, sourceDocument } from '../../app/src/lib/server/db/schema';
import { checkGrounding } from '../../app/src/lib/grounding';
import type { Source } from './source';

export type Outcome = { bondName: string; status: 'extracted' | 'rejected'; detail: string };

/** State code from the source key prefix, e.g. `mo-notary-public` -> `MO`, `us-...` -> `US`. */
export function stateOf(key: string) {
	return jurisdiction.parse(key.slice(0, 2).toUpperCase());
}

/** Grade each record against the source and say how it would be stored. */
export function grade(source: Source, bonds: ExtractedBond[]): Outcome[] {
	return bonds.map((b) => {
		const g = checkGrounding(b, source.body);
		return g.ok
			? { bondName: b.bondName, status: 'extracted', detail: g.warnings.join('; ') }
			: { bondName: b.bondName, status: 'rejected', detail: g.reason };
	});
}

/**
 * Save the source text and every record. Records that fail the grounding check
 * are stored as rejected with the reason, so the review screen shows them too.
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

		for (const [i, b] of bonds.entries()) {
			const o = outcomes[i]!;
			await tx.insert(bondRequirement).values({
				...b,
				state,
				slug: slugify(b.bondName),
				sourceId: doc!.id,
				status: o.status,
				rejectReason: o.status === 'rejected' ? o.detail : null,
				model
			});
		}
	});

	return outcomes;
}
