<script lang="ts">
	import { enhance } from '$app/forms';
	import { beforeNavigate } from '$app/navigation';
	import { untrack } from 'svelte';
	import {
		linesFromText,
		parseAppleMusicLink,
		pullQuote,
		tidyLines,
		type LyricLine
	} from '#lib/playlists/playlist.js';
	import type { PageData } from './$types';
	import { reviewSearches } from '../../review-searches.js';
	import { CardDrawing } from '../../card-drawing.svelte.js';
	import { CARD_FONTS_URL, cardKey, renderCard, shareCardFor } from '#lib/playlists/share-card.js';

	let { data, message }: { data: PageData; message?: string } = $props();

	// The editor's own copy of the song, set from the file once: the page makes a
	// new editor for each song, and a save doesn't need to reset what's typed
	const initial = untrack(() => data);
	let lines: LyricLine[] = $state(structuredClone(initial.track.lines));
	let blurb = $state(initial.blurb);
	let artistWebsite = $state(initial.track.artistWebsite);
	let buyLink = $state(initial.track.buyLink);
	let appleMusicLink = $state(initial.track.appleMusicLink);
	let explicit = $state(initial.track.explicit);

	/** Everything a save writes, to tell whether there's anything unsaved */
	function snapshot() {
		return JSON.stringify({
			lines: tidyLines(lines),
			blurb: blurb.trim(),
			artistWebsite: artistWebsite.trim(),
			buyLink: buyLink.trim(),
			appleMusicLink: appleMusicLink.trim(),
			explicit
		});
	}
	let saved = $state(snapshot());

	// The share image is drawn here, from the lines as they're picked, and saved
	// with the song whenever the saved one doesn't show what it would now
	let card = $derived(
		shareCardFor({ ...initial.track, lines: tidyLines(lines) }, initial.playlist.id)
	);
	let imageKey = $state(
		initial.shareImage.status === 'current'
			? cardKey(shareCardFor(initial.track, initial.playlist.id))
			: undefined
	);
	let needsImage = $derived(cardKey(card) !== imageKey);
	let dirty = $derived(snapshot() !== saved || needsImage);

	const drawing = new CardDrawing();
	$effect(() => {
		const drawn = card;
		drawing.draw(cardKey(drawn), () => renderCard(drawn));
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
	/** What the Apple Music link is, read as it's typed, so a pasted link shows its song ID */
	let appleMusicStatus = $derived.by(() => {
		const link = appleMusicLink.trim();
		if (!link) {
			return 'Paste the song’s link from Apple Music (its ⋯ menu → Share → Copy Link).';
		}
		const parsed = parseAppleMusicLink(link);
		if (parsed.kind === 'album') {
			return 'That’s an album. Copy the song’s own link, which ends in ?i= and its ID.';
		}
		if (parsed.kind === 'other') {
			return 'Not a link to a song on Apple Music.';
		}
		if (link === data.track.appleMusicLink) {
			return `Apple Music song ${parsed.id}.`;
		}
		return `Apple Music song ${parsed.id}. Saving checks it with Apple Music.`;
	});
	let saving = $state(false);
	let justSaved = $state(false);

	const searches = reviewSearches(initial.track);

	let sharedCount = $derived(lines.filter((line) => line.words && line.share).length);

	let form: HTMLFormElement;
	let preview: HTMLIFrameElement;
	let blurbField: HTMLTextAreaElement;

	// Shift-click shares or unshares every line between this one and the last one clicked
	let lastClicked: number | undefined;
	function toggleLine(index: number, event: MouseEvent) {
		const share = !lines[index].share;
		const from = event.shiftKey && lastClicked !== undefined ? lastClicked : index;
		const [start, end] = from < index ? [from, index] : [index, from];
		for (let i = start; i <= end; i++) {
			if (lines[i].words) {
				lines[i].share = share;
			}
		}
		lastClicked = index;
	}

	let pastedLyrics = $state('');
	function usePastedLyrics() {
		if (sharedCount > 0 && !confirm('Replace the lyrics? The lines you picked will be lost.')) {
			return;
		}
		lines = linesFromText(pastedLyrics);
		pastedLyrics = '';
		lastClicked = undefined;
	}

	let quote = $state({ quote: '', source: '', link: '' });
	/** Puts the pull quote where the cursor is in the blurb, as its own paragraph */
	function insertQuote() {
		const start = blurbField.selectionStart;
		const end = blurbField.selectionEnd;
		const before = blurb.slice(0, start).replace(/\s+$/, '');
		const after = blurb.slice(end).replace(/^\s+/, '');
		const markdown = pullQuote(quote);
		blurb = [before, markdown, after].filter(Boolean).join('\n\n');
		quote = { quote: '', source: '', link: '' };

		const cursor = (before ? before.length + 2 : 0) + markdown.length;
		requestAnimationFrame(() => {
			blurbField.focus();
			blurbField.setSelectionRange(cursor, cursor);
		});
	}

	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key === 's') {
			event.preventDefault();
			form.requestSubmit();
		}
	}

	beforeNavigate(({ cancel, type }) => {
		if (!dirty) {
			return;
		}
		// for closing the tab or reloading, cancelling shows the browser's own prompt
		if (type === 'leave') {
			cancel();
			return;
		}
		if (!confirm('Leave without saving your changes?')) {
			cancel();
		}
	});

	const fieldClass =
		'w-full border-2 border-dream-teal bg-dream-navy px-3 py-2 text-base text-dream-cream placeholder:text-dream-cream/40 focus:border-dream-mint focus:outline-none';
	const labelClass = 'text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase';
