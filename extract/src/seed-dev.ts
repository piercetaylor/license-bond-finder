/**
 * Development and test data only. Inserts a few approved records copied from
 * saved sources so pages and browser tests have something to show. Each record
 * must pass the grounding check. Never run against production.
 */
import { drizzle } from 'drizzle-orm/postgres-js';
import { join } from 'node:path';
import postgres from 'postgres';
import { slugify, type ExtractedBond } from '../../app/src/lib/schema';
import { bondRequirement, sourceDocument } from '../../app/src/lib/server/db/schema';
import { checkGrounding } from '../../app/src/lib/grounding';
import { loadSource } from './source';
import { stateOf } from './store';

const records: Record<string, ExtractedBond[]> = {
	'mo-notary-public': [
		{
			bondName: 'Notary public bond',
			licenseType: 'Notary public commission',
			activityKeywords: ['notary', 'notary public'],
			amountCents: 1_000_000,
			amountText: 'ten thousand dollar',
			obligee: null,
			agency: 'county clerk',
			citation: 'RSMo 486.615',
			evidenceQuote:
				'A notary commission shall not become effective until an oath of office and a ten thousand dollar bond have been presented to the county clerk of the county in which a person has been commissioned.'
		}
	],
	'mo-motor-vehicle-dealer': [
		{
			bondName: 'Motor vehicle dealer bond',
			licenseType: 'Motor vehicle dealer license',
			activityKeywords: ['used car dealer', 'car dealer', 'boat dealer', 'trailer dealer'],
			amountCents: 5_000_000,
			amountText: 'fifty thousand dollars',
			obligee: 'state of Missouri',
			agency: 'department',
			citation: 'RSMo 301.560',
			evidenceQuote:
				'Every applicant as a new motor vehicle franchise dealer, a used motor vehicle dealer, a powersport dealer, a wholesale motor vehicle dealer, trailer dealer, or boat dealer shall furnish with the application a corporate surety bond or an irrevocable letter of credit as defined in section 400.5-102, issued by any state or federal financial institution in the penal sum of fifty thousand dollars on a form approved by the department.'
		}
	],
	'mo-debt-adjuster': [
		{
			bondName: 'Debt adjuster bond',
			licenseType: 'Debt adjuster license',
			activityKeywords: ['debt adjuster', 'debt settlement'],
			amountCents: null,
			amountText:
				'Fifty thousand dollars if the applicant declares that the operation will handle no consumer monies; or (2) One hundred thousand dollars otherwise.',
			obligee: null,
			agency: null,
			citation: 'RSMo 425.027',
			evidenceQuote:
				'Each initial license application shall be accompanied by a surety bond in the principal sum in accordance with the following categories: (1) Fifty thousand dollars if the applicant declares that the operation will handle no consumer monies; or (2) One hundred thousand dollars otherwise.'
		}
	],
	'us-freight-broker': [
		{
			bondName: 'Freight broker bond (BMC-84)',
			licenseType: 'FMCSA property broker registration',
			activityKeywords: ['freight broker', 'truck broker', 'broker'],
			amountCents: 7_500_000,
			amountText: '$75,000',
			obligee: null,
			agency: 'FMCSA',
			citation: '49 CFR 387.307',
			evidenceQuote: 'A broker must have a surety bond or trust fund of $75,000 in effect.'
		}
	]
};

async function main() {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error('DATABASE_URL is not set');
	if (process.env.NODE_ENV === 'production')
		throw new Error('seed-dev refuses to run in production');
	const sql = postgres(url, { max: 1 });
	const db = drizzle(sql, { casing: 'snake_case' });
	try {
		for (const [key, bonds] of Object.entries(records)) {
			const src = await loadSource(join(import.meta.dirname, '..', 'sources', `${key}.txt`));
			const values = {
				key,
				url: src.url,
				title: src.title,
				retrievedOn: src.retrievedOn,
				body: src.body,
				sha256: src.sha256
			};
			const [doc] = await db
				.insert(sourceDocument)
				.values(values)
				.onConflictDoUpdate({ target: sourceDocument.key, set: values })
				.returning({ id: sourceDocument.id });
			for (const b of bonds) {
				const g = checkGrounding(b, src.body);
				if (!g.ok) throw new Error(`${key}: ${b.bondName}: ${g.reason}`);
				await db
					.insert(bondRequirement)
					.values({
						...b,
						state: stateOf(key),
						slug: slugify(b.bondName),
						sourceId: doc!.id,
						status: 'approved',
						model: 'seed-dev',
						reviewedBy: 'seed-dev',
						reviewedAt: new Date()
					})
					.onConflictDoNothing();
				console.log(`approved ${key}: ${b.bondName}`);
			}
		}
	} finally {
		await sql.end();
	}
}

main().catch((err: unknown) => {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
});
