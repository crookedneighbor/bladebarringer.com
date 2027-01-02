<!--
	@component
	Where a year starts on the spine. One with a playlist has a music note beside it, and opens a
	card about the playlist, in front of whatever's there. A `<details>`, so it opens without any
	JavaScript too.
-->
<script lang="ts">
	import type { Component } from 'svelte';
	import { HALF_LABEL, LIT, MARKER_WIDTH } from './measurements.js';
	import { LINK, MARKDOWN } from './styles.js';
	import { getView } from './view.svelte.js';

	let {
		year,
		y,
		playlist,
		intros
	}: {
		year: string;
		/** How far down the spine it starts */
		y: number;
		playlist?: {
			slug: string;
			title: string;
			description: string;
			image: string;
			permalink: string;
		};
		/** What's written about each playlist, by its slug. Without one, its description stands in. */
		intros: Record<string, Component>;
	} = $props();

	const view = getView();
	let open = $derived(view.openYear === year);
	let Intro = $derived(playlist && intros[playlist.slug]);
	const labelClass = 'bg-dream-navy px-1 text-[13px] leading-5 font-semibold';
</script>

{#if playlist}
	<details
		class="group extra"
		data-year={year}
		{open}
		ontoggle={(event) => view.setYear(year, event.currentTarget.open)}
	>
		<summary
			aria-label="{year} playlist, {playlist.title}"
			class="absolute z-[26] flex group-open:z-[62] cursor-pointer list-none justify-center text-dream-cream hover:text-dream-mint focus-visible:outline-none [&::-webkit-details-marker]:hidden"
			style:top="{y - HALF_LABEL}px"
			style:left={view.onSpine(MARKER_WIDTH)}
			style:width="{MARKER_WIDTH}px"
		>
			<!-- The note hangs off the side, so the year's still in the middle of the spine -->
			<span
				class={[
					labelClass,
					'relative outline-dream-mint group-open:bg-dream-cream group-open:text-dream-navy in-focus-visible:outline-2'
				]}
			>
				<span
					class="absolute top-0 right-full flex h-5 items-center bg-inherit pl-1 text-dream-mint group-open:text-dream-navy"
				>
					<svg viewBox="0 0 12 12" class="size-3" aria-hidden="true">
						<path
							fill="currentColor"
							d="M4 1.5 11 0v8.5a2 1.75 0 1 1-1.5-1.7V3.2l-4 .9v6a2 1.75 0 1 1-1.5-1.7z"
						/>
					</svg>
				</span>
				{year}
			</span>
		</summary>

		<!-- From the year to its card, over the gap that keeps the card apart from the rest -->
		<span
			aria-hidden="true"
			class="pointer-events-none absolute z-[61] bg-dream-cream"
			style:top="{y - LIT / 2}px"
			style:left={view.hookLeft()}
			style:width={view.hookWidth}
			style:height="{LIT}px"
		></span>
		<div
			class={[
				'card @container absolute z-[60] bg-dream-cream text-dream-navy',
				!view.reopened && 'appears'
			]}
			style:top="{y - 24}px"
			style:left={view.across().left}
			style:right="0"
			style:view-transition-name={open ? 'playlist-card' : undefined}
		>
			<div class="flex flex-col gap-4 p-5 @xs:flex-row">
				<!-- Named the same as on the playlist's page, so it grows into that one -->
				<img
					src={playlist.image}
					alt=""
					loading="lazy"
					class="size-32 shrink-0 object-cover"
					style:view-transition-name="Art-{playlist.slug}"
				/>
				<div class="flex flex-col gap-1.5 leading-normal">
					<!-- These move to their places on the playlist's page, along with the cover. Only one
					     thing can have each name at a time. -->
					<h3
						class="w-fit text-xl leading-tight font-medium tracking-[-0.03em]"
						style:view-transition-name={open ? 'playlist-title' : undefined}
					>
						{playlist.title}
					</h3>
					<div class={MARKDOWN} style:view-transition-name={open ? 'playlist-intro' : undefined}>
						{#if Intro}
							<Intro />
						{:else}
							<p>{playlist.description}</p>
						{/if}
					</div>
					<p class="font-medium">
						<a href={playlist.permalink} class={LINK}>Open the playlist</a>
					</p>
				</div>
			</div>
		</div>
	</details>
{:else}
	<span
		aria-hidden="true"
		class="extra absolute z-[25] flex justify-center"
		style:top="{y - HALF_LABEL}px"
		style:left={view.onSpine(MARKER_WIDTH)}
		style:width="{MARKER_WIDTH}px"
	>
		<span class="{labelClass} text-dream-cream/70">{year}</span>
	</span>
{/if}

<style>
	/* Easier to hit than just the year and its note */
	summary::before {
		content: '';
		position: absolute;
		inset: -12px 0 -12px -8px;
	}

	.card {
		/* Keeps it apart from what it's open over */
		box-shadow:
			0 0 0 6px var(--color-dream-navy),
			0 12px 32px 6px #000a;
	}

	@media (prefers-reduced-motion: no-preference) {
		details[open] .appears {
			animation: open 180ms ease-out;
		}
	}

	@keyframes open {
		from {
			opacity: 0;
			translate: -12px 0;
		}
	}
</style>
