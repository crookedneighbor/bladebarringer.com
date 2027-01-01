import { describe, expect, it, vi } from 'vitest';
import { checkHome, cleanHome } from '#lib/home-check.js';
import type { HomeContent } from '#lib/home.js';
import { changedParts, withYears } from './editing.svelte.js';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));

const file: HomeContent = {
	heading: 'Hi',
	intro: 'I make things.',
	timelineCaption: 'Work',
	playlistsCaption: 'Music',
	digLink: 'Dig to',
	years: [{ year: '2024', title: 'A new job', text: 'In January.' }]
};

describe('withYears', () => {
	it('adds a blank note for a year without one, newest first', () => {
		const draft = withYears(file, ['2025', '2024']);
		expect(draft.years.map(({ year, title }) => [year, title])).toEqual([
			['2025', ''],
			['2024', 'A new job']
		]);
	});

	it('adds a year before or after the rest, and leaves one that’s there alone', () => {
		const years = withYears(file, ['2027', '2012', '2024']).years;
		expect(years.map(({ year }) => year)).toEqual(['2027', '2024', '2012']);
		expect(years[1].title).toBe('A new job');
	});

	it('doesn’t count as a change until it’s filled in', () => {
		const draft = withYears(file, ['2025', '2024']);
		expect(changedParts(cleanHome(file), cleanHome(draft))).toEqual([]);
		draft.years[0].title = 'Something';
		expect(changedParts(cleanHome(file), cleanHome(draft))).toEqual(['2025']);
	});
});

describe('changedParts', () => {
	it('names what’s different, and a year that was cleared', () => {
		const after = { ...file, intro: 'I make stuff.', years: [] };
		expect(changedParts(cleanHome(file), cleanHome(after))).toEqual(['Intro', '2024']);
	});
});

describe('checkHome', () => {
	it('turns down a blank intro, and a year with text but no title', () => {
		const draft = { ...file, intro: ' ', years: [{ year: '2024', title: '', text: 'Hm' }] };
		expect(checkHome(cleanHome(draft))).toEqual(['The intro’s blank', '2024 needs a title']);
	});
});
