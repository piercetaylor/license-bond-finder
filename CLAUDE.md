# Working on this repo

## Layout

- `app/` SvelteKit 2 app. Public pages, `/api/bonds`, `/admin/review`.
- `app/src/lib/schema.ts` Zod schema shared by extraction, API, and UI. Change it here first.
- `app/src/lib/server/db/` Drizzle schema and client. Migrations in `app/drizzle/`.
- `extract/` Claude extraction CLI. Runs on a laptop, never in the request path.
- `extract/sources/` saved government page text, one file per source.
- `widget/` React embed widget.
- `infra/terraform/` AWS and Cloudflare. `infra/ansible/` server configuration.
- `docs/adr/` decisions. Add one when a choice is hard to reverse.

## Rules

- Sources are government pages only: statutes, agency licensing pages, federal regulations. Never a surety company site.
- Never write a bond amount that is not in a saved source. If the source does not say, the field is null.
- Only records that pass the grounding check are published, as `approved` by `auto`; a person can confirm or reject them later (ADR-0003). Never publish a record that fails the check.
- `review_event` is append-only. Write one row per review action.
- No premiums or pricing anywhere in the app.

## Commands

```sh
npm ci                 # install (use npm 11 to add or update dependencies)
npm run db:up          # Postgres 16 in Docker
npm run db:migrate     # apply migrations
npm run dev            # app on :5173
npm run lint           # prettier + eslint
npm run check          # svelte-check
npm test               # vitest
```

Schema change: edit `schema.ts`, run `npm run db:generate`, commit the SQL. Do not hand-edit generated migrations. Use `drizzle-kit generate --custom` for triggers or data changes.

## Style

- TypeScript strict. Tabs, single quotes, 100 columns (Prettier).
- Validate input at the edge with Zod. Trust types inside.
- Small PRs. One concern each. Fill in the PR template.
- Docs and comments: short, plain, specific.
