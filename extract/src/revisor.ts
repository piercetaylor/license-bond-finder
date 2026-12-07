/** Parse pages from revisor.mo.gov (Revised Statutes of Missouri). No HTML library: the markup is regular. */

export const REVISOR = 'https://revisor.mo.gov';
export const sectionUrl = (section: string) => `${REVISOR}/main/OneSection.aspx?section=${section}`;
export const chapterUrl = (chapter: string) => `${REVISOR}/main/OneChapter.aspx?chapter=${chapter}`;

const NAMED: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	sect: '§',
	mdash: '—',
	ndash: '–',
	rsquo: '’',
	lsquo: '‘',
	rdquo: '”',
	ldquo: '“',
	shy: '\u00ad',
	ensp: '\u2002',
	emsp: '\u2003',
	thinsp: '\u2009',
	copy: '©',
	reg: '®',
	para: '¶',
	frac12: '½',
	frac14: '¼',
	frac34: '¾',
	deg: '°',
	cent: '¢'
};

/** Decode HTML entities. Throws on an unknown named entity rather than guess. */
export function decode(s: string): string {
	return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (_, e: string) => {
		if (e[0] === '#') {
			const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
			return String.fromCodePoint(n);
		}
		const v = NAMED[e.toLowerCase()];
		if (v === undefined) throw new Error(`unknown HTML entity &${e};`);
		return v;
	});
}

export const text = (html: string) =>
	decode(html.replace(/<[^>]*>/g, ''))
		.replace(/\s+/g, ' ')
		.trim();

/**
 * Section body: every <p class="norm">, tags removed, whitespace collapsed,
 * paragraphs joined by a blank line. Same result as the console snippet in
 * sources/README.md.
 */
export function parseSection(html: string): { caption: string; body: string } {
	const raw = [...html.matchAll(/<p class="norm"[^>]*>([\s\S]*?)<\/p>/g)].map((m) => m[1]!);
	const paras = raw.map(text).filter(Boolean);
	if (paras.length === 0) throw new Error('no statute text found');
	// The caption is the bold lead-in: "486.615. Caption — ". It may hold one nested <span>.
	const bold = /<span class="bold">((?:<span>[\s\S]*?<\/span>|[\s\S])*?)<\/span>/.exec(
		raw[0]!
	)?.[1];
	const caption = bold
		? text(bold)
				.replace(/^[\d.A-Za-z-]+\.\s*/, '')
				.replace(/\s*—$/, '')
		: '';
	return { caption, body: paras.join('\n\n') + '\n' };
}

/** Sections listed on a chapter page, with their (possibly shortened) captions. */
export function parseChapter(html: string): { section: string; caption: string }[] {
	return [
		...html.matchAll(
			/PageSelect\.aspx\?section=([\d.A-Za-z-]+)[^>]*>[\s\S]*?<\/a>\s*<\/td>\s*<td[^>]*>([\s\S]*?)<\/td>/g
		)
	].map((m) => ({ section: m[1]!, caption: text(m[2]!.replace(/<span[\s\S]*?<\/span>/g, '')) }));
}

/** Chapters linked from the home page. */
export function parseChapterList(html: string): string[] {
	return [
		...new Set([...html.matchAll(/OneChapter\.aspx\?chapter=([0-9A-Za-z.]+)/g)].map((m) => m[1]!))
	];
}
