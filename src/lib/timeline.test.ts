import { describe, expect, it } from 'vitest';
import {
	entrySpan,
	formatEntrySpan,
	formatPlacing,
	formatSpan,
	hasLanded,
	januaries,
	layoutSpans,
	ordinal,
	positionOnSpine,
	sortTimeline,
	stackRows,
	timeline,
	type SpineItem,
	type TimelineEntry
} from './timeline.js';

describe('formatPlacing', () => {
	const jam = { name: 'Trijam #401', href: '' };

	it('says how it placed in its best category and overall', () => {
		const game = { jam, rank: { overall: 22, of: 51 }, best: { category: 'Theme', rank: 3 } };
		expect(formatPlacing(game)).toBe('3rd in Theme, 22nd of 51 overall');
	});

	it('says just the jam until its results are out', () => {
		expect(formatPlacing({ jam })).toBe('Trijam #401');
	});

	it('uses th for the teens', () => {
		expect([1, 11, 12, 13, 21].map(ordinal)).toEqual(['1st', '11th', '12th', '13th', '21st']);
	});
});

describe('formatSpan', () => {
	it('formats a finished span', () => {
		expect(formatSpan({ start: '2015-03', end: '2018-04' })).toBe('Mar 2015 – Apr 2018');
	});

	it('says Present for one still going', () => {
		expect(formatSpan({ start: '2024-01' })).toBe('Jan 2024 – Present');
	});
});

describe('entrySpan', () => {
	it('runs from the oldest role to the newest', () => {
		const braintree = timeline.find((entry) => entry.name === 'Braintree/PayPal') as TimelineEntry;
		expect(entrySpan(braintree)).toEqual({ start: '2015-03', end: '2023-03' });
	});
});

describe('entrySpan, across roles out of order', () => {
	const entry: TimelineEntry = {
		kind: 'open-source',
		name: 'Plugins',
		roles: [
			{ title: 'One', start: '2016-08', end: '2022-08' },
			{ title: 'Two', start: '2016-04', end: '2023-01' }
		]
	};

	it('runs from the earliest start to the latest end', () => {
		expect(entrySpan(entry)).toEqual({ start: '2016-04', end: '2023-01' });
	});

	it('is still going while any role is', () => {
		const going: TimelineEntry = {
			...entry,
			roles: [...entry.roles, { title: 'Three', start: '2017-01' }]
		};
		expect(entrySpan(going)).toEqual({ start: '2016-04', end: undefined });
	});
});

describe('sortTimeline', () => {
	it('puts the newest start first', () => {
		const starts = sortTimeline(timeline).map((entry) => entrySpan(entry).start);
		expect(starts).toEqual([...starts].sort().reverse());
	});
});

describe('formatEntrySpan', () => {
	it('gives a milestone its month alone', () => {
		const release: TimelineEntry = {
			kind: 'open-source',
			name: 'Package',
			milestone: true,
			roles: [{ title: 'Author', start: '2018-03' }]
		};
		expect(formatEntrySpan(release)).toBe('Mar 2018');
	});
});

describe('positionOnSpine', () => {
	const markers = [
		{ month: 120, y: 0 },
		{ month: 100, y: 200 },
		{ month: 50, y: 300 }
	];

	it('puts a month on a marker at that marker', () => {
		expect(positionOnSpine(markers, 100)).toBe(200);
	});

	it('puts a month between markers as far between them as its date', () => {
		expect(positionOnSpine(markers, 110)).toBe(100);
		expect(positionOnSpine(markers, 60)).toBe(280);
	});

	it('keeps to the ends', () => {
		expect(positionOnSpine(markers, 130)).toBe(0);
		expect(positionOnSpine(markers, 10)).toBe(300);
	});
});

describe('januaries', () => {
	it('lists the start of each year, back to the one the oldest month is in', () => {
		expect(januaries('2019-10', '2017-03')).toEqual(['2019-01', '2018-01', '2017-01']);
	});

	it('leaves out one that’s only just starting', () => {
		expect(januaries('2019-01', '2018-01')).toEqual(['2018-01']);
	});
});

