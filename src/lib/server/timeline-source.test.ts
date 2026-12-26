import { readFileSync } from 'node:fs';
import { games } from '../games.js';
import { contributions, timeline } from '../timeline.js';
import {
	GAMES_FILE,
	TIMELINE_FILE,
	entrySource,
	literal,
	replaceList,
	timelineSources
} from './timeline-source.js';

describe('literal', () => {
	it('writes keys bare, strings as JSON, and leaves out what is undefined', () => {
		expect(literal({ name: 'A "B"', 'odd-key': 1, gone: undefined, list: [] }, '')).toBe(
			'{\n\tname: "A \\"B\\"",\n\t"odd-key": 1,\n\tlist: []\n}'
		);
	});

	it('writes what is inside it on one line, for prettier to wrap', () => {
		expect(literal({ roles: [{ title: 'Job', start: '2020-01' }] }, '')).toBe(
			'{\n\troles: [{ title: "Job", start: "2020-01" }]\n}'
		);
	});
});

describe('entrySource', () => {
	it('leaves out blank fields and a role with no end', () => {
		const source = entrySource({
			kind: 'work',
			name: ' Somewhere ',
			href: '',
			roles: [{ title: 'Job', start: '2020-01', end: '' as never }],
			milestone: false
		});
		expect(source).not.toContain('href');
		expect(source).not.toContain('end');
		expect(source).not.toContain('milestone');
		expect(source).toContain('name: "Somewhere"');
	});
});

describe('replaceList', () => {
	const source = 'before\nexport const list = [\n\t1,\n\t[2, 3]\n];\nafter\n';

	it('replaces only the list', () => {
		expect(replaceList(source, 'export const list = [\n', ['\t4,\n'])).toBe(
			'before\nexport const list = [\n\t4,\n];\nafter\n'
		);
	});

	it('empties it', () => {
		expect(replaceList(source, 'export const list = [\n', [])).toBe(
			'before\nexport const list = [\n];\nafter\n'
		);
	});
});

describe('timelineSources', () => {
	it('writes the lists as they are back into the very same files', () => {
		const sources = timelineSources({ timeline, contributions, games });
		expect(sources[TIMELINE_FILE]).toBe(readFileSync(TIMELINE_FILE, 'utf8'));
		expect(sources[GAMES_FILE]).toBe(readFileSync(GAMES_FILE, 'utf8'));
	});

	it('marks a hidden game, and a missing theme with a TODO', async () => {
		const [game] = games;
		const sources = await timelineSources({
			timeline,
			contributions,
			games: [{ ...game, hidden: true, jam: { name: game.jam.name, href: game.jam.href } }]
		});
		expect(sources[GAMES_FILE]).toContain('hidden: true');
		expect(sources[GAMES_FILE]).toContain("// TODO: add the jam's theme");
	});
});
