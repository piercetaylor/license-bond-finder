# ADR-0001: Stack

Status: accepted, 2026-12-07

## Context

One developer, three days, and a public demo that has to stay up cheaply. The app is mostly read-only: a few hundred bond records, searched by state and activity. Data comes from government pages and must be traceable to a quoted sentence.

## Decision

| Layer | Choice | Why |
|---|---|---|
| Web app | SvelteKit 2, Svelte 5, TypeScript, Node adapter | SSR and form actions work without client JavaScript. One process serves pages, API, and admin. |
| Embed | React + Vite library build | Third-party sites drop in one script tag. Kept apart from the main app so it can ship on its own. |
| Extraction | Claude API with one tool and a strict JSON schema | Tool input is checked against the same Zod schema the app uses. Runs offline. |
| Database | PostgreSQL 16, Drizzle ORM, SQL migrations | Relational data with constraints. Drizzle keeps the schema in TypeScript and the migrations in plain SQL. |
| Infrastructure | Terraform: one EC2 host, Elastic IP, S3 backup bucket, Cloudflare DNS | Smallest setup that is still real. |
| Configuration | Ansible roles | Host setup is repeatable and idempotent. Terraform creates the machine; Ansible configures it. |
| Tests | Vitest, Playwright on Chromium, Firefox, WebKit, axe-core | Unit tests for logic, browser tests for pages and accessibility. |
| CI/CD | GitHub Actions; deploy on `v*` tags | Free for public repos. Tags make releases explicit. |

SvelteKit 3.0 shipped on 2026-10-01. This project stays on 2.x, which is still maintained, to match the plan and avoid migration work inside the deadline.

## Consequences

- A single host is a single point of failure. Nightly `pg_dump` to S3 is the recovery plan.
- Extraction results go stale when a source page changes. Re-checks are future work.
- Two front-end frameworks in one repo. The widget is small and isolated, so the cost is low.
