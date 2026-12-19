<script lang="ts">
	import { goto } from '$app/navigation';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import {
		appleMusicURL,
		bandcampEmbedURL,
		formatTrackTime,
		sharedVerses,
		youTubeMusicURL
	} from '#lib/playlists/playlist.js';
	import { editing } from '../editing.svelte.js';

	let { data } = $props();
	let { track, tracks, playlist } = $derived(data);

	/** While it's being edited, the page shows the edits as they're typed */
	let draft = $derived(editing.songDraft(playlist.slug, track.id));
	let shown = $derived.by(() => {
		if (!draft) return track;
		const buyLink = draft.buyLink.trim() || undefined;
		return {
			...track,
			explicit: draft.explicit,
			artistWebsite: draft.artistWebsite.trim() || undefined,
			appleMusicLink: draft.appleMusicLink.trim() || undefined,
			buyLink,
			// A new buy link's player is looked up when it's saved
			bandcampID: buyLink === track.buyLink ? track.bandcampID : undefined,
			lines: draft.lines
		};
	});

	let playlistTitle = $derived(playlist.name.split(' - ').slice(1).join(' - ') || playlist.name);
	let previous = $derived(tracks.find((t) => t.number === track.number - 1));
	let next = $derived(tracks.find((t) => t.number === track.number + 1));
	let verses = $derived(sharedVerses(shown.lines ?? []));

	const pillClass =
		'inline-flex min-h-11 items-center border-2 border-dream-mint px-3.5 text-[15px] font-medium no-underline hover:bg-dream-cream hover:text-dream-navy hover:border-dream-cream';
	const linkClass =
		'underline decoration-dream-teal decoration-3 underline-offset-[6px] hover:text-dream-teal';

	/**
	 * The left and right arrow keys step through the playlist, unless they're
	 * already doing something else: moving a cursor in a text field, or used
	 * with a modifier for the browser's own shortcuts (like alt+left for back).
	 * Past either end (left from the first song, right from the last) goes back
	 * out to the whole playlist.
	 */
	function onkeydown(event: KeyboardEvent) {
		if (
			event.defaultPrevented ||
			event.altKey ||
			event.ctrlKey ||
			event.metaKey ||
			event.shiftKey
		) {
			return;
		}
		const target = event.target;
		if (
			target instanceof HTMLElement &&
			(target.isContentEditable || target.closest('input, textarea, select'))
		) {
			return;
		}

		const href = {
			ArrowLeft: previous?.permalink ?? playlist.permalink,
			ArrowRight: next?.permalink ?? playlist.permalink
		}[event.key];
		if (href) {
			event.preventDefault();
			goto(href);
		}
	}
</script>

<svelte:window {onkeydown} />

