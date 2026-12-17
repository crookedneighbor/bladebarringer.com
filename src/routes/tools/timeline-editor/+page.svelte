<script lang="ts">
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	// From the helpers rather than `timeline.ts`, as saving rewrites that, which would hot reload
	// this page and lose what's open
	import { formatContribution, formatEntrySpan, formatMonth } from '#lib/timeline-helpers.js';
	import type { Game } from '#lib/games.js';
	import type { Contribution, TimelineEntry } from '#lib/timeline.js';
	import { checkTimeline, type TimelineData } from '#lib/timeline-check.js';

	let { data, form } = $props();

	type Tab = 'timeline' | 'contributions' | 'games';
	const tabs: { id: Tab; label: string }[] = [
		{ id: 'timeline', label: 'Cards' },
		{ id: 'contributions', label: 'Contributions' },
		{ id: 'games', label: 'Games' }
	];

	/** Everything as it's being edited, saved all at once */
	let draft = $state<TimelineData>(untrack(() => structuredClone(data.timeline)));
	let tab = $state<Tab>('timeline');
	/** Which item of each list is open */
	let selected = $state<Record<Tab, number>>({ timeline: 0, contributions: 0, games: 0 });

	/** Blank optional fields as left out, the way they're saved */
	function clean(value: TimelineData): TimelineData {
		const blank = (text?: string) => (text?.trim() ? text : undefined);
		return {
			timeline: value.timeline.map((entry) => ({
				...entry,
				roles: entry.roles.map((role) => ({ ...role, end: blank(role.end) as Month })),
				links: entry.links?.length ? entry.links : undefined
			})),
			contributions: value.contributions.map((contribution) => ({
				...contribution,
				end: blank(contribution.end) as Month
			})),
			games: value.games.map((game) => ({
				...game,
				jam: { ...game.jam, theme: blank(game.jam.theme) }
			}))
		};
	}
	type Month = TimelineEntry['roles'][number]['start'];

	let cleaned = $derived(clean(draft));
	let problems = $derived(checkTimeline(cleaned));
	/** What's wrong now, or else what the last save was turned down for */
	let shownProblems = $derived(problems.length > 0 ? problems : (form?.problems ?? []));
	let savedJSON = $state(untrack(() => JSON.stringify(clean(data.timeline))));
	let changed = $derived(JSON.stringify(cleaned) !== savedJSON);

	let saving = $state(false);
	let justSaved = $state(false);
	let preview: HTMLIFrameElement;

	let card = $derived(draft.timeline[selected.timeline]);
	let contribution = $derived(draft.contributions[selected.contributions]);
	let game = $derived(draft.games[selected.games]);

	const thisMonth = new Date().toISOString().slice(0, 7) as Month;

	const blanks: { [T in Tab]: () => TimelineData[T][number] } = {
		timeline: () => ({
			kind: 'open-source',
			name: '',
			roles: [{ title: '', start: thisMonth }]
		}),
		contributions: () => ({ name: '', href: '', start: thisMonth, summary: '' }),
		games: () => ({
			name: '',
			href: 'https://bladebarringer.itch.io/',
			month: thisMonth,
			blurb: '',
			jam: { name: '', href: '' }
		})
	};

	/** A new, blank item at the top of the open list, opened */
	function add() {
		(draft[tab] as unknown[]).unshift(blanks[tab]());
		selected[tab] = 0;
	}

	function remove() {
		const list = draft[tab] as { name: string }[];
		const item = list[selected[tab]];
		if (!item || !confirm(`Take "${item.name || 'this'}" off the timeline?`)) return;
		list.splice(selected[tab], 1);
		selected[tab] = Math.max(0, Math.min(selected[tab], list.length - 1));
	}

	/** What's still to fill in on a game, the same as its TODOs in the file */
	function gameTodos(each: Game) {
		return [!each.jam.theme?.trim() && 'No theme', !each.rank && 'No placing'].filter(Boolean);
	}

	/** An item's dates as the timeline shows them, once they're filled in */
	function itemDate(item: TimelineEntry | Contribution | Game) {
		const one = clean({
			timeline: 'roles' in item ? [item] : [],
			contributions: 'start' in item ? [item] : [],
			games: 'jam' in item ? [item] : []
		});
		try {
			if (one.timeline[0]) return formatEntrySpan(one.timeline[0]);
			if (one.contributions[0]) return formatContribution(one.contributions[0]);
			return formatMonth(one.games[0].month);
		} catch {
			return '';
		}
	}

	function onbeforeunload(event: BeforeUnloadEvent) {
		if (changed) event.preventDefault();
	}

	const fieldClass =
		'w-full border-2 border-dream-teal bg-dream-navy px-3 py-2 text-base text-dream-cream placeholder:text-dream-cream/40 focus:border-dream-mint focus:outline-none';
	const labelClass = 'text-[13px] font-semibold tracking-[0.1em] text-dream-mint uppercase';
	const smallButton =
		'border-2 border-dream-teal px-2.5 py-1 text-[14px] hover:border-dream-mint hover:text-dream-mint';
	const badge = 'border border-dream-teal px-1.5 py-0.5 text-[12px] font-semibold uppercase';
