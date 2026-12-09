import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { parseSource } from './source';
import { fl } from './states/fl';
import { mo } from './states/mo';
import type { Adapter, Fetch, Section } from './states/types';
import { wa } from './states/wa';

export type { Fetch } from './states/types';

/**
 * Find state statutes that require a bond and save them as source files.
 *
 * 1. List every chapter on the state's statutes site (or the chapters given).
 * 2. Collect sections that may hold a bond (each state's adapter decides how cheaply).
 * 3. Keep a section if its text ties a bond to a licence, permit, registration, or surety.
 * 4. Write extract/sources/<prefix>-<section>.txt. Existing files are updated only when the
 *    page text changed. Hand-saved excerpts are never rewritten; they are checked instead.
 */

export const ADAPTERS: Record<string, Adapter> = { mo, wa, fl };

const USAGE = `Usage: npm run capture -- --state <code> [options]

Options:
  --state <code>   State to scan (repeatable): ${Object.keys(ADAPTERS).join(', ')}.
  --chapter <n>    Scan only this chapter (repeatable; needs one --state). Default: every chapter.
  --section <s>    Also fetch this section (repeatable; needs one --state).
  --report <file>  Write a Markdown summary here.
  --delay <ms>     Pause between requests (default 1000).`;

const SOURCES = join(import.meta.dirname, '..', 'sources');

const LICENSING = /\blicen[cs]|\bpermit\b|\bregist(er|ration)|\bcertificat/i;
const PUBLIC_FINANCE = /\b(revenue|obligation|refunding|improvement) bonds\b/i;

/**
 * Could the section require a bond of a business or licensee? Errs toward keeping:
 * the model returns nothing for a section with no such bond, and the grounding check
 * rejects a record whose quote or amount is not in the text. Drops public finance bonds
 * (revenue bonds and the like).
 */
export function isLicenseBond(body: string): boolean {
	if (!/\bbond\b/i.test(body)) return false;
	const surety = /\bsurety\b/i.test(body);
	if (!surety && !LICENSING.test(body)) return false;
	return surety || !PUBLIC_FINANCE.test(body);
}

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
	adapter: Adapter;
	fetchText: Fetch;
	dir: string;
	today: string;
	chapters?: string[];
	sections?: string[];
	log?: (msg: string) => void;
}): Promise<Report> {
	const { adapter: a, fetchText, dir, today } = opts;
	const log = opts.log ?? (() => {});
	const report: Report = {
		added: [],
		updated: [],
		unchanged: [],
		staleExcerpts: [],
		skipped: 0,
		failed: []
	};
	const existing = await existingSources(dir);

	async function handle({ section, caption, body }: Section) {
		const url = a.sectionUrl(section);
		const prior = existing.get(url);
		if (prior && prior.scope !== 'full section') {
			const page = norm(body);
			const ok = prior.body.split('\n\n').every((p) => page.includes(norm(p)));
			(ok ? report.unchanged : report.staleExcerpts).push(prior.file);
			return;
		}
		if (prior) {
			if (prior.body === body) {
				report.unchanged.push(prior.file);
			} else {
				await writeFile(join(dir, prior.file), sourceFile(url, prior.title, today, body));
				report.updated.push(prior.file);
			}
			return;
		}
		if (!isLicenseBond(body)) {
			report.skipped++;
			return;
		}
		const file = `${a.prefix}-${section}.txt`;
		const title = `${a.cite} ${section}, ${caption.replace(/\.$/, '') || 'bond requirement'}`;
		await writeFile(join(dir, file), sourceFile(url, title, today, body));
		report.added.push(file);
		log(`added ${file}`);
	}

	const chapters = opts.chapters?.length ? opts.chapters : await a.chapters(fetchText);
	if (chapters.length === 0) throw new Error(`${a.state}: no chapters found`);
	log(`${a.state}: ${chapters.length} chapters`);

	const seen = new Set<string>();
	for (const chapter of chapters) {
		let found;
		try {
			found = await a.scanChapter(fetchText, chapter);
		} catch (e) {
			report.failed.push(`chapter ${chapter}: ${(e as Error).message}`);
			continue;
		}
		for (const s of found) {
			seen.add(s.section);
			if ('error' in s) report.failed.push(`${s.section}: ${s.error}`);
			else await handle(s);
		}
	}

	// Saved sources from this site and --section: re-check any the scan did not reach.
	const extra = new Set(opts.sections ?? []);
	for (const url of existing.keys()) {
		const s = a.sectionOf(url);
		if (s) extra.add(s);
	}
	for (const section of extra) {
		if (seen.has(section)) continue;
		try {
			await handle(await a.fetchSection(fetchText, section));
		} catch (e) {
			report.failed.push(`${section}: ${(e as Error).message}`);
		}
	}
	return report;
}

export function summary(state: string, r: Report): string {
	const list = (xs: string[]) => xs.map((x) => `- ${x}`).join('\n');
	const parts = [
		`## ${state.toUpperCase()}\n\nAdded ${r.added.length}, updated ${r.updated.length}, ` +
			`unchanged ${r.unchanged.length}, skipped ${r.skipped} (no licence bond in the text).`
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
					signal: AbortSignal.timeout(60_000)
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
			state: { type: 'string', multiple: true },
			chapter: { type: 'string', multiple: true },
			section: { type: 'string', multiple: true },
			report: { type: 'string' },
			delay: { type: 'string', default: '1000' },
			help: { type: 'boolean', default: false }
		}
	});
	if (values.help || !values.state?.length) {
		console.log(USAGE);
		process.exit(values.help ? 0 : 1);
	}
	const adapters = values.state.map((s) => {
		const a = ADAPTERS[s.toLowerCase()];
		if (!a) throw new Error(`no adapter for state ${s}`);
		return a;
	});
	if (adapters.length > 1 && (values.chapter?.length || values.section?.length)) {
		throw new Error('--chapter and --section need exactly one --state');
	}
	const delay = Number(values.delay);
	if (!Number.isInteger(delay) || delay < 250) throw new Error('--delay must be an integer >= 250');

	const fetchText = politeFetch(delay);
	const today = new Date().toISOString().slice(0, 10);
	let text = '';
	for (const adapter of adapters) {
		const report = await capture({
			adapter,
			fetchText,
			dir: SOURCES,
			today,
			chapters: values.chapter,
			sections: values.section,
			log: console.log
		});
		text += summary(adapter.state, report) + '\n';
		// Write after each state so a later failure keeps earlier results.
		if (values.report) {
			await writeFile(resolve(process.env.INIT_CWD ?? process.cwd(), values.report), text);
		}
	}
	console.log(text);
}
