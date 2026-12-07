import { checkGrounding } from '../../app/src/lib/grounding';
import type { ExtractedBond } from '../../app/src/lib/schema';

export type Score = {
	expected: number;
	matched: number;
	grounded: number;
	rejected: number;
	extra: number;
};

/**
 * Compare one source's records with the hand-read amounts. A record counts only
 * if it passes the grounding check. Each expected amount (or null) matches at
 * most one grounded record with the same amountCents.
 */
export function score(
	expected: (number | null)[],
	bonds: ExtractedBond[],
	sourceBody: string
): Score {
	const grounded = bonds.filter((b) => checkGrounding(b, sourceBody).ok);
	const pool = grounded.map((b) => b.amountCents ?? null);
	let matched = 0;
	for (const want of expected) {
		const i = pool.indexOf(want);
		if (i >= 0) {
			matched += 1;
			pool.splice(i, 1);
		}
	}
	return {
		expected: expected.length,
		matched,
		grounded: grounded.length,
		rejected: bonds.length - grounded.length,
		extra: pool.length
	};
}
