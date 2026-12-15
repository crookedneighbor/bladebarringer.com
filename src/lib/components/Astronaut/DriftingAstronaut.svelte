<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { MediaQuery, SvelteMap, SvelteSet } from 'svelte/reactivity';
	import {
		drift,
		hitboxOf,
		keepSamples,
		settled,
		launchDrift,
		pointerVelocity,
		type Box,
		type Drifter,
		type Hit,
		type PointerSample
	} from './drift';
	import { scatter, scatters, type Scattered } from './scatter';

	/**
	 * A sky of stars across the whole window, behind whatever it's put in, with
	 * an astronaut drifting about it, bouncing off anything in there marked
	 * `data-solid` (like the letters of `SolidText`). Crashing into them fast
	 * enough, she scatters those also marked `data-scatter`. Put it in a
	 * positioned element: the sky fills it, and a little more above and below.
	 */

	/** How far a letter jumps when it's bumped, in pixels, and the furthest when she's flung into it */
	const NUDGE = 5;
	const MOST_NUDGE = 16;

	/**
	 * Only where there's room beside the text to drift about in. On a narrow
	 * screen the text fills the width, so the astronaut would only be in the way.
	 */
	const roomy = new MediaQuery('min-width: 1024px');

	let sky = $state<HTMLElement>();
	let drifter = $state<Drifter | null>(null);
	let leftward = $derived((drifter?.vx ?? 0) < 0);

	/**
	 * Where the pointer's been on the screen lately, while it's over the page,
	 * to see where it is and how fast it's going: she's pushed about by it
	 */
	let samples: PointerSample[] = [];
	/** Where the pointer was in the last frame, on the screen */
	let lastFrame: { x: number; y: number } | null = null;

	function track(event: PointerEvent) {
		samples = keepSamples(samples, { x: event.clientX, y: event.clientY, time: event.timeStamp });
	}

	/** Everything solid, where it is at home in the sky, and which can be scattered */
	let solids: HTMLElement[] = [];
	let boxes: Box[] = [];
	let scatterable: number[] = [];

	/** How long she has to be back to drifting normally before scattered letters come home, in milliseconds */
	const HOME_AFTER = 5000;

	/** Letters scattered and not back yet, and those back home that she's still in the way of */
	const away = new SvelteSet<number>();
	const landing = new SvelteSet<number>();
	/** Letters out where they were flung, waiting to come home, and how each got there */
	const out = new SvelteMap<number, { scattered: Scattered; flight: Animation }>();
	/** Since when she's been drifting normally, by the frames' clock: null while she's going fast */
	let settledSince: number | null = null;
	/** Where letters that are away are, as far as she's concerned: nowhere */
	const NOWHERE: Box = { x: -1e6, y: -1e6, width: 0, height: 0 };

	/**
	 * Where everything is at home. Measured from the page's layout, which
	 * leaves out where things have jumped or flown to for now.
	 */
	function measure() {
		if (!sky) {
			return;
		}
		const origin = sky;
		solids = [...(sky.parentElement?.querySelectorAll<HTMLElement>('[data-solid]') ?? [])];
		boxes = solids.map((solid) => ({
			x: solid.offsetLeft - origin.offsetLeft,
			y: solid.offsetTop - origin.offsetTop,
			width: solid.offsetWidth,
			height: solid.offsetHeight
		}));
		scatterable = solids.flatMap((solid, index) =>
			solid.hasAttribute('data-scatter') ? [index] : []
		);
	}

	/** A bumped letter jumps the way it was hit, further the harder, and settles back */
	function nudge({ index, dx, dy, strength }: Hit) {
		const distance = Math.min(MOST_NUDGE, NUDGE * strength);
		solids[index]?.animate(
			[
				{ translate: '0 0' },
				{ translate: `${dx * distance}px ${dy * distance}px`, offset: 0.3 },
				{ translate: '0 0' }
			],
			{ duration: 420 + distance * 15, easing: 'ease-out' }
		);
	}

	/** Where a scattered letter rests while it's out: a little further on, turned a little further */
	const restingAt = ({ dx, dy, turn }: Scattered) => ({
		translate: `${dx * 1.08}px ${dy * 1.08}px`,
		rotate: `${turn * 1.15}deg`
	});

	/**
	 * A letter flies off, spinning, and drifts to a stop out there, where it
	 * stays till it's called home. Till it's home, she can't bump into it.
	 */
	function fling(scattered: Scattered) {
		const { index, dx, dy, turn } = scattered;
		const letter = solids[index];
		if (!letter) {
			return;
		}
		away.add(index);
		for (const animation of letter.getAnimations()) {
			animation.cancel();
		}
		const flight = letter.animate(
			[
				{ translate: '0 0', rotate: '0deg', easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)' },
				{ translate: `${dx}px ${dy}px`, rotate: `${turn}deg`, offset: 0.4, easing: 'ease-out' },
				restingAt(scattered)
			],
			{ duration: 2400, fill: 'forwards' }
		);
		out.set(index, { scattered, flight });
	}

	/**
	 * Once she's been drifting normally again for a while, the scattered letters
	 * float back home (or straight away, when told to, as when she's gone). Any
	 * still on their way out turn back from wherever they've got to.
	 */
	function callHome(now: number, rightAway = false) {
		const due = rightAway || (settledSince !== null && now - settledSince >= HOME_AFTER);
		if (!due) {
			return;
		}
		for (const [index, { scattered, flight }] of out) {
			out.delete(index);
			const letter = solids[index];
			if (!letter) {
				away.delete(index);
				continue;
			}
			// From where it is now, whether it's resting yet or not
			const { translate, rotate } = getComputedStyle(letter);
			flight.cancel();
			letter
				.animate(
					[
						{
							translate: translate === 'none' ? restingAt(scattered).translate : translate,
							rotate
						},
						{ translate: '0 0', rotate: '0deg' }
					],
					{ duration: 1600, easing: 'ease-in-out' }
				)
				.finished.then(
					() => landing.add(index),
					// Stopped early, as when the page is left: it's home anyway
					() => away.delete(index)
				);
		}
	}

	/** Letters back home become solid again, once she's out of their way */
	function land(drifter: Drifter) {
		const hitbox = hitboxOf(drifter);
		for (const index of landing) {
			const box = boxes[index];
			const inTheWay =
				box &&
				hitbox.x < box.x + box.width &&
				box.x < hitbox.x + hitbox.width &&
				hitbox.y < box.y + box.height &&
				box.y < hitbox.y + hitbox.height;
			if (!inTheWay) {
				landing.delete(index);
				away.delete(index);
			}
		}
	}

	/**
	 * What she bumped into: hard enough, the letters around scatter; otherwise
	 * (or for anything that doesn't scatter) it jumps and settles back
	 */
	function bumped(hits: Hit[], sky: { width: number; height: number }) {
		for (const hit of hits) {
			if (away.has(hit.index)) {
				continue;
			}
			if (scatters(hit)) {
				const here = scatterable.filter((index) => !away.has(index));
				const flying = scatter(hit, boxes, here, sky);
				flying.forEach(fling);
				if (flying.some(({ index }) => index === hit.index)) {
					continue;
				}
			}
			nudge(hit);
		}
	}

	// Where everything is: again once the fonts are in, and whenever the text
	// moves about, as when the window's resized
	$effect(() => {
		if (!sky || !roomy.current) {
			return;
		}
		measure();
		document.fonts.ready.then(measure);
		const observer = new ResizeObserver(measure);
		observer.observe(sky);
		return () => observer.disconnect();
	});

	// Sets off once there's room for it, and goes again from the start if there
	// wasn't room for a while
	$effect(() => {
		if (!sky || !roomy.current) {
			drifter = null;
			return;
		}
		drifter = launchDrift({ width: sky.clientWidth, height: sky.clientHeight });
	});

	/** Where the pointer is in the sky, and where it was last frame, and how fast it's going now */
	function pointerIn(area: HTMLElement, now: number) {
		const from = lastFrame;
		const pointer = samples.at(-1);
		lastFrame = pointer ? { x: pointer.x, y: pointer.y } : null;
		if (!pointer) {
			return null;
		}
		const origin = area.getBoundingClientRect();
		return {
			x: pointer.x - origin.left,
			y: pointer.y - origin.top,
			...pointerVelocity(samples, now),
			from: from ? { x: from.x - origin.left, y: from.y - origin.top } : undefined
		};
	}

	// Drifting along, a frame at a time. For anyone who'd rather things didn't
	// move, it floats still.
	$effect(() => {
		if (!sky || !roomy.current || prefersReducedMotion.current) {
			return;
		}
		const area = sky;
		let last = performance.now();
		let id = requestAnimationFrame(function frame(now) {
			// Cap the step so returning to a background tab doesn't teleport it
			const dt = Math.min((now - last) / 1000, 0.05);
			last = now;
			if (drifter) {
				const sky = { width: area.clientWidth, height: area.clientHeight };
				const here =
					away.size > 0 ? boxes.map((box, index) => (away.has(index) ? NOWHERE : box)) : boxes;
				const step = drift(drifter, dt, sky, here, pointerIn(area, now));
				drifter = step.drifter;
				bumped(step.hits, sky);
				settledSince = settled(step.drifter) ? (settledSince ?? now) : null;
				callHome(now);
				land(step.drifter);
			}
			id = requestAnimationFrame(frame);
		});
		return () => {
			cancelAnimationFrame(id);
			// Not drifting any more, so nothing would call them home: they come now
			callHome(performance.now(), true);
		};
	});
