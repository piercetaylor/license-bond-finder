import { sql } from 'drizzle-orm';
import {
	bigint,
	char,
	check,
	date,
	index,
	integer,
	pgEnum,
	pgTable,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { STATUSES } from '../../schema';

export const requirementStatus = pgEnum('requirement_status', STATUSES);
export const reviewAction = pgEnum('review_action', ['approve', 'reject', 'edit']);

/** Saved text of one government page. Extraction and review read from here. */
export const sourceDocument = pgTable('source_document', {
	id: integer().primaryKey().generatedAlwaysAsIdentity(),
	/** File name in extract/sources without extension, e.g. `mo-motor-vehicle-dealer`. */
	key: text().notNull().unique(),
	url: text().notNull(),
	title: text().notNull(),
	retrievedOn: date({ mode: 'string' }).notNull(),
	body: text().notNull(),
	sha256: char({ length: 64 }).notNull()
});

export const bondRequirement = pgTable(
	'bond_requirement',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		state: char({ length: 2 }).notNull(),
		slug: text().notNull(),
		bondName: text().notNull(),
		licenseType: text().notNull(),
		activityKeywords: text()
			.array()
			.notNull()
			.default(sql`'{}'::text[]`),
		amountCents: bigint({ mode: 'number' }),
		amountText: text(),
		obligee: text(),
		agency: text(),
		citation: text(),
		sourceId: integer()
			.notNull()
			.references(() => sourceDocument.id, { onDelete: 'restrict' }),
		evidenceQuote: text().notNull(),
		status: requirementStatus().notNull().default('extracted'),
		/** Why the grounding check or a reviewer rejected the record. */
		rejectReason: text(),
		model: text().notNull(),
		extractedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
		reviewedBy: text(),
		reviewedAt: timestamp({ withTimezone: true })
	},
	(t) => [
		// Only one approved record per state and slug; drafts may repeat.
		uniqueIndex('bond_requirement_approved_slug')
			.on(t.state, t.slug)
			.where(sql`${t.status} = 'approved'`),
		index('bond_requirement_state_status').on(t.state, t.status),
		check('amount_cents_positive', sql`${t.amountCents} IS NULL OR ${t.amountCents} > 0`),
		check('amount_text_with_cents', sql`${t.amountCents} IS NULL OR ${t.amountText} IS NOT NULL`),
		check(
			'reviewed_when_approved',
			sql`${t.status} <> 'approved' OR (${t.reviewedBy} IS NOT NULL AND ${t.reviewedAt} IS NOT NULL)`
		)
	]
);

/** Append-only audit log. A trigger in the migrations blocks UPDATE and DELETE. */
export const reviewEvent = pgTable(
	'review_event',
	{
		id: integer().primaryKey().generatedAlwaysAsIdentity(),
		requirementId: integer()
			.notNull()
			.references(() => bondRequirement.id, { onDelete: 'restrict' }),
		actor: text().notNull(),
		action: reviewAction().notNull(),
		field: text(),
		fromValue: text(),
		toValue: text(),
		at: timestamp({ withTimezone: true }).notNull().defaultNow()
	},
	(t) => [index('review_event_requirement').on(t.requirementId)]
);

export type SourceDocument = typeof sourceDocument.$inferSelect;
export type BondRequirement = typeof bondRequirement.$inferSelect;
export type NewBondRequirement = typeof bondRequirement.$inferInsert;
export type ReviewEvent = typeof reviewEvent.$inferSelect;
