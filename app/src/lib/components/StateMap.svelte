<script lang="ts">
	import { resolve } from '$app/paths';
	import { STATE_NAMES, type Jurisdiction } from '$lib/schema';

	let {
		shapes,
		covered
	}: {
		shapes: { state: Jurisdiction; d: string }[];
		covered: { state: Jurisdiction; count: number }[];
	} = $props();

	const counts = $derived(new Map(covered.map((c) => [c.state, c.count])));
	const href = (s: Jurisdiction) => resolve('/[state=state]', { state: s.toLowerCase() });
</script>

<nav aria-labelledby="map-heading" class="map-wrap">
	<h2 id="map-heading">Bonds by state</h2>
	<!-- The map is for pointing; the list below it is the keyboard and screen reader path. -->
	<svg viewBox="0 0 975 610" aria-hidden="true" focusable="false">
		{#each shapes as { state, d } (state)}
			{#if counts.has(state)}
				<a href={href(state)} tabindex="-1">
					<path {d} class="on"><title>{STATE_NAMES[state]}</title></path>
				</a>
			{:else}
				<path {d}><title>{STATE_NAMES[state]}: not covered yet</title></path>
			{/if}
		{/each}
	</svg>
	<ul class="covered">
		{#each covered as { state, count } (state)}
			<li>
				<a href={href(state)}>{STATE_NAMES[state]}</a>
				<span class="count">{count} {count === 1 ? 'bond' : 'bonds'}</span>
			</li>
		{/each}
	</ul>
</nav>

<style>
	.map-wrap {
		margin-bottom: 1.5rem;
	}
	h2 {
		font-size: 1.15rem;
	}
	svg {
		display: block;
		width: 100%;
		max-width: 40rem;
		height: auto;
	}
	path {
		fill: var(--panel);
		stroke: #9aa4b0;
		stroke-width: 0.75;
		stroke-linejoin: round;
	}
	path.on {
		fill: var(--accent);
		stroke: #ffffff;
		cursor: pointer;
	}
	a:hover path.on {
		fill: #08467f;
	}
	.covered {
		list-style: none;
		padding: 0;
		margin: 0.75rem 0 0;
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.25rem;
	}
	.count {
		color: var(--muted);
		font-size: 0.875rem;
	}
</style>
