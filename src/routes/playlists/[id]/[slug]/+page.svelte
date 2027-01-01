<script lang="ts">
	import { goto } from '$app/navigation';
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import { pageColorStyle } from '#lib/playlists/page-colors.js';
	import {
		appleMusicURL,
		bandcampEmbedURL,
		formatTrackTime,
		isTODO,
		playlistTitle,
		splitTrackName,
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
			colorOverride: draft.colorOverride || undefined,
			artistWebsite: draft.artistWebsite.trim() || undefined,
			appleMusicLink: draft.appleMusicLink.trim() || undefined,
			buyLink,
			// A new buy link's player is looked up when it's saved
			bandcampID: buyLink === track.buyLink ? track.bandcampID : undefined
		};
	});

	/** Most songs don't have one, and their page is made to do without */
	let hasBlurb = $derived(draft ? !isTODO(draft.blurb) : data.hasBlurb);

	let name = $derived(splitTrackName(track.name));
	/** In pixels, by how many characters the title has */
	const titleSizes = [
		{ upTo: 18, size: 92 },
		{ upTo: 36, size: 64 },
		{ upTo: Infinity, size: 48 }
	];

	/** The title is as big as fits its longest word, and long titles are smaller to begin with */
	let longestWord = $derived(Math.max(...name.title.split(/\s+/).map((word) => word.length)));
	let titleSize = $derived(titleSizes.find(({ upTo }) => name.title.length <= upTo)!.size);

	let previous = $derived(tracks.find((t) => t.number === track.number - 1));
	let next = $derived(tracks.find((t) => t.number === track.number + 1));

	const pillClass =
		'inline-flex min-h-11 items-center border-2 border-(--ink) px-3.5 text-[15px] no-underline hover:bg-(--ink) hover:text-(--cover)';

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
	<a href={song.permalink} class={['neighbor group', side]} style={pageColorStyle(song)}>
		<img src={song.img} alt="" width="190" height="190" />
		<span class="details">
			<span class="text-base">{side === 'previous' ? '← Previous' : 'Next →'}</span>
			<span
				class="text-[clamp(22px,2.4vw,32px)] leading-[1.08] font-medium tracking-[-0.02em] wrap-break-word decoration-2 underline-offset-[5px] group-hover:underline"
			>
				{song.number}. {splitTrackName(song.name).title}
			</span>
			<span class="text-base">{song.artist}</span>
		</span>
	</a>
{/snippet}

