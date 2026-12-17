<script lang="ts">
	import type { TouchControl } from './touch';

	let {
		cloud,
		name,
		canGrab,
		element = $bindable(),
		onhold,
		ongrab,
		onletgo
	}: {
		/** Whether it's the cloud being steered: it floats every way and rains */
		cloud: boolean;
		/** Who's being steered */
		name: string;
		/** Whether there's someone or something to pick up, so E stands out */
		canGrab: boolean;
		element?: HTMLElement;
		/** A direction or rain button touched (`down`) or let go of */
		onhold: (control: TouchControl, down: boolean) => void;
		/** E: pick up, put down, or use the letter being held */
		ongrab: () => void;
		/** Stop steering */
		onletgo: () => void;
	} = $props();

	const PAD: { control: TouchControl; label: string; arrow: string }[] = [
		{ control: 'up', label: 'Up', arrow: '▲' },
		{ control: 'left', label: 'Left', arrow: '◀' },
		{ control: 'right', label: 'Right', arrow: '▶' },
		{ control: 'down', label: 'Down', arrow: '▼' }
	];

	/** Which buttons are being touched, to show them pressed */
	let pressing = $state<Partial<Record<TouchControl, boolean>>>({});

	/** How long a press that isn't a held touch holds its button down for, in milliseconds */
	const TAP_TIME = 300;
	/** Buttons whose last press was a touch, so the click that follows it isn't counted again */
	const touched: Partial<Record<TouchControl, boolean>> = {};
	/** When a tap's hold lets go, by button */
	const taps: Partial<Record<TouchControl, ReturnType<typeof setTimeout>>> = {};

	/**
	 * Buttons that act while held: a finger sliding off or the touch ending
	 * lets go. A press that isn't a touch (the keyboard, or a screen reader's
	 * double tap) holds it down for a moment, as a tap.
	 */
	function hold(control: TouchControl) {
		return {
			onpointerdown(event: PointerEvent) {
				event.preventDefault();
				(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
				touched[control] = true;
				pressing[control] = true;
				onhold(control, true);
			},
			onlostpointercapture() {
				pressing[control] = false;
				onhold(control, false);
			},
			onclick() {
				if (touched[control]) {
					touched[control] = false;
					return;
				}
				clearTimeout(taps[control]);
				pressing[control] = true;
				onhold(control, true);
				taps[control] = setTimeout(() => {
					pressing[control] = false;
					onhold(control, false);
				}, TAP_TIME);
			}
		};
	}

	// Let go of a tap still being held if the controls go away
	$effect(() => () => {
		for (const timer of Object.values(taps)) {
			clearTimeout(timer);
		}
	});

	function labelFor(control: TouchControl) {
		if (cloud) {
			return `Float ${control}`;
		}
		const labels: Record<TouchControl, string> = {
			up: 'Jump or climb',
			down: 'Sleep or drop down',
			left: 'Walk left',
			right: 'Walk right',
			rain: 'Rain'
		};
		return labels[control];
	}
</script>

<div class="touch-controls" bind:this={element} data-testid="touch-controls">
	<div class="pad" role="group" aria-label="Steer {name}">
		{#each PAD as { control, arrow } (control)}
			<button
				type="button"
				class="pad-{control}"
				class:pressed={pressing[control]}
				aria-label={labelFor(control)}
				data-control={control}
				{...hold(control)}
			>
				{arrow}
			</button>
		{/each}
	</div>
	<div class="actions">
		<button type="button" class="letgo" aria-label="Stop steering {name}" onclick={onletgo}>
			✕
		</button>
		{#if cloud}
			<button
				type="button"
				class="rain"
				class:pressed={pressing.rain}
				aria-label="Rain"
				data-control="rain"
				{...hold('rain')}
			>
				Rain
			</button>
		{/if}
		<button
			type="button"
			class="grab"
			class:ready={canGrab}
			aria-label="Pick up or put down"
			data-control="grab"
			onclick={ongrab}
		>
			E
		</button>
	</div>
</div>

<style>
	.touch-controls {
		position: fixed;
		inset-inline: 0;
		bottom: 0;
		z-index: 900;
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		padding: 12px max(16px, env(safe-area-inset-right)) max(16px, env(safe-area-inset-bottom))
			max(16px, env(safe-area-inset-left));
		pointer-events: none;
	}

	.pad {
		display: grid;
		grid-template:
			'. up .' 52px
			'left . right' 52px
			'. down .' 52px / 52px 52px 52px;
		gap: 4px;
	}

	.pad-up {
		grid-area: up;
	}

	.pad-left {
		grid-area: left;
	}

	.pad-right {
		grid-area: right;
	}

	.pad-down {
		grid-area: down;
	}

	.actions {
		display: grid;
		grid-template-columns: auto auto;
		grid-template-areas:
			'letgo letgo'
			'rain grab';
		justify-items: end;
		align-items: end;
		gap: 10px;
	}

	.letgo {
		grid-area: letgo;
	}

	.rain {
		grid-area: rain;
	}

	.grab {
		grid-area: grab;
	}

	button {
		display: grid;
		place-items: center;
		min-width: 52px;
		height: 52px;
		padding: 0 12px;
		border: 2px solid var(--color-dream-navy);
		border-radius: 12px;
		background: color-mix(in oklab, var(--color-dream-cream) 85%, transparent);
		color: var(--color-dream-navy);
		font:
			600 18px/1 ui-monospace,
			monospace;
		pointer-events: auto;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		-webkit-tap-highlight-color: transparent;
	}

	.grab {
		width: 68px;
		height: 68px;
		border-radius: 50%;
		font-size: 24px;
	}

	.letgo {
		min-width: 40px;
		height: 40px;
		border-radius: 50%;
		font-size: 16px;
	}

	.pressed,
	.grab:active {
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
	}

	/* Something to pick up: like the E bubble over their head */
	.grab.ready {
		background: var(--color-dream-mint);
		box-shadow: 0 0 0 4px color-mix(in oklab, var(--color-dream-mint) 50%, transparent);
	}
</style>
