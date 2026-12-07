import { describe, expect, it } from 'vitest';
import type { ExtractedBond } from '../../app/src/lib/schema';
import { score } from '../src/score';

const body =
	'shall file a bond in the amount of ten thousand dollars and a bond of one thousand dollars.';
const bond = (amountCents: number | null, amountText: string | null, evidenceQuote: string) =>
	({
		bondName: 'Test bond',
		licenseType: 'Test license',
		activityKeywords: ['test'],
		amountCents,
		amountText,
		obligee: null,
		agency: null,
		citation: null,
		evidenceQuote
	}) satisfies ExtractedBond;

describe('score', () => {
	it('matches each expected amount once and counts extras and rejections', () => {
		const s = score(
			[1_000_000, 100_000],
			[
				bond(1_000_000, 'ten thousand dollars', 'a bond in the amount of ten thousand dollars'),
				bond(1_000_000, 'ten thousand dollars', 'a bond in the amount of ten thousand dollars'),
				bond(500_000, 'five thousand dollars', 'not in the source five thousand dollars')
			],
			body
		);
		expect(s).toEqual({ expected: 2, matched: 1, grounded: 2, rejected: 1, extra: 1 });
	});

	it('matches null when the source gives no single amount', () => {
		const s = score([null], [bond(null, null, 'shall file a bond')], body);
		expect(s.matched).toBe(1);
	});
});
