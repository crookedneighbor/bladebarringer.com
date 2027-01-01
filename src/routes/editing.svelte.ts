// Editing the home page right on it, on the dev server: its words as they're being edited, and
// saving them back into `src/lib/home.ts`.
//
// Nothing here imports that file (only its types), as saving rewrites it and anything importing
// it hot reloads, which would lose what's being edited.

import { invalidateAll } from '$app/navigation';
import { checkHome, cleanHome } from '#lib/home-check.js';
import type { HomeContent } from '#lib/home.js';

/** What each part of the page is called */
export const partNames = {
	heading: 'Heading',
	intro: 'Intro',
	timelineCaption: 'Under Timeline',
	playlistsCaption: 'Under Playlists',
	digLink: 'Link at the bottom'
};

export type Part = keyof typeof partNames;

/** Remembers, across reloads in the same tab, that the home page was being edited */
const STORAGE_KEY = 'home-editing';

/** The id of a part's (or year's) field in the editor, for opening it from the page */
export function fieldID(part: string) {
	return `home-edit-${part}`;
}

/** The words, with a blank note to fill in for each of these years that doesn't have one */
export function withYears(home: HomeContent, years: string[]): HomeContent {
	const missing = years.filter((year) => !home.years.some((note) => note.year === year));
	return {
		...home,
		years: [
			...home.years.map((note) => ({ ...note })),
			...missing.map((year) => ({ year, title: '' }))
		].sort((a, b) => b.year.localeCompare(a.year))
	};
}

/** The names of what's different between two versions of the words, both cleaned */
export function changedParts(before: HomeContent, after: HomeContent): string[] {
	const parts = (Object.keys(partNames) as Part[])
		.filter((part) => before[part] !== after[part])
		.map((part) => partNames[part]);

	const noteFor = (home: HomeContent, year: string) =>
		JSON.stringify(home.years.find((note) => note.year === year));
	const years = withYears(
		after,
		before.years.map(({ year }) => year)
	).years.map(({ year }) => year);
	return [...parts, ...[...years].filter((year) => noteFor(before, year) !== noteFor(after, year))];
}

class HomeEditing {
	/** Whether the home page is being edited */
	on = $state(false);
	/** The words as they're being edited, saved all at once */
	draft = $state<HomeContent>();
	/** What's in the file, as last loaded or saved */
	saved = $state.raw<HomeContent>();
	/** Renders the Markdown as it's typed. Loaded only for editing. */
	markdown = $state.raw<typeof import('#lib/home-markdown.js')>();
	saving = $state(false);
	/** Why the last save was turned down */
	saveProblems = $state<string[]>([]);

	/** The draft the way it'd be saved, which is also what the page shows */
	cleaned = $derived(this.draft && cleanHome($state.snapshot(this.draft)));
	problems = $derived(this.cleaned ? checkHome(this.cleaned) : []);
	changes = $derived(
		this.saved && this.cleaned ? changedParts(cleanHome(this.saved), this.cleaned) : []
	);

	/** Whether the home page was being edited before this tab reloaded */
	get remembered() {
		return sessionStorage.getItem(STORAGE_KEY) === 'on';
	}

	/** Start editing what's in the file */
	async start(file: HomeContent) {
		this.saved = file;
		this.discard();
		this.on = true;
		sessionStorage.setItem(STORAGE_KEY, 'on');
		if (import.meta.env.DEV) this.markdown ??= await import('#lib/home-markdown.js');
	}

	stop() {
		this.on = false;
		this.draft = undefined;
		sessionStorage.removeItem(STORAGE_KEY);
	}

	/** Back to what's in the file */
	discard() {
		if (!this.saved) return;
		this.draft = structuredClone(this.saved);
		this.saveProblems = [];
	}

	/** A blank note for another year, with or without a playlist. It's on the page once it's filled in. */
	addYear(year: string) {
		if (this.draft) this.draft = withYears(this.draft, [year]);
	}

	/** Take a year off the page. Its playlist, if it has one, is left alone. */
	deleteYear(year: string) {
		if (this.draft) this.draft.years = this.draft.years.filter((note) => note.year !== year);
	}

	/** Writes the draft into the file, through the dev server */
	async save() {
		const sent = this.cleaned;
		if (!sent || this.saving || this.problems.length > 0 || this.changes.length === 0) return;
		this.saving = true;
		try {
			const response = await fetch('/edit', {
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
			// The Markdown the page shows once editing stops is rendered by the server
			await invalidateAll();
		} catch {
			this.saveProblems = ['Couldn’t reach the dev server'];
		} finally {
			this.saving = false;
		}
	}
}

export const editing = new HomeEditing();
