import Anthropic from '@anthropic-ai/sdk';
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod';
import { z } from 'zod';
import { extractedBond, type ExtractedBond } from '../../app/src/lib/schema';
import { SYSTEM_PROMPT, userMessage } from './prompt';
import type { Source } from './source';

export const DEFAULT_MODEL = 'claude-haiku-5-5';

const output = z.object({ bonds: z.array(extractedBond) });

export type Extraction = {
	model: string;
	bonds: unknown[];
	usage: Anthropic.Usage;
};

/**
 * One request per source. Structured output (`output_config.format`) constrains
 * the reply to the shared Zod schema. Records are validated again by the caller,
 * one at a time, so a single bad record does not drop the rest.
 */
export async function extract(
	client: Anthropic,
	source: Source,
	model = DEFAULT_MODEL
): Promise<Extraction> {
	const message = await client.messages.create({
		model,
		max_tokens: 16000,
		system: [{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }],
		messages: [{ role: 'user', content: userMessage(source) }],
		output_config: { format: zodOutputFormat(output) }
	});

	if (message.stop_reason === 'refusal') throw new Error(`${source.key}: model refused`);
	if (message.stop_reason === 'max_tokens') throw new Error(`${source.key}: output truncated`);

	const text = message.content.find((b) => b.type === 'text');
	if (!text) throw new Error(`${source.key}: no text block in response`);

	const parsed = z.object({ bonds: z.array(z.unknown()) }).parse(JSON.parse(text.text));
	return { model, bonds: parsed.bonds, usage: message.usage };
}

/** Split raw records into schema-valid ones and errors. */
export function validate(raw: unknown[]): { valid: ExtractedBond[]; invalid: string[] } {
	const valid: ExtractedBond[] = [];
	const invalid: string[] = [];
	raw.forEach((r, i) => {
		const res = extractedBond.safeParse(r);
		if (res.success) valid.push(res.data);
		else invalid.push(`record ${i}: ${z.prettifyError(res.error)}`);
	});
	return { valid, invalid };
}
