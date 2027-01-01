<script lang="ts">
	import { goto } from '$app/navigation';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import {
		appleMusicURL,
		bandcampEmbedURL,
		formatTrackTime,
		isTODO,
		youTubeMusicURL,
		type Track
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
			bandcampID: buyLink === track.buyLink ? track.bandcampID : undefined
		};
	});

	/** Most songs don't have one, and their page is made to do without */
	let hasBlurb = $derived(draft ? !isTODO(draft.blurb) : data.hasBlurb);

	let playlistTitle = $derived(playlist.name.split(' - ').slice(1).join(' - ') || playlist.name);
	let previous = $derived(tracks.find((t) => t.number === track.number - 1));
	let next = $derived(tracks.find((t) => t.number === track.number + 1));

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

<svelte:head>
	<!-- For the lyric that opens the note -->
	<link
		href="https://fonts.googleapis.com/css2?family=Newsreader:ital@1&display=swap"
		rel="stylesheet"
	/>
</svelte:head>

<svelte:window {onkeydown} />

{#snippet neighbor(song: Track, side: 'previous' | 'next')}
	<a href={song.permalink} class={['neighbor', side]}>
		<span aria-hidden="true" class="arrow text-2xl text-dream-mint">
			{side === 'previous' ? '←' : '→'}
		</span>
		<img src={song.img} alt="" width="150" height="150" class="size-[150px] object-cover" />
		<span class="flex min-w-0 flex-col gap-1">
			<span class="text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase">
				{side === 'previous' ? 'Previous' : 'Next'}
			</span>
			<span class="name font-medium">{song.number}. {song.name}</span>
			<span class="text-base text-dream-mint">{song.artist}</span>
		</span>
	</a>
{/snippet}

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

	<!-- The songs either side, with why this one's here between them, if it has a blurb -->
	<!-- Cancels the shell's top padding so it sits right against the cream band -->
	<div
		class="-mt-16 border-b-2 border-dream-teal sm:-mt-18"
		style:view-transition-name="track-neighbors"
	>
		<div class="around">
			<div class={['spread', hasBlurb && 'with-note']}>
				{#if hasBlurb}
					<article
						aria-label="Why it's here"
						class={['note', !previous && 'first', !next && 'last']}
						style:view-transition-name="track-body"
					>
						{#if draft && editing.markdown}
							<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, previewed as it's typed in the editor -->
							{@html editing.markdown(draft.blurb)}
						{:else}
							{@render data.pageBlurb()}
						{/if}
					</article>
				{/if}
				<nav aria-label="Previous and next songs" class="contents">
					{#if previous}
						{@render neighbor(previous, 'previous')}
					{/if}
					{#if next}
						{@render neighbor(next, 'next')}
					{/if}
				</nav>
			</div>
		</div>
	</div>

	<!-- Where this song sits in the playlist -->
	<nav aria-labelledby="all-songs" class="mt-14 flex flex-col gap-3">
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

	/* Its own width decides its layout, since the editor's panel narrows the page */
	.around {
		container-type: inline-size;
	}

	/* The songs either side, half the width each. With a note it comes first,
	   across both, until there's room for it to go between them. */
	.spread {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.neighbor {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 14px;
		padding: 32px 12px 32px 0;
		text-decoration: none;
	}

	.neighbor:hover .name {
		color: var(--color-dream-mint);
	}

	.neighbor.next {
		grid-column: -2 / -1;
		align-items: flex-end;
		padding: 32px 0 32px 12px;
		text-align: right;
	}

	.neighbor img {
		max-width: 100%;
		height: auto;
		aspect-ratio: 1;
	}

	.arrow {
		display: none;
	}

	.name {
		font-size: 21px;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	/* The note is markdown: maybe a lyric to open, paragraphs, links, and maybe a quote from a review */
	.note {
		display: flex;
		flex-direction: column;
		grid-column: 1 / -1;
		gap: 0.8em;
		min-width: 0;
		padding: 40px 0;
		border-bottom: 2px solid var(--color-dream-teal);
		font-size: 20px;
		line-height: 1.55;
	}

	/* A line marked as a heading (##) is bigger, in mint */
	.note > :global(:is(h1, h2, h3)) {
		font-size: 26px;
		line-height: 1.3;
		font-weight: 500;
		letter-spacing: -0.015em;
		color: var(--color-dream-mint);
	}

	.note :global(a) {
		text-decoration: underline;
		text-decoration-color: var(--color-dream-teal);
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}

	.note :global(a:hover) {
		color: var(--color-dream-mint);
	}

	.note > :global(:is(h1, h2, h3) a:hover) {
		color: var(--color-dream-cream);
	}

	/* A quote is someone else's words: a clipping, with the covers' offset shadow */
	.note :global(blockquote) {
		display: flex;
		flex-direction: column;
		gap: 0.7em;
		/* Room for the shadow */
		margin: 14px 8px 8px 0;
		padding: 22px 24px;
		background: var(--color-dream-cream);
		box-shadow: 8px 8px 0 var(--color-dream-teal);
		font-size: 17px;
		line-height: 1.5;
		color: var(--color-dream-navy);
	}

	.note :global(blockquote a:hover) {
		color: inherit;
		text-decoration-color: currentColor;
	}

	/* Its last paragraph says where it's from */
	.note :global(blockquote p:last-child) {
		font-size: 16px;
		font-weight: 600;
	}

	/* A quote that opens the note is a lyric, in a serif italic. A review's quote has a
	   second paragraph saying where it's from, so it's still a clipping if it comes first. */
	.note > :global(blockquote:first-child:not(:has(p + p))) {
		margin: 0 0 8px;
		padding: 0;
		background: none;
		box-shadow: none;
		font-family: 'Newsreader', Georgia, serif;
		font-size: clamp(32px, 9cqi, 38px);
		font-style: italic;
		line-height: 1.15;
		letter-spacing: -0.01em;
		color: var(--color-dream-cream);
		text-wrap: balance;
		overflow-wrap: break-word;
	}

	.note > :global(blockquote:first-child:not(:has(p + p)) p) {
		font-size: inherit;
		font-weight: 400;
	}

	@container (min-width: 40rem) {
		.spread:not(.with-note) .neighbor {
			flex-direction: row;
			align-items: center;
			gap: 16px;
		}

		.spread:not(.with-note) .neighbor.next {
			flex-direction: row-reverse;
		}

		.spread:not(.with-note) .arrow {
			display: block;
		}

		.spread:not(.with-note) .name {
			font-size: 28px;
		}
	}

	@container (min-width: 52rem) {
		.with-note {
			grid-template-columns: minmax(0, 1fr) minmax(0, 38rem) minmax(0, 1fr);
		}

		.with-note .neighbor {
			grid-row: 1;
			padding-block: 44px;
		}

		.note {
			grid-row: 1;
			grid-column: 2;
			padding: 44px 40px 48px;
			border-inline: 2px solid var(--color-dream-teal);
			border-bottom: 0;
		}

		/* With no song on one side, it takes that side's room too */
		.note.first {
			grid-column-start: 1;
			padding-left: 0;
			border-left: 0;
		}

		.note.last {
			padding-right: 0;
			border-right: 0;
		}

		.note.first,
		.note.last {
			grid-column-end: span 2;
		}
	}
</style>
