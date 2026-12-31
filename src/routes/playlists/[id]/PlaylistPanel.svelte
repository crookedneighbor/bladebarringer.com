<script lang="ts">
	// The editor's panel on a playlist's page: its name, description and intro, its
	// cover, its share image, and how far along its songs are
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import { onMount, tick } from 'svelte';
	import { COVER_SAVED_SIZE, coverURL, type Cover } from '#lib/playlists/cover.js';
	import { renderCover } from '#lib/playlists/cover-drawing.js';
	import { CardDrawing } from '#lib/playlists/card-drawing.svelte.js';
	import { playlistCardKey, renderCard, renderPlaylistCard } from '#lib/playlists/share-card.js';
	import type { PlaylistForEditing } from '#lib/server/playlist-editor.js';
	import CoverSection from './CoverSection.svelte';
	import { editing, type PlaylistDraft } from './editing.svelte.js';
	import { fieldClass, hintClass, labelClass, outlineButton, saveButton } from './editor-styles.js';

	let { id, dirty = $bindable(false) }: { id: string; dirty?: boolean } = $props();

	/** The playlist as it's saved */
	let saved = $state.raw<PlaylistForEditing>();
	let loadError = $state('');
	let message = $state('');
	let saving = $state(false);
	let justSaved = $state(false);

	let draft = $derived(editing.playlist?.id === id ? editing.playlist.draft : undefined);

	/** Everything a save writes, to tell whether there's anything unsaved */
	function snapshot(value: PlaylistDraft) {
		return JSON.stringify({
			name: value.name.trim(),
			description: value.description.trim(),
			intro: value.intro.trim(),
			cover: value.cover
		});
	}
	let savedSnapshot = $state('');

	async function load() {
		const response = await fetch(`/playlists/${id}/edit`);
		if (!response.ok) throw new Error(`the dev server said ${response.status}`);
		return (await response.json()) as PlaylistForEditing;
	}

	onMount(() => {
		load().then(
			(data) => {
				saved = data;
				const start = {
					name: data.name,
					description: data.description === 'TODO' ? '' : data.description,
					intro: data.intro,
					cover: data.cover.settings ?? null
				};
				savedCover = data.cover.url;
				savedSnapshot = snapshot(start);
				imageKey = data.shareImage.status === 'current' ? playlistCardKey(data.card) : undefined;
				editing.playlist = { id, draft: start, songs: data.tracks };
			},
			(error: Error) => (loadError = `Couldn’t open the playlist: ${error.message}`)
		);
		return () => {
			if (editing.playlist?.id === id) editing.playlist = undefined;
			dirty = false;
		};
	});

	// A generated cover is drawn here, from its settings and the name as they're
	// changed, and saved with the playlist, like its share image below
	let cover = $derived<Cover | undefined>(
		saved && draft?.cover
			? { name: draft.name, artwork: saved.card.covers, settings: $state.snapshot(draft.cover) }
			: undefined
	);
	/** The address of the generated cover that's saved */
	let savedCover = $state<string>();
	let needsCover = $derived(cover ? coverURL(id, cover) !== savedCover : false);

	const coverDrawing = new CardDrawing('cover');
	/** The latest cover drawn, which the share image shows too */
	let drawnCover = $state.raw<{ url: string; canvas: HTMLCanvasElement }>();
	$effect(() => {
		const drawn = cover;
		if (!drawn) {
			drawnCover = undefined;
			return;
		}
		const url = coverURL(id, drawn);
		coverDrawing.draw(url, async () => {
			const canvas = await renderCover(drawn, COVER_SAVED_SIZE);
			if (cover && coverURL(id, cover) === url) drawnCover = { url, canvas };
			return canvas;
		});
	});

	// The page shows the cover as it's being edited
	$effect(() => {
		if (editing.playlist?.id !== id || !saved) return;
		editing.playlist.art = cover
			? drawnCover?.canvas.toDataURL('image/jpeg', 0.85)
			: saved.original.image;
	});

	// The playlist's share image is drawn here, from the name as it's typed, and
	// saved with the playlist whenever the saved one doesn't show what it would now
	let card = $derived(
		saved &&
			draft && {
				...saved.card,
				name: draft.name,
				img: cover ? coverURL(id, cover) : saved.original.image
			}
	);
	let imageKey = $state<string>();
	let needsImage = $derived(card ? playlistCardKey(card) !== imageKey : false);

	$effect(() => {
		dirty = Boolean(draft && (snapshot(draft) !== savedSnapshot || needsImage || needsCover));
	});

	const drawing = new CardDrawing();
	$effect(() => {
		const drawn = card;
		if (!drawn) return;
		// with a generated cover, once that's drawn
		const pictures = new Map(drawnCover && [[drawnCover.url, drawnCover.canvas]]);
		if (cover && !pictures.has(drawn.img)) return;
		drawing.draw(playlistCardKey(drawn), () => renderPlaylistCard(drawn, undefined, pictures));
	});

	let imageStatus = $derived.by(() => {
		if (drawing.error) {
			return drawing.error;
		}
		if (!needsImage) {
			return 'Saved, and up to date.';
		}
		if (imageKey === undefined && saved?.shareImage.status === 'missing') {
			return 'Not saved yet. Saving makes it.';
		}
		return 'The saved image is out of date. Saving makes a new one.';
	});

	async function save() {
		if (!draft || !card || saving) return;
		saving = true;
		message = '';
		try {
			const sent = $state.snapshot(draft);
			const url = cover && coverURL(id, cover);
			const coverImage =
				url && needsCover ? await coverDrawing.current(url, 'image/jpeg') : undefined;
			if (url && needsCover && !coverImage) {
				message = coverDrawing.error || 'The cover changed while it was saving. Save again.';
				return;
			}
			// the share image shows the cover, so it's drawn after it
			await tick();
			const image = needsImage ? await drawing.current(playlistCardKey(card)) : undefined;
			const response = await fetch(`/playlists/${id}/edit`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...sent, coverImage: coverImage?.url, shareImage: image?.url })
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				message = result.message ?? `Couldn’t save (${response.status})`;
				return;
			}
			savedSnapshot = snapshot(sent);
			if (image) imageKey = image.key;
			savedCover = url;
			justSaved = true;
			setTimeout(() => (justSaved = false), 1500);
			// The page's name and intro, as they're now saved
			await invalidateAll();
		} catch (error) {
			message = `Couldn’t save: ${(error as Error).message}`;
		} finally {
			saving = false;
		}
	}

	let songs = $derived(editing.playlist?.id === id ? editing.playlist.songs : []);
	let done = $derived(
		songs.filter((song) => song.hasBlurb && (song.hasSharedLines || !song.hasLyrics)).length
	);
	let outdated = $derived(songs.filter((song) => song.shareImage !== 'current'));
	let making = $state<{ done: number; of: number }>();
	let makeError = $state('');

	/** Draws and saves the share image of every song without an up-to-date one, a song at a time */
	async function makeImages() {
		const tracks = outdated;
		makeError = '';
		making = { done: 0, of: tracks.length };
		try {
			for (const track of tracks) {
				const canvas = await renderCard(track.card);
				const response = await fetch(`/playlists/${id}/${track.slug}/edit/share-image`, {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ shareImage: canvas.toDataURL('image/png') })
				});
				if (!response.ok) {
					const result = await response.json().catch(() => ({}));
					throw new Error(`${track.name}: ${result.message ?? 'not saved'}`);
				}
				making.done++;
			}
		} catch (error) {
			makeError = `Couldn't make every image. ${(error as Error).message}`;
		} finally {
			making = undefined;
			const fresh = await load().catch(() => undefined);
			if (fresh && editing.playlist?.id === id) editing.playlist.songs = fresh.tracks;
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key === 's') {
			event.preventDefault();
			save();
		}
	}

	beforeNavigate(({ cancel, type }) => {
		if (!dirty) return;
		// for closing the tab or reloading, cancelling shows the browser's own prompt
		if (type === 'leave' || !confirm('Leave without saving your changes?')) cancel();
	});
