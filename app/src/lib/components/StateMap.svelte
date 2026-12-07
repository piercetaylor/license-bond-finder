<script lang="ts">
	import { resolve } from '$app/paths';
	import { STATE_NAMES, type Jurisdiction } from '$lib/schema';

	let { covered }: { covered: { state: Jurisdiction; count: number }[] } = $props();

	// Tile grid: one square per state, placed roughly where it sits on a map. [row, column]
	const TILES: [Jurisdiction, number, number][] = [
		['AK', 0, 0],
		['ME', 0, 11],
		['VT', 1, 10],
		['NH', 1, 11],
		['WA', 2, 1],
		['ID', 2, 2],
		['MT', 2, 3],
		['ND', 2, 4],
		['MN', 2, 5],
		['IL', 2, 6],
		['WI', 2, 7],
		['MI', 2, 8],
		['NY', 2, 9],
		['RI', 2, 10],
		['MA', 2, 11],
		['OR', 3, 1],
		['NV', 3, 2],
		['WY', 3, 3],
		['SD', 3, 4],
		['IA', 3, 5],
		['IN', 3, 6],
		['OH', 3, 7],
		['PA', 3, 8],
		['NJ', 3, 9],
		['CT', 3, 10],
		['CA', 4, 1],
		['UT', 4, 2],
		['CO', 4, 3],
		['NE', 4, 4],
		['MO', 4, 5],
		['KY', 4, 6],
		['WV', 4, 7],
		['VA', 4, 8],
		['MD', 4, 9],
		['DE', 4, 10],
		['AZ', 5, 2],
		['NM', 5, 3],
		['KS', 5, 4],
		['AR', 5, 5],
		['TN', 5, 6],
		['NC', 5, 7],
		['SC', 5, 8],
		['DC', 5, 9],
		['OK', 6, 4],
		['LA', 6, 5],
		['MS', 6, 6],
		['AL', 6, 7],
		['GA', 6, 8],
		['HI', 7, 0],
		['TX', 7, 4],
		['FL', 7, 9]
	];

	const counts = $derived(new Map(covered.map((c) => [c.state, c.count])));
</script>

<nav aria-labelledby="map-heading" class="map-wrap">
	<h2 id="map-heading">Bonds by state</h2>
	<ul class="map">
		{#each TILES as [state, row, col] (state)}
			{@const count = counts.get(state)}
			<li style:--row={row + 1} style:--col={col + 1} aria-hidden={count ? undefined : 'true'}>
				{#if count}
					<a
						href={resolve('/[state=state]', { state: state.toLowerCase() })}
						title={STATE_NAMES[state]}
					>
						{state}<span class="visually-hidden">
							({STATE_NAMES[state]}, {count}
							{count === 1 ? 'bond' : 'bonds'})
						</span>
					</a>
				{:else}
					<span title="{STATE_NAMES[state]}: not covered yet">{state}</span>
				{/if}
			</li>
		{/each}
	</ul>
	<p class="legend">
		<span class="key on" aria-hidden="true"></span> Covered
		<span class="key" aria-hidden="true"></span> Not covered yet
	</p>
</nav>

<style>
	.map-wrap {
		margin-bottom: 1.5rem;
	}
	h2 {
		font-size: 1.15rem;
	}
	.map {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		grid-template-columns: repeat(12, minmax(0, 1fr));
		gap: 3px;
		max-width: 36rem;
	}
	li {
		grid-row: var(--row);
		grid-column: var(--col);
		aspect-ratio: 1;
	}
	.map a,
	.map li > span {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 100%;
		border-radius: 3px;
		font-size: clamp(0.6rem, 2vw, 0.85rem);
		font-weight: 600;
		text-decoration: none;
	}
	.map a {
		background: var(--accent);
		color: var(--accent-ink);
	}
	.map a:hover {
		background: #08467f;
	}
	.map li > span {
		background: var(--panel);
		color: var(--muted);
		border: 1px solid var(--line);
	}
	.legend {
		font-size: 0.875rem;
		color: var(--muted);
		display: flex;
		align-items: center;
		gap: 0.4rem;
	}
	.key {
		display: inline-block;
		width: 0.9rem;
		height: 0.9rem;
		border-radius: 2px;
		background: var(--panel);
		border: 1px solid var(--line);
		margin-left: 0.6rem;
	}
	.key.on {
		background: var(--accent);
		border-color: var(--accent);
		margin-left: 0;
	}
</style>
