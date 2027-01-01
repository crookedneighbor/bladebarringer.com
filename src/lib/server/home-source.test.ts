import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { checkHome } from '../home-check.js';
import { home } from '../home.js';
import { HOME_FILE, homeSource } from './home-source.js';
import { publicPlaylists } from './playlists.js';

describe('homeSource', () => {
	it('writes the words as they are back into the very same file', () => {
		expect(homeSource(home)).toBe(readFileSync(HOME_FILE, 'utf8'));
	});

	it('changes only the words', () => {
		const source = homeSource({ ...home, heading: 'It’s "me"; }' });
		expect(source).toContain('heading: \'It’s "me"; }\'');
		expect(source.slice(0, source.indexOf('export const home'))).toBe(
			homeSource(home).slice(0, homeSource(home).indexOf('export const home'))
		);
	});
});

describe('the home page’s words', () => {
	it('have nothing wrong with them', () => {
		expect(checkHome(home)).toEqual([]);
	});

	it.each(publicPlaylists)('have a note to go with the %s playlist', (year) => {
		expect(home.years.map((note) => note.year)).toContain(year);
	});

	it.each(home.years)('have a logo that’s there for $year', ({ logo }) => {
		expect(logo === undefined || existsSync(`static${logo}`)).toBe(true);
	});
});