<SiteShell tone="light" headerSplit={pageColorStyle(shown)}>
	{#snippet bleed()}
		<div class="song" style={pageColorStyle(shown)}>
			<!-- The cover on the page's cream, and everything else on the cover's color -->
			<div class="split">
				<div class="cover-side">
					<a
						href={playlist.permalink}
						class="mb-5 inline-flex min-h-11 items-center text-[15px] font-medium no-underline hover:underline"
					>
						← {playlistTitle(playlist.name).title}, track {track.number} of {tracks.length}
					</a>
					<img
						src={track.img}
						alt="Cover art for {track.name}"
						width="640"
						height="640"
						class="track-art aspect-square w-full object-cover"
						style:view-transition-name="art-{track.id}"
					/>
				</div>

				<div class="color-side">
					<div class="@container flex flex-col gap-3.5" style:view-transition-name="track-info">
						<h1
							class="title leading-[0.95] font-medium tracking-[-0.04em] text-balance wrap-break-word"
							style:--size="{titleSize}px"
							style:--longest={longestWord}
						>
							{name.title}
						</h1>
						{#if name.detail}
							<p class="text-xl">{name.detail}</p>
						{/if}
						<p class="text-2xl">
							by
							{#if shown.artistWebsite}
								<a
									class="underline decoration-2 underline-offset-[5px] hover:decoration-4"
									href={shown.artistWebsite}
									target="_blank"
									rel="noreferrer"
								>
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
					</div>

					<div class="flex flex-col gap-7" style:view-transition-name="track-body">
						{#if hasBlurb}
							<article aria-label="Why it's here" class="note">
								{#if draft && editing.markdown}
									<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, previewed as it's typed in the editor -->
									{@html editing.markdown(draft.blurb)}
								{:else}
									{@render data.pageBlurb()}
								{/if}
							</article>
						{/if}

						<!-- No heading: the player says what it's for. The label names it for screen readers. -->
						<section aria-label="Listen" class="flex flex-col gap-3.5">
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
								<a
									class={[pillClass, 'font-medium']}
									href={appleMusicURL(shown)}
									target="_blank"
									rel="noreferrer"
								>
									Apple Music ↗
								</a>
								<a
									class={[pillClass, 'font-medium']}
									href={youTubeMusicURL(track)}
									target="_blank"
									rel="noreferrer"
								>
									YouTube Music ↗
								</a>
								{#if shown.buyLink}
									<a
										class="inline-flex min-h-11 items-center border-2 border-(--ink) bg-(--ink) px-3.5 text-[15px] font-semibold text-(--cover) no-underline hover:underline"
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

			<nav
				aria-label="Previous and next songs"
				class="neighbors"
				style:view-transition-name="track-neighbors"
			>
				{#if previous}
					{@render neighbor(previous, 'previous')}
				{/if}
				{#if next}
					{@render neighbor(next, 'next')}
				{/if}
			</nav>
		</div>
	{/snippet}
</SiteShell>

<style>
	/* Its own width decides its layout, since the editor's panel narrows the page */
	.song {
		container-type: inline-size;
	}

	.cover-side {
		padding: 0 6vw 32px;
	}

	.color-side {
		display: flex;
		flex-direction: column;
		gap: 28px;
		min-width: 0;
		padding: 36px 6vw 48px;
		background: var(--cover);
		color: var(--ink);
	}

	.title {
		/* A letter's a bit over half an em wide, so this keeps the longest word on one line */
		font-size: min(var(--size), calc(100cqi / (var(--longest) * 0.6)));
	}

	.neighbors {
		display: flex;
		flex-direction: column;
		gap: 14px;
		margin-top: 14px;
	}

	.neighbor {
		display: flex;
		flex: 1 1 0;
		gap: 14px;
		min-width: 0;
		text-decoration: none;
	}

	.neighbor.next {
		flex-direction: row-reverse;
		text-align: right;
	}

	.neighbor img {
		width: clamp(110px, 14vw, 190px);
		height: auto;
		flex: none;
		aspect-ratio: 1;
		object-fit: cover;
	}

	.neighbor .details {
		display: flex;
		flex: auto;
		flex-direction: column;
		justify-content: center;
		gap: 6px;
		min-width: 0;
		padding: 16px 24px;
		background: var(--cover);
		color: var(--ink);
	}

	/* The note is markdown: maybe a lyric to open, paragraphs, links, and maybe a quote from a review */
	.note {
		display: flex;
		flex-direction: column;
		gap: 0.8em;
		min-width: 0;
		font-size: 19px;
		line-height: 1.55;
	}

	/* A line marked as a heading (##) is bigger */
	.note > :global(:is(h1, h2, h3)) {
		font-size: 26px;
		line-height: 1.3;
		font-weight: 500;
		letter-spacing: -0.015em;
	}

	.note :global(a) {
		text-decoration: underline;
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}

	.note :global(a:hover) {
		text-decoration-thickness: 4px;
	}

	/* A quote is someone else's words: a clipping, in the page's colors the other way around */
	.note :global(blockquote) {
		display: flex;
		flex-direction: column;
		gap: 0.7em;
		margin: 6px 0;
		padding: 22px 24px;
		background: var(--ink);
		font-size: 17px;
		line-height: 1.5;
		color: var(--cover);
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
		font-family: 'Newsreader', Georgia, serif;
		font-size: 34px;
		font-style: italic;
		line-height: 1.15;
		letter-spacing: -0.01em;
		color: inherit;
		text-wrap: balance;
		overflow-wrap: break-word;
	}

	.note > :global(blockquote:first-child:not(:has(p + p)) p) {
		font-size: inherit;
		font-weight: 400;
	}

	@container (min-width: 56rem) {
		.split {
			display: grid;
			/* Where the header's split too */
			grid-template-columns: 53% 47%;
		}

		/* Both sides line up with the header and footer */
		.cover-side {
			padding: 0 clamp(24px, 4cqi, 56px) 56px max(6vw, calc((100cqi - 1100px) / 2));
		}

		/* Stays in view beside a long note */
		.cover-side img {
			position: sticky;
			top: 24px;
		}

		.color-side {
			padding: 64px max(6vw, calc((100cqi - 1100px) / 2)) 56px clamp(24px, 4cqi, 56px);
		}

		.neighbors {
			flex-direction: row;
		}
	}
</style>
