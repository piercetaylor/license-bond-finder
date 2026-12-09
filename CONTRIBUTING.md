# Contributing

## Setup

Requires Node 22 and Docker.

```sh
npm ci
cp app/.env.example app/.env
npm run db:up
npm run db:migrate
npm run dev
```

## Pull requests

- Branch from `main`. One concern per PR.
- `npm run lint && npm run check && npm test` must pass.
- Fill in the PR template. Reviewers use its checklist.
- Merge with a merge commit.

## Adding a source

1. Find the requirement on a government page (statute, agency, or federal regulation).
2. Save the page text to `extract/sources/<state>-<slug>.txt` with the header described in `extract/sources/README.md`.
3. Run extraction. Records that pass the grounding check are published at once; confirm, fix, or take them down in `/admin/review`.

Never add an amount that is not in the saved text.
