<script lang="ts" module>
	/** A tab of the achievements book: you, or one of the characters, with their sprite as its icon */
	export type Owner = {
		name: string;
		label: string;
		icon?: { src: string; width: number; height: number; size: string };
	};
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { PLAYER, hasPlayerAchievement, pageFor, tally } from './achievements';
	import type { AchievementTracker } from './achievementTracker.svelte';

	let {
		tracker,
		owners,
		open = $bindable(false)
	}: { tracker: AchievementTracker; owners: Owner[]; open?: boolean } = $props();

	/** How long each toast stays up, in milliseconds (the bubble over their head, in Playground) */
	const TOAST_TIME = 4000;
	const id = $props.id();

	// One toast at a time: the next shows once this one's gone
	let toast = $derived(tracker.toasts[0]);
	let count = $derived(tally(tracker.earned));
	let summary = $derived.by(() => {
		const { found, total, secrets } = count;
		if (secrets === 0) {
			return `${found} of ${total} found.`;
		}
		return `${found} of ${total} found, plus ${secrets} secret${secrets === 1 ? '' : 's'}.`;
	});
	// Achievements are a surprise: the book only turns up once the player's earned one
	let revealed = $derived(hasPlayerAchievement(tracker.earned));
	let tab = $state(0);
	let owner = $derived(owners[tab]);
	let page = $derived(pageFor(owner?.name ?? '', tracker.earned));
	let heading = $derived(
		owner?.name === PLAYER ? 'Your achievements' : `${owner?.label}'s achievements`
	);
	let dialog = $state<HTMLDialogElement>();
	let tabs = $state<HTMLButtonElement[]>([]);
	/** Whether the clear button is asking to be sure, since clearing can't be undone */
	let confirming = $state(false);
	let confirmButton = $state<HTMLButtonElement>();
	let clearButton = $state<HTMLButtonElement>();
	/** The stickers turned over to show the song their title comes from */
	const flipped = new SvelteSet<string>();

	function flip(id: string) {
		if (flipped.has(id)) {
			flipped.delete(id);
		} else {
			flipped.add(id);
		}
	}

	// Ask afresh each time the book opens
	$effect(() => {
		if (!open) {
			confirming = false;
			flipped.clear();
		}
	});

	// Move focus to the confirm button once it shows, so the keyboard follows
	$effect(() => {
		if (confirming) {
			confirmButton?.focus();
		}
	});

	/** Changed their mind: back to the clear button, keeping the keyboard where it was */
	async function keep() {
		confirming = false;
		await tick();
		clearButton?.focus();
	}

	/** Forget every achievement; the book and its counter hide until one's earned again */
	function clearAll() {
		tracker.clear();
		confirming = false;
		open = false;
	}

	$effect(() => {
		if (!toast) {
			return;
		}
		const shown = toast.id;
		const timer = setTimeout(() => tracker.dismiss(shown), TOAST_TIME);
		return () => clearTimeout(timer);
	});

	// Open and close the dialog to match `open`, as a modal so the page behind can't be used
	$effect(() => {
		if (!dialog) {
			return;
		}
		if (open && !dialog.open) {
			dialog.showModal();
		} else if (!open && dialog.open) {
			dialog.close();
		}
	});

	/** Up and down arrows move between the ribbons (left and right too), as in any tab list */
	function onTabKey(event: KeyboardEvent) {
		const steps: Record<string, number> = {
			ArrowUp: -1,
			ArrowDown: 1,
			ArrowLeft: -1,
			ArrowRight: 1
		};
		const step = steps[event.key];
		if (!step) {
			return;
		}
		event.preventDefault();
		tab = (tab + step + owners.length) % owners.length;
		tabs[tab]?.focus();
	}
</script>

