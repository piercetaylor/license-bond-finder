# Sources

One file per government page. Government sources only: state statutes, agency licensing pages, federal regulations.

## Format

```
url: https://revisor.mo.gov/main/OneSection.aspx?section=486.615
title: RSMo 486.615, notary commission bond
retrieved: 2026-12-07
scope: full section
sha256: <hash of everything after the --- line>
---
<page text>
```

- `scope` is `full section` or `excerpt: <which part>`. Excerpts keep whole paragraphs.
- The body is the page text with whitespace runs collapsed to one space and paragraphs separated by a blank line. Nothing else is changed.
- `sha256` lets the extractor and tests confirm the body was not edited after saving.

## Saving a page

Missouri, Washington, and Florida statutes are found and saved by `npm run capture` (see `extract/README.md`). For any other page, save it by hand.

In the browser console on the source page:

```js
// revisor.mo.gov
[...document.querySelectorAll('p.norm')]
	.map((p) => p.textContent.replace(/\s+/g, ' ').trim())
	.filter(Boolean)
	.join('\n\n') + '\n';
```

Paste the result below a header, then compute the hash of the body:

```sh
sed '1,/^---$/d' extract/sources/<file>.txt | sha256sum
```

## Notes

- `mo-motor-vehicle-dealer`: the revisor page for 301.560 shows the caption of section 167.720 above the text. The body text is 301.560. The saved excerpt starts at subdivision (3), so the wrong caption is not included.
