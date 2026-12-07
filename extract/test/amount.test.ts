import { describe, expect, it } from 'vitest';
import { dollarAmounts } from '../../app/src/lib/amount';

describe('dollarAmounts', () => {
	it.each([
		['fifty thousand dollars', [5_000_000]],
		['a ten thousand dollar bond', [1_000_000]],
		['One hundred thousand dollars otherwise', [10_000_000]],
		['twenty thousand dollars per location', [2_000_000]],
		['$75,000', [7_500_000]],
		['$1.5 million', [150_000_000]],
		['$500', [50_000]],
		['three hundred forty-seven dollars', [34_700]],
		['less than fifty thousand dollars or more than one million dollars', [5_000_000, 100_000_000]],
		['ten thousand dollars and ... one thousand dollars', [1_000_000, 100_000]],
		['in the penal sum', []],
		['the amount of the bond', []]
	])('%s', (text, expected) => {
		expect(dollarAmounts(text)).toEqual(expected);
	});
});
