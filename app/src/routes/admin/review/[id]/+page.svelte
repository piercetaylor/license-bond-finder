<script lang="ts">
	import { resolve } from '$app/paths';
	import { locate } from '$lib/highlight';
	import { AUTO_REVIEWER } from '$lib/schema';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const b = $derived(data.bond);
	const parts = $derived(locate(data.source.body, b.evidenceQuote));
	const auto = $derived(b.reviewedBy === AUTO_REVIEWER);
	const reviewed = $derived(b.reviewedAt !== null && !auto);
</script>

<svelte:head>
	<title>Review #{b.id} · License Bond Finder</title>
</svelte:head>

<p><a href={resolve('/admin/review')}>← Queue</a></p>
<h1>#{b.id} {b.bondName}</h1>
<p class="status">
	{b.state} · status <strong>{b.status}</strong> · model {b.model}
	{#if b.rejectReason}· {b.rejectReason}{/if}
</p>
{#if auto}
	<p role="status">
		Published automatically after passing the grounding check. Approve to confirm it, or reject to
		take it off the site.
	</p>
{/if}

{#if data.grounding.ok}
	{#if data.grounding.warnings.length}
		<ul class="warn" aria-label="Warnings">
			{#each data.grounding.warnings as w (w)}<li>{w}</li>{/each}
		</ul>
	{/if}
{:else}
	<p class="warn" role="status">Grounding check fails: {data.grounding.reason}.</p>
{/if}

{#if form?.message}
	<p class="error" role="alert">{form.message}</p>
{:else if form?.saved}
	<p role="status">Saved.</p>
{/if}

<div class="cols">
	<section aria-labelledby="src-h">
		<h2 id="src-h">Source</h2>
		<p>
			<a href={data.source.url} rel="external">{data.source.title}</a>, retrieved {data.source
				.retrievedOn}
		</p>
		<div class="source">
			{#if parts}{parts[0]}<mark>{parts[1]}</mark>{parts[2]}{:else}{data.source.body}{/if}
		</div>
	</section>

	<section aria-labelledby="fields-h">
		<h2 id="fields-h">Fields</h2>
		<form method="POST" class="fields-form">
			<fieldset disabled={reviewed}>
				<label for="bondName">Bond name</label>
				<input id="bondName" name="bondName" value={b.bondName} required />

				<label for="licenseType">License type</label>
				<input id="licenseType" name="licenseType" value={b.licenseType} required />

				<label for="activityKeywords">Activity keywords (comma separated)</label>
				<input
					id="activityKeywords"
					name="activityKeywords"
					value={b.activityKeywords.join(', ')}
				/>

				<label for="amountDollars">Fixed amount in dollars (blank for formula or range)</label>
				<input
					id="amountDollars"
					name="amountDollars"
					inputmode="decimal"
					value={b.amountCents === null ? '' : String(b.amountCents / 100)}
				/>

				<label for="amountText">Amount as the source states it</label>
				<input id="amountText" name="amountText" value={b.amountText ?? ''} />

				<label for="obligee">Obligee</label>
				<input id="obligee" name="obligee" value={b.obligee ?? ''} />

				<label for="agency">Agency</label>
				<input id="agency" name="agency" value={b.agency ?? ''} />

				<label for="citation">Citation</label>
				<input id="citation" name="citation" value={b.citation ?? ''} />

				<label for="evidenceQuote">Evidence quote (verbatim)</label>
				<textarea id="evidenceQuote" name="evidenceQuote" rows="6" required
					>{b.evidenceQuote}</textarea
				>

				<label for="reason">Reason (required to reject)</label>
				<input id="reason" name="reason" />

				<div class="actions">
					<button formaction="?/approve">Approve</button>
					<button formaction="?/save" class="secondary">Save edits</button>
					<button formaction="?/reject" class="danger">Reject</button>
				</div>
			</fieldset>
		</form>
	</section>
</div>

<h2>History</h2>
{#if data.events.length}
	<ul class="events">
		{#each data.events as e (e.id)}
			<li>
				<time datetime={new Date(e.at).toISOString()}>
					{new Date(e.at).toISOString().slice(0, 16).replace('T', ' ')} UTC
				</time>
				{e.actor}
				{e.action}{#if e.field}
					{e.field}{/if}{#if e.action === 'edit'}: “{e.fromValue ?? ''}” → “{e.toValue ?? ''}”{/if}
			</li>
		{/each}
	</ul>
{:else}
	<p>No review actions yet.</p>
{/if}

<style>
	.cols {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1.5rem;
	}
	@media (min-width: 60rem) {
		:global(main.wrap) {
			max-width: 72rem;
		}
		.cols {
			grid-template-columns: 1fr 1fr;
		}
	}
	.source {
		white-space: pre-wrap;
		background: var(--panel);
		padding: 0.75rem;
		border-radius: var(--radius);
		max-height: 70vh;
		overflow: auto;
		font-size: 0.95rem;
	}
	mark {
		background: #ffe58a;
		color: inherit;
	}
	fieldset {
		border: 0;
		padding: 0;
		margin: 0;
		display: grid;
		gap: 0.35rem;
	}
	label {
		margin-top: 0.4rem;
	}
	.actions {
		display: flex;
		gap: 0.5rem;
		margin-top: 0.8rem;
		flex-wrap: wrap;
	}
	.warn {
		background: var(--warn-bg);
		padding: 0.5rem 1rem;
		border-radius: var(--radius);
	}
	.error {
		color: #a3261b;
		font-weight: 600;
		white-space: pre-wrap;
	}
	.status {
		color: var(--muted);
	}
	.events {
		font-size: 0.92rem;
	}
</style>