</script>

<svelte:window {onkeydown} />

<svelte:head>
	<link rel="stylesheet" href={CARD_FONTS_URL} />
</svelte:head>

<div
	class="grid h-screen grid-cols-[minmax(420px,1fr)_minmax(0,1.1fr)] grid-rows-[minmax(0,1fr)] bg-dream-navy text-dream-cream"
>
	<form
		bind:this={form}
		method="POST"
		class="flex min-h-0 flex-col"
		use:enhance={async ({ formData }) => {
			saving = true;
			const submitted = snapshot();
			const image = needsImage ? await drawing.current(cardKey(card)) : undefined;
			if (image) {
				formData.set('shareImage', image.url);
			}
			return async ({ result, update }) => {
				saving = false;
				if (result.type === 'success') {
					saved = submitted;
					if (image) {
						imageKey = image.key;
					}
					lines = tidyLines(lines);
					justSaved = true;
					setTimeout(() => (justSaved = false), 1500);
					preview.contentWindow?.location.reload();
				}
				await update({ reset: false });
			};
		}}
	>
		<header
			class="flex flex-wrap items-center gap-x-5 gap-y-2 border-b-2 border-dream-teal px-6 py-3"
		>
			<a href="/tools/playlist-editor/{data.playlist.id}" class="text-[15px] hover:text-dream-mint">
				← All songs
			</a>
			<span class="text-[15px] text-dream-mint">
				Track {data.track.number} of {data.playlist.count}
			</span>
			<span class="ml-auto flex items-center gap-2">
				{#if data.previous}
					<a
						href="/tools/playlist-editor/{data.playlist.id}/{data.previous}"
						class="border-2 border-dream-teal px-3 py-1 text-[15px] hover:border-dream-mint"
					>
						← Previous
					</a>
				{/if}
				{#if data.next}
					<a
						href="/tools/playlist-editor/{data.playlist.id}/{data.next}"
						class="border-2 border-dream-teal px-3 py-1 text-[15px] hover:border-dream-mint"
					>
						Next →
					</a>
				{/if}
				<button
					class="min-w-24 bg-dream-mint px-4 py-1.5 font-semibold text-dream-navy hover:bg-dream-cream disabled:opacity-50"
					disabled={saving || !dirty}
					title="Save (⌘S)"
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
			</span>
		</header>

		<div class="relative flex min-h-0 flex-col gap-10 overflow-y-auto px-6 py-6">
			<div class="flex items-center gap-4">
				<img src={data.track.img} alt="" width="72" height="72" class="size-18 object-cover" />
				<div class="flex min-w-0 flex-col">
					<h1 class="text-2xl font-medium">{data.track.name}</h1>
					<p class="text-dream-mint">{data.track.artist}</p>
				</div>
			</div>

			{#if message}
				<p role="alert" class="border-2 border-dream-cream px-3 py-2">{message}</p>
			{/if}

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
					aria-label="The picture shown when the song's page is shared"
				></canvas>
			</section>

			<section class="flex flex-col gap-3" aria-labelledby="blurb-heading">
				<h2 id="blurb-heading" class="text-xl font-medium">Why it's here</h2>
				<label class="flex flex-col gap-1.5">
					<span class="sr-only">Blurb</span>
					<textarea
						bind:this={blurbField}
						name="blurb"
						class="{fieldClass} min-h-56 leading-relaxed"
						placeholder="Markdown: [links](https://…), *emphasis*, and pull quotes from below"
						bind:value={blurb}></textarea>
				</label>

				<nav aria-labelledby="searches-heading" class="mt-4 flex flex-col gap-2">
					<h3 id="searches-heading" class="text-[15px] text-dream-cream/70">
						Find something to quote, about {initial.track.album ?? initial.track.name}
					</h3>
					<ul class="flex flex-wrap gap-1.5">
						{#each searches as search (search.label)}
							<li>
								<a
									href={search.href}
									target="_blank"
									rel="noreferrer"
									class="inline-flex items-center border border-dream-teal px-2 py-0.5 text-[14px] hover:border-dream-mint hover:text-dream-mint"
								>
									{search.label} ↗
								</a>
							</li>
						{/each}
					</ul>
				</nav>

				<fieldset class="flex flex-col gap-3 border-2 border-dream-teal/60 p-4">
					<legend class="px-1 {labelClass}">Pull quote</legend>
					<label class="flex flex-col gap-1.5">
						<span class="text-[15px]">Quote</span>
						<textarea
							class="{fieldClass} min-h-24"
							placeholder="Paste it in; a blank line starts a new paragraph"
							bind:value={quote.quote}></textarea>
					</label>
					<div class="flex flex-wrap gap-3">
						<label class="flex flex-[1_1_160px] flex-col gap-1.5">
							<span class="text-[15px]">Source</span>
							<input class={fieldClass} placeholder="Pitchfork" bind:value={quote.source} />
						</label>
						<label class="flex flex-[2_1_240px] flex-col gap-1.5">
							<span class="text-[15px]">Link</span>
							<input
								type="url"
								class={fieldClass}
								placeholder="https://…"
								bind:value={quote.link}
							/>
						</label>
					</div>
					<button
						type="button"
						class="self-start border-2 border-dream-mint px-3 py-1 text-[15px] hover:bg-dream-mint hover:text-dream-navy disabled:opacity-50"
						disabled={!quote.quote.trim()}
						onclick={insertQuote}
					>
						Insert at the cursor
					</button>
				</fieldset>
			</section>

			<section class="flex flex-col gap-4" aria-labelledby="details-heading">
				<h2 id="details-heading" class="text-xl font-medium">Details</h2>
				<label class="flex flex-col gap-1.5">
					<span class={labelClass}>Artist website</span>
					<input
						type="url"
						name="artistWebsite"
						class={fieldClass}
						placeholder="https://…"
						bind:value={artistWebsite}
					/>
				</label>
				<label class="flex flex-col gap-1.5">
					<span class={labelClass}>Buy link</span>
					<input
						type="url"
						name="buyLink"
						class={fieldClass}
						placeholder="https://artist.bandcamp.com/track/…"
						bind:value={buyLink}
					/>
					<span class="text-[14px] text-dream-cream/70">
						{#if data.track.bandcampID && buyLink.trim() === data.track.buyLink}
							Playing Bandcamp track {data.track.bandcampID} on the page.
						{:else if buyLink.trim() && buyLink.trim() !== data.track.buyLink}
							Saving looks up the song on Bandcamp, for the player.
						{:else if data.track.buyLink}
							Not a Bandcamp song page, so the page shows “Buy this song” with no player.
						{:else}
							A Bandcamp song page adds the player. Any other store shows as “Buy this song”.
						{/if}
					</span>
				</label>
				<label class="flex flex-col gap-1.5">
					<span class={labelClass}>Apple Music link</span>
					<input
						type="url"
						name="appleMusicLink"
						class={fieldClass}
						placeholder="https://music.apple.com/us/album/…?i=…"
						bind:value={appleMusicLink}
					/>
					<span class="text-[14px] text-dream-cream/70">{appleMusicStatus}</span>
				</label>
				<label class="flex items-center gap-3">
					<input
						type="checkbox"
						name="explicit"
						class="size-5 accent-dream-mint"
						bind:checked={explicit}
					/>
					<span>Explicit</span>
				</label>
			</section>
			<section class="flex flex-col gap-3" aria-labelledby="lines-heading">
				<div class="flex items-baseline justify-between gap-4">
					<h2 id="lines-heading" class="text-xl font-medium">Lines I love</h2>
					<span class="text-[15px] text-dream-mint">
						{sharedCount}
						{sharedCount === 1 ? 'line' : 'lines'} picked
					</span>
				</div>
				<p class="text-[15px] text-dream-cream/70">
					Click a line to pick it, shift-click to pick a run of lines. Click between two lines to
					break the verse there.
				</p>
				<input type="hidden" name="lines" value={JSON.stringify(tidyLines(lines))} />

				{#if lines.length > 0}
					<ol class="flex flex-col">
						{#each lines as line, index (index)}
							{#if line.spacer}
								<li class="flex">
									<button
										type="button"
										class="my-1 flex-1 border-y border-dashed border-dream-teal py-0.5 text-[12px] tracking-[0.1em] text-dream-teal uppercase hover:border-dream-cream hover:text-dream-cream"
										onclick={() => lines.splice(index, 1)}
									>
										Verse break · click to remove
									</button>
								</li>
							{:else}
								<li class="flex flex-col">
									<button
										type="button"
										aria-pressed={Boolean(line.share)}
										class={[
											'border-l-4 px-3 py-1 text-left text-lg select-none',
											line.share
												? 'border-dream-mint bg-dream-mint/15 text-dream-mint'
												: 'border-transparent hover:bg-dream-cream/5'
										]}
										onclick={(event) => toggleLine(index, event)}
									>
										{line.words}
									</button>
									{#if lines[index + 1] && !lines[index + 1].spacer}
										<button
											type="button"
											class="group h-2 w-full"
											aria-label="Break the verse after “{line.words}”"
											onclick={() => lines.splice(index + 1, 0, { spacer: true })}
										>
											<span
												class="block h-px w-full bg-transparent group-hover:bg-dream-teal group-focus-visible:bg-dream-teal"
											></span>
										</button>
									{/if}
								</li>
							{/if}
						{/each}
					</ol>
				{/if}

				<details class="flex flex-col gap-2" open={lines.length === 0}>
					<summary class="cursor-pointer text-[15px] text-dream-mint">
						{lines.length === 0 ? 'Paste the lyrics' : 'Replace the lyrics'}
					</summary>
					<div class="mt-2 flex flex-col gap-2">
						<textarea
							class="{fieldClass} min-h-48"
							placeholder="A line each, with a blank line between verses"
							bind:value={pastedLyrics}></textarea>
						<button
							type="button"
							class="self-start border-2 border-dream-mint px-3 py-1 text-[15px] hover:bg-dream-mint hover:text-dream-navy disabled:opacity-50"
							disabled={!pastedLyrics.trim()}
							onclick={usePastedLyrics}
						>
							Use these lyrics
						</button>
					</div>
				</details>
			</section>
		</div>
	</form>

	<iframe
		bind:this={preview}
		src={data.track.permalink}
		title="Preview of the song's page"
		class="h-full w-full border-l-2 border-dream-teal bg-dream-cream"
	></iframe>
</div>
