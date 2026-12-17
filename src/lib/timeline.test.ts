import { describe, expect, it } from 'vitest';
import { entrySpan, formatSpan, sortTimeline, timeline, type TimelineEntry } from './timeline.js';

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
