<script lang="ts">
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Admin sign in · License Bond Finder</title>
</svelte:head>

<h1>Admin sign in</h1>

{#if !data.enabled}
	<p>
		Admin is not configured. Set <code>ADMIN_PASSWORD</code>, and <code>SESSION_SECRET</code> to at least
		32 characters.
	</p>
{:else}
	<form method="POST" class="login">
		<label for="password">Password</label>
		<input
			id="password"
			name="password"
			type="password"
			autocomplete="current-password"
			required
			aria-describedby={form?.message ? 'login-error' : undefined}
		/>
		{#if form?.message}
			<p id="login-error" role="alert" class="error">{form.message}</p>
		{/if}
		<button type="submit">Sign in</button>
	</form>
{/if}

<style>
	.login {
		max-width: 22rem;
		display: grid;
		gap: 0.6rem;
	}
	.error {
		color: #a3261b;
		margin: 0;
	}
</style>