{#if revealed}
	<button
		class="counter"
		type="button"
		aria-haspopup="dialog"
		aria-label="Achievements: {count.found} of {count.total} found"
		data-testid="achievement-counter"
		onclick={() => (open = true)}
	>
		★ {count.found} / {count.total}
	</button>
{/if}

<dialog
	bind:this={dialog}
	class="book"
	aria-labelledby="{id}-title"
	data-testid="achievements-book"
	onclose={() => (open = false)}
	onclick={(event) => {
		// A click on the backdrop, outside the book, closes it
		if (event.target === dialog) {
			open = false;
		}
	}}
>
	<div class="spread">
		<div class="sheet">
			<div class="header">
				<h2 id="{id}-title">{heading}</h2>
				<button class="close" type="button" aria-label="Close" onclick={() => (open = false)}>
					×
				</button>
			</div>
			<div class="page" role="tabpanel" id="{id}-page" aria-labelledby="{id}-tab-{tab}">
				{#if page.found.length === 0 && page.hidden === 0}
					<p class="empty">Nothing here yet.</p>
				{:else}
					<ul class="list">
						{#each page.found as achievement, index (achievement.id)}
							{@const turned = flipped.has(achievement.id)}
							<li class="sticker" style:rotate="{index % 2 ? 1.5 : -2}deg">
								<button
									type="button"
									class="flip"
									class:turned
									aria-pressed={turned}
									onclick={() => flip(achievement.id)}
								>
									<span
										class="achievement face"
										class:secret={achievement.secret}
										aria-hidden={turned}
									>
										<span class="badge" aria-hidden="true">★</span>
										<strong>{achievement.title}</strong>
										<span>{achievement.description}</span>
										{#if achievement.secret}
											<span class="secret-label">Secret</span>
										{/if}
									</span>
									<!-- The back, like a record sleeve, credits the song -->
									<span class="achievement face back" aria-hidden={!turned}>
										<span class="note" aria-hidden="true">♪</span>
										<strong>{achievement.song.title}</strong>
										<span>{achievement.song.artist}</span>
									</span>
								</button>
							</li>
						{/each}
						{#each { length: page.hidden }, index (index)}
							<li class="achievement missing" aria-label="Not found yet">?</li>
						{/each}
					</ul>
				{/if}
			</div>
			<div class="footer">
				<p class="summary">{summary}</p>
				{#if confirming}
					<div class="confirm" role="group" aria-label="Clear every achievement?">
						<span>Clear them all?</span>
						<button
							bind:this={confirmButton}
							class="clear danger"
							type="button"
							data-testid="confirm-clear"
							onclick={clearAll}
						>
							Clear
						</button>
						<button class="clear" type="button" onclick={keep}>Keep</button>
					</div>
				{:else}
					<button
						bind:this={clearButton}
						class="clear"
						type="button"
						data-testid="clear-achievements"
						onclick={() => (confirming = true)}
					>
						Clear achievements
					</button>
				{/if}
			</div>
		</div>
		<!-- Bookmark ribbons down the right edge, one per owner; the open one joins the page -->
		<div class="ribbons" role="tablist" aria-label="Whose achievements" aria-orientation="vertical">
			{#each owners as owner, index (owner.name)}
				<button
					bind:this={tabs[index]}
					class="ribbon"
					type="button"
					role="tab"
					id="{id}-tab-{index}"
					aria-selected={tab === index}
					aria-controls="{id}-page"
					tabindex={tab === index ? 0 : -1}
					onclick={() => (tab = index)}
					onkeydown={onTabKey}
				>
					{#if owner.icon}
						<span
							class="icon"
							aria-hidden="true"
							style:width="{owner.icon.width}px"
							style:height="{owner.icon.height}px"
							style:background-image="url('{owner.icon.src}')"
							style:background-size={owner.icon.size}
						></span>
					{:else}
						<span class="star" aria-hidden="true">★</span>
					{/if}
					<span class="label">{owner.label}</span>
				</button>
			{/each}
		</div>
	</div>
</dialog>

<div class="sr-only" aria-live="polite">
	{toast ? `Achievement: ${toast.achievement.title}. ${toast.achievement.description}.` : ''}
</div>

<style>
	/* At the right end of the grass, once something's been found */
	.counter {
		position: absolute;
		top: 50%;
		right: 6px;
		min-height: 28px;
		padding: 2px 10px;
		border: 2px solid var(--color-dream-cream);
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
		font-size: 12px;
		line-height: 1.4;
		cursor: pointer;
		transform: translateY(-50%);
	}

	.counter:hover,
	.counter:focus-visible {
		background: var(--color-dream-teal);
	}

	/* A pixel book of achievements: a cream page with bookmark ribbons down its right edge */
	.book {
		/* Centred on the screen: Tailwind's reset takes away a dialog's own margins */
		margin: auto;
		max-width: calc(100vw - 16px);
		padding: 0 0 6px;
		border: none;
		background: none;
		color: var(--color-dream-navy);
		overflow: visible;
	}

	.book[open] {
		animation: book-in 0.2s steps(3, end) both;
	}

	.book::backdrop {
		background: color-mix(in oklab, var(--color-dream-navy) 60%, transparent);
	}

	.spread {
		display: flex;
		align-items: flex-start;
	}

	.sheet {
		position: relative;
		z-index: 1;
		display: flex;
		flex-direction: column;
		gap: 16px;
		width: min(420px, calc(100vw - 16px - var(--ribbon-open)));
		min-height: 420px;
		max-height: calc(100vh - 32px);
		box-sizing: border-box;
		padding: 22px;
		overflow-y: auto;
		border: 4px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		box-shadow: 6px 6px 0 0 var(--color-dream-navy);
	}

	.spread {
		--ribbon: 76px;
		--ribbon-open: 88px;
	}

	.header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 12px;
	}

	h2 {
		margin: 0;
		font-size: 24px;
		font-weight: 700;
		line-height: 1.1;
	}

	.close {
		flex: none;
		width: 36px;
		height: 36px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font-size: 20px;
		line-height: 1;
		cursor: pointer;
	}

	.ribbons {
		display: flex;
		flex-direction: column;
		gap: 8px;
		margin-top: 30px;
	}

	.ribbon {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 2px;
		width: var(--ribbon);
		min-height: 64px;
		box-sizing: border-box;
		padding: 4px;
		border: 3px solid var(--color-dream-navy);
		border-left: none;
		background: var(--color-dream-teal);
		box-shadow: 4px 4px 0 0 var(--color-dream-navy);
		color: var(--color-dream-cream);
		font-size: 12px;
		font-weight: 600;
		cursor: pointer;
	}

	.ribbon:hover,
	.ribbon:focus-visible {
		background: color-mix(in oklab, var(--color-dream-teal) 70%, var(--color-dream-navy));
	}

	/* The open ribbon runs into the page, covering its edge, so they read as one */
	.ribbon[aria-selected='true'] {
		position: relative;
		z-index: 2;
		width: var(--ribbon-open);
		margin-left: -4px;
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
	}

	.star {
		font-size: 20px;
		line-height: 32px;
	}

	.icon {
		background-position: 0 0;
		background-repeat: no-repeat;
		image-rendering: pixelated;
	}

	.list {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.achievement {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 6px;
		min-height: 140px;
		box-sizing: border-box;
		padding: 10px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-mint);
		font-size: 12px;
		line-height: 1.3;
		text-align: center;
	}

	.sticker {
		perspective: 600px;
	}

	/* A sticker turns over on a click to show the song on its back */
	.flip {
		display: grid;
		width: 100%;
		height: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transform-style: preserve-3d;
		transition: transform 0.35s;
	}

	.flip.turned {
		transform: rotateY(180deg);
	}

	.flip:focus-visible {
		outline: 3px solid var(--color-dream-teal);
		outline-offset: 4px;
	}

	.face {
		grid-area: 1 / 1;
		backface-visibility: hidden;
	}

	.back {
		transform: rotateY(180deg);
		background: var(--color-dream-cream);
	}

	.note {
		font-size: 24px;
		line-height: 1;
	}

	.achievement strong {
		font-size: 14px;
		line-height: 1.2;
	}

	.badge {
		font-size: 28px;
		line-height: 1;
	}

	/* Secret ones, once found, stand out from the rest */
	.secret {
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
	}

	.secret .badge {
		color: var(--color-dream-mint);
	}

	.secret-label {
		padding: 1px 6px;
		border: 2px solid var(--color-dream-mint);
		color: var(--color-dream-mint);
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	.missing {
		border-style: dashed;
		border-color: var(--color-dream-teal);
		background: none;
		color: var(--color-dream-teal);
		font-size: 40px;
		font-weight: 700;
	}

	.footer {
		display: flex;
		margin-top: auto;
		padding-top: 12px;
		border-top: 3px dashed var(--color-dream-teal);
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
	}

	.confirm {
		display: flex;
		align-items: center;
		gap: 8px;
		font-size: 14px;
		font-weight: 600;
	}

	.clear {
		min-height: 36px;
		padding: 0 12px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font-size: 13px;
		font-weight: 600;
		cursor: pointer;
	}

	.clear:hover,
	.clear:focus-visible {
		background: var(--color-dream-mint);
	}

	.danger {
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
	}

	.danger:hover,
	.danger:focus-visible {
		background: var(--color-dream-teal);
	}

	.empty,
	.summary {
		margin: 0;
		font-size: 14px;
	}

	@keyframes book-in {
		0% {
			opacity: 0;
			transform: translateY(8px);
		}
		100% {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.book[open] {
			animation: none;
		}

		.flip {
			transition: none;
		}
	}

	/* On a phone the ribbons slim down to their icons, leaving the page the room */
	@media (max-width: 480px) {
		.spread {
			--ribbon: 56px;
			--ribbon-open: 64px;
		}

		.sheet {
			padding: 16px;
		}

		h2 {
			font-size: 24px;
		}

		.ribbon .label {
			font-size: 10px;
		}
	}
</style>