<SiteShell>
	{#snippet hero()}
		<div class="-mt-6 pb-14">
			<a
				href={playlist.permalink}
				class="mb-5 inline-flex min-h-11 items-center text-[15px] font-medium no-underline hover:text-dream-teal"
			>
				← {playlistTitle} · Track {track.number} of {tracks.length}
			</a>
			<div class="flex flex-wrap items-start gap-14">
				<img
					src={track.img}
					alt="Cover art for {track.name}"
					width="400"
					height="400"
					class="track-art aspect-square w-[400px] max-w-full shrink-0 object-cover shadow-[12px_12px_0_var(--color-dream-teal)]"
					style:view-transition-name="art-{track.id}"
				/>
				<!-- A container, so browsers without text-fit can size the title and artist to its width -->
				<div
					class="@container flex min-w-0 flex-[1_1_440px] flex-col gap-4"
					style:view-transition-name="track-info"
				>
					<p class="text-[40px] leading-none font-medium tracking-[-0.02em] text-dream-teal">
						No. {track.number}
					</p>
					<!-- Always one line the same height: long titles and names get smaller to fit -->
					<h1
						class="fit-line font-medium tracking-[-0.03em] [text-fit:shrink]"
						style:--fit-max="clamp(48px, 5.6vw, 76px)"
						style:--fit-chars={track.name.length}
					>
						{track.name}
					</h1>
					<p
						class="fit-line artist font-medium [text-fit:shrink]"
						style:--fit-max="26px"
						style:--fit-chars={track.artist.length + 3}
					>
						by
						{#if shown.artistWebsite}
							<a class={linkClass} href={shown.artistWebsite} target="_blank" rel="noreferrer">
								{track.artist}
							</a>
						{:else}
							{track.artist}
						{/if}
					</p>
					<p class="flex flex-wrap gap-x-4.5 gap-y-1.5 text-[15px]">
						<span>Released {track.yearReleased}</span>
						<span>{formatTrackTime(track.duration)}</span>
						{#if shown.explicit}
							<span>Explicit</span>
						{/if}
					</p>

					<!-- No heading: the player says what it's for. The label names it for screen readers. -->
					<section
						aria-label="Listen"
						class="mt-1.5 flex flex-col gap-4 bg-dream-navy p-5 text-dream-cream"
					>
						{#if shown.bandcampID}
							{#key shown.bandcampID}
								<iframe
									title="Play {track.name} by {track.artist} on Bandcamp"
									src={bandcampEmbedURL(shown.bandcampID)}
									class="block h-[42px] w-full border-0"
								></iframe>
							{/key}
						{/if}
						<div class="flex flex-wrap items-center gap-2.5">
							<span class="mr-1 text-[15px]">Open in</span>
							<a class={pillClass} href={appleMusicURL(shown)} target="_blank" rel="noreferrer">
								Apple Music ↗
							</a>
							<a class={pillClass} href={youTubeMusicURL(track)} target="_blank" rel="noreferrer">
								YouTube Music ↗
							</a>
							{#if shown.buyLink}
								<a
									class="inline-flex min-h-11 items-center bg-dream-mint px-3.5 text-[15px] font-semibold text-dream-navy no-underline hover:bg-dream-cream"
									href={shown.buyLink}
									target="_blank"
									rel="noreferrer"
								>
									{shown.bandcampID ? 'Buy on Bandcamp' : 'Buy this song'} ↗
								</a>
							{/if}
						</div>
					</section>
				</div>
			</div>
		</div>
	{/snippet}

	<!-- The way to the songs either side -->
	<!-- Cancels the shell's top padding so the cards sit right against the cream band -->
	<nav
		aria-label="Previous and next songs"
		class="-mt-16 mb-16 flex flex-wrap gap-4 border-b-2 border-dream-teal sm:-mt-18"
		style:view-transition-name="track-neighbors"
	>
		{#if previous}
			<a
				href={previous.permalink}
				class="flex flex-[1_1_320px] items-center gap-4 px-2 py-4.5 no-underline hover:bg-dream-mint/10"
			>
				<span aria-hidden="true" class="text-2xl text-dream-mint">←</span>
				<img src={previous.img} alt="" width="64" height="64" class="size-16 object-cover" />
				<span class="flex min-w-0 flex-col gap-1">
					<span class="text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase">
						Previous
					</span>
					<span class="text-lg font-medium">{previous.number}. {previous.name}</span>
					<span class="text-[15px] text-dream-mint">{previous.artist}</span>
				</span>
			</a>
		{:else}
			<span class="flex-[1_1_320px]"></span>
		{/if}
		{#if next}
			<a
				href={next.permalink}
				class="flex flex-[1_1_320px] items-center justify-end gap-4 px-2 py-4.5 text-right no-underline hover:bg-dream-mint/10"
			>
				<span class="flex min-w-0 flex-col gap-1">
					<span class="text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase">
						Next
					</span>
					<span class="text-lg font-medium">{next.number}. {next.name}</span>
					<span class="text-[15px] text-dream-mint">{next.artist}</span>
				</span>
				<img src={next.img} alt="" width="64" height="64" class="size-16 object-cover" />
				<span aria-hidden="true" class="text-2xl text-dream-mint">→</span>
			</a>
		{/if}
	</nav>

	<div class="flex flex-wrap gap-x-18 gap-y-14" style:view-transition-name="track-body">
		<section class="flex min-w-0 flex-[999_1_460px] flex-col gap-6">
			<div class="blurb">
				{#if draft && editing.markdown}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, previewed as it's typed in the editor -->
					{@html editing.markdown(draft.blurb)}
				{:else}
					{@render data.pageBlurb()}
				{/if}
			</div>
		</section>
		{#if verses.length > 0}
			<section class="flex min-w-0 flex-[1_1_380px] flex-col gap-6">
				<h2 class="text-3xl font-medium tracking-[-0.02em]">Lines I love</h2>
				<div
					class="flex flex-col gap-7 text-[22px] sm:text-[27px] leading-[1.3] font-medium tracking-[-0.01em] text-dream-mint"
				>
					{#each verses as verse, index (index)}
						<p>
							{#each verse as words, lineIndex (lineIndex)}
								{#if lineIndex > 0}<br />{/if}{words}
							{/each}
						</p>
					{/each}
				</div>
			</section>
		{/if}
	</div>

	<!-- Where this song sits in the playlist -->
	<nav
		aria-labelledby="all-songs"
		class="mt-16 flex flex-col gap-3 border-t-2 border-dream-teal pt-10"
	>
		<h2 id="all-songs" class="text-[15px] text-dream-mint">All {tracks.length} songs</h2>
		<ol class="flex flex-wrap gap-1.5" style:view-transition-name="track-covers">
			{#each tracks as t (t.id)}
				{@const current = t.id === track.id}
				<li class="relative">
					<a
						href={t.permalink}
						aria-current={current ? 'page' : undefined}
						class={[
							'block size-[38px] outline-offset-2 hover:opacity-100 hover:outline-2 hover:outline-dream-cream',
							!current && 'opacity-60'
						]}
					>
						<img
							src={t.img}
							alt="{t.number}. {t.name}"
							width="38"
							height="38"
							class="size-full object-cover"
						/>
					</a>
					{#if current}
						<!-- The highlight is its own box, so it can slide along the row to the
						     next song's cover -->
						<span
							aria-hidden="true"
							class="pointer-events-none absolute -inset-[5px] border-3 border-dream-mint"
							style:view-transition-name="current-song"
						></span>
					{/if}
				</li>
			{/each}
		</ol>
	</nav>
</SiteShell>

<style>
	/*
	  One line, whatever the length, at a height that doesn't change: the line is
	  always as tall as the largest size, and text-fit shrinks the text until it
	  fits. (It needs nowrap, or the text wraps instead of shrinking. It only
	  changes the size the text is drawn at, so the line height stays put.)
	  text-fit itself is the [text-fit:shrink] class in the markup, since
	  svelte-check doesn't know the property yet and warns about it here.
	*/
	.fit-line {
		white-space: nowrap;
		font-size: var(--fit-max);
		line-height: var(--fit-max);
	}

	/* Browsers without text-fit estimate the size from the length instead, at
	   about half an em a character, across the width of the details column */
	@supports not (text-fit: shrink) {
		.fit-line {
			font-size: min(var(--fit-max), calc(100cqi / (var(--fit-chars) * 0.5)));
		}
	}

	/* Room for the link's underline under the name */
	.artist {
		line-height: calc(var(--fit-max) * 1.4);
	}

	/* The blurb is markdown: paragraphs, links, and maybe a quote from a review */
	.blurb {
		display: flex;
		flex-direction: column;
		gap: 1em;
		font-size: 20px;
		line-height: 1.6;
	}

	.blurb :global(a) {
		text-decoration: underline;
		text-decoration-color: var(--color-dream-teal);
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}

	.blurb :global(a:hover) {
		color: var(--color-dream-mint);
	}

	/* A quote: a teal rule over a big mint quote mark, then the quote */
	.blurb :global(blockquote) {
		display: flex;
		flex-direction: column;
		gap: 1em;
		margin-top: 1em;
		padding-top: 8px;
		border-top: 2px solid var(--color-dream-teal);
		font-size: 21px;
		line-height: 1.55;
	}

	.blurb :global(blockquote::before) {
		content: '“';
		display: block;
		height: 56px;
		font-size: 96px;
		line-height: 0.9;
		font-weight: 600;
		color: var(--color-dream-mint);
	}

	/* Its last paragraph says where it's from */
	.blurb :global(blockquote p:last-child) {
		text-align: right;
		font-size: 17px;
		color: var(--color-dream-mint);
	}
</style>
