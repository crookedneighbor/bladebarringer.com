<script lang="ts">
	// The editor's panel on a song's page: why it's on the playlist, the lines to share, its
	// links, and its share image
	import { beforeNavigate, invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { CardDrawing } from '#lib/playlists/card-drawing.svelte.js';
	import {
		linesFromText,
		parseAppleMusicLink,
		pullQuote,
		tidyLines
	} from '#lib/playlists/playlist.js';
	import { reviewSearches } from '#lib/playlists/review-searches.js';
	import { cardKey, renderCard, shareCardFor } from '#lib/playlists/share-card.js';
	import type { SongForEditing } from '#lib/server/playlist-editor.js';
	import { editing, type SongDraft } from './editing.svelte.js';
	import { fieldClass, hintClass, labelClass, outlineButton, saveButton } from './editor-styles.js';

	let {
		id,
		slug,
		count,
		dirty = $bindable(false)
	}: { id: string; slug: string; count: number; dirty?: boolean } = $props();

	/** The song as it's saved */
	let saved = $state<SongForEditing>();
	let loadError = $state('');
	let message = $state('');
	let saving = $state(false);
	let justSaved = $state(false);

	let draft = $derived(editing.songDraft(id, slug));

	/** Everything a save writes, to tell whether there's anything unsaved */
	function snapshot(value: SongDraft) {
		return JSON.stringify({
			lines: tidyLines(value.lines),
			blurb: value.blurb.trim(),
			artistWebsite: value.artistWebsite.trim(),
			buyLink: value.buyLink.trim(),
			appleMusicLink: value.appleMusicLink.trim(),
			explicit: value.explicit
		});
	}
	let savedSnapshot = $state('');

	onMount(() => {
		fetch(`/playlists/${id}/${slug}/edit`)
			.then((response) => {
				if (!response.ok) throw new Error(`the dev server said ${response.status}`);
				return response.json() as Promise<SongForEditing>;
			})
			.then(
				(data) => {
					saved = data;
					const start: SongDraft = {
						lines: structuredClone(data.track.lines),
						blurb: data.blurb,
						artistWebsite: data.track.artistWebsite,
						buyLink: data.track.buyLink,
						appleMusicLink: data.track.appleMusicLink,
						explicit: data.track.explicit
					};
					savedSnapshot = snapshot(start);
					imageKey =
						data.shareImage.status === 'current'
							? cardKey(shareCardFor(data.track, id))
							: undefined;
					editing.song = { playlist: id, slug, draft: start };
				},
				(error: Error) => (loadError = `Couldn’t open the song: ${error.message}`)
			);
		return () => {
			if (editing.song?.playlist === id && editing.song.slug === slug) editing.song = undefined;
			dirty = false;
		};
	});

	// The share image is drawn here, from the lines as they're picked, and saved
	// with the song whenever the saved one doesn't show what it would now
	let card = $derived(
		saved && draft && shareCardFor({ ...saved.track, lines: tidyLines(draft.lines) }, id)
	);
	let imageKey = $state<string>();
	let needsImage = $derived(card ? cardKey(card) !== imageKey : false);

	$effect(() => {
		dirty = Boolean(draft && (snapshot(draft) !== savedSnapshot || needsImage));
	});

	const drawing = new CardDrawing();
	$effect(() => {
		const drawn = card;
		if (drawn) drawing.draw(cardKey(drawn), () => renderCard(drawn));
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

	/** What the Apple Music link is, read as it's typed, so a pasted link shows its song ID */
	let appleMusicStatus = $derived.by(() => {
		const link = draft?.appleMusicLink.trim() ?? '';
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
		if (link === saved?.track.appleMusicLink) {
			return `Apple Music song ${parsed.id}.`;
		}
		return `Apple Music song ${parsed.id}. Saving checks it with Apple Music.`;
	});

	/** What the buy link does on the page, read as it's typed */
	let buyLinkStatus = $derived.by(() => {
		const link = draft?.buyLink.trim() ?? '';
		if (saved?.track.bandcampID && link === saved.track.buyLink) {
			return `Playing Bandcamp track ${saved.track.bandcampID} on the page.`;
		}
		if (link && link !== saved?.track.buyLink) {
			return 'Saving looks up the song on Bandcamp, for the player.';
		}
		if (saved?.track.buyLink) {
			return 'Not a Bandcamp song page, so the page shows “Buy this song” with no player.';
		}
		return 'A Bandcamp song page adds the player. Any other store shows as “Buy this song”.';
	});

	let searches = $derived(saved ? reviewSearches(saved.track) : []);
	let sharedCount = $derived(draft?.lines.filter((line) => line.words && line.share).length ?? 0);

	async function save() {
		if (!draft || !card || saving) return;
		saving = true;
		message = '';
		try {
			const sent = $state.snapshot(draft) as SongDraft;
			sent.lines = tidyLines(sent.lines);
			const image = needsImage ? await drawing.current(cardKey(card)) : undefined;
			const response = await fetch(`/playlists/${id}/${slug}/edit`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...sent, shareImage: image?.url })
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				message = result.message ?? `Couldn’t save (${response.status})`;
				return;
			}
			// The links as they were saved: looked up and tidied
			const links = { buyLink: result.buyLink, appleMusicLink: result.appleMusicLink };
			Object.assign(sent, links);
			Object.assign(draft, links, { lines: sent.lines });
			if (saved) {
				saved.track = { ...saved.track, ...links, bandcampID: result.bandcampID };
			}
			savedSnapshot = snapshot(sent);
			if (image) imageKey = image.key;
			justSaved = true;
			setTimeout(() => (justSaved = false), 1500);
			// The page's details, as they're now saved, like the Bandcamp player for a new buy link
			await invalidateAll();
		} catch (error) {
			message = `Couldn’t save: ${(error as Error).message}`;
		} finally {
			saving = false;
		}
	}

	// Shift-click shares or unshares every line between this one and the last one clicked
	let lastClicked: number | undefined;
	function toggleLine(index: number, event: MouseEvent) {
		if (!draft) return;
		const { lines } = draft;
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
		if (!draft) return;
		if (sharedCount > 0 && !confirm('Replace the lyrics? The lines you picked will be lost.')) {
			return;
		}
		draft.lines = linesFromText(pastedLyrics);
		pastedLyrics = '';
		lastClicked = undefined;
	}

	let blurbField = $state<HTMLTextAreaElement>();
	let quote = $state({ quote: '', source: '', link: '' });
	/** Puts the pull quote where the cursor is in the blurb, as its own paragraph */
	function insertQuote() {
		if (!draft || !blurbField) return;
		const field = blurbField;
		const start = field.selectionStart;
		const end = field.selectionEnd;
		const before = draft.blurb.slice(0, start).replace(/\s+$/, '');
		const after = draft.blurb.slice(end).replace(/^\s+/, '');
		const markdown = pullQuote(quote);
		draft.blurb = [before, markdown, after].filter(Boolean).join('\n\n');
		quote = { quote: '', source: '', link: '' };

		const cursor = (before ? before.length + 2 : 0) + markdown.length;
		requestAnimationFrame(() => {
			field.focus();
			field.setSelectionRange(cursor, cursor);
		});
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
	<h2 class="text-xl font-medium">
		Song
		{#if saved}<span class="text-[15px] text-dream-mint">
				· {saved.track.number} of {count}
			</span>{/if}
	</h2>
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

	{#if draft && saved}
		<section class="flex flex-col gap-2.5" aria-labelledby="blurb-heading">
			<h3 id="blurb-heading" class="text-lg font-medium">Why it's here</h3>
			<label class="flex flex-col gap-1">
				<span class="sr-only">Blurb</span>
				<textarea
					bind:this={blurbField}
					class="{fieldClass} min-h-56 leading-relaxed"
					placeholder="Markdown: [links](https://…), *emphasis*, and pull quotes from below"
					bind:value={draft.blurb}></textarea>
			</label>

			<details class="flex flex-col gap-2">
				<summary class="cursor-pointer text-[14px] text-dream-mint">
					Find something to quote, about {saved.track.album ?? saved.track.name}
				</summary>
				<ul class="mt-2 flex flex-wrap gap-1.5">
					{#each searches as search (search.label)}
						<li>
							<a
								href={search.href}
								target="_blank"
								rel="noreferrer"
								class="inline-flex items-center border border-dream-teal px-2 py-0.5 text-[13px] hover:border-dream-mint hover:text-dream-mint"
							>
								{search.label} ↗
							</a>
						</li>
					{/each}
				</ul>
			</details>

			<details class="flex flex-col gap-2">
				<summary class="cursor-pointer text-[14px] text-dream-mint">Add a pull quote</summary>
				<div class="mt-2 flex flex-col gap-2.5 border-l-2 border-dream-teal pl-3">
					<label class="flex flex-col gap-1">
						<span class={labelClass}>Quote</span>
						<textarea
							class="{fieldClass} min-h-24"
							placeholder="Paste it in; a blank line starts a new paragraph"
							bind:value={quote.quote}></textarea>
					</label>
					<div class="grid grid-cols-[1fr_1.5fr] gap-2">
						<label class="flex flex-col gap-1">
							<span class={labelClass}>Source</span>
							<input class={fieldClass} placeholder="Pitchfork" bind:value={quote.source} />
						</label>
						<label class="flex flex-col gap-1">
							<span class={labelClass}>Link</span>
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
						class="{outlineButton} self-start"
						disabled={!quote.quote.trim()}
						onclick={insertQuote}
					>
						Insert at the cursor
					</button>
				</div>
			</details>
		</section>

		<section class="flex flex-col gap-2.5" aria-labelledby="lines-heading">
			<div class="flex items-baseline justify-between gap-4">
				<h3 id="lines-heading" class="text-lg font-medium">Lines I love</h3>
				<span class="text-[14px] text-dream-mint">
					{sharedCount}
					{sharedCount === 1 ? 'line' : 'lines'} picked
				</span>
			</div>
			<p class={hintClass}>
				Click a line to pick it, shift-click to pick a run of lines. Click between two lines to
				break the verse there.
			</p>

			{#if draft.lines.length > 0}
				<ol class="flex flex-col">
					{#each draft.lines as line, index (index)}
						{#if line.spacer}
							<li class="flex">
								<button
									type="button"
									class="my-1 flex-1 border-y border-dashed border-dream-teal py-0.5 text-[12px] tracking-[0.1em] text-dream-teal uppercase hover:border-dream-cream hover:text-dream-cream"
									onclick={() => draft?.lines.splice(index, 1)}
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
										'border-l-4 px-2.5 py-0.5 text-left select-none',
										line.share
											? 'border-dream-mint bg-dream-mint/15 text-dream-mint'
											: 'border-transparent hover:bg-dream-cream/5'
									]}
									onclick={(event) => toggleLine(index, event)}
								>
									{line.words}
								</button>
								{#if draft.lines[index + 1] && !draft.lines[index + 1].spacer}
									<button
										type="button"
										class="group h-2 w-full"
										aria-label="Break the verse after “{line.words}”"
										onclick={() => draft?.lines.splice(index + 1, 0, { spacer: true })}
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

			<details class="flex flex-col gap-2" open={draft.lines.length === 0}>
				<summary class="cursor-pointer text-[14px] text-dream-mint">
					{draft.lines.length === 0 ? 'Paste the lyrics' : 'Replace the lyrics'}
				</summary>
				<div class="mt-2 flex flex-col gap-2">
					<textarea
						class="{fieldClass} min-h-48"
						placeholder="A line each, with a blank line between verses"
						bind:value={pastedLyrics}></textarea>
					<button
						type="button"
						class="{outlineButton} self-start"
						disabled={!pastedLyrics.trim()}
						onclick={usePastedLyrics}
					>
						Use these lyrics
					</button>
				</div>
			</details>
		</section>

		<section class="flex flex-col gap-3.5" aria-labelledby="details-heading">
			<h3 id="details-heading" class="text-lg font-medium">Details</h3>
			<label class="flex flex-col gap-1">
				<span class={labelClass}>Artist website</span>
				<input
					type="url"
					class={fieldClass}
					placeholder="https://…"
					bind:value={draft.artistWebsite}
				/>
			</label>
			<label class="flex flex-col gap-1">
				<span class={labelClass}>Buy link</span>
				<input
					type="url"
					class={fieldClass}
					placeholder="https://artist.bandcamp.com/track/…"
					bind:value={draft.buyLink}
				/>
				<span class={hintClass}>{buyLinkStatus}</span>
			</label>
			<label class="flex flex-col gap-1">
				<span class={labelClass}>Apple Music link</span>
				<input
					type="url"
					class={fieldClass}
					placeholder="https://music.apple.com/us/album/…?i=…"
					bind:value={draft.appleMusicLink}
				/>
				<span class={hintClass}>{appleMusicStatus}</span>
			</label>
			<label class="flex items-center gap-2.5">
				<input type="checkbox" class="size-4 accent-dream-mint" bind:checked={draft.explicit} />
				<span>Explicit</span>
			</label>
		</section>

		<section class="flex flex-col gap-2" aria-labelledby="image-heading">
			<div class="flex items-baseline justify-between gap-4">
				<h3 id="image-heading" class="text-lg font-medium">Share image</h3>
				<a
					href={saved.shareImage.url}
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
				aria-label="The picture shown when the song's page is shared"
			></canvas>
		</section>
	{:else if !loadError}
		<p class={hintClass}>Opening the song…</p>
	{/if}
</div>
