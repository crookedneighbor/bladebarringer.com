<script lang="ts">
	import type { HomeContent, YearNote } from '#lib/home.js';

	type Layer = {
		year: string;
		playlist: { slug: string; title: string; image: string; permalink: string };
		/** Left out until it's written */
		note?: YearNote;
	};

	let {
		layers,
		words,
		bedrock
	}: {
		/** Newest first, from the grass down */
		layers: Layer[];
		words: Pick<HomeContent, 'timelineCaption' | 'playlistsCaption' | 'digLink'>;
		/** The year the timeline goes back to */
		bedrock: string;
	} = $props();

	const headingClass =
		'text-[clamp(36px,4.6vw,62px)] leading-[1.02] font-medium tracking-[-0.03em]';
	const headingLinkClass =
		'underline decoration-dream-mint decoration-3 underline-offset-[6px] hover:text-dream-mint';
	const titleClass =
		'text-2xl leading-[1.15] font-medium tracking-[-0.01em] text-balance decoration-2 underline-offset-4 group-hover:underline';
</script>

<!-- The ground under the grass. Each layer down is a year further back: what I was working on
     on the left, and what I was listening to on the right, either side of the year. On
     a phone, there are only the links to the two pages. -->
<section aria-label="Timeline and playlists" class="text-dream-cream">
	<div class="bg-dream-deep px-[6vw] py-12 md:pt-16 md:pb-7">
		<div class="sides">
			<div class="md:text-right">
				<h2 class={headingClass}>
					<a href="/timeline" class={headingLinkClass}>Timeline</a>
				</h2>
				<p class="mt-3.5 hidden text-lg md:block" data-edit="timelineCaption">
					{words.timelineCaption}
				</p>
			</div>
			<div class="md:col-start-3">
				<h2 class={headingClass}>
					<a href="/playlists" class={headingLinkClass}>Playlists</a>
				</h2>
				<p class="mt-3.5 hidden text-lg md:block" data-edit="playlistsCaption">
					{words.playlistsCaption}
				</p>
			</div>
		</div>
	</div>

	<ol class="hidden md:block">
		{#each layers as { year, playlist, note }, i (year)}
			<li class="layer px-[6vw] py-9" style:--depth="{(i / layers.length) * 100}%">
				<div class="sides items-center">
					<!-- First, so the year's read out before what's in it -->
					<h3 class="text-2xl font-semibold text-dream-mint col-start-2 row-start-1 text-center">
						{year}
					</h3>

					{#if note}
						<a
							href="/timeline"
							data-edit={year}
							class="group flex flex-col gap-1.5 col-start-1 row-start-1 items-end text-right"
						>
							{#if note.logo}
								<span class="mb-1 grid size-11 place-items-center bg-dream-cream">
									<img src={note.logo} alt="" class="size-8 object-contain" />
								</span>
							{/if}
							<span class={titleClass}>{note.title}</span>
							{#if note.text}
								<span class="max-w-[36ch] text-[17px] leading-[1.45]">{note.text}</span>
							{/if}
						</a>
					{/if}

					<a
						href={playlist.permalink}
						class="group flex items-center gap-5.5 col-start-3 row-start-1"
					>
						<img
							src={playlist.image}
							alt=""
							width="176"
							height="176"
							loading="lazy"
							class="size-28 shrink-0 object-cover lg:size-44"
						/>
						<span class={titleClass}>{playlist.title}</span>
					</a>
				</div>
			</li>
		{/each}
	</ol>

	<!-- The same navy as the page under it, so the last layer runs on into the footer -->
	<div class="layer px-[6vw] text-center md:pt-11" style:--depth="100%">
		<a
			href="/timeline"
			data-edit="digLink"
			class="hidden min-h-11 items-center text-[22px] font-semibold underline md:inline-flex decoration-dream-teal decoration-3 underline-offset-[6px] hover:text-dream-mint"
		>
			{words.digLink}
			{bedrock}
		</a>
	</div>
</section>

<style>
	/* Just the two links side by side on a phone */
	.sides {
		display: flex;
		flex-wrap: wrap;
		gap: 20px 48px;
		max-width: 1100px;
		margin-inline: auto;
	}

	@media (min-width: 48rem) {
		.sides {
			display: grid;
			grid-template-columns: minmax(0, 1fr) 7rem minmax(0, 1fr);
			gap: 0;
		}
	}

	/* Darker the further down it is, from teal to the page's navy */
	.layer {
		position: relative;
		background: var(--ground);
		--ground: color-mix(in oklab, var(--color-dream-navy) var(--depth), var(--color-dream-deep));
	}

	/* Its uneven top, in blocks like the grass, over the bottom of the layer above */
	li.layer:not(:first-child)::before,
	div.layer::before {
		content: '';
		position: absolute;
		inset-inline: 0;
		top: -15px;
		height: 16px;
		background: var(--ground);
		clip-path: polygon(
			0 8px,
			7% 8px,
			7% 0,
			19% 0,
			19% 8px,
			31% 8px,
			31% 16px,
			38% 16px,
			38% 8px,
			55% 8px,
			55% 0,
			63% 0,
			63% 8px,
			78% 8px,
			78% 16px,
			86% 16px,
			86% 8px,
			100% 8px,
			100% 16px,
			0 16px
		);
	}

	/* Every other one's mirrored, so they don't line up */
	li.layer:nth-child(even)::before {
		scale: -1 1;
	}
</style>
