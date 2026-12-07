<script lang="ts">
	import { resolve } from '$app/paths';
	import favicon from '$lib/assets/favicon.svg';
	import '../app.css';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

<a class="visually-hidden skip" href="#main">Skip to content</a>

<header>
	<div class="wrap bar">
		<a class="brand" href={resolve('/')}>License Bond Finder</a>
	</div>
</header>

<main id="main" class="wrap">
	{@render children()}
</main>

<footer>
	<div class="wrap">
		<p>
			Informational only. Not legal advice, and not affiliated with any surety company or agency.
			The licensing agency's current requirement controls. Every entry links to the government page
			it came from.
		</p>
		<p>
			<a href="https://github.com/piercetaylor/license-bond-finder">Source code</a> ·
			<a href="{resolve('/api/bonds')}?state=MO">JSON API</a> ·
			<a href={resolve('/embed-demo')} data-sveltekit-reload>Embed</a>
		</p>
	</div>
</footer>

<style>
	.skip:focus {
		position: static;
		width: auto;
		height: auto;
		padding: 0.5rem;
	}
	header {
		border-bottom: 1px solid var(--line);
		margin-bottom: 1.5rem;
	}
	.bar {
		padding-block: 0.9rem;
	}
	.brand {
		font-weight: 700;
		font-size: 1.15rem;
		color: var(--ink);
		text-decoration: none;
	}
	footer {
		margin-top: 3rem;
		border-top: 1px solid var(--line);
		color: var(--muted);
		font-size: 0.9rem;
	}
</style>
