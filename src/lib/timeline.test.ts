import { describe, expect, it } from 'vitest';
import {
	entrySpan,
	formatEntrySpan,
	formatSpan,
	interlock,
	positionOnSpine,
	sortTimeline,
	spreadYears,
	timeline,
	yearsBetween,
	type TimelineEntry
} from './timeline.js';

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

describe('interlock', () => {
	const options = { start: 0, gap: 20, step: 50 };

	it('stacks cards on the same side one under another', () => {
		const cards = [
			{ side: 0, height: 100 },
			{ side: 0, height: 100 }
		];
		expect(interlock(cards, options)).toEqual([0, 120]);
	});

	it('tucks a card on the other side in beside the one before it', () => {
		const cards = [
			{ side: 0, height: 300 },
			{ side: 1, height: 100 }
		];
		expect(interlock(cards, options)).toEqual([0, 50]);
	});

	it('keeps each card below the one before it, so they read in order', () => {
		const cards = [
			{ side: 1, height: 100 },
			{ side: 0, height: 100 },
			{ side: 1, height: 100 },
			{ side: 0, height: 100 }
		];
		expect(interlock(cards, options)).toEqual([0, 50, 120, 170]);
	});

	it('leaves room above a card that asks for it, after the one before it or the start', () => {
		const cards = [
			{ side: 0, height: 100, room: 10 },
			{ side: 1, height: 100, room: 30 }
		];
		expect(interlock(cards, options)).toEqual([10, 90]);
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

describe('yearsBetween', () => {
	it('lists the years starting between two months, newest first', () => {
		expect(yearsBetween('2019-10', '2015-03')).toEqual(['2019', '2018', '2017', '2016']);
	});

	it("leaves out the years it's told to, and a year starting on either month", () => {
		expect(yearsBetween('2019-01', '2015-01', new Set(['2017']))).toEqual(['2018', '2016']);
	});
});

describe('spreadYears', () => {
	it('spreads the years between each pair of points evenly', () => {
		const points = [
			{ month: '2020-06', y: 0 },
			{ month: '2017-06', y: 90 },
			{ month: '2016-06', y: 150 }
		] as const;
		expect(spreadYears([...points], new Set(['2019']))).toEqual([
			{ year: '2020', month: '2020-01', y: 30 },
			{ year: '2018', month: '2018-01', y: 60 },
			{ year: '2017', month: '2017-01', y: 120 }
		]);
	});
});
