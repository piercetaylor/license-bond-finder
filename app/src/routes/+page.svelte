<script lang="ts">
	import { resolve } from '$app/paths';
	import BondList from '$lib/components/BondList.svelte';
	import StateMap from '$lib/components/StateMap.svelte';
	import { STATE_NAMES } from '$lib/schema';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>License Bond Finder</title>
	<meta
		name="description"
		content="Find the license and permit bonds a state requires for your business, with the statute and a link to the government source."
	/>
</svelte:head>

<h1>Which license bonds does your business need?</h1>
<p class="lede">
	Pick a state on the map, or choose one below and describe what you do. You get each required bond,
	the amount, who it protects, and the statute it comes from.
</p>

{#if data.states.length === 0}
	<p>
		No bonds are published yet. Records appear here once extraction checks them against the statute
		text.
	</p>
{:else}
	<StateMap shapes={data.shapes} covered={data.states} />
	<form method="GET" action="/" class="search" role="search">
		<div>
			<label for="state">State</label>
			<select id="state" name="state" value={data.state}>
				{#each data.states as s (s.state)}
					<option value={s.state}>{STATE_NAMES[s.state]}</option>
				{/each}
			</select>
		</div>
		<div class="grow">
			<label for="q">What does your business do?</label>
			<input
				id="q"
				name="q"
				type="search"
				value={data.q}
				placeholder="e.g. used car dealer, notary, mortgage broker"
				autocomplete="off"
				maxlength="100"
			/>
		</div>
		<div class="submit">
			<button type="submit">Search</button>
		</div>
	</form>
{/if}

<section aria-live="polite" aria-labelledby="results-heading">
	{#if data.invalid}
		<h2 id="results-heading">Choose a state</h2>
		<p>That state is not covered yet.</p>
	{:else if data.results}
		<h2 id="results-heading">
			{data.results.length}
			{data.results.length === 1 ? 'bond' : 'bonds'} in {STATE_NAMES[data.state]}{data.q
				? ` matching “${data.q}”`
				: ''}
		</h2>
		{#if data.results.length}
			<BondList bonds={data.results} />
		{:else}
			<p>
				No approved bonds match. Try a broader word, or <a
					href={resolve('/[state=state]', { state: data.state.toLowerCase() })}
				>
					see every {STATE_NAMES[data.state]} bond
				</a>.
			</p>
		{/if}
	{:else}
		<h2 id="results-heading" class="visually-hidden">Results</h2>
	{/if}
</section>

<style>
	.lede {
		color: var(--muted);
		max-width: 40rem;
	}
	.search {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		align-items: end;
		padding: 1rem;
		background: var(--panel);
		border-radius: var(--radius);
		margin-bottom: 1.5rem;
	}
	.search > div {
		min-width: 11rem;
	}
	.grow {
		flex: 1 1 16rem;
	}
	h2 {
		font-size: 1.15rem;
	}
</style>
