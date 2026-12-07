<script lang="ts">
	import { resolve } from '$app/paths';
	import BondList from '$lib/components/BondList.svelte';
	import { STATE_NAMES } from '$lib/schema';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const name = $derived(STATE_NAMES[data.state]);
</script>

<svelte:head>
	<title>{name} license and permit bonds · License Bond Finder</title>
</svelte:head>

<p><a href={resolve('/')}>← Search</a></p>
<h1>{name} license and permit bonds</h1>

{#if data.bonds.length}
	<p>{data.bonds.length} approved {data.bonds.length === 1 ? 'entry' : 'entries'}.</p>
	<BondList bonds={data.bonds} />
{:else}
	<p>No approved bonds for {name} yet.</p>
{/if}
