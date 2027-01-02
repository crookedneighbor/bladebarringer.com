<script lang="ts">
	// Editing the timeline right on it, on the dev server only. A button turns it on; then
	// clicking anything on the timeline opens it in a panel down the side, the timeline follows
	// along as it's edited, and it's all saved into the files at once.
	import { onMount } from 'svelte';
	import type { Game } from '#lib/games.js';
	import type { TimelineData } from '#lib/timeline-check.js';
	import type { Contribution, Month, Span, TimelineEntry } from '#lib/timeline.js';
	import { editing, itemNames, type List } from './editing.svelte.js';

	/** What's in the files, to start editing from */
	let { files }: { files: TimelineData } = $props();

	/** The logos and game covers there are to pick from */
	let logos = $state<string[]>([]);
	let covers = $state<string[]>([]);

	onMount(() => {
		// Still going from before the page hot reloaded, or the tab reloaded
		if (!editing.on && editing.remembered) editing.start(files);
	});

	$effect(() => {
		if (!editing.on || logos.length > 0) return;
		fetch('/timeline/edit')
			.then((response) => response.json())
			.then((result) => ({ logos, covers } = result))
			.catch(() => {});
	});

	// Room down the side of the page for the panel
	$effect(() => {
		document.documentElement.classList.toggle('timeline-editing', editing.on);
		return () => document.documentElement.classList.remove('timeline-editing');
	});

	function toggle() {
		if (!editing.on) {
			editing.start(files);
			return;
		}
		if (editing.changes.length > 0 && !confirm('Stop editing, and lose what isn’t saved?')) return;
		editing.stop();
	}

	function remove() {
		const name = editing.item?.name;
		if (confirm(`Take "${name || 'this'}" off the timeline?`)) editing.remove();
	}

	function onkeydown(event: KeyboardEvent) {
		if (!editing.on) return;
		if (event.key === 'Escape' && !(event.target as HTMLElement).closest('input, textarea')) {
			editing.selected = undefined;
		}
		if (event.key === 's' && (event.metaKey || event.ctrlKey)) {
			event.preventDefault();
			editing.save();
		}
	}

	function onbeforeunload(event: BeforeUnloadEvent) {
		if (editing.on && editing.changes.length > 0) event.preventDefault();
	}

	let card = $derived(
		editing.selected?.list === 'timeline' ? (editing.item as TimelineEntry) : undefined
	);
	let contribution = $derived(
		editing.selected?.list === 'contributions' ? (editing.item as Contribution) : undefined
	);
	let game = $derived(editing.selected?.list === 'games' ? (editing.item as Game) : undefined);

	/** Games kept off the timeline, which can't be clicked on there */
	let hiddenGames = $derived(editing.draft?.games.filter((each) => each.hidden) ?? []);

	/** What's wrong now, or else what the last save was turned down for */
	let shownProblems = $derived(
		editing.problems.length > 0 ? editing.problems : editing.saveProblems
	);

	const thisMonth = new Date().toISOString().slice(0, 7) as Month;

	/** Changes when the open card's whole time there started or ended */
	function setDates(change: { start?: string; end?: string }) {
		if (card) card.dates = { start: '', ...card.dates, ...change } as Span;
	}

	const fieldClass =
		'w-full min-w-0 border-2 border-dream-teal bg-dream-navy px-2.5 py-1.5 text-base text-dream-cream placeholder:text-dream-cream/40 focus:border-dream-mint focus:outline-none';
	const labelClass = 'text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase';
	const smallButton =
		'border-2 border-dream-teal px-2.5 py-1 text-[14px] hover:border-dream-mint hover:text-dream-mint';
	const changeClasses = {
		Added: 'text-dream-mint',
		Changed: 'text-dream-cream',
		Removed: 'text-dream-cream/60 line-through'
	};
</script>

<svelte:window {onkeydown} {onbeforeunload} />