describe('layoutSpans', () => {
	const now = { month: '2026-01', y: 20 } as const;
	const options = {
		now,
		start: 60,
		gaps: [10, 10] as [number, number],
		perMonth: 5,
		bar: 30,
		clear: 30
	};
	const item = (fields: Partial<SpineItem>): SpineItem => ({
		kind: 'track',
		side: 0,
		start: '2020-01',
		height: 100,
		middle: 0,
		...fields
	});

	it('runs a job from its end to its start, as far apart as the months between', () => {
		const { placed, years } = layoutSpans([item({ start: '2020-07' })], options);
		// Still going, so level with Now
		expect(placed[0]).toMatchObject({ top: 20, end: 20, start: 20 + 66 * 5 });
		expect(placed[0].bottom).toBe(placed[0].start);
		// Each year's on its own, whenever the job started
		expect(years.slice(0, 2)).toEqual([
			{ month: '2025-01', y: 80 },
			{ month: '2024-01', y: 140 }
		]);
		expect(years.at(-1)).toEqual({ month: '2020-01', y: placed[0].start + 30 });
	});

	it('makes a short job’s months longer, so its card fits', () => {
		const { placed } = layoutSpans([item({ start: '2025-10' })], options);
		expect(placed[0].start).toBe(120);
	});

	it('follows one job with the last, when that’s the same month, without overlapping', () => {
		const { placed } = layoutSpans(
			[item({ start: '2023-03' }), item({ start: '2015-03', end: '2023-03' })],
			options
		);
		expect(placed[1].top).toBe(placed[0].bottom + 10);
	});

	it('puts what happened in the same month level, on either side', () => {
		const { placed, years } = layoutSpans(
			[
				item({ start: '2024-01' }),
				item({ kind: 'point', side: 1, start: '2024-02', middle: 20 }),
				item({ kind: 'point', side: 1, start: '2024-01', middle: 20 })
			],
			options
		);
		expect(placed[2].top).toBe(placed[1].bottom + 10);
		expect(placed[0].start).toBe(placed[2].start);
		expect(years.at(-1)).toEqual({ month: '2024-01', y: placed[0].start });
	});

	it('gives a bar a place at its end, and its card one at its start', () => {
		const { placed } = layoutSpans(
			[
				item({ kind: 'bar', side: 1, start: '2020-01', end: '2024-01' }),
				item({ kind: 'point', side: 1, start: '2022-01' })
			],
			options
		);
		expect(placed[0].end! + 15).toBeLessThanOrEqual(placed[1].top - 10);
		expect(placed[0].top).toBeGreaterThanOrEqual(placed[1].bottom + 10);
	});

	it('keeps a year that’s just started clear of Now', () => {
		const { years } = layoutSpans([item({ start: '2025-10' })], {
			...options,
			now: { month: '2026-02', y: 20 }
		});
		expect(years[0]).toEqual({ month: '2026-01', y: 50 });
	});

	it('puts anything dated after Now at Now', () => {
		const { placed } = layoutSpans([item({ kind: 'point', start: '2026-05' })], options);
		expect(placed[0].start).toBe(20);
	});
});

describe('stackRows', () => {
	it('stacks ones going at once, and uses a row again once it’s free', () => {
		expect(
			stackRows([
				{ top: 0, bottom: 500 },
				{ top: 100, bottom: 300 },
				{ top: 300, bottom: 400 },
				{ top: 600, bottom: 700 }
			])
		).toEqual([0, 1, 1, 0]);
	});
});

describe('hasLanded', () => {
	const bar = { start: 1000, stick: 12 };

	it('lands once it’s near where it started', () => {
		expect(hasLanded(bar, { scrolled: 837, last: 2000, near: 150 })).toBe(false);
		expect(hasLanded(bar, { scrolled: 838, last: 2000, near: 150 })).toBe(true);
	});

	it('lands near the end of a page that ends before it gets there', () => {
		expect(hasLanded(bar, { scrolled: 349, last: 500, near: 150 })).toBe(false);
		expect(hasLanded(bar, { scrolled: 350, last: 500, near: 150 })).toBe(true);
	});

	it('has already landed when there’s nowhere to scroll', () => {
		expect(hasLanded(bar, { scrolled: -300, last: -300, near: 150 })).toBe(true);
	});
});
