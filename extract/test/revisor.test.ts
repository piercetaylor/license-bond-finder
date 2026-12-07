import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadSource } from '../src/source';
import { decode, parseChapter, parseSection } from '../src/revisor';

const fixture = (name: string) => readFile(join(import.meta.dirname, 'fixtures', name), 'utf8');

describe('revisor', () => {
	it('parses a section to the same body as the saved notary source', async () => {
		const { caption, body } = parseSection(await fixture('rsmo-486.615.html'));
		const saved = await loadSource(
			join(import.meta.dirname, '..', 'sources', 'mo-notary-public.txt')
		);
		expect(body).toBe(saved.body);
		expect(caption).toBe(
			'Commission effective, when, bond amount — surety duties — suspension of commission, when.'
		);
	});

	it('lists sections and captions from a chapter page', async () => {
		expect(parseChapter(await fixture('rsmo-chapter.html'))).toEqual([
			{
				section: '486.615',
				caption: 'Commission effective, when, bond amount — surety duties — suspension of ...'
			},
			{ section: '486.600', caption: 'Definitions & terms.' }
		]);
	});

	it('decodes entities and refuses unknown ones', () => {
		expect(decode('A &amp; B &#167; &#x2014;')).toBe('A & B § —');
		expect(() => decode('&bogus;')).toThrow(/unknown/);
	});
});
