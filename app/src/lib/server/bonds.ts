import { and, asc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { Jurisdiction, PublicBond } from '../schema';
import { bondRequirement, sourceDocument } from './db/schema';

type Db = PostgresJsDatabase<Record<string, unknown>>;

const columns = {
	state: bondRequirement.state,
	slug: bondRequirement.slug,
	bondName: bondRequirement.bondName,
	licenseType: bondRequirement.licenseType,
	activityKeywords: bondRequirement.activityKeywords,
	amountCents: bondRequirement.amountCents,
	amountText: bondRequirement.amountText,
	obligee: bondRequirement.obligee,
	agency: bondRequirement.agency,
	citation: bondRequirement.citation,
	evidenceQuote: bondRequirement.evidenceQuote,
	sourceTitle: sourceDocument.title,
	sourceUrl: sourceDocument.url,
	sourceRetrievedOn: sourceDocument.retrievedOn
};

/** Escape LIKE wildcards in user input. */
const likeEscape = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Approved bonds for a state, plus federal (`US`) bonds that apply everywhere.
 * `q` matches bond name, license type, or any activity keyword, case-insensitive.
 */
export async function searchBonds(db: Db, state: Jurisdiction, q?: string): Promise<PublicBond[]> {
	const term = q?.trim().slice(0, 100);
	const filters = [
		eq(bondRequirement.status, 'approved'),
		inArray(bondRequirement.state, state === 'US' ? ['US'] : [state, 'US'])
	];
	if (term) {
		const pattern = `%${likeEscape(term)}%`;
		filters.push(
			or(
				ilike(bondRequirement.bondName, pattern),
				ilike(bondRequirement.licenseType, pattern),
				sql`exists (select 1 from unnest(${bondRequirement.activityKeywords}) k where k ilike ${pattern})`
			)!
		);
	}
	const rows = await db
		.select(columns)
		.from(bondRequirement)
		.innerJoin(sourceDocument, eq(bondRequirement.sourceId, sourceDocument.id))
		.where(and(...filters))
		.orderBy(sql`${bondRequirement.state} = 'US'`, asc(bondRequirement.bondName));
	return rows as PublicBond[];
}

export async function getBond(
	db: Db,
	state: Jurisdiction,
	slug: string
): Promise<PublicBond | null> {
	const [row] = await db
		.select(columns)
		.from(bondRequirement)
		.innerJoin(sourceDocument, eq(bondRequirement.sourceId, sourceDocument.id))
		.where(
			and(
				eq(bondRequirement.status, 'approved'),
				eq(bondRequirement.state, state),
				eq(bondRequirement.slug, slug)
			)
		);
	return (row as PublicBond | undefined) ?? null;
}

/** States with at least one approved bond, with counts. */
export async function coveredStates(db: Db): Promise<{ state: Jurisdiction; count: number }[]> {
	const rows = await db
		.select({ state: bondRequirement.state, count: sql<number>`count(*)::int` })
		.from(bondRequirement)
		.where(eq(bondRequirement.status, 'approved'))
		.groupBy(bondRequirement.state)
		.orderBy(asc(bondRequirement.state));
	return rows as { state: Jurisdiction; count: number }[];
}
