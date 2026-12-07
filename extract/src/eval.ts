import Anthropic from '@anthropic-ai/sdk';
import { appendFile, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { extract, validate } from './claude';
import { score, type Score } from './score';
import { loadSource } from './source';

const USAGE = `Usage: npm run eval -- --model <id> [--model <id> ...]

Runs every source in extract/eval/expected.json through each model (no database)
and prints a Markdown table. Calls the API; costs a few cents per model.`;

const ROOT = join(import.meta.dirname, '..');

type Row = Score & {
	model: string;
	inputTokens: number;
	outputTokens: number;
	schemaErrors: number;
};

async function main() {
	const { values } = parseArgs({
		options: {
			model: { type: 'string', multiple: true },
			help: { type: 'boolean', default: false }
		}
	});
	if (values.help || !values.model?.length) {
		console.log(USAGE);
		process.exit(values.help ? 0 : 1);
	}

	const expected = JSON.parse(
		await readFile(join(ROOT, 'eval', 'expected.json'), 'utf8')
	) as Record<string, (number | null)[] | string>;
	const client = new Anthropic();
	const rows: Row[] = [];

	for (const model of values.model) {
		const row: Row = {
			model,
			expected: 0,
			matched: 0,
			grounded: 0,
			rejected: 0,
			extra: 0,
			inputTokens: 0,
			outputTokens: 0,
			schemaErrors: 0
		};
		for (const [key, want] of Object.entries(expected)) {
			if (!Array.isArray(want)) continue;
			const source = await loadSource(join(ROOT, 'sources', `${key}.txt`));
			const result = await extract(client, source, model);
			const { valid, invalid } = validate(result.bonds);
			const s = score(want, valid, source.body);
			for (const k of ['expected', 'matched', 'grounded', 'rejected', 'extra'] as const)
				row[k] += s[k];
			const u = result.usage;
			row.inputTokens +=
				u.input_tokens + (u.cache_read_input_tokens ?? 0) + (u.cache_creation_input_tokens ?? 0);
			row.outputTokens += u.output_tokens;
			row.schemaErrors += invalid.length;
			console.error(
				`${model} ${key}: ${s.matched}/${s.expected} matched, ${s.rejected} rejected, ${s.extra} extra`
			);
		}
		rows.push(row);
	}

	const table = [
		'| Model | Amounts matched | Records rejected by grounding | Extra records | Schema errors | Input tokens | Output tokens |',
		'| --- | --- | --- | --- | --- | --- | --- |',
		...rows.map(
			(r) =>
				`| ${r.model} | ${r.matched}/${r.expected} | ${r.rejected} | ${r.extra} | ${r.schemaErrors} | ${r.inputTokens} | ${r.outputTokens} |`
		)
	].join('\n');
	console.log(table);
	if (process.env.GITHUB_STEP_SUMMARY)
		await appendFile(process.env.GITHUB_STEP_SUMMARY, table + '\n');
}

main().catch((err: unknown) => {
	console.error(err instanceof Error ? err.message : err);
	process.exit(1);
});
