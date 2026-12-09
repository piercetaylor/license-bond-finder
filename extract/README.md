# extract

Reads a saved government page, asks Claude for the bond requirements it states, checks each answer against the text, and writes the results to Postgres. Records that pass the check are published at once. Runs on a laptop or from the **Extract** workflow in GitHub Actions. Never in the request path.

```sh
cp extract/.env.example extract/.env   # add ANTHROPIC_API_KEY
npm run extract -- --source extract/sources/mo-notary-public.txt
npm run extract -- --source extract/sources/mo-notary-public.txt --dry-run   # no database
npm run extract -- --source extract/sources/mo-notary-public.txt --replay    # no API call
```

Each live call saves the raw response to `recordings/<model>/<source>.json`. `--replay` reads it back, so the grounding check and the eval can be rerun for free.

## Finding state sources

`npm run capture -- --state <code>` reads a state's statutes site, one request a second, finds sections that tie a bond to a licence, permit, registration, or surety, and saves each as `sources/<prefix>-<section>.txt`.

| State | Site | How sections are found | Full scan |
| --- | --- | --- | --- |
| `mo` | revisor.mo.gov | Chapter pages list captions; fetch sections whose caption says bond or surety | ~20 min |
| `wa` | app.leg.wa.gov | Each chapter's full-text page; every section that mentions a bond | ~1 h |
| `fl` | leg.state.fl.us | Each chapter's full-text page; every section that mentions a bond | ~15 min |

```sh
npm run capture -- --state mo --chapter 486          # one chapter
npm run capture -- --state mo --section 301.560      # a section the scan would miss
npm run capture -- --state wa --state fl             # two whole states
```

Saved full sections are rewritten only if the page text changed. Hand-saved excerpts are never rewritten; the run lists any whose text is no longer on the page. The text filter errs toward keeping: the model returns nothing for a section with no licence bond, and the grounding check rejects a record whose quote or amount is not in the text.

Each state is one adapter in `src/states/` (about 60 lines): list chapters, read a chapter's sections, map a section to its URL. Add a state by writing one and registering it in `src/capture.ts`.

The **Sources** workflow runs every Monday (or from the Actions tab) and opens a pull request with the changes. Merging it runs **Extract** on the added and changed files.

## Grounding check

`app/src/lib/grounding.ts` (shared with the review screen). No model involved. A record is stored as `rejected`, with the reason, if:

1. `evidenceQuote` is not in the source, word for word (whitespace ignored), or
2. `amountText` is not inside `evidenceQuote`, or
3. `amountCents` is set and `amountText` does not state exactly that one dollar amount.

Rule 3 parses "$75,000" and "fifty thousand dollars" alike, so a model that misreads words as digits is caught. A range or tiered amount must have `amountCents: null`.

Obligee, agency, and citation are not rejected on a mismatch. The review screen shows a warning instead.

Records that pass are published at once (`approved`, reviewed by `auto`) under a name unique in their state; a clash adds the citation, then a number. They stay listed in `/admin/review` so a person can confirm or take them down. A rerun skips records already published from the same source. See [ADR-0003](../docs/adr/0003-auto-approve.md).

## Eval

`eval/expected.json` holds the bond amounts for each source, read by hand. `npm run eval -- --model <id> --model <id>` sends every source to each model, keeps only records that pass the grounding check, and counts how many expected amounts were matched. No database. Run it from GitHub with the **Eval** workflow; the table lands in the job summary.
