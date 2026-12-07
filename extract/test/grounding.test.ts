import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ExtractedBond } from '../../app/src/lib/schema';
import { checkGrounding } from '../../app/src/lib/grounding';
import { loadSource } from '../src/source';

const notary = await loadSource(join(import.meta.dirname, '..', 'sources', 'mo-notary-public.txt'));

const good: ExtractedBond = {
	bondName: 'Notary public bond',
	licenseType: 'Notary commission',
	activityKeywords: ['notary'],
	amountCents: 1_000_000,
	amountText: 'ten thousand dollar',
	obligee: null,
	agency: 'county clerk',
	citation: '486.615',
	evidenceQuote:
		'A notary commission shall not become effective until an oath of office and a ten thousand dollar bond have been presented to the county clerk of the county in which a person has been commissioned.'
};

describe('checkGrounding', () => {
	it('passes a record copied from the source', () => {
		expect(checkGrounding(good, notary.body)).toEqual({ ok: true, warnings: [] });
	});

	it('ignores whitespace differences', () => {
		const r = checkGrounding(
			{ ...good, evidenceQuote: good.evidenceQuote.replace(/ /g, '\n  ') },
			notary.body
		);
		expect(r.ok).toBe(true);
	});

	it('rejects a paraphrased quote', () => {
		const r = checkGrounding(
			{ ...good, evidenceQuote: 'A notary must file a $10,000 bond with the county clerk.' },
			notary.body
		);
		expect(r).toEqual({ ok: false, reason: 'evidence quote not found verbatim in source' });
	});

	it('rejects an amount that is not in the quote', () => {
		const r = checkGrounding({ ...good, amountText: 'fifteen thousand dollar' }, notary.body);
		expect(r.ok).toBe(false);
	});

	it('rejects cents that disagree with the amount text', () => {
		const r = checkGrounding({ ...good, amountCents: 10_000 }, notary.body);
		expect(r).toMatchObject({ ok: false, reason: expect.stringMatching(/does not match/) });
	});

	it('rejects fixed cents when the text states a range', async () => {
		const broker = await loadSource(
			join(import.meta.dirname, '..', 'sources', 'mo-mortgage-loan-broker.txt')
		);
		const quote =
			'The penal sum of the surety bond shall be maintained in an amount that reflects the dollar amount of loans originated by the residential mortgage loan broker as determined by the director but in no case shall be less than fifty thousand dollars or more than one million dollars.';
		const base = {
			...good,
			evidenceQuote: quote,
			amountText:
				'no case shall be less than fifty thousand dollars or more than one million dollars'
		};
		expect(checkGrounding({ ...base, amountCents: 5_000_000 }, broker.body).ok).toBe(false);
		expect(checkGrounding({ ...base, amountCents: null }, broker.body).ok).toBe(true);
	});

	it('flags an obligee the source does not state', () => {
		const r = checkGrounding({ ...good, obligee: 'State of Missouri' }, notary.body);
		expect(r).toEqual({ ok: true, warnings: ['obligee is not verbatim in the source'] });
	});
});

describe('citation warnings', () => {
	it('accepts a prefixed citation whose section number is in the text', () => {
		expect(checkGrounding({ ...good, citation: 'RSMo 486.615' }, notary.body)).toEqual({
			ok: true,
			warnings: []
		});
	});

	it('flags a section number from elsewhere', () => {
		const r = checkGrounding({ ...good, citation: 'RSMo 486.600' }, notary.body);
		expect(r).toEqual({ ok: true, warnings: ['citation section number is not in the source'] });
	});
});