</script>

<svelte:window {onbeforeunload} />

{#snippet field(label: string, hint?: string)}
	<span class={labelClass}>{label}</span>
	{#if hint}<span class="text-[14px] text-dream-cream/70">{hint}</span>{/if}
{/snippet}

<div
	class="grid h-screen grid-cols-[minmax(460px,1fr)_minmax(0,1.1fr)] grid-rows-[minmax(0,1fr)] bg-dream-navy text-dream-cream"
>
	<div class="flex min-h-0 flex-col gap-5 overflow-y-auto px-6 py-6">
		<form
			method="POST"
			action="?/save"
			class="flex flex-col gap-3"
			use:enhance={() => {
				saving = true;
				const sent = JSON.stringify(cleaned);
				return async ({ result, update }) => {
					saving = false;
					if (result.type === 'success') {
						savedJSON = sent;
						justSaved = true;
						setTimeout(() => (justSaved = false), 1500);
						preview.contentWindow?.location.reload();
					}
					await update({ reset: false, invalidateAll: false });
				};
			}}
		>
			<input type="hidden" name="timeline" value={JSON.stringify(cleaned)} />
			<div class="flex items-center justify-between gap-4">
				<h1 class="text-3xl font-medium">Timeline</h1>
				<div class="flex items-center gap-3">
					{#if changed && !saving}
						<span class="text-[14px] text-dream-mint">Unsaved changes</span>
					{/if}
					<button
						class="min-w-24 bg-dream-mint px-4 py-1.5 font-semibold text-dream-navy hover:bg-dream-cream disabled:opacity-50"
						disabled={saving || problems.length > 0 || (!changed && !justSaved)}
					>
						{#if saving}
							Saving…
						{:else if justSaved}
							Saved ✓
						{:else}
							Save
						{/if}
					</button>
				</div>
			</div>
			<p class="text-[14px] text-dream-cream/70">
				Saves into <code>src/lib/timeline.ts</code> and <code>src/lib/games.ts</code>. Only works on
				the dev server.
			</p>
			{#if shownProblems.length > 0}
				<ul
					role="alert"
					class="flex flex-col gap-1 border-2 border-dream-cream px-3 py-2 text-[15px]"
				>
					{#each shownProblems as problem (problem)}
						<li>{problem}</li>
					{/each}
				</ul>
			{/if}
		</form>

		<div role="tablist" class="flex gap-1 border-b-2 border-dream-teal">
			{#each tabs as { id, label } (id)}
				<button
					type="button"
					role="tab"
					aria-selected={tab === id}
					class={[
						'-mb-0.5 border-2 border-b-0 px-3 py-1.5 font-medium',
						tab === id
							? 'border-dream-teal bg-dream-teal/30'
							: 'border-transparent text-dream-cream/70'
					]}
					onclick={() => (tab = id)}
				>
					{label} <span class="text-dream-mint">{draft[id].length}</span>
				</button>
			{/each}
		</div>

		<div class="flex items-center justify-between gap-3">
			<button type="button" class={smallButton} onclick={add}>+ Add</button>
			{#if draft[tab].length > 0}
				<button type="button" class={smallButton} onclick={remove}>Remove the open one</button>
			{/if}
		</div>

		<ol class="flex max-h-64 shrink-0 flex-col overflow-y-auto border-y-2 border-dream-teal">
			{#each draft[tab] as item, i (i)}
				<li class="border-b border-dream-teal/50 last:border-b-0">
					<button
						type="button"
						class={[
							'flex w-full items-center gap-3 px-2 py-1.5 text-left hover:bg-dream-cream/5',
							selected[tab] === i && 'bg-dream-teal/30'
						]}
						onclick={() => (selected[tab] = i)}
					>
						<span class="min-w-0 flex-1 truncate">{item.name || 'Untitled'}</span>
						<span class="flex shrink-0 gap-1.5 text-dream-mint">
							{#if 'kind' in item}
								<span class={badge}>{item.kind}</span>
							{/if}
							{#if 'jam' in item}
								{#each gameTodos(item) as todo (todo)}
									<span class={[badge, 'border-dashed']}>{todo}</span>
								{/each}
								{#if item.hidden}
									<span class="{badge} bg-dream-cream text-dream-navy">Hidden</span>
								{/if}
							{/if}
						</span>
						<span class="w-36 shrink-0 text-right text-[14px] text-dream-cream/70">
							{itemDate(item)}
						</span>
					</button>
				</li>
			{/each}
		</ol>

		{#if tab === 'timeline' && card}
			<section class="flex flex-col gap-4" aria-label="The open card">
				<div class="grid grid-cols-[1fr_10rem] gap-3">
					<label class="flex flex-col gap-1.5">
						{@render field('Name')}
						<input class={fieldClass} bind:value={card.name} />
					</label>
					<label class="flex flex-col gap-1.5">
						{@render field('Kind')}
						<select class={fieldClass} bind:value={card.kind}>
							<option value="work">Work</option>
							<option value="open-source">Open source</option>
							<option value="music">Music</option>
						</select>
					</label>
				</div>
				<label class="flex flex-col gap-1.5">
					{@render field('Link')}
					<input class={fieldClass} type="url" bind:value={card.href} placeholder="https://" />
				</label>
				<div class="grid grid-cols-[1fr_auto] items-end gap-3">
					<label class="flex flex-col gap-1.5">
						{@render field('Logo', 'A file in static/timeline-logos')}
						<input class={fieldClass} list="logos" bind:value={card.logo} />
					</label>
					{#if card.logo}
						<img
							src={card.logo}
							alt=""
							class="size-11 border-2 border-dream-teal bg-dream-cream object-contain"
						/>
					{/if}
				</div>
				<label class="flex flex-col gap-1.5">
					{@render field('Location')}
					<input class={fieldClass} bind:value={card.location} />
				</label>
				<label class="flex flex-col gap-1.5">
					{@render field('Summary', 'Markdown: paragraphs, lists, links, **bold** and *italics*')}
					<textarea class="{fieldClass} min-h-28 leading-relaxed" bind:value={card.summary}
					></textarea>
				</label>
				<label class="flex items-center gap-2">
					<input type="checkbox" class="size-4 accent-dream-mint" bind:checked={card.milestone} />
					<span>A one-off, dated by its start alone, with no end line on the timeline</span>
				</label>

				<fieldset class="flex flex-col gap-2">
					<legend class="{labelClass} mb-1.5">Roles, newest first</legend>
					{#each card.roles as role, r (r)}
						<div class="grid grid-cols-[1fr_9.5rem_9.5rem_auto] items-center gap-2">
							<input
								class={fieldClass}
								aria-label="Title"
								placeholder="Title"
								bind:value={role.title}
							/>
							<input class={fieldClass} type="month" aria-label="Start" bind:value={role.start} />
							<input
								class={fieldClass}
								type="month"
								aria-label="End, blank if still going"
								title="Blank if still going"
								bind:value={role.end}
							/>
							<button
								type="button"
								class={smallButton}
								aria-label="Remove {role.title || 'this role'}"
								onclick={() => card.roles.splice(r, 1)}
							>
								✕
							</button>
						</div>
					{/each}
					<button
						type="button"
						class="{smallButton} self-start"
						onclick={() => card.roles.unshift({ title: '', start: thisMonth })}
					>
						+ Role
					</button>
				</fieldset>

				<fieldset class="flex flex-col gap-2">
					<legend class="{labelClass} mb-1.5">More links</legend>
					{#each card.links ?? [] as link, l (l)}
						<div class="grid grid-cols-[12rem_1fr_auto] items-center gap-2">
							<input
								class={fieldClass}
								aria-label="Label"
								placeholder="Listen on Bandcamp"
								bind:value={link.label}
							/>
							<input
								class={fieldClass}
								type="url"
								aria-label="Address"
								placeholder="https://"
								bind:value={link.href}
							/>
							<button
								type="button"
								class={smallButton}
								aria-label="Remove {link.label || 'this link'}"
								onclick={() => card.links?.splice(l, 1)}
							>
								✕
							</button>
						</div>
					{/each}
					<button
						type="button"
						class="{smallButton} self-start"
						onclick={() => (card.links ??= []).push({ label: '', href: '' })}
					>
						+ Link
					</button>
				</fieldset>
			</section>
		{:else if tab === 'contributions' && contribution}
			<section class="flex flex-col gap-4" aria-label="The open contribution">
				<label class="flex flex-col gap-1.5">
					{@render field('Name')}
					<input class={fieldClass} bind:value={contribution.name} />
				</label>
				<label class="flex flex-col gap-1.5">
					{@render field('Link', 'Its pull request, or its repo')}
					<input
						class={fieldClass}
						type="url"
						bind:value={contribution.href}
						placeholder="https://github.com/"
					/>
				</label>
				<div class="grid grid-cols-2 gap-3">
					<label class="flex flex-col gap-1.5">
						{@render field('Start')}
						<input class={fieldClass} type="month" bind:value={contribution.start} />
					</label>
					<label class="flex flex-col gap-1.5">
						{@render field('End', 'Blank for a one-off, like a single fix')}
						<input class={fieldClass} type="month" bind:value={contribution.end} />
					</label>
				</div>
				<label class="flex flex-col gap-1.5">
					{@render field(
						'Summary',
						'A line, shown when it’s pointed at. Markdown for links, **bold**, *italics* and `code`'
					)}
					<textarea class="{fieldClass} min-h-20 leading-relaxed" bind:value={contribution.summary}
					></textarea>
				</label>
			</section>
		{:else if tab === 'games' && game}
			<section class="flex flex-col gap-4" aria-label="The open game">
				<label class="flex items-center gap-2">
					<input type="checkbox" class="size-4 accent-dream-mint" bind:checked={game.hidden} />
					<span>Hidden: kept off the timeline, and not added again by the monthly update</span>
				</label>
				<div class="grid grid-cols-[1fr_10rem] gap-3">
					<label class="flex flex-col gap-1.5">
						{@render field('Name')}
						<input class={fieldClass} bind:value={game.name} />
					</label>
					<label class="flex flex-col gap-1.5">
						{@render field('Month')}
						<input class={fieldClass} type="month" bind:value={game.month} />
					</label>
				</div>
				<label class="flex flex-col gap-1.5">
					{@render field('itch.io page')}
					<input class={fieldClass} type="url" bind:value={game.href} />
				</label>
				<label class="flex flex-col gap-1.5">
					{@render field(
						'Blurb',
						'A line, shown when it’s pointed at. Markdown for links, **bold**, *italics* and `code`'
					)}
					<input class={fieldClass} bind:value={game.blurb} />
				</label>

				<fieldset class="flex flex-col gap-3">
					<legend class="{labelClass} mb-1.5">Jam</legend>
					<div class="grid grid-cols-[12rem_1fr] gap-3">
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
					</div>
					<input
						class={fieldClass}
						aria-label="Theme"
						placeholder="Theme, if you know it"
						bind:value={game.jam.theme}
					/>
				</fieldset>

				<fieldset class="flex flex-col gap-3">
					<legend class="{labelClass} mb-1.5">Placing</legend>
					{#if game.rank}
						<div class="flex flex-wrap items-center gap-2">
							<input
								class="{fieldClass} w-24"
								type="number"
								min="1"
								aria-label="Place overall"
								bind:value={game.rank.overall}
							/>
							<span>of</span>
							<input
								class="{fieldClass} w-24"
								type="number"
								min="1"
								aria-label="Entries"
								bind:value={game.rank.of}
							/>
							<span>overall</span>
							<button type="button" class={smallButton} onclick={() => game && delete game.rank}>
								Remove
							</button>
						</div>
						{#if game.best}
							<div class="flex flex-wrap items-center gap-2">
								<span>Best:</span>
								<input
									class="{fieldClass} w-24"
									type="number"
									min="1"
									aria-label="Place in the category"
									bind:value={game.best.rank}
								/>
								<span>in</span>
								<input
									class="{fieldClass} w-40"
									aria-label="Category"
									placeholder="Gameplay"
									bind:value={game.best.category}
								/>
								<button type="button" class={smallButton} onclick={() => game && delete game.best}>
									Remove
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
		{/if}

		<datalist id="logos">
			{#each data.logos as logo (logo)}
				<option value={logo}></option>
			{/each}
		</datalist>
	</div>

	<iframe
		bind:this={preview}
		src="/timeline"
		title="Preview of the timeline"
		class="h-full w-full border-l-2 border-dream-teal bg-dream-navy"
	></iframe>
</div>
