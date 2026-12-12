<script lang="ts">
	import { Spring } from 'svelte/motion';
	import { getNewCoordinates } from './onmousemove';
	import { untrack, type Snippet } from 'svelte';

	interface Props {
		startingCoordinates?: { x: number; y: number };
		children: Snippet;
	}

	let { startingCoordinates = { x: 0, y: 0 }, children }: Props = $props();
	// The spring only needs the starting position once; later moves come from the mouse
	let coordinates = new Spring(
		untrack(() => startingCoordinates),
		{
			stiffness: 0.1,
			damping: 0.25
		}
	);

	let top = $derived(coordinates.current.y + 'px');
	let left = $derived(coordinates.current.x + 'px');

	let onMouseMouseMove = (event: MouseEvent) => {
		coordinates.target = getNewCoordinates(event, startingCoordinates);
	};
</script>

<div
	class="container"
	onmousemove={onMouseMouseMove}
	style:left
	style:top
	data-testid="avoid-mouse-container"
	aria-hidden="true"
>
	<!-- TODO figure out aria needs here -->
	{@render children()}
</div>

<style lang="postcss">
	@reference '../../../app.css';

	.container {
		@apply absolute w-fit h-fit;
	}
</style>
