import { describe, expect, it } from 'vitest';
import type { Game } from '#lib/games.js';
import type { Contribution, Month, TimelineEntry } from '#lib/timeline.js';
import {
	buildSlots,
	gamesByMonth,
	gamesByYear,
	laneAt,
	layoutTimeline,
	litLine,
	stickAt
} from './layout.js';
import { CARDS_TOP, HALF_GUTTER, NOW_Y, ROW } from './measurements.js';

const entry = (fields: Partial<TimelineEntry> & { start: Month; end?: Month }): TimelineEntry => {
	const { start, end, ...rest } = fields;
	return { kind: 'open-source', name: 'Project', roles: [{ title: '', start, end }], ...rest };
};
const playlist = (year: string) => ({
	year,
	title: '',
	description: '',
	image: '',
	permalink: `/playlists/${year}`
});
const contribution: Contribution = { name: 'Fix', href: '', start: '2022-06', summary: '' };
const game = (name: string, month: Month, hidden?: boolean): Game => {
	return { name, href: '', month, blurb: '', jam: { name: '', href: '' }, hidden };
};

const job = entry({ kind: 'work', name: 'Job', start: '2021-03' });
const long = entry({ name: 'Long', start: '2020-05', end: '2023-03' });
const ongoing = entry({ name: 'Ongoing', start: '2019-10' });
const short = entry({ name: 'Short', start: '2022-01', end: '2022-04' });
const album = entry({ kind: 'music', name: 'Album', start: '2018-11', milestone: true });

function layOut(
	entries: TimelineEntry[],
	{ columns = true, playlists = ['2024', '2023'], height = 200 } = {}
) {
	const slots = buildSlots({
		entries,
		games: [game('First', '2025-05'), game('Second', '2025-11')],
		contributions: [contribution],
		playlists: playlists.map(playlist)
	});
	return layoutTimeline({
		slots,
		now: '2026-01',
		columns,
		slotHeight: () => height,
		rowHeight: () => ROW
	});
}

describe('buildSlots', () => {
	it('puts everything in one list, newest start first', () => {
		expect(layOut([job, long]).slots.map(({ name }) => name)).toEqual([
			'2025 games',
			'Playlist 2024',
			'Playlist 2023',
			'Fix',
			'Job',
			'Long'
		]);
	});
});

describe('gamesByYear', () => {
	it('has a card for each year, newest first, without the hidden ones', () => {
		const cards = gamesByYear([
			game('B', '2026-05'),
			game('A', '2025-03'),
			game('D', '2026-12'),
			game('C', '2026-07'),
			game('Hidden', '2024-01', true)
		]);
		expect(cards.map(({ name }) => name)).toEqual(['2026 games', '2025 games']);
		expect(cards[0].games.map(({ name }) => name)).toEqual(['D', 'C', 'B']);
		expect(cards[0]).toMatchObject({ start: '2026-05', end: '2026-12' });
	});
});

describe('gamesByMonth', () => {
	it('has every month from the first game to the last, even without any', () => {
		const [year] = gamesByYear([game('A', '2026-08'), game('B', '2026-10'), game('C', '2026-10')]);
		expect(
			gamesByMonth(year).map(({ month, games }) => [month, games.map(({ name }) => name)])
		).toEqual([
			['2026-08', ['A']],
			['2026-09', []],
			['2026-10', ['B', 'C']]
		]);
	});
});

describe('layoutTimeline', () => {
	it('starts below what’s level with Now', () => {
		const { placed } = layOut([long]);
		expect(placed[0].top).toBeGreaterThanOrEqual(CARDS_TOP);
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

	it('moves only what’s older down when something opens', () => {
		const [closed, open] = [ROW, 300].map((height) => layOut([short], { height }));
		expect(open.placed[0]).toMatchObject({
			top: closed.placed[0].top,
			start: closed.placed[0].start
		});
		expect(open.placed.at(-1)!.top).toBeGreaterThan(closed.placed.at(-1)!.top);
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

	it('marks the first and last of a year’s games', () => {
		expect(labels('2025 games')).toEqual(['May 2025', 'Nov 2025']);
		const [first, last] = litLine(layout, '2025 games')!.ends;
		expect(last.y).toBeLessThan(first.y);
	});

	it('marks a playlist’s whole year, clear of the next year’s playlist', () => {
		expect(labels('Playlist 2023')).toEqual(['Dec 2023', 'Jan 2023']);
		const above = layout.placed[layout.slots.findIndex(({ name }) => name === 'Playlist 2024')];
		expect(litLine(layout, 'Playlist 2023')!.ends[0].y).toBeGreaterThanOrEqual(above.bottom);
	});

	it('says when a contribution was', () => {
		expect(labels('Fix')).toEqual(['Jun 2022']);
	});

	it('has nothing when nothing’s been opened', () => {
		expect(litLine(layout, undefined)).toBeUndefined();
	});
});
