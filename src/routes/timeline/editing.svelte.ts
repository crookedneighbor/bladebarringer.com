// Editing the timeline right on it, on the dev server: what's being edited, and saving it back
// into `src/lib/timeline.ts` and `src/lib/games.ts`.
//
// Nothing here imports those files (only their types), as saving rewrites them and anything
// importing them hot reloads, which would lose what's being edited.

import { invalidateAll } from '$app/navigation';
import type { Game } from '#lib/games.js';
import type { Contribution, Month, TimelineEntry } from '#lib/timeline.js';
import { checkTimeline, type TimelineData } from '#lib/timeline-check.js';

export type List = keyof TimelineData;
export type Item = TimelineData[List][number];

/** What each list's items are called */
export const itemNames: Record<List, string> = {
	timeline: 'Card',
	contributions: 'Contribution',
	games: 'Game'
};

export type Change = { list: List; name: string; change: 'Added' | 'Changed' | 'Removed' };

/** Remembers, across reloads in the same tab, that the timeline was being edited */
const STORAGE_KEY = 'timeline-editing';

/** Blank optional fields as left out, the way they're saved */
export function clean(value: TimelineData): TimelineData {
	const blank = <T extends string>(text?: T) => (text?.trim() ? text : undefined);
	return {
		timeline: value.timeline.map((entry) => ({
			...entry,
			roles: entry.roles.map((role) => ({
				...role,
				start: blank(role.start),
				end: blank(role.end)
			})),
			dates:
				entry.dates?.start || entry.dates?.end
					? { ...entry.dates, end: blank(entry.dates.end) }
					: undefined,
			links: entry.links?.length ? entry.links : undefined
		})),
		contributions: value.contributions.map((contribution) => ({
			...contribution,
			end: blank(contribution.end)
		})),
		games: value.games.map((game) => ({
			...game,
			cover: blank(game.cover),
			jam: { ...game.jam, theme: blank(game.jam.theme) }
		}))
	};
}

/** What's been added, changed and taken away since `before`, going by name */
export function describeChanges(before: TimelineData, after: TimelineData): Change[] {
	const lists = Object.keys(itemNames) as List[];
	return lists.flatMap((list) => {
		const old: Record<string, string> = Object.fromEntries(
			before[list].map((item) => [item.name, JSON.stringify(item)])
		);
		const now: Item[] = after[list];
		const names = now.map((item) => item.name);
		const changes: Change[] = [];
		for (const item of now) {
			const { name } = item;
			if (!Object.hasOwn(old, name)) changes.push({ list, name, change: 'Added' });
			else if (JSON.stringify(item) !== old[name]) changes.push({ list, name, change: 'Changed' });
		}
		for (const { name } of before[list]) {
			if (!names.includes(name)) changes.push({ list, name, change: 'Removed' });
		}
		return changes;
	});
}

const thisMonth = () => new Date().toISOString().slice(0, 7) as Month;

/** A new item for each list, to fill in */
const blanks: { [L in List]: () => TimelineData[L][number] } = {
	timeline: (): TimelineEntry => ({
		kind: 'open-source',
		name: '',
		roles: [{ title: '', start: thisMonth() }]
	}),
	contributions: (): Contribution => ({ name: '', href: '', start: thisMonth(), summary: '' }),
	games: (): Game => ({
		name: '',
		href: 'https://bladebarringer.itch.io/',
		month: thisMonth(),
		blurb: '',
		jam: { name: '', href: '' }
	})
};

class TimelineEditing {
	/** Whether the timeline's being edited */
	on = $state(false);
	/** Everything as it's being edited, saved all at once */
	draft = $state<TimelineData>();
	/** What's in the files, as last loaded or saved */
	saved = $state.raw<TimelineData>();
	/** The item open for editing, by its place in its list */
	selected = $state<{ list: List; index: number }>();
	/** Renders the Markdown in summaries as they're typed. Loaded only for editing. */
	markdown = $state.raw<typeof import('#lib/markdown.js')>();
	saving = $state(false);
	/** Why the last save was turned down */
	saveProblems = $state<string[]>([]);

	cleaned = $derived(this.draft && clean($state.snapshot(this.draft) as TimelineData));
	problems = $derived(this.cleaned ? checkTimeline(this.cleaned) : []);
	changes = $derived(
		this.saved && this.cleaned ? describeChanges(clean(this.saved), this.cleaned) : []
	);

	#lastGood: TimelineData | undefined;
	/**
	 * What the timeline shows while it's being edited: the draft, as it was the last time it had
	 * nothing wrong with it, so a half-typed date doesn't take the page down
	 */
	shown = $derived.by(() => {
		if (this.cleaned && this.problems.length === 0) this.#lastGood = this.cleaned;
		return this.#lastGood;
	});

	/** The open item */
	item = $derived(this.selected && this.draft?.[this.selected.list][this.selected.index]);

	/** Whether the timeline was being edited before this tab reloaded */
	get remembered() {
		return sessionStorage.getItem(STORAGE_KEY) === 'on';
	}

	/** Start editing what's in the files */
	async start(files: TimelineData) {
		this.saved = structuredClone(files);
		this.draft = structuredClone(files);
		this.#lastGood = undefined;
		this.selected = undefined;
		this.saveProblems = [];
		this.on = true;
		sessionStorage.setItem(STORAGE_KEY, 'on');
		if (import.meta.env.DEV) this.markdown ??= await import('#lib/markdown.js');
	}

	stop() {
		this.on = false;
		this.draft = undefined;
		this.selected = undefined;
		sessionStorage.removeItem(STORAGE_KEY);
	}

	/** Open the item called `name` in `list` */
	select(list: List, name: string) {
		const index = this.draft?.[list].findIndex((item) => item.name === name) ?? -1;
		if (index !== -1) this.selected = { list, index };
	}

	/** A new, blank item at the top of `list`, opened */
	add(list: List) {
		if (!this.draft) return;
		(this.draft[list] as Item[]).unshift(blanks[list]());
		this.selected = { list, index: 0 };
	}

	/** Take the open item off the timeline */
	remove() {
		if (!this.draft || !this.selected) return;
		this.draft[this.selected.list].splice(this.selected.index, 1);
		this.selected = undefined;
	}

	/** Back to what's in the files */
	discard() {
		if (!this.saved) return;
		this.draft = structuredClone(this.saved);
		this.selected = undefined;
		this.saveProblems = [];
	}

	/** Writes the draft into the files, through the dev server */
	async save() {
		const sent = this.cleaned;
		if (!sent || this.problems.length > 0) return;
		this.saving = true;
		try {
			const response = await fetch('/timeline/edit', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(sent)
			});
			const result = await response.json().catch(() => ({}));
			if (!response.ok) {
				this.saveProblems = result.problems ?? [`Couldn’t save (${response.status})`];
				return;
			}
			this.saved = sent;
			this.saveProblems = [];
			// The summaries the page shows once editing stops are rendered by the server
			await invalidateAll();
		} catch {
			this.saveProblems = ['Couldn’t reach the dev server'];
		} finally {
			this.saving = false;
		}
	}
}

export const editing = new TimelineEditing();
