<script lang="ts">
	// Editing a playlist and its songs right on their pages, on the dev server only. A button
	// turns it on; then a panel down the side edits whichever page is open, the page follows
	// along as it's typed, and saving writes it into the page's .svx file.
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { COVER_FONTS_URL } from '#lib/playlists/cover-drawing.js';
	import { CARD_FONTS_URL } from '#lib/playlists/share-card.js';
	import { editing } from './editing.svelte.js';
	import PlaylistPanel from './PlaylistPanel.svelte';
	import SongPanel from './SongPanel.svelte';

	/** Whether the open panel has anything unsaved */
	let dirty = $state(false);

	onMount(() => {
		// Still going from before the tab reloaded
		if (!editing.on && editing.remembered) editing.start();
	});

	// Room down the side of the page for the panel
	$effect(() => {
		document.documentElement.classList.toggle('playlist-editing', editing.on);
		return () => document.documentElement.classList.remove('playlist-editing');
	});

	function toggle() {
		if (!editing.on) {
			editing.start();
			return;
		}
		if (dirty && !confirm('Stop editing, and lose what isn’t saved?')) return;
		dirty = false;
		editing.stop();
	}
</script>

<svelte:head>
	{#if editing.on}
		<link rel="stylesheet" href={CARD_FONTS_URL} />
		<link rel="stylesheet" href={COVER_FONTS_URL} />
	{/if}
</svelte:head>

<button
	type="button"
	class="editor-toggle"
	aria-pressed={editing.on}
	data-testid="playlist-editor-toggle"
	onclick={toggle}
>
	{editing.on ? 'Stop editing' : 'Edit playlist'}
</button>

{#if editing.on && page.params.id}
	<aside
		aria-label="Editing the playlist"
		class="fixed inset-y-0 right-0 z-[900] flex w-[28rem] flex-col border-l-2 border-dream-teal bg-dream-navy text-dream-cream shadow-[-8px_0_24px_rgb(0_0_0/0.4)]"
	>
		<!-- A new panel for each page, so each starts from its own file -->
		{#key `${page.params.id}/${page.params.slug ?? ''}`}
			{#if page.params.slug}
				<SongPanel
					id={page.params.id}
					slug={page.params.slug}
					count={page.data.tracks?.length ?? 0}
					bind:dirty
				/>
			{:else}
				<PlaylistPanel id={page.params.id} bind:dirty />
			{/if}
		{/key}
	</aside>
{/if}

<style>
	/* Like the debug menu on the home page, out of the way down the bottom left */
	.editor-toggle {
		position: fixed;
		bottom: 12px;
		left: 12px;
		z-index: 1000;
		padding: 6px 10px;
		border: 2px solid var(--color-dream-navy);
		border-radius: 6px;
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font:
			600 13px/1.4 ui-monospace,
			monospace;
		cursor: pointer;
	}

	.editor-toggle:hover,
	.editor-toggle[aria-pressed='true'] {
		background: var(--color-dream-navy);
		border-color: var(--color-dream-cream);
		color: var(--color-dream-cream);
	}

	/* Room for the panel, so it covers none of the page */
	:global(html.playlist-editing) {
		padding-right: 28rem;
	}
</style>
