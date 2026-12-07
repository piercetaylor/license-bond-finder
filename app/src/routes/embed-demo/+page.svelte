<svelte:head>
	<title>Embed demo · License Bond Finder</title>
	<script src="/widget/bond-finder-widget.js" defer></script>
</svelte:head>

<h1>Embed the bond search on your site</h1>
<p>Add a container and one script tag. The widget is React, isolated in a shadow root.</p>

<pre><code
		>&lt;div data-bond-finder data-state="MO"&gt;&lt;/div&gt;
&lt;script src="https://bonds.pmtwork.com/widget/bond-finder-widget.js" defer&gt;&lt;/script&gt;</code
	></pre>

<h2>Live example</h2>
<div data-bond-finder data-state="MO"></div>

<style>
	pre {
		background: var(--panel);
		padding: 0.75rem;
		border-radius: var(--radius);
		overflow-x: auto;
	}
</style>
