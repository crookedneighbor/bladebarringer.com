<script lang="ts">
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { untrack } from 'svelte';
	import {
		CARD_FONTS_URL,
		playlistCardKey,
		renderCard,
		renderPlaylistCard
	} from '#lib/playlists/share-card.js';
	import { CardDrawing } from '../card-drawing.svelte.js';

	let { data, form } = $props();

	let saving = $state(false);
	let justSaved = $state(false);
	let preview: HTMLIFrameElement;

	// The playlist's share image is drawn here, from the name as it's typed, and
	// saved with the playlist whenever the saved one doesn't show what it would now
	let name = $state(untrack(() => data.playlist.name));
	let card = $derived({ ...data.card, name });
	let imageKey = $state(
		untrack(() => (data.shareImage.status === 'current' ? playlistCardKey(data.card) : undefined))
	);
	let needsImage = $derived(playlistCardKey(card) !== imageKey);

	const drawing = new CardDrawing();
	$effect(() => {
		const drawn = card;
		drawing.draw(playlistCardKey(drawn), () => renderPlaylistCard(drawn));
	});

	let imageStatus = $derived.by(() => {
		if (drawing.error) {
			return drawing.error;
		}
		if (!needsImage) {
			return 'Saved, and up to date.';
		}
		if (imageKey === undefined && data.shareImage.status === 'missing') {
			return 'Not saved yet. Saving makes it.';
		}
		return 'The saved image is out of date. Saving makes a new one.';
	});

	let done = $derived(
		data.tracks.filter((track) => track.hasBlurb && (track.hasSharedLines || !track.hasLyrics))
			.length
	);

	let outdated = $derived(data.tracks.filter((track) => track.shareImage !== 'current'));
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
				const body = new FormData();
				body.set('slug', track.slug);
				body.set('shareImage', canvas.toDataURL('image/png'));
				const response = await fetch('?/shareImage', { method: 'POST', body });
				const result = deserialize(await response.text());
				if (result.type !== 'success') {
					const message = result.type === 'failure' ? result.data?.message : undefined;
					throw new Error(`${track.name}: ${message ?? 'not saved'}`);
				}
				making.done++;
			}
		} catch (error) {
			makeError = `Couldn't make every image. ${(error as Error).message}`;
		} finally {
			making = undefined;
			await invalidateAll();
		}
	}

	const imageBadge = {
		current: { class: 'bg-dream-mint text-dream-navy', title: 'Share image up to date' },
		stale: { class: 'border border-dream-teal text-dream-teal', title: 'Share image out of date' },
		missing: {
			class: 'border border-dashed border-dream-teal text-dream-teal',
			title: 'No share image yet'
		}
	};

	const fieldClass =
		'w-full border-2 border-dream-teal bg-dream-navy px-3 py-2 text-base text-dream-cream placeholder:text-dream-cream/40 focus:border-dream-mint focus:outline-none';
	const labelClass = 'text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase';
</script>

<svelte:head>
	<link rel="stylesheet" href={CARD_FONTS_URL} />
</svelte:head>

<div
	class="grid h-screen grid-cols-[minmax(420px,1fr)_minmax(0,1.1fr)] grid-rows-[minmax(0,1fr)] bg-dream-navy text-dream-cream"
