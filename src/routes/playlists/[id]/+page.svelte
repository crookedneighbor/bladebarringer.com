<script lang="ts">
	import SiteShell from '#lib/components/SiteShell/SiteShell.svelte';
	import { pageColorStyle } from '#lib/playlists/page-colors.js';
	import {
		formatPlaylistTime,
		formatTrackTime,
		playlistTitle,
		splitTrackName
	} from '#lib/playlists/playlist.js';
	import { editing } from './editing.svelte.js';

	let { data } = $props();
	let { playlist, tracks } = $derived(data);

	/** While it's being edited, the page shows the edits as they're typed */
	let draft = $derived(editing.playlistDraft(playlist.slug));
	let name = $derived(draft?.name.trim() || playlist.name);
	let art = $derived(editing.playlistArt(playlist.slug) ?? playlist.art);
	/** While editing, what each song still needs, by its slug */
	let statuses = $derived(editing.songStatuses(playlist.slug));

	// "2024 - Patterns in Repeat": the year goes over the title
	let { year, title } = $derived(playlistTitle(name));
	const doneBadge = 'bg-(--ink) px-1.5 py-0.5 text-(--cover)';
	const todoBadge = 'border border-(--ink) px-1.5 py-0.5';
	const imageBadges = {
		current: { class: doneBadge, title: 'Share image up to date' },
		stale: { class: todoBadge, title: 'Share image out of date' },
		missing: { class: `${todoBadge} border-dashed`, title: 'No share image yet' }
	};

	let totalTime = $derived(
		formatPlaylistTime(tracks.reduce((total, track) => total + track.duration, 0))
	);
</script>

<SiteShell tone="light">
	{#snippet hero()}
		<div class="-mt-6 flex flex-wrap items-center gap-x-14 gap-y-8 pb-15">
			<img
				src={art}
				alt="Cover art for {playlist.name}"
				width="360"
				height="360"
				class="playlist-cover aspect-square w-[360px] max-w-full shrink-0"
				style:view-transition-name="Art-{playlist.slug}"
			/>
			<div class="flex min-w-0 flex-[1_1_440px] flex-col gap-5">
				<p class="text-[17px] font-semibold text-dream-deep">
					{year ? `${year} · ` : ''}{tracks.length} songs · {totalTime}
				</p>
				<h1
					class="w-fit text-[clamp(48px,6.6vw,92px)] leading-[0.95] font-medium tracking-[-0.03em] text-balance"
					style:view-transition-name="playlist-title"
				>
					{title}
				</h1>
				<div class="intro text-[19px] leading-normal" style:view-transition-name="playlist-intro">
					{#if draft && editing.markdown}
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- my own Markdown, previewed as it's typed in the editor -->
						{@html editing.markdown(draft.intro)}
					{:else}
						{@render data.intro()}
					{/if}
				</div>
			</div>
		</div>
	{/snippet}

	{#snippet bleed()}
		<!-- A band for each song, in its cover's color, with a slice of the cover set apart from it -->
		<div class="songs">
			<h2 class="sr-only">The songs</h2>
			<ol class="flex flex-col gap-3.5">
				{#each tracks as track (track.id)}
					{@const { title, detail } = splitTrackName(track.name)}
					<li>
						<a
							href={track.permalink}
							class="group flex min-h-[120px] items-stretch gap-3.5 no-underline"
							style={pageColorStyle(track)}
						>
							<span class="band flex min-w-0 flex-auto items-center bg-(--cover) text-(--ink)">
								<span
									class="w-[clamp(34px,5vw,72px)] shrink-0 text-[22px] font-medium tabular-nums"
								>
									{track.number}
								</span>
								<span class="flex min-w-0 flex-auto flex-col gap-1 py-3.5 pr-4">
									<span
										class="text-[clamp(22px,2.8vw,38px)] leading-[1.08] font-medium tracking-[-0.025em] wrap-break-word decoration-2 underline-offset-[5px] group-hover:underline"
									>
										{title}
									</span>
									<span class="text-base leading-snug">{track.artist} {detail}</span>
								</span>
								{#if statuses?.[track.id]}
									{@const status = statuses[track.id]}
									<!-- While editing, what the song still needs -->
									<span class="mr-4 flex shrink-0 gap-1 text-[11px] font-semibold uppercase">
										<span class={status.hasBlurb ? doneBadge : todoBadge}>Blurb</span>
										<span
											class={status.hasAppleMusic ? doneBadge : todoBadge}
											title={status.hasAppleMusic
												? 'Has its Apple Music ID'
												: 'No Apple Music ID yet'}
										>
											Apple
										</span>
										<span
											class={imageBadges[status.shareImage].class}
											title={imageBadges[status.shareImage].title}
										>
											Image
										</span>
									</span>
								{/if}
								{#if track.explicit}
									<span
										class="mr-3 shrink-0 border border-current px-1.5 text-[11px] font-semibold"
										title="Explicit"
									>
										E<span class="sr-only">xplicit</span>
									</span>
								{/if}
								<span class="shrink-0 pr-[clamp(12px,2.4vw,32px)] text-base tabular-nums">
									{formatTrackTime(track.duration)}
								</span>
							</span>
							<span class="relative w-[clamp(92px,26vw,360px)] shrink-0">
								<img
									src={track.img}
									alt=""
									loading="lazy"
									class="absolute inset-0 size-full object-cover"
									style:view-transition-name="art-{track.id}"
								/>
							</span>
						</a>
					</li>
				{/each}
			</ol>
		</div>
	{/snippet}
</SiteShell>

<style>
	/* Its own width, since the editor's panel narrows the page */
	.songs {
		container-type: inline-size;
	}

	/* The numbers line up with the rest of the page */
	.band {
		padding-left: max(6vw, calc((100cqi - 1100px) / 2));
	}

	/* The intro is markdown: space out its paragraphs, and underline its links like the homepage's */
	.intro :global(p + p) {
		margin-top: 1em;
	}

	.intro :global(a) {
		text-decoration: underline;
		text-decoration-color: var(--color-dream-teal);
		text-decoration-thickness: 2px;
		text-underline-offset: 4px;
	}
</style>
