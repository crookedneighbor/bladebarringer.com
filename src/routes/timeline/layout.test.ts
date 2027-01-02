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
import {
	BAR,
	BAR_GAP,
	BAR_STICK,
	CARDS_TOP,
	HALF_GUTTER,
	LIT_CLEAR,
	LIT_LANE,
	NOW_Y,
	ROW
} from './measurements.js';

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
	{
		columns = true,
		playlists = ['2024', '2023'],
		height = 200,
		contributions = [contribution]
	} = {}
) {
	const slots = buildSlots({
		entries,
		games: [game('First', '2025-05'), game('Second', '2025-11')],
		contributions,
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

	it('makes a bar of a long contribution too, but not one without an end', () => {
		const plugins: Contribution = { ...contribution, name: 'Plugins', end: '2024-01' };
		const { bars, slots, placed } = layOut([], { contributions: [contribution, plugins] });
		expect([...bars.keys()]).toEqual(['Plugins']);
		const { start, end } = placed[slots.findIndex(({ name }) => name === 'Plugins')];
		expect(end).toBeLessThan(start);
	});

	it('stacks bars going at once, each with a lane of its own', () => {
		const { bars } = layOut([long, ongoing]);
		const [first, second] = [bars.get('Ongoing')!, bars.get('Long')!];
		const sticks = stickAt(bars, 0);
		expect(sticks.get('Long')).toBeGreaterThan(sticks.get('Ongoing')!);
		expect(laneAt(second)).toBeLessThan(laneAt(first));
	});

	it('moves a bar up as the one above it leaves', () => {
		const old = entry({ name: 'Old', start: '2017-01', end: '2021-06' });
		const { bars } = layOut([ongoing, old]);
		const above = bars.get('Ongoing')!;
		const stick = (past: number) => stickAt(bars, above.start + past).get('Old');
		expect(stick(-BAR_STICK)).toBe(BAR_STICK + BAR + BAR_GAP);
		expect(stick(0)).toBe(BAR + BAR_GAP);
		expect(stick(BAR + BAR_GAP)).toBe(BAR_STICK);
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
	const placeOf = (name: string) => layout.placed[layout.slots.findIndex((s) => s.name === name)];

	it('goes along a job’s own line, up to Now for one still going', () => {
		const { start } = placeOf('Job');
		const line = { left: true, start, end: NOW_Y, lane: HALF_GUTTER, toCard: false };
		expect(litLine(layout, 'Job')).toEqual(line);
	});

	it('goes along a long project’s own line', () => {
		const { start, end } = placeOf('Long');
		const lane = laneAt(layout.bars.get('Long')!);
		expect(litLine(layout, 'Long')).toEqual({ left: false, start, end, lane, toCard: false });
	});

	it.each(['Short', '2025 games', 'Playlist 2023'])(
		'gives %s a line from its card up to when it ended',
		(name) => {
			const line = litLine(layout, name)!;
			expect(line).toMatchObject({ start: placeOf(name).start, lane: LIT_LANE, toCard: true });
			expect(line.end).toBeLessThan(line.start);
		}
	);

	it('keeps the end of a playlist’s year out from behind the next year’s label', () => {
		const { end } = litLine(layout, 'Playlist 2023')!;
		const next = layout.years.find(({ month }) => month === '2024-01')!;
		expect(end).toBeGreaterThanOrEqual(next.y + LIT_CLEAR);
	});

	it('runs up to Now for a playlist’s year that’s still going', () => {
		const layout = layOut([], { playlists: ['2026'] });
		expect(litLine(layout, 'Playlist 2026')?.end).toBe(NOW_Y);
	});

	it.each(['Album', 'Fix'])('only marks when %s was, as it’s all in one month', (name) => {
		expect(litLine(layout, name)).toMatchObject({ start: placeOf(name).start, end: undefined });
	});

	it('has nothing when nothing’s been opened', () => {
		expect(litLine(layout, undefined)).toBeUndefined();
	});
});
