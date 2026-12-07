const SMALL: Record<string, number> = {
	zero: 0,
	one: 1,
	two: 2,
	three: 3,
	four: 4,
	five: 5,
	six: 6,
	seven: 7,
	eight: 8,
	nine: 9,
	ten: 10,
	eleven: 11,
	twelve: 12,
	thirteen: 13,
	fourteen: 14,
	fifteen: 15,
	sixteen: 16,
	seventeen: 17,
	eighteen: 18,
	nineteen: 19,
	twenty: 20,
	thirty: 30,
	forty: 40,
	fifty: 50,
	sixty: 60,
	seventy: 70,
	eighty: 80,
	ninety: 90
};
const SCALE: Record<string, number> = { thousand: 1e3, million: 1e6, billion: 1e9 };

/** Parse a run of English number words ("one hundred thousand"). Null if none. */
function parseWords(words: string[]): number | null {
	let total = 0;
	let current = 0;
	let seen = false;
	for (const w of words) {
		if (w in SMALL) {
			current += SMALL[w]!;
		} else if (w === 'hundred') {
			current = (current || 1) * 100;
		} else if (w in SCALE) {
			total += (current || 1) * SCALE[w]!;
			current = 0;
		} else if (w === 'and' && seen) {
			continue;
		} else {
			return null;
		}
		seen = true;
	}
	return seen ? total + current : null;
}

/**
 * Dollar amounts stated in `text`, in cents, in order of appearance.
 * Handles "$75,000", "$1.5 million", "fifty thousand dollars", "ten thousand dollar bond".
 */
export function dollarAmounts(text: string): number[] {
	const out: { at: number; cents: number }[] = [];
	const lower = text.toLowerCase();

	for (const m of lower.matchAll(
		/\$\s?(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?(?:\s+(thousand|million|billion))?/g
	)) {
		const whole = Number(m[1]!.replace(/,/g, ''));
		const frac = m[2] ? Number(m[2].padEnd(2, '0')) / 100 : 0;
		const scale = m[3] ? SCALE[m[3]]! : 1;
		out.push({ at: m.index, cents: Math.round((whole + frac) * scale * 100) });
	}

	const wordRun = Object.keys(SMALL)
		.concat('hundred', 'thousand', 'million', 'billion', 'and')
		.join('|');
	const re = new RegExp(`\\b((?:(?:${wordRun})[\\s-]+)+)dollars?\\b`, 'g');
	for (const m of lower.matchAll(re)) {
		const words = m[1]!.trim().split(/[\s-]+/);
		while (words[0] === 'and') words.shift();
		const n = parseWords(words);
		if (n !== null) out.push({ at: m.index, cents: n * 100 });
	}

	return out.sort((a, b) => a.at - b.at).map((a) => a.cents);
}
