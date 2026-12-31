<script lang="ts">
	// A preset to start a playlist's cover from, shown with the playlist's own artwork
	import { CardDrawing } from '#lib/playlists/card-drawing.svelte.js';
	import { coverKey, type Cover } from '#lib/playlists/cover.js';
	import { renderCover } from '#lib/playlists/cover-drawing.js';

	let {
		label,
		cover,
		selected,
		onclick
	}: { label: string; cover: Cover; selected: boolean; onclick: () => void } = $props();

	const drawing = new CardDrawing('preset');
	$effect(() => {
		const drawn = cover;
		drawing.draw(coverKey(drawn), () => renderCover(drawn, 240));
	});
</script>

<button
	type="button"
	class="group flex flex-col gap-1 text-left text-[13px] leading-snug"
	aria-pressed={selected}
	{onclick}
>
	<canvas
		bind:this={drawing.canvas}
		aria-hidden="true"
		class={[
			'aspect-square w-full border-2 bg-dream-cream group-hover:border-dream-cream',
			selected ? 'border-dream-mint outline-2 outline-dream-mint' : 'border-dream-teal'
		]}
	></canvas>
	{label}
</button>
