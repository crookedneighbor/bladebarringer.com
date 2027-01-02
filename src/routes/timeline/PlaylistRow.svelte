<!--
	@component
	A year's playlist: a line with its cover, which opens to show it bigger
-->
<script lang="ts">
	import Disclosure from './Disclosure.svelte';
	import type { Playlist } from './layout.js';
	import { COVER } from './measurements.js';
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
		<img
			src={image}
			alt=""
			width={COVER}
			height={COVER}
			loading="lazy"
			class="size-11 shrink-0 object-cover"
		/>
	{/snippet}
	<div class="flex items-center gap-4">
		<img
			src={image}
			alt=""
			width="120"
			height="120"
			loading="lazy"
			class="size-30 shrink-0 object-cover"
		/>
		<div class="flex flex-col gap-1.5 leading-normal">
			<p>{description}</p>
			<p class="font-medium"><a href={permalink} class={LINK}>Open the playlist</a></p>
		</div>
	</div>
</Disclosure>
