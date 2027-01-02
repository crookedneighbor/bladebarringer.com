import { describe, expect, it } from 'vitest';
import type { Game } from '#lib/games.js';
import type { Contribution, Month, TimelineEntry } from '#lib/timeline.js';
import { buildSlots, gamesHeight, laneAt, layoutTimeline, litLine, stickAt } from './layout.js';
import { GAMES_TOP, HALF_GUTTER, NOW_Y, PLAYLIST_ROW } from './measurements.js';

const entry = (fields: Partial<TimelineEntry> & { start: Month; end?: Month }): TimelineEntry => {
	const { start, end, ...rest } = fields;
	return { kind: 'open-source', name: 'Project', roles: [{ title: '', start, end }], ...rest };
};
const playlist = (year: string) => ({
	year,
	title: '',
	image: '',
	permalink: `/playlists/${year}`
});
const contribution: Contribution = { name: 'Fix', href: '', start: '2022-06', summary: '' };
const game: Game = {
	name: 'Game',
	href: '',
	month: '2025-11',
	blurb: '',
	jam: { name: '', href: '' }
};

const job = entry({ kind: 'work', name: 'Job', start: '2021-03' });
const long = entry({ name: 'Long', start: '2020-05', end: '2023-03' });
const ongoing = entry({ name: 'Ongoing', start: '2019-10' });
const short = entry({ name: 'Short', start: '2022-01', end: '2022-04' });
const album = entry({ kind: 'music', name: 'Album', start: '2018-11', milestone: true });

function layOut(entries: TimelineEntry[], { columns = true, playlists = ['2024', '2023'] } = {}) {
	const slots = buildSlots({
		entries,
		contributions: [contribution],
		playlists: playlists.map(playlist),
		newest: game.month
	});
	const games = [game];
	return layoutTimeline({ slots, games, now: '2026-01', columns, cardHeight: () => 200 });
}

describe('buildSlots', () => {
	it('puts everything in one list, newest start first', () => {
		expect(layOut([job, long]).slots.map(({ name }) => name)).toEqual([
			'Playlist 2024',
			'Playlist 2023',
			'Fix',
			'Job',
			'Long'
		]);
	});

	it('keeps a playlist below the games, when its year started after the oldest of them', () => {
		const [slot] = layOut([], { playlists: ['2026'] }).slots;
		expect(slot.start).toBe(game.month);
	});
});

describe('layoutTimeline', () => {
	it('starts below the games', () => {
		const { placed } = layOut([long]);
		expect(placed[0].top).toBeGreaterThanOrEqual(gamesHeight([game]));
		expect(gamesHeight([game])).toBeGreaterThan(GAMES_TOP);
	});

	it('makes a bar of each long project, but not a job, short project or one-off', () => {
		const { bars } = layOut([job, long, ongoing, short, album]);
		expect([...bars.keys()]).toEqual(['Ongoing', 'Long']);
	});

	it('stacks bars going at once, each with a lane of its own', () => {
		const { bars } = layOut([long, ongoing]);
		const [first, second] = [bars.get('Ongoing')!, bars.get('Long')!];
		expect(stickAt(second)).toBeGreaterThan(stickAt(first));
		expect(laneAt(second)).toBeLessThan(laneAt(first));
	});

	it('has no bars on a phone, just cards one under another', () => {
		const { bars, placed } = layOut([job, long, ongoing], { columns: false });
		expect(bars.size).toBe(0);
		placed.slice(1).forEach(({ top }, i) => expect(top).toBeGreaterThan(placed[i].bottom));
	});
});

describe('litLine', () => {
	const layout = layOut([job, long, short, album]);
	const labels = (name: string) => litLine(layout, name)?.ends.map(({ label }) => label);

	it('marks when a job started, and leaves the end of one still going to Now', () => {
		expect(labels('Job')).toEqual(['Started Mar 2021', undefined]);
		expect(litLine(layout, 'Job')).toMatchObject({ left: true, ends: [{}, { y: NOW_Y }] });
	});

	it('marks both ends of a long project, as far as its line', () => {
		expect(labels('Long')).toEqual(['Started May 2020', 'Ended Mar 2023']);
		const reach = laneAt(layout.bars.get('Long')!);
		expect(litLine(layout, 'Long')?.ends.map((end) => end.reach)).toEqual([reach, reach]);
	});

	it('runs a line up to where a short project ended, as it has none of its own', () => {
		const [started, ended] = litLine(layout, 'Short')!.ends;
		expect(started.to).toBe(started.y);
		expect(ended.y).toBeLessThan(ended.to);
		expect(ended.reach).toBeGreaterThan(HALF_GUTTER);
	});

	it('only says when a one-off was', () => {
		expect(labels('Album')).toEqual(['Nov 2018']);
	});

	it('marks a playlist’s whole year, clear of the next year’s playlist', () => {
		expect(labels('Playlist 2023')).toEqual(['Dec 2023', 'Jan 2023']);
		const above = layout.placed[layout.slots.findIndex(({ name }) => name === 'Playlist 2024')];
		expect(litLine(layout, 'Playlist 2023')!.ends[0].y).toBeGreaterThanOrEqual(
			above.top + PLAYLIST_ROW
		);
	});

	it('has nothing for a contribution, or when nothing’s pointed at', () => {
		expect(litLine(layout, 'Fix')).toBeUndefined();
		expect(litLine(layout, undefined)).toBeUndefined();
	});
});
