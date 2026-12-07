import type Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it, vi } from 'vitest';
import { extract, validate } from '../src/claude';
import { SYSTEM_PROMPT } from '../src/prompt';
import type { Source } from '../src/source';

const source: Source = {
	key: 'mo-test',
	url: 'https://revisor.mo.gov/x',
	title: 'RSMo 1.000',
	retrievedOn: '2026-12-07',
	scope: 'full section',
	sha256: '0'.repeat(64),
	body: 'A bond of ten thousand dollars.\n'
};

function fakeClient(reply: Partial<Anthropic.Message>) {
	const create = vi.fn().mockResolvedValue({
		stop_reason: 'end_turn',
		usage: { input_tokens: 1, output_tokens: 1 },
		content: [],
		...reply
	});
	return { client: { messages: { create } } as unknown as Anthropic, create };
}

describe('extract', () => {
	it('sends a cached system prompt and a JSON schema output format', async () => {
		const { client, create } = fakeClient({
			content: [{ type: 'text', text: '{"bonds":[]}', citations: null }]
		});
		await extract(client, source, 'claude-haiku-5-5');
		const req = create.mock.calls[0]![0];
		expect(req.model).toBe('claude-haiku-5-5');
		expect(req.system).toEqual([
			{ type: 'text', text: SYSTEM_PROMPT, cache_control: { type: 'ephemeral' } }
		]);
		expect(req.output_config.format.type).toBe('json_schema');
		expect(req.messages[0].content).toContain(source.body);
	});

	it('throws on refusal and truncation', async () => {
		await expect(extract(fakeClient({ stop_reason: 'refusal' }).client, source)).rejects.toThrow(
			/refused/
		);
		await expect(extract(fakeClient({ stop_reason: 'max_tokens' }).client, source)).rejects.toThrow(
			/truncated/
		);
	});
});

describe('validate', () => {
	it('keeps good records and reports bad ones by index', () => {
		const good = {
			bondName: 'B',
			licenseType: 'L',
			activityKeywords: ['k'],
			amountCents: null,
			amountText: null,
			obligee: null,
			agency: null,
			citation: null,
			evidenceQuote: 'q'
		};
		const { valid, invalid } = validate([good, { ...good, bondName: '' }]);
		expect(valid).toHaveLength(1);
		expect(invalid[0]).toMatch(/^record 1:/);
	});
});
