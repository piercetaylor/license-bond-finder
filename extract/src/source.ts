import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { z } from 'zod';

const header = z.object({
	url: z.url({ protocol: /^https$/ }),
	title: z.string().min(1),
	retrieved: z.iso.date(),
	scope: z.string().min(1),
	sha256: z.string().regex(/^[0-9a-f]{64}$/)
});

export type Source = {
	key: string;
	url: string;
	title: string;
	retrievedOn: string;
	scope: string;
	sha256: string;
	body: string;
};

/** Hosts we accept sources from. Government only. */
const GOV_HOST = /(^|\.)gov$|\.state\.[a-z]{2}\.us$/;

export function parseSource(key: string, raw: string): Source {
	const split = raw.indexOf('\n---\n');
	if (split === -1) throw new Error(`${key}: missing '---' line after header`);
	const fields = Object.fromEntries(
		raw
			.slice(0, split)
			.split('\n')
			.map((line) => {
				const i = line.indexOf(':');
				return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
			})
	);
	const h = header.parse(fields);
	const body = raw.slice(split + 5);
	const sha256 = createHash('sha256').update(body).digest('hex');
	if (sha256 !== h.sha256) throw new Error(`${key}: body hash ${sha256} does not match header`);
	const host = new URL(h.url).hostname;
	if (!GOV_HOST.test(host)) throw new Error(`${key}: ${host} is not a government host`);
	return {
		key,
		url: h.url,
		title: h.title,
		retrievedOn: h.retrieved,
		scope: h.scope,
		sha256,
		body
	};
}

export async function loadSource(path: string): Promise<Source> {
	return parseSource(basename(path, '.txt'), await readFile(path, 'utf8'));
}
