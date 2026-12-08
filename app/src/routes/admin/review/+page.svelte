<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const auto = $derived(data.items.filter((i) => i.status === 'approved'));
	const waiting = $derived(data.items.filter((i) => i.status === 'extracted'));
	const flagged = $derived(data.items.filter((i) => i.status === 'rejected'));
</script>

<svelte:head>
	<title>Review queue · License Bond Finder</title>
</svelte:head>

<h1>Review queue</h1>

<h2>Published automatically ({auto.length})</h2>
<p class="hint">
	Public now: they passed the grounding check. Open one to confirm it, fix it, or reject it to take
	it down.
</p>
{#if auto.length}
	<table>
		<thead>
			<tr>
				<th scope="col">#</th><th scope="col">State</th><th scope="col">Bond</th><th scope="col">
					Source
				</th><th scope="col">Model</th>
			</tr>
		</thead>
		<tbody>
			{#each auto as i (i.id)}
				<tr>
					<td>{i.id}</td>
					<td>{i.state}</td>
					<td><a href={resolve('/admin/review/[id]', { id: String(i.id) })}>{i.bondName}</a></td>
					<td>{i.sourceKey}</td>
					<td>{i.model}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{:else}
	<p>None.</p>
{/if}

<h2>Waiting for review ({waiting.length})</h2>
{#if waiting.length}
	<table>
		<thead>
			<tr>
				<th scope="col">#</th><th scope="col">State</th><th scope="col">Bond</th><th scope="col">
					Source
				</th><th scope="col">Model</th>
			</tr>
		</thead>
		<tbody>
			{#each waiting as i (i.id)}
				<tr>
					<td>{i.id}</td>
					<td>{i.state}</td>
					<td><a href={resolve('/admin/review/[id]', { id: String(i.id) })}>{i.bondName}</a></td>
					<td>{i.sourceKey}</td>
					<td>{i.model}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{:else}
	<p>Nothing waiting.</p>
{/if}

<h2>Failed the grounding check ({flagged.length})</h2>
<p class="hint">
	Not public. Open one to fix the quote or amount and approve, or reject it for good.
</p>
{#if flagged.length}
	<table>
		<thead>
			<tr>
				<th scope="col">#</th><th scope="col">State</th><th scope="col">Bond</th><th scope="col">
					Reason
				</th>
			</tr>
		</thead>
		<tbody>
			{#each flagged as i (i.id)}
				<tr>
					<td>{i.id}</td>
					<td>{i.state}</td>
					<td><a href={resolve('/admin/review/[id]', { id: String(i.id) })}>{i.bondName}</a></td>
					<td>{i.rejectReason}</td>
				</tr>
			{/each}
		</tbody>
	</table>
{:else}
	<p>None.</p>
{/if}

<style>
	table {
		width: 100%;
		border-collapse: collapse;
		margin-bottom: 1.5rem;
	}
	th,
	td {
		text-align: left;
		padding: 0.4rem 0.5rem;
		border-bottom: 1px solid var(--line);
		vertical-align: top;
	}
	.hint {
		color: var(--muted);
	}
</style>
