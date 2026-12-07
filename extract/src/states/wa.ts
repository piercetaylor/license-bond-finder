import { text } from '../revisor';
import { paramOf, type Adapter, type Section } from './types';

const RCW = 'https://app.leg.wa.gov/RCW/default.aspx';

/**
 * Sections on a full-chapter RCW page (`?cite=19.16&full=true`). Each starts at
 * `<a name='19.16.190'>`. Text is the RCW number, the caption, then each
 * `text-indent:0.5in` paragraph up to the history line.
 */
export function parseWaChapter(html: string): Section[] {
	const parts = html.split(/<a name=['"](\d+[A-Z]?\.\d+[A-Z]?\.\d+[A-Z]?)['"]\s*><\/a>/);
	const out: Section[] = [];
	for (let i = 1; i < parts.length; i += 2) {
		const section = parts[i]!;
		let seg = parts[i + 1]!;
		const history = seg.indexOf('<div style="margin-top:15pt');
		if (history !== -1) seg = seg.slice(0, history);
		const caption = text(/<\/h3><\/div><div><h3>([\s\S]*?)<\/h3>/.exec(seg)?.[1] ?? '');
		const paras = [...seg.matchAll(/<div style="text-indent:0\.5in;">([\s\S]*?)<\/div>/g)]
			.map((m) => text(m[1]!))
			.filter(Boolean);
		if (paras.length === 0) continue; // repealed or decodified: no text
		out.push({ section, caption, body: [`RCW ${section}`, caption, ...paras].join('\n\n') + '\n' });
	}
	return out;
}

const chapterOf = (section: string) => section.slice(0, section.lastIndexOf('.'));

/** Washington: app.leg.wa.gov. One page per chapter holds every section's text. */
export const wa: Adapter = {
	state: 'wa',
	prefix: 'wa-rcw',
	cite: 'RCW',
	sectionUrl: (section) => `${RCW}?cite=${section}`,
	sectionOf: (url) => {
		const s = paramOf(url, RCW, 'cite');
		return s && /^\d+[A-Z]?\.\d+[A-Z]?\.\d+[A-Z]?$/.test(s) ? s : null;
	},
	async chapters(fetchText) {
		const titles = new Set(
			[...(await fetchText(RCW)).matchAll(/default\.aspx\?cite=(\d+[A-Z]?)['"]/gi)].map(
				(m) => m[1]!
			)
		);
		const chapters = new Set<string>();
		for (const t of titles) {
			const page = await fetchText(`${RCW}?cite=${t}`);
			for (const m of page.matchAll(/default\.aspx\?cite=(\d+[A-Z]?\.\d+[A-Z]?)['"]/gi)) {
				chapters.add(m[1]!);
			}
		}
		return [...chapters];
	},
	async scanChapter(fetchText, chapter) {
		const html = await fetchText(`${RCW}?cite=${chapter}&full=true`);
		return parseWaChapter(html).filter((s) => /\bbond/i.test(s.body));
	},
	async fetchSection(fetchText, section) {
		const html = await fetchText(`${RCW}?cite=${chapterOf(section)}&full=true`);
		const found = parseWaChapter(html).find((s) => s.section === section);
		if (!found) throw new Error(`section ${section} not found in its chapter`);
		return found;
	}
};
