import { games } from './games.js';
import { contributions, timeline } from './timeline.js';
import { checkTimeline, type TimelineData } from './timeline-check.js';

const data: TimelineData = { timeline, contributions, games };

describe('checkTimeline', () => {
	it('finds nothing wrong with the timeline as it is', () => {
		expect(checkTimeline(data)).toEqual([]);
	});

	it('wants every name to be unique, as the page keys by them', () => {
		const problems = checkTimeline({
			...data,
			contributions: [...contributions, { ...contributions[0] }]
		});
		expect(problems).toContain(
			`"${contributions[0].name}" is used 2 times; names have to be unique`
		);
	});

	it('wants spans to end after they start', () => {
		const problems = checkTimeline({
			...data,
			contributions: [{ ...contributions[0], start: '2020-05', end: '2019-01' }]
		});
		expect(problems).toContain(`${contributions[0].name}: ends before it starts`);
	});

	it("wants a game's placing to be within its jam's entries", () => {
		const problems = checkTimeline({
			...data,
			games: [{ ...games[0], rank: { overall: 12, of: 10 } }]
		});
		expect(problems).toHaveLength(1);
	});
});