</script>

<svelte:window
	onpointermove={track}
	onpointerout={(event) => {
		// Out of the window altogether, not just from one thing to another
		if (!event.relatedTarget) {
			samples = [];
		}
	}}
/>

<div class="sky" aria-hidden="true" bind:this={sky}>
	{#if drifter}
		<div class="drifter" class:leftward style:translate="{drifter.x}px {drifter.y}px">
			<div class="tumble" style:rotate="{drifter.angle}deg">
				<div class="astronaut"></div>
			</div>
		</div>
	{/if}
</div>

<style>
	.sky {
		position: absolute;
		inset-block: -64px;
		z-index: -1;
		/* Break out of the centered content column to span the whole window */
		width: 100vw;
		left: calc(50% - 50vw);
		overflow: hidden;
		pointer-events: none;
		background-image:
			radial-gradient(var(--color-dream-mint) 1.5px, transparent 2px),
			radial-gradient(var(--color-dream-cream) 1px, transparent 1.5px),
			radial-gradient(var(--color-dream-teal) 2px, transparent 2.5px);
		background-size:
			173px 131px,
			97px 89px,
			241px 197px;
		background-position:
			13px 29px,
			61px 7px,
			120px 80px;
	}

	.drifter {
		position: absolute;
		top: 0;
		left: 0;
	}

	/* Like the homepage's astronaut: 7 frames of 132×219, kicking along, at half
	   size, smoothed so shrinking it doesn't drop lines */
	.astronaut {
		width: 66px;
		height: 109.5px;
		background: url('/astronaut.png') 0 0 / 462px 109.5px no-repeat;
		animation:
			kick 0.7s steps(7) infinite,
			bob 2.4s ease-in-out infinite alternate;
	}

	.leftward .astronaut {
		scale: -1 1;
	}

	@media (prefers-reduced-motion: reduce) {
		.astronaut {
			animation: none;
		}
	}

	@keyframes kick {
		to {
			background-position-x: -462px;
		}
	}

	@keyframes bob {
		from {
			transform: translateY(-4px) rotate(-6deg);
		}
		to {
			transform: translateY(4px) rotate(6deg);
		}
	}
</style>
