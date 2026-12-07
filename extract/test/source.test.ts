import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSource, parseSource } from '../src/source';

const DIR = join(import.meta.dirname, '..', 'sources');

const body = 'A bond of ten thousand dollars.\n';
const sha = '6ba92d5e686f32eb8175a4342f2c37adee97f86c92704863360c7c6e1e6d709e';
const make = (over: Record<string, string> = {}, b = body) => {
	const h = {
		url: 'https://revisor.mo.gov/x',
		title: 'T',
		retrieved: '2026-12-07',
		scope: 'full section',
		sha256: sha,
		...over
	};
	return (
		Object.entries(h)
			.map(([k, v]) => `${k}: ${v}`)
			.join('\n') +
		'\n---\n' +
		b
	);
};

describe('saved sources', async () => {
	const files = (await readdir(DIR)).filter((f) => f.endsWith('.txt'));

	it('has at least five', () => {
		expect(files.length).toBeGreaterThanOrEqual(5);
	});

	it.each(files)('%s parses and matches its hash', async (f) => {
		const s = await loadSource(join(DIR, f));
		expect(s.key).toBe(f.replace(/\.txt$/, ''));
		expect(s.body.length).toBeGreaterThan(100);
	});
});

describe('parseSource', () => {
	it('rejects an edited body', () => {
		expect(() => parseSource('mo-x', make({}, body + 'extra'))).toThrow(/hash/);
	});

	it('rejects a non-government host', () => {
		expect(() => parseSource('mo-x', make({ url: 'https://example.com/bonds' }))).toThrow(
			/government/
		);
	});

	it('rejects a missing header field', () => {
		expect(() => parseSource('mo-x', make({ retrieved: '' }))).toThrow();
	});
});

it('accepts a valid file', () => {
	expect(parseSource('mo-x', make()).body).toBe(body);
});
