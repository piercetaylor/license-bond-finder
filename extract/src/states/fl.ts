import { text } from '../revisor';
import { type Adapter, type Section } from './types';

const BASE = 'https://www.leg.state.fl.us/statutes/index.cfm';
const pad = (n: number) => String(n).padStart(4, '0');

/** `559` → `0500-0599/0559/0559`, the path Online Sunshine uses for a chapter. */
export function chapterPath(chapter: string): string {
	const m = /^(\d+)([A-Z]?)$/.exec(chapter);
	if (!m) throw new Error(`bad Florida chapter: ${chapter}`);
	const n = Number(m[1]);
	const lo = Math.floor(n / 100) * 100;
	const ch = pad(n) + m[2];
	return `${pad(lo)}-${pad(lo + 99)}/${ch}/${ch}`;
}

const BLOCK =
	/<div class="(?:Subsection|Paragraph|SubParagraph|SubSubParagraph|SubSubSubParagraph)">/g;

/**
 * Sections on a full-chapter page. Each is a `<div class="Section">` ending at its
 * History. Paragraph breaks fall at each subsection, paragraph, and subparagraph.
 */
export function parseFlChapter(html: string): Section[] {
	const out: Section[] = [];
	for (const seg of html.split('<div class="Section">').slice(1)) {
		const section = /^<span class="SectionNumber">([\d.A-Za-z]+)/.exec(seg)?.[1];
		if (!section) continue;
		const end = seg.indexOf('<div class="History">');
		const body = (end === -1 ? seg : seg.slice(0, end))
			.replace(BLOCK, '\u0000')
			.split('\u0000')
			.map(text)
			.filter(Boolean);
		if (body.length === 0) continue;
		const caption = text(/class="CatchlineText">([\s\S]*?)<\/span>/.exec(seg)?.[1] ?? '');
		out.push({ section, caption, body: body.join('\n\n') + '\n' });
	}
	return out;
}

const chapterOf = (section: string) => section.slice(0, section.indexOf('.'));

/** Florida: Online Sunshine (leg.state.fl.us). One page per chapter holds every section. */
export const fl: Adapter = {
	state: 'fl',
	prefix: 'fl-stat',
	cite: 'Fla. Stat.',
	sectionUrl: (section) => {
		const p = chapterPath(chapterOf(section));
		const cut = p.lastIndexOf('/');
		const rest = section.slice(section.indexOf('.') + 1);
		return `${BASE}?App_mode=Display_Statute&URL=${p.slice(0, cut)}/Sections/${p.slice(cut + 1)}.${rest}.html`;
	},
	sectionOf: (url) => {
		const m =
			/^https:\/\/www\.leg\.state\.fl\.us\/statutes\/index\.cfm\?App_mode=Display_Statute&URL=\d{4}-\d{4}\/\d{4}[A-Z]?\/Sections\/0*(\d+[A-Z]?\.[\dA-Za-z]+)\.html$/.exec(
				url
			);
		return m ? m[1]! : null;
	},
	async chapters(fetchText) {
		const index = await fetchText(`${BASE}?Mode=View%20Statutes&Submenu=1&Tab=statutes`);
		const titles = [...new Set([...index.matchAll(/Title_Request=([IVXLC]+)/g)].map((m) => m[1]!))];
		const chapters = new Set<string>();
		for (const t of titles) {
			const page = await fetchText(`${BASE}?App_mode=Display_Index&Title_Request=${t}`);
			for (const m of page.matchAll(
				/URL=\d{4}-\d{4}\/\d{4}[A-Z]?\/0*(\d+[A-Z]?)ContentsIndex\.html/g
			)) {
				chapters.add(m[1]!);
			}
		}
		return [...chapters];
	},
	async scanChapter(fetchText, chapter) {
		const html = await fetchText(
			`${BASE}?App_mode=Display_Statute&URL=${chapterPath(chapter)}.html`
		);
		return parseFlChapter(html).filter((s) => /\bbond/i.test(s.body));
	},
	async fetchSection(fetchText, section) {
		const html = await fetchText(
			`${BASE}?App_mode=Display_Statute&URL=${chapterPath(chapterOf(section))}.html`
		);
		const found = parseFlChapter(html).find((s) => s.section === section);
		if (!found) throw new Error(`section ${section} not found in its chapter`);
		return found;
	}
};
