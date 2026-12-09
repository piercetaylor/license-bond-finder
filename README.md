# License Bond Finder

Look up the license and permit bonds a state requires for a business activity. Each answer shows the bond amount, the obligee, the licensing agency, and the statute or rule it comes from, with the exact sentence and a link to the government page.

Live: https://bonds.pmtwork.com. Missouri, Washington, and Florida statutes, plus federal freight broker bonds.

![Search results for "dealer" in Missouri](docs/img/search.png)

## How it works

```mermaid
flowchart LR
  gov[Government page] -->|saved text + SHA-256| src[extract/sources]
  src --> cli[Extraction CLI]
  cli -->|structured output| claude[Claude API]
  claude --> cli
  cli -->|grounding check| db[(Postgres)]
  db -->|auto-approved / rejected| review[/admin/review/]
  review -->|confirm or take down| db
  db --> app[SvelteKit pages + /api/bonds]
  app --> widget[React embed widget]
```

1. A government page (statute, agency page, federal rule) is saved as text with its URL, retrieval date, and hash. No surety company sites.
2. The extraction CLI sends one source to Claude and gets JSON back that must match a Zod schema shared with the app.
3. A deterministic grounding check rejects any record whose quote is not in the source word for word, or whose amount does not match the quoted text. See [extract/README.md](extract/README.md).
4. Records that pass the check are published at once under a name unique in their state; the rest land as `rejected`. A person can confirm, fix, or take down any record at `/admin/review` ([ADR-0003](docs/adr/0003-auto-approve.md)). Every action, automatic or not, is written to an append-only `review_event` table.
5. The app serves approved records as pages, a JSON API with CORS, and an embeddable widget.

A bond amount never appears without the source sentence it came from.

| | |
| --- | --- |
| ![Bond detail page with the statute quote](docs/img/bond.png) | ![Review queue (local test data)](docs/img/review.png) |

## Eval

`npm run eval` (or the **Eval** workflow) sends all 8 sources to each model and counts how many of the 9 hand-read bond amounts in [extract/eval/expected.json](extract/eval/expected.json) come back in a record that passes the grounding check. Same prompt and schema for both models.

| Run | Model | Amounts matched | Rejected by grounding | Extra records | Output tokens |
| --- | --- | --- | --- | --- | --- |
| 1, original key | Haiku 5.5 | 7/9 | 1 | 1 | 9,410 |
| 1, original key | Sonnet 5.5 | 6/9 | 2 | 1 | 2,494 |
| 2, corrected key | Haiku 5.5 | 8/9 | 1 | 0 | 9,684 |
| 2, corrected key | Sonnet 5.5 | 8/9 | 1 | 0 | 2,593 |

Input was 21,074 tokens per model per run.

- **The answer key was changed after run 1.** The title lender source says "twenty thousand dollars per location". The key had $20,000. The schema says a formula gets `amountCents: null`, and both models returned null. The key now says null. Run 2 is a fresh run with the corrected key, not a re-score of run 1.
- **n = 9 records, one run per row.** The models miss different sources from run to run (run 1: Haiku missed mortgage broker; run 2: Haiku missed motor vehicle dealer, Sonnet missed credit services). The gap between models is within that noise. Nothing here ranks one model above the other.
- **Every miss was a grounding rejection, not a wrong number that got through.** The check did its job: a bad record goes to review as `rejected` with the reason.
- Haiku 5.5 stays the default. This eval gives no quality reason to change it. Sonnet 5.5 wrote about a quarter of the output tokens.

## Run it

```sh
npm ci
npm run db:up && npm run db:migrate
npm run seed:dev -w @lbf/extract   # four approved sample records
npm run dev                        # http://localhost:5173
```

Extraction needs `ANTHROPIC_API_KEY` in `extract/.env`. Commands, layout, and rules for contributors are in [CLAUDE.md](CLAUDE.md) and [CONTRIBUTING.md](CONTRIBUTING.md).

## Stack

SvelteKit 2 and Svelte 5, Postgres 16 with Drizzle, a React 19 widget, the Claude API with structured output, Playwright and axe in Chromium, Firefox, and WebKit. One EC2 host built by Terraform and configured by Ansible, deployed from GitHub Actions over OIDC. See [infra/README.md](infra/README.md) and [docs/adr](docs/adr).

## License

Apache-2.0. See [LICENSE](LICENSE).
