import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseSource } from './source';
import {
	REVISOR,
	chapterUrl,
	parseChapter,
	parseChapterList,
	parseSection,
	sectionUrl
} from './revisor';

/**
 * Find Missouri statutes that require a bond and save them as source files.
 *
 * 1. List every chapter on revisor.mo.gov (or the chapters given).
 * 2. Keep sections whose caption mentions a bond or surety, plus any given with --section.
 * 3. Fetch each one and keep it if the text ties a bond to a licence, permit, or registration.
 * 4. Write extract/sources/mo-rsmo-<section>.txt. Existing files are updated only when the
 *    page text changed. Hand-saved excerpts are never rewritten; they are checked instead.
 */

const USAGE = `Usage: npm run capture -- [options]

Options:
  --chapter <n>    Scan only this chapter (repeatable). Default: every chapter.
  --section <s>    Also fetch this section, whatever its caption says (repeatable).
  --report <file>  Write a Markdown summary here.
  --delay <ms>     Pause between requests (default 1000).`;

const SOURCES = join(import.meta.dirname, '..', 'sources');

export const CAPTION = /\bbond|\bsurety/i;
const LICENSING = /\blicen[cs]|\bpermit\b|\bregist(er|ration)|\bcertificat/i;
const PUBLIC_FINANCE = /\b(revenue|obligation|refunding|improvement) bonds\b/i;

/**
 * Could the section require a bond of a business or licensee? Errs toward keeping:
 * the model returns nothing for a section with no such bond, and a person reviews
 * every record. Drops public finance bonds (revenue bonds and the like).
 */
export function isLicenseBond(body: string): boolean {
	if (!/\bbond\b/i.test(body)) return false;
	const surety = /\bsurety\b/i.test(body);
	if (!surety && !LICENSING.test(body)) return false;
	return surety || !PUBLIC_FINANCE.test(body);
}

export type Fetch = (url: string) => Promise<string>;

export type Report = {
	added: string[];
	updated: string[];
	unchanged: string[];
	/** Hand-saved excerpts whose text no longer appears on the page. */
	staleExcerpts: string[];
	skipped: number;
	failed: string[];
};

type Existing = { file: string; scope: string; title: string; body: string };

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

export function sourceFile(url: string, title: string, retrieved: string, body: string): string {
	const sha256 = createHash('sha256').update(body).digest('hex');
	return `url: ${url}\ntitle: ${title}\nretrieved: ${retrieved}\nscope: full section\nsha256: ${sha256}\n---\n${body}`;
}

async function existingSources(dir: string): Promise<Map<string, Existing>> {
	const byUrl = new Map<string, Existing>();
	for (const name of await readdir(dir)) {
		if (!name.endsWith('.txt')) continue;
		const s = parseSource(name.slice(0, -4), await readFile(join(dir, name), 'utf8'));
		byUrl.set(s.url, { file: name, scope: s.scope, title: s.title, body: s.body });
	}
	return byUrl;
}

