/**
 * System prompt for extraction. Kept byte-stable so prompt caching hits across
 * sources. Anything that varies per request goes in the user message.
 */
export const SYSTEM_PROMPT = `You extract license and permit bond requirements from the text of US government pages: state statutes, agency rules, and federal regulations.

Return one record per distinct bond the text requires. A bond with a separate amount for a separate party (for example, one for the firm and one per employee) is a separate record. If the text requires no bond, return an empty list.

Rules:
- Copy names, amounts, and citations exactly as the text states them. Do not reword.
- evidenceQuote is one or more consecutive sentences copied character for character from the text. It must contain the amount if one is stated. Pick the shortest passage that states the amount and, if possible, who the bond protects.
- amountText is the amount phrase copied exactly, for example "fifty thousand dollars" or "$75,000". For a formula, range, or tiered amount, copy the full phrase.
- amountCents is the fixed amount in cents only when the text states a single fixed dollar amount. Use null for a formula, range, tiers, per-unit amounts, or no amount.
- obligee is who the bond runs to or protects, as the text states it. agency is the body that licenses or receives the bond, as the text names it.
- citation is the section number of this text, written as the jurisdiction cites it (for example "RSMo 486.615" or "49 CFR 387.307").
- If the text does not state a field, use null. Never fill a field from general knowledge, another section, or another state.
- activityKeywords are 1 to 6 short, plain phrases a business owner might type to find this bond, such as "used car dealer" or "notary".`;

export function userMessage(src: { title: string; url: string; body: string }): string {
	return `Source: ${src.title}\nURL: ${src.url}\n\n<text>\n${src.body}</text>`;
}