{#snippet field(label: string, hint?: string)}
	<span class={labelClass}>{label}</span>
	{#if hint}<span class="text-[13px] leading-snug text-dream-cream/70">{hint}</span>{/if}
{/snippet}

<button
	type="button"
	class="editor-toggle"
	aria-pressed={editing.on}
	data-testid="timeline-editor-toggle"
	onclick={toggle}
>
	{editing.on ? 'Stop editing' : 'Edit timeline'}
</button>

{#if editing.on && editing.draft}
	<aside
		aria-label="Editing the timeline"
		class="fixed inset-y-0 right-0 z-[900] flex w-[26rem] flex-col border-l-2 border-dream-teal bg-dream-navy text-dream-cream shadow-[-8px_0_24px_rgb(0_0_0/0.4)]"
	>
		<header class="flex flex-col gap-3 border-b-2 border-dream-teal px-5 py-4">
			<div class="flex items-baseline justify-between gap-3">
				<h2 class="text-xl font-medium">
					{#if editing.selected}
						{itemNames[editing.selected.list]}
					{:else}
						Editing the timeline
					{/if}
				</h2>
				{#if editing.selected}
					<button
						type="button"
						class="text-[14px] text-dream-cream/70 hover:text-dream-mint"
						onclick={() => (editing.selected = undefined)}
					>
						Close <kbd class="opacity-60">esc</kbd>
					</button>
				{/if}
			</div>
			<div class="flex flex-wrap gap-1.5">
				{#each Object.entries(itemNames) as [list, name] (list)}
					<button type="button" class={smallButton} onclick={() => editing.add(list as List)}>
						+ {name}
					</button>
				{/each}
			</div>
		</header>

		<div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
			{#if card}
				<section class="flex flex-col gap-3.5" aria-label="The open card">
					<div class="grid grid-cols-[1fr_8.5rem] gap-2">
						<label class="flex flex-col gap-1">
							{@render field('Name')}
							<input class={fieldClass} bind:value={card.name} />
						</label>
						<label class="flex flex-col gap-1">
							{@render field('Kind')}
							<select class={fieldClass} bind:value={card.kind}>
								<option value="work">Work</option>
								<option value="open-source">Open source</option>
								<option value="side-project">Side project</option>
								<option value="music">Music</option>
							</select>
						</label>
					</div>
					<label class="flex flex-col gap-1">
						{@render field('Link')}
						<input class={fieldClass} type="url" bind:value={card.href} placeholder="https://" />
					</label>
					<div class="grid grid-cols-[1fr_auto] items-end gap-2">
						<label class="flex flex-col gap-1">
							{@render field('Logo', 'A file in static/timeline-logos')}
							<input class={fieldClass} list="timeline-logos" bind:value={card.logo} />
						</label>
						{#if card.logo}
							<img
								src={card.logo}
								alt=""
								class="size-10 border-2 border-dream-teal bg-dream-cream object-contain"
							/>
						{/if}
					</div>
					<label class="flex flex-col gap-1">
						{@render field('Location')}
						<input class={fieldClass} bind:value={card.location} />
					</label>
					<label class="flex flex-col gap-1">
						{@render field('Summary', 'Markdown: paragraphs, lists, links, **bold** and *italics*')}
						<textarea class="{fieldClass} min-h-36 leading-relaxed" bind:value={card.summary}
						></textarea>
					</label>
					<label class="flex items-start gap-2 text-[15px] leading-snug">
						<input
							type="checkbox"
							class="mt-0.5 size-4 shrink-0 accent-dream-mint"
							bind:checked={card.milestone}
						/>
						<span>A one-off, dated by its start alone, with no end line</span>
					</label>

					<fieldset class="flex flex-col gap-2">
						<legend class="{labelClass} mb-1">Roles, newest first</legend>
						{#each card.roles as role, r (r)}
							<div class="flex flex-col gap-1.5 border-l-2 border-dream-teal pl-2.5">
								<div class="flex gap-1.5">
									<input
										class={fieldClass}
										aria-label="Title"
										placeholder="Title"
										bind:value={role.title}
									/>
									<button
										type="button"
										class={smallButton}
										aria-label="Remove {role.title || 'this role'}"
										onclick={() => card?.roles.splice(r, 1)}
									>
										✕
									</button>
								</div>
								<div class="grid grid-cols-2 gap-1.5">
									<input
										class={fieldClass}
										type="month"
										aria-label="Start"
										bind:value={role.start}
									/>
									<input
										class={fieldClass}
										type="month"
										aria-label="End, blank if still going"
										title="Blank if still going"
										bind:value={role.end}
									/>
								</div>
							</div>
						{/each}
						<button
							type="button"
							class="{smallButton} self-start"
							onclick={() => card?.roles.unshift({ title: '', start: thisMonth })}
						>
							+ Role
						</button>
					</fieldset>

					<fieldset class="flex flex-col gap-1.5">
						<legend class="mb-1 flex flex-col">
							{@render field('Whole time there', 'For when I don’t remember each role’s own dates')}
						</legend>
						<div class="grid grid-cols-2 gap-1.5">
							<input
								class={fieldClass}
								type="month"
								aria-label="Start of the whole time there"
								bind:value={() => card?.dates?.start ?? '', (start) => setDates({ start })}
							/>
							<input
								class={fieldClass}
								type="month"
								aria-label="End of the whole time there, blank if still going"
								title="Blank if still going"
								bind:value={() => card?.dates?.end ?? '', (end) => setDates({ end })}
							/>
						</div>
					</fieldset>

					<fieldset class="flex flex-col gap-2">
						<legend class="{labelClass} mb-1">More links</legend>
						{#each card.links ?? [] as link, l (l)}
							<div class="flex flex-col gap-1.5 border-l-2 border-dream-teal pl-2.5">
								<div class="flex gap-1.5">
									<input
										class={fieldClass}
										aria-label="Label"
										placeholder="Listen on Bandcamp"
										bind:value={link.label}
									/>
									<button
										type="button"
										class={smallButton}
										aria-label="Remove {link.label || 'this link'}"
										onclick={() => card?.links?.splice(l, 1)}
									>
										✕
									</button>
								</div>
								<input
									class={fieldClass}
									type="url"
									aria-label="Address"
									placeholder="https://"
									bind:value={link.href}
								/>
							</div>
						{/each}
						<button
							type="button"
							class="{smallButton} self-start"
							onclick={() => card && (card.links ??= []).push({ label: '', href: '' })}
						>
							+ Link
						</button>
					</fieldset>
				</section>
			{:else if contribution}
				<section class="flex flex-col gap-3.5" aria-label="The open contribution">
					<label class="flex flex-col gap-1">
						{@render field('Name')}
						<input class={fieldClass} bind:value={contribution.name} />
					</label>
					<label class="flex flex-col gap-1">
						{@render field('Link', 'Its pull request, or its repo')}
						<input
							class={fieldClass}
							type="url"
							bind:value={contribution.href}
							placeholder="https://github.com/"
						/>
					</label>
					<div class="grid grid-cols-2 gap-2">
						<label class="flex flex-col gap-1">
							{@render field('Start')}
							<input class={fieldClass} type="month" bind:value={contribution.start} />
						</label>
						<label class="flex flex-col gap-1">
							{@render field('End')}
							<input class={fieldClass} type="month" bind:value={contribution.end} />
						</label>
					</div>
					<p class="-mt-2 text-[13px] text-dream-cream/70">
						Leave the end blank for a one-off, like a single fix.
					</p>
					<label class="flex flex-col gap-1">
						{@render field(
							'Summary',
							'A line, shown once it’s opened. Markdown for links, **bold**, *italics* and `code`'
						)}
						<textarea
							class="{fieldClass} min-h-24 leading-relaxed"
							bind:value={contribution.summary}></textarea>
					</label>
				</section>
			{:else if game}
				<section class="flex flex-col gap-3.5" aria-label="The open game">
					<label class="flex items-start gap-2 text-[15px] leading-snug">
						<input
							type="checkbox"
							class="mt-0.5 size-4 shrink-0 accent-dream-mint"
							bind:checked={game.hidden}
						/>
						<span>Hidden: kept off the timeline, and not added again by the monthly update</span>
					</label>
					<div class="grid grid-cols-[1fr_9rem] gap-2">
						<label class="flex flex-col gap-1">
							{@render field('Name')}
							<input class={fieldClass} bind:value={game.name} />
						</label>
						<label class="flex flex-col gap-1">
							{@render field('Month')}
							<input class={fieldClass} type="month" bind:value={game.month} />
						</label>
					</div>
					<label class="flex flex-col gap-1">
						{@render field('itch.io page')}
						<input class={fieldClass} type="url" bind:value={game.href} />
					</label>
					<label class="flex flex-col gap-1">
						{@render field('Blurb', 'A line. Markdown for links, **bold**, *italics* and `code`')}
						<textarea class="{fieldClass} min-h-20 leading-relaxed" bind:value={game.blurb}
						></textarea>
					</label>
					<div class="grid grid-cols-[1fr_auto] items-end gap-2">
						<label class="flex flex-col gap-1">
							{@render field('Cover', 'A file in static/game-covers, 315 by 250')}
							<input class={fieldClass} list="game-covers" bind:value={game.cover} />
						</label>
						{#if game.cover}
							<img src={game.cover} alt="" class="h-10 border-2 border-dream-teal" />
						{/if}
					</div>

					<fieldset class="flex flex-col gap-1.5">
						<legend class="{labelClass} mb-1">Jam</legend>
						<input
							class={fieldClass}
							aria-label="Jam name"
							placeholder="Trijam #401"
							bind:value={game.jam.name}
						/>
						<input
							class={fieldClass}
							type="url"
							aria-label="Its entry in the jam"
							placeholder="https://itch.io/jam/…/rate/…"
							bind:value={game.jam.href}
						/>
						<input
							class={[fieldClass, !game.jam.theme?.trim() && 'border-dashed border-dream-mint']}
							aria-label="Theme"
							placeholder="Theme, if you know it"
							bind:value={game.jam.theme}
						/>
					</fieldset>

					<fieldset class="flex flex-col gap-2">
						<legend class="{labelClass} mb-1">Placing</legend>
						{#if game.rank}
							<div class="flex flex-wrap items-center gap-2">
								<input
									class="{fieldClass} w-20"
									type="number"
									min="1"
									aria-label="Place overall"
									bind:value={game.rank.overall}
								/>
								<span>of</span>
								<input
									class="{fieldClass} w-20"
									type="number"
									min="1"
									aria-label="Entries"
									bind:value={game.rank.of}
								/>
								<button type="button" class={smallButton} onclick={() => game && delete game.rank}>
									✕
								</button>
							</div>
							{#if game.best}
								<div class="flex flex-wrap items-center gap-2">
									<span>Best</span>
									<input
										class="{fieldClass} w-20"
										type="number"
										min="1"
										aria-label="Place in the category"
										bind:value={game.best.rank}
									/>
									<span>in</span>
									<input
										class="{fieldClass} w-32"
										aria-label="Category"
										placeholder="Gameplay"
										bind:value={game.best.category}
									/>
									<button
										type="button"
										class={smallButton}
										onclick={() => game && delete game.best}
									>
										✕
									</button>
								</div>
							{:else}
								<button
									type="button"
									class="{smallButton} self-start"
									onclick={() => game && (game.best = { category: '', rank: 1 })}
								>
									+ Best category
								</button>
							{/if}
						{:else}
							<button
								type="button"
								class="{smallButton} self-start"
								onclick={() => game && (game.rank = { overall: 1, of: 1 })}
							>
								+ Placing, once the results are out
							</button>
						{/if}
					</fieldset>
				</section>
			{:else}
				<p class="leading-relaxed text-dream-cream/80">
					Click a card, contribution or game on the timeline to edit it. The timeline follows along
					as you type; nothing’s written to the files until you save.
				</p>
				{#if hiddenGames.length > 0}
					<section class="flex flex-col gap-1.5">
						<h3 class={labelClass}>Kept off the timeline</h3>
						<ul class="flex flex-col">
							{#each hiddenGames as each (each.name)}
								<li>
									<button
										type="button"
										class="w-full border-b border-dream-teal/50 py-1.5 text-left hover:text-dream-mint"
										onclick={() => editing.select('games', each.name)}
									>
										{each.name}
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			{/if}

			{#if editing.selected}
				<button type="button" class="{smallButton} mt-2 self-start" onclick={remove}>
					Take this off the timeline
				</button>
			{/if}
		</div>

		<footer class="flex flex-col gap-3 border-t-2 border-dream-teal px-5 py-4">
			{#if shownProblems.length > 0}
				<ul
					role="alert"
					class="flex max-h-32 flex-col gap-1 overflow-y-auto border-2 border-dream-cream px-3 py-2 text-[14px]"
				>
					{#each shownProblems as problem (problem)}
						<li>{problem}</li>
					{/each}
				</ul>
			{/if}
			{#if editing.changes.length > 0}
				<ul class="flex max-h-28 flex-col gap-0.5 overflow-y-auto text-[14px]">
					{#each editing.changes as { list, name, change } (`${list}:${name}`)}
						<li>
							<button
								type="button"
								class={['text-left hover:underline', changeClasses[change]]}
								disabled={change === 'Removed'}
								onclick={() => editing.select(list, name)}
							>
								{change}
								{itemNames[list].toLowerCase()}: {name || 'Untitled'}
							</button>
						</li>
					{/each}
				</ul>
			{/if}
			<div class="flex items-center justify-between gap-3">
				<span class="text-[14px] text-dream-cream/70">
					{#if editing.changes.length === 0}
						Saved
					{:else}
						{editing.changes.length} unsaved {editing.changes.length === 1 ? 'change' : 'changes'}
					{/if}
				</span>
				<div class="flex gap-2">
					<button
						type="button"
						class="{smallButton} disabled:opacity-40"
						disabled={editing.changes.length === 0 || editing.saving}
						onclick={() => confirm('Throw away what isn’t saved?') && editing.discard()}
					>
						Discard
					</button>
					<button
						type="button"
						class="min-w-20 bg-dream-mint px-4 py-1 font-semibold text-dream-navy hover:bg-dream-cream disabled:opacity-40"
						disabled={editing.saving || editing.problems.length > 0 || editing.changes.length === 0}
						title="⌘S"
						onclick={() => editing.save()}
					>
						{editing.saving ? 'Saving…' : 'Save'}
					</button>
				</div>
			</div>
		</footer>

		<datalist id="game-covers">
			{#each covers as cover (cover)}
				<option value={cover}></option>
			{/each}
		</datalist>
		<datalist id="timeline-logos">
			{#each logos as logo (logo)}
				<option value={logo}></option>
			{/each}
		</datalist>
	</aside>
{/if}

<style>
	/* Like the debug menu on the home page, out of the way down the bottom left */
	.editor-toggle {
		position: fixed;
		bottom: 12px;
		left: 12px;
		z-index: 1000;
		padding: 6px 10px;
		border: 2px solid var(--color-dream-navy);
		border-radius: 6px;
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		font:
			600 13px/1.4 ui-monospace,
			monospace;
		cursor: pointer;
	}

	.editor-toggle:hover,
	.editor-toggle[aria-pressed='true'] {
		background: var(--color-dream-navy);
		border-color: var(--color-dream-cream);
		color: var(--color-dream-cream);
	}

	/* Room for the panel, so it covers none of the timeline */
	:global(html.timeline-editing) {
		padding-right: 26rem;
	}
</style>