>
	<div class="flex min-h-0 flex-col gap-10 overflow-y-auto px-6 py-6">
		<form
			method="POST"
			action="?/save"
			class="flex flex-col gap-4"
			use:enhance={async ({ formData }) => {
				saving = true;
				const image = needsImage ? await drawing.current(playlistCardKey(card)) : undefined;
				if (image) {
					formData.set('shareImage', image.url);
				}
				return async ({ result, update }) => {
					saving = false;
					if (result.type === 'success') {
						if (image) {
							imageKey = image.key;
						}
						justSaved = true;
						setTimeout(() => (justSaved = false), 1500);
						preview.contentWindow?.location.reload();
					}
					await update({ reset: false });
				};
			}}
		>
			<div class="flex items-center justify-between gap-4">
				<h1 class="text-3xl font-medium">Playlist</h1>
				<button
					class="min-w-24 bg-dream-mint px-4 py-1.5 font-semibold text-dream-navy hover:bg-dream-cream disabled:opacity-50"
					disabled={saving}
				>
					{#if saving}
						Saving…
					{:else if justSaved}
						Saved ✓
					{:else}
						Save
					{/if}
				</button>
			</div>
			{#if form?.message}
				<p role="alert" class="border-2 border-dream-cream px-3 py-2">{form.message}</p>
			{/if}
			<label class="flex flex-col gap-1.5">
				<span class={labelClass}>Name</span>
				<input name="name" class={fieldClass} bind:value={name} required />
				<span class="text-[14px] text-dream-cream/70">
					"2024 - Patterns in Repeat" shows as the year over the title "Patterns in Repeat"
				</span>
			</label>
			<label class="flex flex-col gap-1.5">
				<span class={labelClass}>Description</span>
				<input
					name="description"
					class={fieldClass}
					value={data.playlist.description === 'TODO' ? '' : data.playlist.description}
					placeholder="One line, for the playlists page and link previews"
				/>
			</label>
			<label class="flex flex-col gap-1.5">
				<span class={labelClass}>Intro</span>
				<textarea
					name="intro"
					class="{fieldClass} min-h-48 leading-relaxed"
					placeholder="Markdown, shown under the title"
					value={data.intro}></textarea>
			</label>
		</form>

		<section class="flex flex-col gap-3" aria-labelledby="image-heading">
			<div class="flex items-baseline justify-between gap-4">
				<h2 id="image-heading" class="text-xl font-medium">Share image</h2>
				<a
					href={data.shareImage.url}
					target="_blank"
					rel="noreferrer"
					class="text-[15px] text-dream-mint hover:text-dream-cream"
				>
					Saved image ↗
				</a>
			</div>
			<p class="text-[15px] text-dream-cream/70">
				{imageStatus}
			</p>
			<canvas
				bind:this={drawing.canvas}
				class="aspect-[1200/630] w-full border-2 border-dream-teal bg-dream-cream"
				aria-label="The picture shown when the playlist's page is shared"
			></canvas>
		</section>

		<section class="flex flex-col gap-3" aria-labelledby="songs-heading">
			<div class="flex items-baseline justify-between gap-4">
				<h2 id="songs-heading" class="text-xl font-medium">Songs</h2>
				<span class="text-[15px] text-dream-mint">{done} of {data.tracks.length} done</span>
			</div>
			{#if outdated.length > 0 || making || makeError}
				<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
					<button
						type="button"
						class="border-2 border-dream-mint px-3 py-1 text-[15px] hover:bg-dream-mint hover:text-dream-navy disabled:opacity-50"
						disabled={Boolean(making) || outdated.length === 0}
						onclick={makeImages}
					>
						{#if making}
							Making image {making.done + 1} of {making.of}…
						{:else}
							Make {outdated.length} share {outdated.length === 1 ? 'image' : 'images'}
						{/if}
					</button>
					<span class="text-[14px] text-dream-cream/70">
						For the songs whose image is missing or out of date
					</span>
				</div>
				{#if makeError}
					<p role="alert" class="border-2 border-dream-cream px-3 py-2">{makeError}</p>
				{/if}
			{/if}
			<ol class="flex flex-col border-t-2 border-dream-teal">
				{#each data.tracks as track (track.slug)}
					<li class="border-b border-dream-teal/50">
						<a
							href="/tools/playlist-editor/{data.playlist.id}/{track.slug}"
							class="flex items-center gap-3 px-1 py-2 hover:bg-dream-cream/5"
						>
							<span class="w-6 text-right text-dream-teal">{track.number}</span>
							<img src={track.img} alt="" width="40" height="40" class="size-10 object-cover" />
							<span class="flex min-w-0 flex-1 flex-col">
								<span class="truncate">{track.name}</span>
								<span class="truncate text-[14px] text-dream-mint">{track.artist}</span>
							</span>
							<span class="flex shrink-0 gap-1.5 text-[12px] font-semibold uppercase">
								<span
									class={[
										'px-1.5 py-0.5',
										track.hasBlurb
											? 'bg-dream-mint text-dream-navy'
											: 'border border-dream-teal text-dream-teal'
									]}
								>
									Blurb
								</span>
								{#if track.hasLyrics}
									<span
										class={[
											'px-1.5 py-0.5',
											track.hasSharedLines
												? 'bg-dream-mint text-dream-navy'
												: 'border border-dream-teal text-dream-teal'
										]}
									>
										Lines
									</span>
								{:else}
									<span
										class="border border-dashed border-dream-teal px-1.5 py-0.5 text-dream-teal"
									>
										No lyrics
									</span>
								{/if}
								<span
									class={[
										'px-1.5 py-0.5',
										track.hasAppleMusic
											? 'bg-dream-mint text-dream-navy'
											: 'border border-dream-teal text-dream-teal'
									]}
									title={track.hasAppleMusic ? 'Has its Apple Music ID' : 'No Apple Music ID yet'}
								>
									Apple
								</span>
								<span
									class={['px-1.5 py-0.5', imageBadge[track.shareImage].class]}
									title={imageBadge[track.shareImage].title}
								>
									Image
								</span>
							</span>
						</a>
					</li>
				{/each}
			</ol>
		</section>
	</div>

	<iframe
		bind:this={preview}
		src={data.playlist.permalink}
		title="Preview of the playlist's page"
		class="h-full w-full border-l-2 border-dream-teal bg-dream-cream"
	></iframe>
</div>