export async function capture(opts: {
	fetchText: Fetch;
	dir: string;
	today: string;
	chapters?: string[];
	sections?: string[];
	log?: (msg: string) => void;
}): Promise<Report> {
	const log = opts.log ?? (() => {});
	const report: Report = {
		added: [],
		updated: [],
		unchanged: [],
		staleExcerpts: [],
		skipped: 0,
		failed: []
	};

	const chapters = opts.chapters?.length
		? opts.chapters
		: parseChapterList(await opts.fetchText(`${REVISOR}/main/Home.aspx`));
	if (chapters.length === 0) throw new Error('no chapters found on the home page');

	// Re-check every saved revisor source too, so changed text is caught.
	const existing = await existingSources(opts.dir);
	const candidates = new Map<string, string>();
	for (const url of existing.keys()) {
		const m = /^https:\/\/revisor\.mo\.gov\/main\/OneSection\.aspx\?section=(.+)$/.exec(url);
		if (m) candidates.set(m[1]!, '');
	}
	for (const s of opts.sections ?? []) candidates.set(s, '');
	for (const chapter of chapters) {
		try {
			for (const row of parseChapter(await opts.fetchText(chapterUrl(chapter)))) {
				if (CAPTION.test(row.caption)) candidates.set(row.section, row.caption);
			}
		} catch (e) {
			report.failed.push(`chapter ${chapter}: ${(e as Error).message}`);
		}
	}
	log(`${chapters.length} chapters, ${candidates.size} candidate sections`);

	for (const section of candidates.keys()) {
		const url = sectionUrl(section);
		let parsed: { caption: string; body: string };
		try {
			parsed = parseSection(await opts.fetchText(url));
		} catch (e) {
			report.failed.push(`${section}: ${(e as Error).message}`);
			continue;
		}
		const { caption, body } = parsed;
		const prior = existing.get(url);

		if (prior && prior.scope !== 'full section') {
			const page = norm(body);
			const ok = prior.body.split('\n\n').every((p) => page.includes(norm(p)));
			if (!ok) report.staleExcerpts.push(prior.file);
			else report.unchanged.push(prior.file);
			continue;
		}
		if (prior) {
			if (prior.body === body) {
				report.unchanged.push(prior.file);
			} else {
				await writeFile(join(opts.dir, prior.file), sourceFile(url, prior.title, opts.today, body));
				report.updated.push(prior.file);
			}
			continue;
		}
		if (!isLicenseBond(body)) {
			report.skipped++;
			continue;
		}
		const file = `mo-rsmo-${section}.txt`;
		const title = `RSMo ${section}, ${caption.replace(/\.$/, '') || 'bond requirement'}`;
		await writeFile(join(opts.dir, file), sourceFile(url, title, opts.today, body));
		report.added.push(file);
		log(`added ${file}`);
	}
	return report;
}

export function summary(r: Report): string {
	const list = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n');
	const parts = [
		`Added ${r.added.length}, updated ${r.updated.length}, unchanged ${r.unchanged.length}, ` +
			`skipped ${r.skipped} (no licence bond in the text).`
	];
	if (r.added.length) parts.push(`### Added\n\n${list(r.added)}`);
	if (r.updated.length) parts.push(`### Updated (page text changed)\n\n${list(r.updated)}`);
	if (r.staleExcerpts.length)
		parts.push(
			`### Excerpts to check by hand\n\nThe saved text no longer appears on the page.\n\n${list(r.staleExcerpts)}`
		);
	if (r.failed.length) parts.push(`### Failed\n\n${list(r.failed)}`);
	return parts.join('\n\n') + '\n';
}

/** GET with a timeout and a few retries on network errors and 5xx. Waits `delay` ms first. */
function politeFetch(delay: number): Fetch {
	return async (url) => {
		for (let attempt = 1; ; attempt++) {
			await new Promise((r) => setTimeout(r, delay * attempt));
			try {
				const res = await fetch(url, {
					headers: { 'user-agent': 'license-bond-finder source capture' },
					signal: AbortSignal.timeout(30_000)
				});
				if (res.ok) return await res.text();
				if (res.status < 500 || attempt === 3) throw new Error(`HTTP ${res.status}`);
			} catch (e) {
				if (attempt === 3) throw e;
			}
		}
	};
}

export async function main() {
	const { values } = parseArgs({
		options: {
			chapter: { type: 'string', multiple: true },
			section: { type: 'string', multiple: true },
			report: { type: 'string' },
			delay: { type: 'string', default: '1000' },
			help: { type: 'boolean', default: false }
		}
	});
	if (values.help) {
		console.log(USAGE);
		return;
	}
	const delay = Number(values.delay);
	if (!Number.isInteger(delay) || delay < 250) throw new Error('--delay must be an integer >= 250');

	const report = await capture({
		fetchText: politeFetch(delay),
		dir: SOURCES,
		today: new Date().toISOString().slice(0, 10),
		chapters: values.chapter,
		sections: values.section,
		log: console.log
	});
	const text = summary(report);
	console.log(text);
	if (values.report) {
		await writeFile(resolve(process.env.INIT_CWD ?? process.cwd(), values.report), text);
	}
}
