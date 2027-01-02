<!--
	@component
	A year's playlist: a line with its cover, which moves down and grows as it opens
-->
<script lang="ts">
	import Disclosure from './Disclosure.svelte';
	import type { Playlist } from './layout.js';
	import { COVER, ROW_INSET } from './measurements.js';
	import { LINK } from './styles.js';

	let {
		name,
		playlist,
		height
	}: {
		name: string;
		playlist: Playlist;
		/** Its row's */
		height: number;
	} = $props();

	let { year, title, description, image, permalink } = $derived(playlist);
</script>

<Disclosure {name} {title} dates="{year} playlist" {height}>
	{#snippet icon()}
		<!-- The cover's place in the row, which closes up as the cover leaves it, until the title's
		     level with what's under it -->
		<span class="slot relative shrink-0" style:--cover="{COVER}px" style:--from="{ROW_INSET}px">
			<img
				src={image}
				alt=""
				loading="lazy"
				class="pointer-events-none absolute z-10 object-cover"
			/>
		</span>
	{/snippet}
	<div class="flex items-center gap-4">
		<!-- Where the cover ends up -->
		<div class="size-30 shrink-0"></div>
		<div class="flex flex-col gap-1.5 leading-normal">
			<p>{description}</p>
			<p class="font-medium"><a href={permalink} class={LINK}>Open the playlist</a></p>
		</div>
	</div>
</Disclosure>

<style>
	.slot {
		/* The cover drops out of the row first, and does most of its growing once it's clear of the
		   title, which then slides over */
		--drop: calc(1 - (1 - var(--open)) * (1 - var(--open)));
		--grow: calc(var(--open) * var(--open));
		/* How far in what's under the row is */
		--inset: 20px;
		width: calc(var(--cover) * (1 - var(--grow)));
		height: var(--cover);
		/* Less the gap after it */
		margin-right: calc(var(--grow) * (var(--inset) - var(--from) - 12px));
	}

	@media (width >= 40rem) {
		.slot {
			--inset: 24px;
		}
	}

	img {
		/* Its bigger size, and from the middle of the row down to there */
		--size: calc(var(--cover) + var(--grow) * (120px - var(--cover)));
		top: calc(var(--drop) * (var(--row) / 2 + var(--cover) / 2 + 6px));
		left: calc(var(--grow) * (var(--inset) - var(--from)));
		width: var(--size);
		max-width: none;
		height: var(--size);
	}
</style>
