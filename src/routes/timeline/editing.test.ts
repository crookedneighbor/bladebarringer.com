import { describe, expect, it, vi } from 'vitest';
import type { TimelineData } from '#lib/timeline-check.js';
import { clean, describeChanges } from './editing.svelte.js';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));

const files: TimelineData = {
	timeline: [
		{
			kind: 'work',
			name: 'Splice',
			roles: [{ title: 'Engineer', start: '2021-05' }]
		}
	],
	contributions: [
		{ name: 'Svelte', href: 'https://github.com/', start: '2025-03', summary: 'A fix' }
	],
	games: [
		{
			name: 'Tearful',
			href: 'https://bladebarringer.itch.io/tearful',
			month: '2024-01',
			blurb: 'Run',
			jam: { name: 'Trijam #1', href: 'https://itch.io/jam/' }
		}
	]
};

describe('clean', () => {
	it('leaves out blank optional fields, the way they are saved', () => {
		const draft = structuredClone(files);
		// What blanked inputs leave behind
		Object.assign(draft.timeline[0].roles[0], { end: '' });
		draft.timeline[0].links = [];
		Object.assign(draft.contributions[0], { end: '' });
		draft.games[0].jam.theme = '  ';

		const cleaned = clean(draft);
		expect(cleaned.timeline[0].roles[0].end).toBeUndefined();
		expect(cleaned.timeline[0].links).toBeUndefined();
		expect(cleaned.contributions[0].end).toBeUndefined();
		expect(cleaned.games[0].jam.theme).toBeUndefined();
		expect(JSON.stringify(cleaned)).toBe(JSON.stringify(clean(files)));
	});
});

describe('describeChanges', () => {
	it('finds nothing when nothing changed', () => {
		expect(describeChanges(files, structuredClone(files))).toEqual([]);
	});

	it('finds what was added, changed and removed, by name', () => {
		const after = structuredClone(files);
		after.contributions[0].summary = 'A better fix';
		after.games = [];
		after.timeline.unshift({ kind: 'music', name: 'An album', roles: [] });

		expect(describeChanges(files, after)).toEqual([
			{ list: 'timeline', name: 'An album', change: 'Added' },
			{ list: 'contributions', name: 'Svelte', change: 'Changed' },
			{ list: 'games', name: 'Tearful', change: 'Removed' }
		]);
	});
});
