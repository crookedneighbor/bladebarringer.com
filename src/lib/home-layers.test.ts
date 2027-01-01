import { expect, it } from 'vitest';
import { homeLayers } from './home-layers.js';

const playlist = (year: string) => ({ year, title: year, image: '', permalink: '' });
const note = (year: string) => ({ year, title: 'Work' });

it('has a layer for each year with a note, with its playlist if there is one, newest first', () => {
	const layers = homeLayers(
		[note('2019'), note('2026'), note('2025')],
		[playlist('2025'), playlist('2024')]
	);
	expect(layers.map(({ year, playlist }) => [year, playlist?.title])).toEqual([
		['2026', undefined],
		['2025', '2025'],
		['2019', undefined]
	]);
});