</script>

<svelte:window {onkeydown} />

<header class="flex items-center justify-between gap-3 border-b-2 border-dream-teal px-5 py-3">
	<h2 class="text-xl font-medium">Playlist</h2>
	<button
		type="button"
		class={saveButton}
		disabled={!draft || saving || !dirty}
		title="⌘S"
		onclick={save}
	>
		{#if saving}
			Saving…
		{:else if justSaved}
			Saved ✓
		{:else if dirty}
			Save
		{:else}
			Saved
		{/if}
	</button>
</header>

<div class="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-5 py-4">
	{#if loadError || message}
		<p role="alert" class="border-2 border-dream-cream px-3 py-2">{loadError || message}</p>
	{/if}

	{#if draft}
		<section class="flex flex-col gap-3.5" aria-label="The playlist">
			<label class="flex flex-col gap-1">
				<span class={labelClass}>Name</span>
				<input class={fieldClass} bind:value={draft.name} required />
				<span class={hintClass}>
					"2024 - Patterns in Repeat" shows as the year over the title "Patterns in Repeat"
				</span>
			</label>
			<label class="flex flex-col gap-1">
				<span class={labelClass}>Description</span>
				<input
					class={fieldClass}
					bind:value={draft.description}
					placeholder="One line, for the playlists page and link previews"
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class={labelClass}>Intro</span>
				<textarea
					class="{fieldClass} min-h-48 leading-relaxed"
					placeholder="Markdown, shown under the title"
					bind:value={draft.intro}></textarea>
			</label>
		</section>

		{#if saved}
			<CoverSection
				bind:cover={draft.cover}
				name={draft.name}
				artwork={saved.card.covers}
				songs={saved.tracks.map((track) => track.name)}
				drawing={coverDrawing}
				original={saved.original}
				unsaved={needsCover}
			/>
		{/if}

		<section class="flex flex-col gap-2" aria-labelledby="image-heading">
			<div class="flex items-baseline justify-between gap-4">
				<h3 id="image-heading" class="text-lg font-medium">Share image</h3>
				<a
					href={saved?.shareImage.url}
					target="_blank"
					rel="noreferrer"
					class="text-[14px] text-dream-mint hover:text-dream-cream"
				>
					Saved image ↗
				</a>
			</div>
			<p class={hintClass}>{imageStatus}</p>
			<canvas
				bind:this={drawing.canvas}
				class="aspect-[1200/630] w-full border-2 border-dream-teal bg-dream-cream"
				aria-label="The picture shown when the playlist's page is shared"
			></canvas>
		</section>

		<section class="flex flex-col gap-2" aria-labelledby="songs-heading">
			<div class="flex items-baseline justify-between gap-4">
				<h3 id="songs-heading" class="text-lg font-medium">Songs</h3>
				<span class="text-[14px] text-dream-mint">{done} of {songs.length} done</span>
			</div>
			<p class={hintClass}>
				Each song in the list on the page is marked with what it still needs. Open one to edit it.
			</p>
			{#if outdated.length > 0 || making || makeError}
				<button
					type="button"
					class="{outlineButton} self-start"
					disabled={Boolean(making) || outdated.length === 0}
					onclick={makeImages}
				>
					{#if making}
						Making image {making.done + 1} of {making.of}…
					{:else}
						Make {outdated.length} share {outdated.length === 1 ? 'image' : 'images'}
					{/if}
				</button>
				<span class={hintClass}>For the songs whose image is missing or out of date</span>
				{#if makeError}
					<p role="alert" class="border-2 border-dream-cream px-3 py-2">{makeError}</p>
				{/if}
			{/if}
		</section>
	{:else if !loadError}
		<p class={hintClass}>Opening the playlist…</p>
	{/if}
</div>
