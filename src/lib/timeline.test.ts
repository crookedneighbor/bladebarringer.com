import { describe, expect, it } from 'vitest';
import {
	entrySpan,
	formatEntrySpan,
	formatSpan,
	groupByStartYear,
	sortTimeline,
	timeline,
	type Month,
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

describe('groupByStartYear', () => {
	const entry = (name: string, kind: TimelineEntry['kind'], start: Month): TimelineEntry => ({
		kind,
		name,
		roles: [{ title: 'Role', start }]
	});

	it('puts jobs and open source from the same year side by side, newest year first', () => {
		const job = entry('Job', 'work', '2015-03');
		const project = entry('Project', 'open-source', '2015-09');
		const later = entry('Later', 'work', '2019-01');
		expect(groupByStartYear([job, project, later])).toEqual([
			{ year: 2019, work: [later], openSource: [] },
			{ year: 2015, work: [job], openSource: [project] }
		]);
	});

	it('lists the newest first within a year', () => {
		const early = entry('Early', 'work', '2015-01');
		const late = entry('Late', 'work', '2015-11');
		expect(groupByStartYear([early, late])[0].work).toEqual([late, early]);
	});
});
