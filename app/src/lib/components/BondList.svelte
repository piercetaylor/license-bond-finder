<script lang="ts">
	import { resolve } from '$app/paths';
	import { formatAmount } from '$lib/format';
	import { STATE_NAMES, type PublicBond } from '$lib/schema';

	let { bonds }: { bonds: PublicBond[] } = $props();
</script>

<ul class="bonds">
	{#each bonds as b (b.state + b.slug)}
		<li>
			<h3>
				<a href={resolve('/[state=state]/[bond]', { state: b.state.toLowerCase(), bond: b.slug })}>
					{b.bondName}
				</a>
			</h3>
			<p class="amount">{formatAmount(b)}</p>
			<p class="meta">
				{b.licenseType}{#if b.state === 'US'}
					· <span class="tag">{STATE_NAMES.US}, applies in every state</span>{/if}
				{#if b.citation}· {b.citation}{/if}
			</p>
		</li>
	{/each}
</ul>

<style>
	.bonds {
		list-style: none;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.75rem;
	}
	li {
		border: 1px solid var(--line);
		border-radius: var(--radius);
		padding: 0.8rem 1rem;
	}
	h3 {
		margin: 0 0 0.2rem;
		font-size: 1.05rem;
	}
	.amount {
		margin: 0;
		font-weight: 600;
	}
	.meta {
		margin: 0.2rem 0 0;
		color: var(--muted);
		font-size: 0.92rem;
	}
	.tag {
		white-space: nowrap;
	}
</style>
