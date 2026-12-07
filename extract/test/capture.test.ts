import { copyFile, mkdtemp, readFile, readdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { capture, isLicenseBond, summary } from '../src/capture';
import { mo } from '../src/states/mo';
import { loadSource } from '../src/source';
import { REVISOR, chapterUrl, sectionUrl } from '../src/revisor';

const fixtures = join(import.meta.dirname, 'fixtures');
const sources = join(import.meta.dirname, '..', 'sources');

const section = (lead: string, ...paras: string[]) =>
	`<p class="norm"><span class="bold">${lead} — </span>${paras[0]}</p>` +
	paras
		.slice(1)
		.map((p) => `<p class="norm">${p}</p>`)
		.join('');

async function setup() {
	const dir = await mkdtemp(join(tmpdir(), 'capture-'));
	await copyFile(join(sources, 'mo-notary-public.txt'), join(dir, 'mo-notary-public.txt'));
	const pages: Record<string, string> = {
		[`${REVISOR}/main/Home.aspx`]:
			'<a href="OneChapter.aspx?chapter=486">486</a><a href="OneChapter.aspx?chapter=900">900</a>',
		[chapterUrl('486')]: await readFile(join(fixtures, 'rsmo-chapter.html'), 'utf8'),
		[chapterUrl('900')]:
			'<a href="/main/PageSelect.aspx?section=900.010&amp;bid=1">900.010</a></td><td>Licensed brokers, surety bond required.</td>' +
			'<a href="/main/PageSelect.aspx?section=900.020&amp;bid=2">900.020</a></td><td>Revenue bonds, issuance.</td>',
		[sectionUrl('486.615')]: await readFile(join(fixtures, 'rsmo-486.615.html'), 'utf8'),
		[sectionUrl('900.010')]: section(
			'900.010. Licensed brokers, surety bond required.',
			'Each applicant for a broker license shall file a surety bond of fifty thousand dollars.'
		),
		[sectionUrl('900.020')]: section(
			'900.020. Revenue bonds, issuance.',
			'The commission may issue revenue bonds and hold a permit.'
		)
	};
	const fetched: string[] = [];
	const fetchText = async (url: string) => {
		fetched.push(url);
		const page = pages[url];
		if (page === undefined) throw new Error(`HTTP 404 ${url}`);
		return page;
	};
	return { dir, pages, fetched, fetchText };
}

describe('capture', () => {
	it('adds licence bond sections, skips public finance, keeps unchanged files', async () => {
		const { dir, fetched, fetchText } = await setup();
		const report = await capture({ adapter: mo, fetchText, dir, today: '2026-12-08' });

		expect(report).toMatchObject({
			added: ['mo-rsmo-900.010.txt'],
			updated: [],
			unchanged: ['mo-notary-public.txt'],
			skipped: 1,
			failed: []
		});
		// 486.600 has no bond in its caption, so it is never fetched.
		expect(fetched).not.toContain(sectionUrl('486.600'));

		const added = await loadSource(join(dir, 'mo-rsmo-900.010.txt'));
		expect(added).toMatchObject({
			url: sectionUrl('900.010'),
			title: 'RSMo 900.010, Licensed brokers, surety bond required',
			retrievedOn: '2026-12-08',
			scope: 'full section'
		});
		expect(added.body).toContain('fifty thousand dollars');
		expect((await readdir(dir)).sort()).toEqual(['mo-notary-public.txt', 'mo-rsmo-900.010.txt']);
	});

	it('rewrites a full section whose page text changed, keeping its name and title', async () => {
		const { dir, pages, fetchText } = await setup();
		pages[sectionUrl('486.615')] = section(
			'486.615. Commission.',
			'A fifteen thousand dollar bond.'
		);
		const report = await capture({
			adapter: mo,
			fetchText,
			dir,
			today: '2026-12-08',
			chapters: ['486']
		});

		expect(report.updated).toEqual(['mo-notary-public.txt']);
		const s = await loadSource(join(dir, 'mo-notary-public.txt'));
		expect(s.title).toBe('RSMo 486.615, notary commission bond');
		expect(s.retrievedOn).toBe('2026-12-08');
		expect(s.body).toContain('fifteen thousand dollar bond');
	});

	it('checks excerpts instead of rewriting them', async () => {
		const { dir, pages, fetchText } = await setup();
		const raw = await readFile(join(dir, 'mo-notary-public.txt'), 'utf8');
		await writeFile(
			join(dir, 'mo-notary-public.txt'),
			raw.replace('scope: full section', 'scope: excerpt: subsection 1')
		);
		const before = await readFile(join(dir, 'mo-notary-public.txt'), 'utf8');

		let report = await capture({
			adapter: mo,
			fetchText,
			dir,
			today: '2026-12-08',
			chapters: ['486']
		});
		expect(report.unchanged).toEqual(['mo-notary-public.txt']);

		pages[sectionUrl('486.615')] = section('486.615. Commission.', 'Different text.');
		report = await capture({ adapter: mo, fetchText, dir, today: '2026-12-08', chapters: ['486'] });
		expect(report.staleExcerpts).toEqual(['mo-notary-public.txt']);
		expect(await readFile(join(dir, 'mo-notary-public.txt'), 'utf8')).toBe(before);
		expect(summary('mo', report)).toContain('Excerpts to check by hand');
	});

	it('records fetch failures and carries on', async () => {
		const { dir, fetchText } = await setup();
		const report = await capture({
			adapter: mo,
			fetchText,
			dir,
			today: '2026-12-08',
			chapters: ['486', '404'],
			sections: ['1.000']
		});
		expect(report.failed).toEqual([
			`chapter 404: HTTP 404 ${chapterUrl('404')}`,
			`1.000: HTTP 404 ${sectionUrl('1.000')}`
		]);
		expect(report.unchanged).toEqual(['mo-notary-public.txt']);
	});

	it('tells licence bonds from public finance bonds', () => {
		expect(isLicenseBond('A licensee shall file a bond.')).toBe(true);
		expect(isLicenseBond('The city may issue revenue bonds under this permit.')).toBe(false);
		expect(isLicenseBond('Revenue bonds aside, each licensee files a surety bond.')).toBe(true);
		expect(isLicenseBond('A copy of the bond, executed by a surety, is filed.')).toBe(true);
		expect(isLicenseBond('The treasurer shall give bond.')).toBe(false);
	});
});
