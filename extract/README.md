# extract

Reads a saved government page, asks Claude for the bond requirements it states, checks each answer against the text, and writes the results to Postgres for review. Runs on a laptop or from the **Extract** workflow in GitHub Actions. Never in the request path.

```sh
cp extract/.env.example extract/.env   # add ANTHROPIC_API_KEY
npm run extract -- --source extract/sources/mo-notary-public.txt
npm run extract -- --source extract/sources/mo-notary-public.txt --dry-run   # no database
npm run extract -- --source extract/sources/mo-notary-public.txt --replay    # no API call
```

Each live call saves the raw response to `recordings/<model>/<source>.json`. `--replay` reads it back, so the grounding check and the eval can be rerun for free.

## Finding Missouri sources

`npm run capture` scans every chapter on revisor.mo.gov (one request a second, about 20 minutes), fetches sections whose caption mentions a bond or surety, and saves those that tie a bond to a licence, permit, registration, or surety as `sources/mo-rsmo-<section>.txt`.

```sh
npm run capture -- --chapter 486            # one chapter
npm run capture -- --section 301.560        # a section whose caption does not say "bond"
```

Saved full sections are rewritten only if the page text changed. Hand-saved excerpts are never rewritten; the run lists any whose text is no longer on the page. Captions on chapter pages are shortened, so a section can be missed; add it with `--section` or by hand.

The **Sources** workflow runs this every Monday (or from the Actions tab) and opens a pull request with the changes. Merging it runs **Extract** on the added and changed files.

## Grounding check

`app/src/lib/grounding.ts` (shared with the review screen). No model involved. A record is stored as `rejected`, with the reason, if:

1. `evidenceQuote` is not in the source, word for word (whitespace ignored), or
2. `amountText` is not inside `evidenceQuote`, or
3. `amountCents` is set and `amountText` does not state exactly that one dollar amount.

Rule 3 parses "$75,000" and "fifty thousand dollars" alike, so a model that misreads words as digits is caught. A range or tiered amount must have `amountCents: null`.

Obligee, agency, and citation are not rejected on a mismatch. The review screen shows a warning instead.

Records that pass are stored as `extracted`. Nothing is public until a person approves it in `/admin/review`.

## Eval

`eval/expected.json` holds the bond amounts for each source, read by hand. `npm run eval -- --model <id> --model <id>` sends every source to each model, keeps only records that pass the grounding check, and counts how many expected amounts were matched. No database. Run it from GitHub with the **Eval** workflow; the table lands in the job summary.
