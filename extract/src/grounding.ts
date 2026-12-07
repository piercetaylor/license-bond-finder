import type { ExtractedBond } from '../../app/src/lib/schema';
import { dollarAmounts } from './amount';

export type Grounding = { ok: true; warnings: string[] } | { ok: false; reason: string };

/** Collapse whitespace so line wrapping in the source cannot break a match. */
export const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/**
 * Deterministic check that a model record is supported by the source text.
 * No model involved. A failure means the record is stored as rejected.
 *
 * 1. evidenceQuote appears verbatim in the source.
 * 2. amountText, when set, appears verbatim inside evidenceQuote.
 * 3. amountCents, when set, equals the single dollar amount stated in amountText.
 *
 * Obligee, agency, and citation are not required to be verbatim. If they do not
 * appear in the source they are flagged for the reviewer, not rejected.
 */
export function checkGrounding(bond: ExtractedBond, sourceBody: string): Grounding {
	const source = norm(sourceBody);
	const quote = norm(bond.evidenceQuote);

	if (!source.includes(quote)) {
		return { ok: false, reason: 'evidence quote not found verbatim in source' };
	}

	if (bond.amountText !== null) {
		if (!quote.includes(norm(bond.amountText))) {
			return { ok: false, reason: 'amount text not found inside evidence quote' };
		}
	}

	if (bond.amountCents !== null) {
		const stated = dollarAmounts(bond.amountText ?? '');
		if (stated.length !== 1) {
			return {
				ok: false,
				reason: `amount text states ${stated.length} dollar amounts; a fixed amount needs exactly one`
			};
		}
		if (stated[0] !== bond.amountCents) {
			return {
				ok: false,
				reason: `amountCents ${bond.amountCents} does not match amount text (${stated[0]})`
			};
		}
	}

	const lowerSource = source.toLowerCase();
	const warnings: string[] = [];
	for (const f of ['obligee', 'agency'] as const) {
		const v = bond[f];
		if (v !== null && !lowerSource.includes(norm(v).toLowerCase())) {
			warnings.push(`${f} is not verbatim in the source`);
		}
	}
	// Citations add a prefix the text omits ("RSMo", "49 CFR"), so match section numbers only.
	if (bond.citation !== null) {
		const sections = bond.citation.match(/\d+(?:\.[\d-]+)+/g) ?? [];
		if (!sections.some((n) => source.includes(n))) {
			warnings.push('citation section number is not in the source');
		}
	}

	return { ok: true, warnings };
}
