<!--
	@component
	A year's playlist: a line with its cover
-->
<script lang="ts">
	import type { Playlist } from './layout.js';
	import { COVER, PLAYLIST_ROW } from './measurements.js';
	import { FADE, lineClasses } from './styles.js';
	import { getView } from './view.svelte.js';

	let { name, playlist, top }: { name: string; playlist: Playlist; top: number } = $props();

	const view = getView();
	let { year, title, image, permalink } = $derived(playlist);
</script>

<li
	class="absolute"
	style:top="{top}px"
	style:left={view.across().left}
	style:right="0"
	{...view.pointing(name)}
>
	<a
		href={permalink}
		class={[
			'group flex items-center gap-3 outline-dream-cream focus-visible:outline-2',
			FADE,
			lineClasses[view.lineEmphasis(name)]
		]}
		style:height="{PLAYLIST_ROW}px"
	>
		<img
			src={image}
			alt=""
			width={COVER}
			height={COVER}
			loading="lazy"
			class="size-11 shrink-0 object-cover transition-transform duration-150 group-hover:scale-110 group-focus-visible:scale-110 motion-reduce:transition-none"
		/>
		<!-- Its year goes under its title where there's no room beside it -->
		<span
			class={['flex min-w-0', view.columns ? 'items-center gap-2.5' : 'flex-col leading-tight']}
		>
			<span class="truncate text-lg font-medium">{title}</span>
			<span class="shrink-0 text-[15px] opacity-70">{year} playlist</span>
		</span>
	</a>
</li>
