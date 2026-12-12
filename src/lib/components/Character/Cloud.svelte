<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import {
		CLOUD_FRAMES,
		CLOUD_HEIGHT,
		CLOUD_WIDTH,
		RAIN_FRAMES,
		RAIN_HEIGHT,
		RAIN_LEFT,
		RAIN_TOP,
		RAIN_WIDTH,
		bobOffset,
		cloudFrame,
		createCloud,
		rainFrame,
		rainHeight,
		startRain,
		step,
		wantsToRain,
		type CloudState
	} from './cloud';
	import { letterBelow } from './letters';

	/** The text it floats over and rains on */
	let { text }: { text: HTMLElement | undefined } = $props();

	/** The name rained-on letters are styled by, with ::highlight(rained) */
	const HIGHLIGHT = 'rained';

	let width = $state(0);
	let height = $state(0);
	let cloud = $state<CloudState | null>(null);
	let sky = $state<HTMLElement>();

	let ready = $derived(width > 0 && height > 0);
	let bob = $derived(cloud ? bobOffset(cloud) : 0);

	/** Rain on the letter straight below the middle of the cloud, if there is one */
	function rainOnLetterBelow(state: CloudState): { state: CloudState; letter: Range } | null {
		if (!sky || !text) {
			return null;
		}
		const area = sky.getBoundingClientRect();
		const x = area.left + state.x + CLOUD_WIDTH / 2;
		const rainTop = area.top + state.y + bobOffset(state) + RAIN_TOP;
		const letter = letterBelow(text, x, area.top + state.y + CLOUD_HEIGHT, area.bottom);
		if (!letter) {
			return null;
		}
		// Splash a little way into the letter, not on the empty space above it
		const rect = letter.getBoundingClientRect();
		const length = Math.round(rect.top + rect.height * 0.35 - rainTop);
		return { state: startRain(state, length), letter };
	}

	$effect(() => {
		if (!ready) {
			return;
		}

		const start = untrack(() => cloud ?? createCloud({ width, height }));

		if (prefersReducedMotion.current) {
			// Hang still, without raining
			cloud = { ...start, mode: 'float', nextBlink: Infinity };
			return;
		}

		// Letters it has rained on, styled in app.css. Browsers without the
		// highlight API still get the rain, just not the colour.
		const highlight = 'highlights' in CSS ? new Highlight() : null;
		if (highlight) {
			CSS.highlights.set(HIGHLIGHT, highlight);
		}
		let target: Range | null = null;

		cloud = start;
		let last = performance.now();
		let id = requestAnimationFrame(function tick(now) {
			// Cap the step so returning to a background tab doesn't teleport it
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			if (cloud) {
				let next = step(cloud, dt, { width, height });
				if (wantsToRain(next, dt)) {
					const shower = rainOnLetterBelow(next);
					if (shower) {
						next = shower.state;
						target = shower.letter;
					}
				}
				if (next.soaked && !cloud.soaked && target) {
					highlight?.add(target);
					target = null;
				}
				cloud = next;
			}
			id = requestAnimationFrame(tick);
		});

		return () => {
			cancelAnimationFrame(id);
			if (highlight) {
				CSS.highlights.delete(HIGHLIGHT);
			}
		};
	});
</script>

<!-- Purely decorative: it floats behind the characters and doesn't take clicks -->
<div
	class="sky"
	aria-hidden="true"
	bind:clientWidth={width}
	bind:clientHeight={height}
	bind:this={sky}
	data-testid="cloud-sky"
>
	{#if cloud}
		{@const fallen = rainHeight(cloud)}
		<div
			class="cloud"
			data-testid="cloud"
			data-mode={cloud.mode}
			style:width="{CLOUD_WIDTH}px"
			style:height="{CLOUD_HEIGHT}px"
			style:transform="translate({Math.round(cloud.x)}px, {Math.round(cloud.y) + bob}px)"
		>
			{#if fallen > 0}
				<span
					class="rain"
					data-testid="rain"
					style:left="{RAIN_LEFT}px"
					style:top="{RAIN_TOP}px"
					style:width="{RAIN_WIDTH}px"
					style:height="{Math.round(fallen)}px"
					style:background-size="{RAIN_FRAMES * RAIN_WIDTH}px {RAIN_HEIGHT}px"
					style:background-position="{-rainFrame(cloud) * RAIN_WIDTH}px bottom"
				></span>
			{/if}
			<span
				class="sprite"
				style:background-size="{CLOUD_FRAMES * CLOUD_WIDTH}px {CLOUD_HEIGHT}px"
				style:background-position="{-cloudFrame(cloud) * CLOUD_WIDTH}px 0"
				style:transform={cloud.facing === 'left' ? 'scaleX(-1)' : undefined}
			></span>
		</div>
	{/if}
</div>

<style>
	.sky {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.cloud {
		position: absolute;
		top: 0;
		left: 0;
	}

	.sprite,
	.rain {
		position: absolute;
		background-repeat: no-repeat;
		image-rendering: pixelated;
	}

	.sprite {
		inset: 0;
		background-image: url('/cloud.png');
	}

	/* Tiles down from the cloud to the letter, behind the cloud's base */
	.rain {
		background-image: url('/rain.png');
		background-repeat: repeat-y;
	}
</style>
