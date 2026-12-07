<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatAmount } from '$lib/format';
	import { STATE_NAMES } from '$lib/schema';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const b = $derived(data.bond);
	const stateName = $derived(STATE_NAMES[b.state]);
	const retrieved = $derived(
		new Date(`${b.sourceRetrievedOn}T12:00:00Z`).toLocaleDateString('en-US', {
			year: 'numeric',
			month: 'long',
			day: 'numeric',
			timeZone: 'UTC'
		})
	);
</script>

<svelte:head>
	<title>{b.bondName} ({stateName}) · License Bond Finder</title>
</svelte:head>

<p>
	<a href={resolve('/[state=state]', { state: b.state.toLowerCase() })}>← All {stateName} bonds</a>
</p>

<h1>{b.bondName}</h1>
{#if b.state === 'US'}
	<p class="note">Federal requirement. Applies in every state.</p>
{/if}

<dl class="fields">
	<dt>Amount</dt>
	<dd>{formatAmount(b)}</dd>
	{#if b.amountCents !== null && b.amountText}
		<dt>Statute wording</dt>
		<dd>“{b.amountText}”</dd>
	{/if}
	<dt>License</dt>
	<dd>{b.licenseType}</dd>
	<dt>Obligee</dt>
	<dd>{b.obligee ?? 'Not stated in the source'}</dd>
	<dt>Agency</dt>
	<dd>{b.agency ?? 'Not stated in the source'}</dd>
	<dt>Citation</dt>
	<dd>{b.citation ?? 'Not stated in the source'}</dd>
</dl>

<h2>What the source says</h2>
<blockquote>
	<p>{b.evidenceQuote}</p>
</blockquote>
<p class="source">
	From <a href={b.sourceUrl} rel="external">{b.sourceTitle}</a>, retrieved {retrieved}.
</p>

<style>
	.note {
		font-weight: 600;
	}
	h2 {
		font-size: 1.1rem;
		margin-top: 2rem;
	}
	blockquote p {
		margin: 0;
	}
	.source {
		color: var(--muted);
		font-size: 0.95rem;
	}
</style>
