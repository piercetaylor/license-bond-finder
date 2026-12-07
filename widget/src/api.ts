export type Bond = {
	state: string;
	slug: string;
	bondName: string;
	licenseType: string;
	amountCents: number | null;
	amountText: string | null;
	citation: string | null;
};

export type SearchResult = { state: string; count: number; bonds: Bond[] };

export async function searchBonds(
	apiBase: string,
	state: string,
	q: string,
	signal?: AbortSignal
): Promise<SearchResult> {
	const url = new URL('/api/bonds', apiBase);
	url.searchParams.set('state', state);
	if (q.trim()) url.searchParams.set('q', q.trim());
	const res = await fetch(url, { signal });
	if (!res.ok) throw new Error(`Search failed (${res.status})`);
	return (await res.json()) as SearchResult;
}

const usd = new Intl.NumberFormat('en-US', {
	style: 'currency',
	currency: 'USD',
	maximumFractionDigits: 0
});

export function formatAmount(b: Pick<Bond, 'amountCents' | 'amountText'>): string {
	if (b.amountCents !== null) return usd.format(b.amountCents / 100);
	return b.amountText ?? 'Amount not stated';
}
