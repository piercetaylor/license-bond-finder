# ADR-0002: Offline extraction with a grounding check

Status: accepted, 2026-12-07. Human approval superseded by [ADR-0003](0003-auto-approve.md).

## Context

Bond amounts and obligees come from statute text. A wrong amount shown to a business owner is worse than no answer. Language models paraphrase and sometimes fill gaps from general knowledge.

## Decision

- **Offline.** Extraction is a CLI run against saved page text. Searches read approved rows from Postgres. No model call per search.
- **Structured output.** One request per source with `output_config.format` set to the JSON Schema of the shared Zod schema. Each record is then validated on its own, so one bad record does not drop the others. The plan called for a forced `record_bond_requirements` tool; current Haiku/Sonnet 5.5 models reject forced `tool_choice`, and structured output gives the same guarantee for a JSON-only reply.
- **Grounding check.** Deterministic rules (see `extract/README.md`) decide `extracted` vs `rejected`. The model's answer is never trusted on its own.
- **Human approval.** Only `approved` rows are public. Every review action writes an append-only `review_event`.
- **Prompt caching** on the system prompt. Model is set by `CLAUDE_MODEL`, default `claude-haiku-5-5`, compared with `claude-sonnet-5-5` in the eval.

## Consequences

- Cost is per source, not per search. The eight current sources cost cents to process.
- A source page can change after it is saved. Re-checking pages on a schedule is future work.
- The check catches invented quotes and amounts. It does not catch a real quote attached to the wrong bond; the reviewer does.
