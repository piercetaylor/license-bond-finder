import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capture } from '../src/capture';
import { loadSource } from '../src/source';
import { chapterPath, fl, parseFlChapter } from '../src/states/fl';
import { parseWaChapter, wa } from '../src/states/wa';

const fixture = (name: string) => readFile(join(import.meta.dirname, 'fixtures', name), 'utf8');

describe('Washington', () => {
	it('splits a full chapter page into sections, stopping at the history line', async () => {
		const [first, second] = parseWaChapter(await fixture('wa-chapter.html'));
		expect(first).toEqual({
			section: '19.16.190',
			caption: 'Surety bond requirements—Cash deposit or securities—Exception.',
			body:
				'RCW 19.16.190\n\nSurety bond requirements—Cash deposit or securities—Exception.\n\n' +
				'(1) Except as limited by subsection (7) of this section, each applicant shall, at the time of applying for a license, file with the director a surety bond in the sum of five thousand dollars. The bond shall be annually renewable on January first of each year.\n\n' +
				'(6) All bonds given under this chapter shall be filed and held in the office of the director.\n'
		});
		expect(second?.body).toContain('the licensee & the surety.');
	});

	it('maps sections to URLs and back', () => {
		const url = wa.sectionUrl('19.16.190');
		expect(url).toBe('https://app.leg.wa.gov/RCW/default.aspx?cite=19.16.190');
		expect(wa.sectionOf(url)).toBe('19.16.190');
		expect(wa.sectionOf('https://app.leg.wa.gov/RCW/default.aspx?cite=19.16')).toBeNull();
		expect(wa.sectionOf('https://revisor.mo.gov/main/OneSection.aspx?section=1.010')).toBeNull();
	});

	it('lists chapters from the title pages', async () => {
		const pages: Record<string, string> = {
			'https://app.leg.wa.gov/RCW/default.aspx': `<a href="default.aspx?Cite=18">18</a><a href="default.aspx?Cite=28A">28A</a>`,
			'https://app.leg.wa.gov/RCW/default.aspx?cite=18': `<a href='http://app.leg.wa.gov/RCW/default.aspx?cite=18.04'>18.04</a>`,
			'https://app.leg.wa.gov/RCW/default.aspx?cite=28A': `<a href='http://app.leg.wa.gov/RCW/default.aspx?cite=28A.150'>28A.150</a>`
		};
		expect(await wa.chapters(async (u) => pages[u]!)).toEqual(['18.04', '28A.150']);
	});

	it('captures a bond section into a source file', async () => {
		const dir = await mkdtemp(join(tmpdir(), 'capture-wa-'));
		const html = await fixture('wa-chapter.html');
		const report = await capture({
			adapter: wa,
			fetchText: async (u) => {
				if (u !== 'https://app.leg.wa.gov/RCW/default.aspx?cite=19.16&full=true')
					throw new Error(u);
				return html;
			},
			dir,
			today: '2026-12-08',
			chapters: ['19.16']
		});
		// 19.16.200 names a surety too, so it is kept; the model and the reviewer sort it out.
		expect(report.added).toEqual(['wa-rcw-19.16.190.txt', 'wa-rcw-19.16.200.txt']);
		const s = await loadSource(join(dir, 'wa-rcw-19.16.190.txt'));
		expect(s.title).toBe(
			'RCW 19.16.190, Surety bond requirements—Cash deposit or securities—Exception'
		);
	});
});

describe('Florida', () => {
	it('splits a chapter page into sections with paragraph breaks', async () => {
		const [first, second] = parseFlChapter(await fixture('fl-chapter.html'));
		expect(first?.section).toBe('559.807');
		expect(first?.caption).toBe('Bond or other security required.');
		expect(first?.body).toMatch(/^559\.807 Bond or other security required\.—If the business/);
		expect(first?.body).toContain('not less than $50,000.\n');
		expect(first?.body).not.toContain('History');
		expect(second?.body).toBe(
			'559.809 Prohibited acts.—Business opportunity sellers shall not:\n\n' +
				'(1) Misrepresent the known required total investment.\n\n' +
				'(2) Fail to keep the bond:\n\n(a) in force; or\n'
		);
	});

	it('builds chapter paths and section URLs', () => {
		expect(chapterPath('559')).toBe('0500-0599/0559/0559');
		expect(chapterPath('1')).toBe('0000-0099/0001/0001');
		const url = fl.sectionUrl('559.807');
		expect(url).toBe(
			'https://www.leg.state.fl.us/statutes/index.cfm?App_mode=Display_Statute&URL=0500-0599/0559/Sections/0559.807.html'
		);
		expect(fl.sectionOf(url)).toBe('559.807');
	});

	it('lists chapters from the title index pages', async () => {
		const base = 'https://www.leg.state.fl.us/statutes/index.cfm';
		const pages: Record<string, string> = {
			[`${base}?Mode=View%20Statutes&Submenu=1&Tab=statutes`]:
				'<a href="index.cfm?App_mode=Display_Index&Title_Request=XXXIII#TitleXXXIII">',
			[`${base}?App_mode=Display_Index&Title_Request=XXXIII`]:
				'<a href="index.cfm?App_mode=Display_Statute&URL=0400-0499/0494/0494ContentsIndex.html&StatuteYear=2026">Chapter 494</a>'
		};
		expect(await fl.chapters(async (u) => pages[u]!)).toEqual(['494']);
	});
});
