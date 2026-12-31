<script lang="ts">
	let { children } = $props();

	/** Only on the dev server: editing the playlist and its songs right on their pages */
	const editor = import.meta.env.DEV ? import('./PlaylistEditor.svelte') : undefined;
</script>

{@render children()}

{#if editor}
	{#await editor then { default: PlaylistEditor }}
		<PlaylistEditor />
	{/await}
{/if}
