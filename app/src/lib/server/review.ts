import { and, asc, desc, eq, isNull, ne, or, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { checkGrounding } from '../grounding';
import { AUTO_REVIEWER, slugify, type ExtractedBond } from '../schema';
import { bondRequirement, reviewEvent, sourceDocument } from './db/schema';

type Db = PostgresJsDatabase<Record<string, unknown>>;

const EDITABLE = [
	'bondName',
	'licenseType',
	'activityKeywords',
	'amountCents',
	'amountText',
	'obligee',
	'agency',
	'citation',
	'evidenceQuote'
] as const satisfies readonly (keyof ExtractedBond)[];

const show = (v: unknown) =>
	v === null || v === undefined ? null : Array.isArray(v) ? v.join(', ') : String(v);

/**
 * Records waiting for a person, oldest first: auto-published records to confirm,
 * then records still unreviewed, then grounding rejects for a second look.
 */
export async function queue(db: Db) {
	return db
		.select({
			id: bondRequirement.id,
			state: bondRequirement.state,
			bondName: bondRequirement.bondName,
			status: bondRequirement.status,
			rejectReason: bondRequirement.rejectReason,
			model: bondRequirement.model,
			reviewedBy: bondRequirement.reviewedBy,
			sourceKey: sourceDocument.key
		})
		.from(bondRequirement)
		.innerJoin(sourceDocument, eq(bondRequirement.sourceId, sourceDocument.id))
		.where(or(isNull(bondRequirement.reviewedAt), eq(bondRequirement.reviewedBy, AUTO_REVIEWER)))
		.orderBy(sql`${bondRequirement.status} = 'rejected'`, asc(bondRequirement.id));
}

export async function getForReview(db: Db, id: number) {
	const [row] = await db
		.select({ bond: bondRequirement, source: sourceDocument })
		.from(bondRequirement)
		.innerJoin(sourceDocument, eq(bondRequirement.sourceId, sourceDocument.id))
		.where(eq(bondRequirement.id, id));
	if (!row) return null;
	const events = await db
		.select()
		.from(reviewEvent)
		.where(eq(reviewEvent.requirementId, id))
		.orderBy(desc(reviewEvent.at), desc(reviewEvent.id));
	return { ...row, events, grounding: checkGrounding(row.bond, row.source.body) };
}

export type ReviewResult = { ok: true } | { ok: false; message: string };

/**
 * Apply a reviewer decision. Edits are logged field by field. Rejecting an
 * auto-published record takes it off the public site. Approval re-runs
 * the grounding check on the edited record and refuses if it fails.
 */
export async function decide(
	db: Db,
	id: number,
	actor: string,
	action: 'save' | 'approve' | 'reject',
	edited: ExtractedBond,
	reason?: string
): Promise<ReviewResult> {
	return db.transaction(async (tx) => {
		const [row] = await tx
			.select({ bond: bondRequirement, body: sourceDocument.body })
			.from(bondRequirement)
			.innerJoin(sourceDocument, eq(bondRequirement.sourceId, sourceDocument.id))
			.where(eq(bondRequirement.id, id))
			.for('update');
		if (!row) return { ok: false, message: 'Record not found.' };
		// Auto-published records stay open until a person confirms or rejects them.
		if (row.bond.reviewedAt && row.bond.reviewedBy !== AUTO_REVIEWER) {
			return { ok: false, message: 'Record was already reviewed.' };
		}

		// Validate everything before writing, so a refused action leaves no trace.
		if (action === 'reject' && !reason?.trim()) {
			return { ok: false, message: 'Give a reason for rejecting.' };
		}
		// The public URL follows the name, so a rename resolves a slug clash.
		const slug = slugify(edited.bondName);
		if (!slug) return { ok: false, message: 'Bond name needs at least one letter or digit.' };
		if (action === 'approve') {
			const g = checkGrounding(edited, row.body);
			if (!g.ok) return { ok: false, message: `Grounding check failed: ${g.reason}.` };
			const [clash] = await tx
				.select({ id: bondRequirement.id })
				.from(bondRequirement)
				.where(
					and(
						eq(bondRequirement.state, row.bond.state),
						eq(bondRequirement.slug, slug),
						eq(bondRequirement.status, 'approved'),
						ne(bondRequirement.id, id)
					)
				);
			if (clash) {
				return {
					ok: false,
					message: `An approved record already uses this name (#${clash.id}). Rename this one, for example by adding the license type.`
				};
			}
		}

		for (const field of EDITABLE.filter((f) => show(row.bond[f]) !== show(edited[f]))) {
			await tx.insert(reviewEvent).values({
				requirementId: id,
				actor,
				action: 'edit',
				field,
				fromValue: show(row.bond[field]),
				toValue: show(edited[field])
			});
		}

		if (action === 'save') {
			await tx
				.update(bondRequirement)
				.set({ ...edited, slug })
				.where(eq(bondRequirement.id, id));
			return { ok: true };
		}

		const status = action === 'approve' ? 'approved' : 'rejected';
		await tx
			.update(bondRequirement)
			.set({
				...edited,
				slug,
				status,
				rejectReason: action === 'reject' ? reason!.trim() : null,
				reviewedBy: actor,
				reviewedAt: new Date()
			})
			.where(eq(bondRequirement.id, id));
		await tx.insert(reviewEvent).values({
			requirementId: id,
			actor,
			action,
			field: 'status',
			fromValue: row.bond.status,
			toValue: status
		});
		return { ok: true };
	});
}
