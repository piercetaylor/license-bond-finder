import Anthropic from '@anthropic-ai/sdk';
import { drizzle } from 'drizzle-orm/postgres-js';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import postgres from 'postgres';
import { DEFAULT_MODEL, extract, validate } from './claude';
import { loadSource } from './source';
import { grade, store } from './store';

const USAGE = `Usage: npm run extract -- --source <file> [--source <file> ...] [options]

Options:
  --model <id>   Claude model (default: $CLAUDE_MODEL or ${DEFAULT_MODEL})
  --replay       Use the saved response in extract/recordings instead of calling the API
  --dry-run      Print results; do not write to the database`;

const RECORDINGS = join(import.meta.dirname, '..', 'recordings');

async function main() {
	const { values } = parseArgs({
		options: {
			source: { type: 'string', multiple: true },
			model: { type: 'string' },
			replay: { type: 'boolean', default: false },
			'dry-run': { type: 'boolean', default: false },
			help: { type: 'boolean', default: false }
		}
	});
	if (values.help || !values.source?.length) {
		console.log(USAGE);
		process.exit(values.help ? 0 : 1);
	}

	const model = values.model ?? process.env.CLAUDE_MODEL ?? DEFAULT_MODEL;
	const client = values.replay ? null : new Anthropic();
	const sql = values['dry-run'] ? null : postgres(requireEnv('DATABASE_URL'), { max: 1 });
	const db = sql ? drizzle(sql, { casing: 'snake_case' }) : null;

	let failed = false;
	try {
		for (const path of values.source) {
			// npm -w runs in extract/; resolve paths from where the command was typed.
			const source = await loadSource(resolve(process.env.INIT_CWD ?? process.cwd(), path));
			const recording = join(RECORDINGS, model, `${source.key}.json`);

			let raw: unknown[];
			if (client) {
				const result = await extract(client, source, model);
				raw = result.bonds;
				await mkdir(dirname(recording), { recursive: true });
				await writeFile(recording, JSON.stringify({ bonds: raw }, null, '\t') + '\n');
				const u = result.usage;
				console.log(
					`${source.key}: ${u.input_tokens} in, ${u.cache_read_input_tokens ?? 0} cached, ${u.output_tokens} out`
				);
			} else {
				raw = (JSON.parse(await readFile(recording, 'utf8')) as { bonds: unknown[] }).bonds;
			}

			const { valid, invalid } = validate(raw);
			for (const msg of invalid) {
				failed = true;
				console.error(`${source.key}: schema error, ${msg}`);
			}

			const outcomes = db ? await store(db, source, valid, model) : grade(source, valid);
			for (const o of outcomes) {
				console.log(`  ${o.status.padEnd(9)} ${o.bondName}${o.detail ? `  (${o.detail})` : ''}`);
			}
		}
	} finally {
		await sql?.end();
	}
	if (failed) process.exitCode = 1;
}

function requireEnv(name: string): string {
	const v = process.env[name];
	if (!v) throw new Error(`${name} is not set`);
	return v;
}

main().catch((err: unknown) => {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
});
