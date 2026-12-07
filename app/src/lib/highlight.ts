const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Split `body` around the first occurrence of `quote`, ignoring whitespace
 * differences. Returns null when the quote is not in the body.
 */
export function locate(body: string, quote: string): [string, string, string] | null {
	const words = quote.trim().split(/\s+/).filter(Boolean);
	if (!words.length) return null;
	const m = new RegExp(words.map(escapeRe).join('\\s+')).exec(body);
	if (!m) return null;
	return [body.slice(0, m.index), m[0], body.slice(m.index + m[0].length)];
}
