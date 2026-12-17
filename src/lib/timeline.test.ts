import { describe, expect, it } from 'vitest';
import {
	assignLanes,
	entrySpan,
	formatEntrySpan,
	formatSpan,
	interlock,
	positionOnSpine,
	sortTimeline,
	timeline,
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
		const braintree = timeline.find((entry) => entry.name === 'Braintree') as TimelineEntry;
		expect(entrySpan(braintree)).toEqual({ start: '2015-03', end: '2023-03' });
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

describe('assignLanes', () => {
	it('shares a lane between lines that don’t overlap', () => {
		expect(
			assignLanes([
				{ top: 0, bottom: 100 },
				{ top: 100, bottom: 200 }
			])
		).toEqual([0, 0]);
	});

	it('puts the line reaching further up outside one it overlaps', () => {
		expect(
			assignLanes([
				{ top: 0, bottom: 500 },
				{ top: 200, bottom: 300 }
			])
		).toEqual([1, 0]);
	});
});
