<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';

	let { children } = $props();
</script>

{#if page.url.pathname !== '/admin/login'}
	<nav class="admin" aria-label="Admin">
		<a href={resolve('/admin/review')}>Review queue</a>
		<form method="POST" action={resolve('/admin/logout')}>
			<button type="submit" class="secondary">Sign out</button>
		</form>
	</nav>
{/if}

{@render children()}

<style>
	.admin {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 1rem;
	}
</style>
