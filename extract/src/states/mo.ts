import {
	REVISOR,
	chapterUrl,
	parseChapter,
	parseChapterList,
	parseSection,
	sectionUrl
} from '../revisor';
import { paramOf, type Adapter, type Scanned } from './types';

export const CAPTION = /\bbond|\bsurety/i;

/** Missouri: revisor.mo.gov. Chapter pages list captions only, so fetch the sections whose caption mentions a bond. */
export const mo: Adapter = {
	state: 'mo',
	prefix: 'mo-rsmo',
	cite: 'RSMo',
	sectionUrl,
	sectionOf: (url) => paramOf(url, `${REVISOR}/main/OneSection.aspx`, 'section'),
	chapters: async (fetchText) => parseChapterList(await fetchText(`${REVISOR}/main/Home.aspx`)),
	async scanChapter(fetchText, chapter) {
		const out: Scanned[] = [];
		for (const row of parseChapter(await fetchText(chapterUrl(chapter)))) {
			if (!CAPTION.test(row.caption)) continue;
			try {
				out.push(await this.fetchSection(fetchText, row.section));
			} catch (e) {
				out.push({ section: row.section, error: (e as Error).message });
			}
		}
		return out;
	},
	async fetchSection(fetchText, section) {
		return { section, ...parseSection(await fetchText(sectionUrl(section))) };
	}
};
