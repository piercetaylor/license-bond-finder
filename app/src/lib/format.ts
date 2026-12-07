const usd = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
	maximumFractionDigits: 0
});

/** "$50,000" for a fixed amount, else the statute's own words, else a plain note. */
export function formatAmount(b: { amountCents: number | null; amountText: string | null }): string {
	if (b.amountCents !== null) return usd.format(b.amountCents / 100);
	return b.amountText ?? 'Amount not stated in the source';
}
