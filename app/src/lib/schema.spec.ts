import { describe, expect, it } from 'vitest';
import { extractedBond, slugify } from './schema';

const valid = {
	bondName: 'Motor vehicle dealer bond',
	licenseType: 'Motor vehicle dealer license',
	activityKeywords: ['used car dealer'],
	amountCents: 5_000_000,
	amountText: 'fifty thousand dollars',
	obligee: 'State of Missouri',
	agency: 'Missouri Department of Revenue',
	citation: 'RSMo 301.560',
	evidenceQuote: 'A bond in the amount of fifty thousand dollars.'
};

describe('extractedBond', () => {
	it('accepts a complete record', () => {
		expect(extractedBond.parse(valid)).toEqual(valid);
	});

	it('accepts nulls for fields the source does not state', () => {
		const r = extractedBond.safeParse({
			...valid,
			amountCents: null,
			amountText: null,
			obligee: null,
			agency: null,
			citation: null
		});
		expect(r.success).toBe(true);
	});

	it('rejects cents without the verbatim amount text', () => {
		const r = extractedBond.safeParse({ ...valid, amountText: null });
		expect(r.success).toBe(false);
	});

	it('rejects a missing evidence quote', () => {
		const r = extractedBond.safeParse({ ...valid, evidenceQuote: '  ' });
		expect(r.success).toBe(false);
	});

	it('rejects fractional cents', () => {
		const r = extractedBond.safeParse({ ...valid, amountCents: 10.5 });
		expect(r.success).toBe(false);
	});
});

describe('slugify', () => {
	it.each([
		['Motor Vehicle Dealer Bond', 'motor-vehicle-dealer-bond'],
		['  Notary (Public) — Bond ', 'notary-public-bond'],
		['Café licence', 'cafe-licence']
	])('%s -> %s', (input, expected) => {
		expect(slugify(input)).toBe(expected);
	});
});
