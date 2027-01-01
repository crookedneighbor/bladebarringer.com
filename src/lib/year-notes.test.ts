import { describe, expect, it } from 'vitest';
import { publicPlaylists } from './server/playlists.js';
import { timeline } from './timeline.js';
import { yearNotes } from './year-notes.js';

describe('year notes', () => {
	it.each(publicPlaylists)('has one to go with the %s playlist', (year) => {
		expect(yearNotes[year]).toBeDefined();
	});

	it.each(Object.entries(yearNotes))('has a logo from the timeline for %s', (_year, { entry }) => {
		expect(timeline.find(({ name }) => name === entry)?.logo).toBeDefined();
	});
});
