# ADR-0003: Publish records that pass the grounding check

Status: accepted, 2026-12-07. Changes the human-approval part of ADR-0002.

## Context

Automated capture (Missouri, Washington, Florida) produces hundreds of sources. Waiting for a person to approve each record before it is public kept the site nearly empty.

## Decision

- A record that passes the grounding check is stored as `approved` with `reviewed_by = 'auto'` and goes public at once. One `review_event` row (actor `auto`, action `approve`) records it.
- Names are unique per state. If an approved record already uses the name, the citation is added (`Surety bond (RSMo 407.639)`), then a number. The rename is logged as an `edit` event by `auto`.
- Auto-published records stay in `/admin/review` under "Published automatically". A person can confirm, edit, or reject one; rejecting takes it off the site.
- A rerun of the same source skips records already published from it (same quote and amount).
- Records that fail the grounding check are stored as `rejected`, as before.

## Consequences

- The site fills as fast as extraction runs.
- The grounding check proves the quote and amount are in the statute. It does not prove the record is a licence bond or that the quote belongs to that bond; those mistakes can be public until someone reviews them.
