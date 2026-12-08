import { z } from 'zod';

/**
 * Shared shape of a bond requirement. Used by the extraction CLI (as the
 * Claude tool input schema), the JSON API, and the UI.
 */

export const STATES = [
	'AL',
	'AK',
	'AZ',
	'AR',
	'CA',
	'CO',
	'CT',
	'DE',
	'DC',
	'FL',
	'GA',
	'HI',
	'ID',
	'IL',
	'IN',
	'IA',
	'KS',
	'KY',
	'LA',
	'ME',
	'MD',
	'MA',
	'MI',
	'MN',
	'MS',
	'MO',
	'MT',
	'NE',
	'NV',
	'NH',
	'NJ',
	'NM',
	'NY',
	'NC',
	'ND',
	'OH',
	'OK',
	'OR',
	'PA',
	'RI',
	'SC',
	'SD',
	'TN',
	'TX',
	'UT',
	'VT',
	'VA',
	'WA',
	'WV',
	'WI',
	'WY'
] as const;

/** reviewed_by on records published by the extractor without a person. */
export const AUTO_REVIEWER = 'auto';

/** `US` marks a federal requirement that applies in every state. */
export const JURISDICTIONS = [...STATES, 'US'] as const;
export const jurisdiction = z.enum(JURISDICTIONS);
export type Jurisdiction = z.infer<typeof jurisdiction>;

export const STATE_NAMES: Record<Jurisdiction, string> = {
	AL: 'Alabama',
	AK: 'Alaska',
	AZ: 'Arizona',
	AR: 'Arkansas',
	CA: 'California',
	CO: 'Colorado',
	CT: 'Connecticut',
	DE: 'Delaware',
	DC: 'District of Columbia',
	FL: 'Florida',
	GA: 'Georgia',
	HI: 'Hawaii',
	ID: 'Idaho',
	IL: 'Illinois',
	IN: 'Indiana',
	IA: 'Iowa',
	KS: 'Kansas',
	KY: 'Kentucky',
	LA: 'Louisiana',
	ME: 'Maine',
	MD: 'Maryland',
	MA: 'Massachusetts',
	MI: 'Michigan',
	MN: 'Minnesota',
	MS: 'Mississippi',
	MO: 'Missouri',
	MT: 'Montana',
	NE: 'Nebraska',
	NV: 'Nevada',
	NH: 'New Hampshire',
	NJ: 'New Jersey',
	NM: 'New Mexico',
	NY: 'New York',
	NC: 'North Carolina',
	ND: 'North Dakota',
	OH: 'Ohio',
	OK: 'Oklahoma',
	OR: 'Oregon',
	PA: 'Pennsylvania',
	RI: 'Rhode Island',
	SC: 'South Carolina',
	SD: 'South Dakota',
	TN: 'Tennessee',
	TX: 'Texas',
	UT: 'Utah',
	VT: 'Vermont',
	VA: 'Virginia',
	WA: 'Washington',
	WV: 'West Virginia',
	WI: 'Wisconsin',
	WY: 'Wyoming',
	US: 'Federal'
};

export const STATUSES = ['extracted', 'approved', 'rejected'] as const;
export const status = z.enum(STATUSES);
export type Status = z.infer<typeof status>;

const text = z.string().trim().min(1);

/**
 * What the model returns for one bond. Fields the source does not state are
 * null. Source URL and retrieval date come from the source file, not the model.
 */
export const extractedBond = z
	.object({
		bondName: text.describe('Bond name as the source states it'),
		licenseType: text.describe('License or permit the bond is a condition of'),
		activityKeywords: z
			.array(text)
			.min(1)
			.max(10)
			.describe('Plain words a business owner would search for, e.g. "used car dealer"'),
		amountCents: z
			.number()
			.int()
			.positive()
			.nullable()
			.describe('Fixed amount in cents. Null if the source gives a formula, a range, or no amount'),
		amountText: text
			.nullable()
			.describe('Amount, formula, or range copied exactly from the source. Null if not stated'),
		obligee: text.nullable().describe('Who the bond protects or runs to, as stated'),
		agency: text.nullable().describe('Agency that issues the license or receives the bond'),
		citation: text.nullable().describe('Statute or rule citation, e.g. "RSMo 301.560"'),
		evidenceQuote: text.describe(
			'One or more consecutive sentences copied verbatim from the source that state the amount and obligee'
		)
	})
	.refine((b) => b.amountCents === null || b.amountText !== null, {
		message: 'amountText is required when amountCents is set',
		path: ['amountText']
	});
export type ExtractedBond = z.infer<typeof extractedBond>;

/** Public record served by the API and pages. Approved records only. */
export const publicBond = z.object({
	state: jurisdiction,
	slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
	bondName: z.string(),
	licenseType: z.string(),
	activityKeywords: z.array(z.string()),
	amountCents: z.number().int().nullable(),
	amountText: z.string().nullable(),
	obligee: z.string().nullable(),
	agency: z.string().nullable(),
	citation: z.string().nullable(),
	evidenceQuote: z.string(),
	sourceTitle: z.string(),
	sourceUrl: z.url(),
	sourceRetrievedOn: z.iso.date()
});
export type PublicBond = z.infer<typeof publicBond>;

/** Lowercase, hyphenated slug from a bond name. */
export function slugify(value: string): string {
	return value
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}
