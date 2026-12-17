import {
	ACHIEVEMENTS,
	PLAYER,
	hasPlayerAchievement,
	isComplete,
	pageFor,
	tally,
	STORAGE_KEY,
	TALLY_KEY,
	parseEarned,
	parseTallies,
	progress,
	type Achievement,
	type Happening
} from './achievements';
import { AchievementTracker, type Toast } from './achievementTracker.svelte';

const song = { artist: '', title: '' };

const list: Achievement[] = [
	{
		id: 'drive-uno',
		title: 'A',
		song,
		description: '',
		what: 'control',
		character: 'Uno',
		by: 'player'
	},
	{ id: 'drive-any', title: 'B', song, description: '', what: 'control', by: 'player' },
	{
		id: 'uno-alone',
		title: 'C',
		song,
		description: '',
		what: 'control',
		character: 'Uno',
		by: 'self'
	},
	{
		id: 'naps',
		title: 'D',
		song,
		description: '',
		what: 'sleep',
		character: 'Uno',
		by: 'self',
		count: 3
	},
	{ id: 'empty-a', title: 'E', song, description: '', what: 'emptyWord', target: 'A', by: 'player' }
];

/** The achievements a happening earns now, from scratch */
function newlyEarned(happening: Happening, earned: string[], achievements = list) {
	return progress(happening, earned, {}, achievements).earned;
}

describe('earning achievements', () => {
	it('earns what matches what happened, who it happened to and who did it', () => {
		const earned = newlyEarned({ what: 'control', character: 'Uno', byPlayer: true }, [], list);

		expect(earned.map((achievement) => achievement.id)).toEqual(['drive-uno', 'drive-any']);
	});

	it('keeps what characters earn on their own apart from what the player earns', () => {
		const earned = newlyEarned({ what: 'control', character: 'Uno', byPlayer: false }, [], list);

		expect(earned.map((achievement) => achievement.id)).toEqual(['uno-alone']);
	});

	it("doesn't earn the same achievement twice", () => {
		const happening = { what: 'control', character: 'Uno', byPlayer: true } as const;

		expect(newlyEarned(happening, ['drive-uno', 'drive-any'], list)).toEqual([]);
	});

	it('has one achievement for taking control of any character', () => {
		for (const character of ['Uno', 'Pikuniku', 'Grum']) {
			const earned = newlyEarned({ what: 'control', character, byPlayer: true }, [], ACHIEVEMENTS);
			expect(earned.map((achievement) => achievement.id)).toEqual(['control']);
		}
		expect(new Set(ACHIEVEMENTS.map((achievement) => achievement.id)).size).toBe(
			ACHIEVEMENTS.length
		);
	});
});

describe('achievements that take more than once', () => {
	const nap = { what: 'sleep', character: 'Uno', byPlayer: false } as const;

	it('counts up until it has happened enough times, then earns it', () => {
		let tallies = {};
		for (const times of [1, 2]) {
			const next = progress(nap, [], tallies, list);
			expect(next.earned).toEqual([]);
			expect(next.tallies).toEqual({ naps: times });
			tallies = next.tallies;
		}

		const last = progress(nap, [], tallies, list);

		expect(last.earned.map((achievement) => achievement.id)).toEqual(['naps']);
		expect(last.tallies).toEqual({});
	});

	it("doesn't count what the player made happen toward what a character does on their own", () => {
		expect(progress({ ...nap, byPlayer: true }, [], {}, list).tallies).toEqual({});
	});

	it('only counts toward the word it is for', () => {
		const emptied = (target: string) =>
			newlyEarned({ what: 'emptyWord', character: 'Uno', byPlayer: true, target }, []);

		expect(emptied('B')).toEqual([]);
		expect(emptied('A').map((achievement) => achievement.id)).toEqual(['empty-a']);
	});

	it('counts what a character does either way, with the player helping or not', () => {
		const nap = (byPlayer: boolean) =>
			newlyEarned({ what: 'longNap', character: 'Uno', byPlayer }, [], ACHIEVEMENTS);

		expect(nap(true).map((achievement) => achievement.id)).toEqual(['uno-long-nap']);
		expect(nap(false).map((achievement) => achievement.id)).toEqual(['uno-long-nap']);
		const soaked = (byPlayer: boolean) =>
			newlyEarned({ what: 'rainAll', character: 'Grum', byPlayer }, [], ACHIEVEMENTS);
		expect(soaked(true).map((achievement) => achievement.id)).toEqual(['grum-rain-all']);
		expect(soaked(false).map((achievement) => achievement.id)).toEqual(['grum-rain-all']);
	});

	it('reads saved tallies, leaving out any that are not for an achievement or not a count', () => {
		expect(parseTallies('{"naps":2,"gone":1,"drive-uno":"x","uno-alone":-1}', list)).toEqual({
			naps: 2
		});
		expect(parseTallies('[1]', list)).toEqual({});
		expect(parseTallies('nope', list)).toEqual({});
		expect(parseTallies(null, list)).toEqual({});
	});

	it('has the counted achievements for each character', () => {
		const byPlayer: Happening['what'][] = [
			'emptyWord',
			'pickUp',
			'putBack',
			'drop',
			'spell',
			'rearrange',
			'upTop',
			'wake',
			'droppedByCloud',
			'eavesdrop',
			'interrupt'
		];
		const counts = (what: Happening['what'], character: string, times: number, target?: string) => {
			let tallies = {};
			let earned: Achievement[] = [];
			for (let time = 0; time < times; time++) {
				const happening = {
					what,
					character,
					byPlayer: byPlayer.includes(what),
					target
				};
				({ earned, tallies } = progress(happening, [], tallies));
			}
			return earned.map((achievement) => achievement.id);
		};

		expect(counts('emptyWord', 'Uno', 1, 'Blade')).toEqual(['empty-blade']);
		expect(counts('pickUp', 'Grum', 1)).toEqual(['pick-up']);
		expect(counts('putBack', 'Uno', 1)).toEqual(['put-back']);
		expect(counts('drop', 'Uno', 1)).toEqual(['drop']);
		expect(counts('rainHalf', 'Grum', 1)).toEqual(['grum-rain-half']);
		expect(counts('rain', 'Grum', 9)).toEqual([]);
		expect(counts('rain', 'Grum', 10)).toEqual(['grum-rain']);
		expect(counts('land', 'Pikuniku', 3)).toEqual(['pikuniku-platforms']);
		expect(counts('land', 'Uno', 3)).toEqual([]);
		expect(counts('sleep', 'Uno', 5)).toEqual(['uno-sleep']);
		expect(counts('chatUpHigh', 'Uno', 1)).toEqual(['uno-chat-up-high']);
		expect(counts('chatUpHigh', 'Pikuniku', 1)).toEqual([]);
		expect(counts('eavesdrop', 'Pikuniku', 1)).toEqual(['pikuniku-eavesdrop']);
		expect(counts('eavesdrop', 'Uno', 1)).toEqual([]);
		expect(counts('interrupt', 'Pikuniku', 1)).toEqual(['pikuniku-interrupt']);
		expect(counts('interrupt', 'Uno', 1)).toEqual([]);
		expect(counts('spell', 'Uno', 1, 'Magic')).toEqual(['spell']);
		expect(counts('rearrange', 'Pikuniku', 1)).toEqual(['rearrange']);
		expect(counts('upTop', 'Uno', 1)).toEqual(['up-top']);
		expect(counts('wake', 'Uno', 1)).toEqual(['wake']);
		expect(counts('droppedByCloud', 'Uno', 1)).toEqual(['dropped-by-cloud']);
		expect(counts('rainOn', 'Grum', 1, 'Uno')).toEqual(['grum-rain-friend']);
		expect(counts('longNap', 'Uno', 1)).toEqual(['uno-long-nap']);
	});

	it('only counts a stack that is tall enough', () => {
		const stack = (size: number) =>
			newlyEarned({ what: 'stack', character: 'Grum', byPlayer: true, size }, [], ACHIEVEMENTS);

		expect(stack(2)).toEqual([]);
		expect(stack(3).map((achievement) => achievement.id)).toEqual(['stack-3']);
		expect(stack(4).map((achievement) => achievement.id)).toEqual(['stack-3']);
	});

	it('only earns the taxi once the cloud has carried two different people', () => {
		const ferry = (size: number) =>
			newlyEarned(
				{ what: 'ferry', character: 'Grum', byPlayer: true, target: 'Uno', size },
				[],
				ACHIEVEMENTS
			).map((achievement) => achievement.id);

		expect(ferry(1)).toEqual([]);
		expect(ferry(2)).toEqual(['grum-ferry']);
	});

	it('takes Pikuniku 10 bonks, with the player helping or not', () => {
		let tallies = {};
		for (let i = 1; i <= 10; i++) {
			const bonk: Happening = { what: 'bonk', character: 'Pikuniku', byPlayer: i % 2 === 0 };
			const result = progress(bonk, [], tallies);
			tallies = result.tallies;
			expect(result.earned.map((achievement) => achievement.id)).toEqual(
				i === 10 ? ['pikuniku-bonk'] : []
			);
		}
	});

	it('counts Pikuniku giving Uno a lift, with the player riding along or not', () => {
		const lift = (character: string, target: string, byPlayer = false) =>
			newlyEarned({ what: 'lift', character, byPlayer, target }, [], ACHIEVEMENTS).map(
				(achievement) => achievement.id
			);

		expect(lift('Pikuniku', 'Uno')).toEqual(['pikuniku-lift']);
		expect(lift('Pikuniku', 'Uno', true)).toEqual(['pikuniku-lift']);
		expect(lift('Uno', 'Pikuniku')).toEqual([]);
	});

	it('counts Pikuniku holding someone up on their own for 30 seconds in all', () => {
		const held = (character: string, size: number, byPlayer = false) =>
			newlyEarned({ what: 'holdTime', character, byPlayer, size }, [], ACHIEVEMENTS).map(
				(achievement) => achievement.id
			);

		expect(held('Pikuniku', 29)).toEqual([]);
		expect(held('Pikuniku', 30)).toEqual(['pikuniku-piggyback']);
		expect(held('Pikuniku', 30, true)).toEqual([]);
		expect(held('Uno', 30)).toEqual([]);
	});

	it("earns Uno's sleepy ones whether or not the player was involved", () => {
		const earned = (what: Happening['what'], byPlayer: boolean) =>
			newlyEarned({ what, character: 'Uno', byPlayer }, [], ACHIEVEMENTS).map(
				(achievement) => achievement.id
			);

		expect(earned('rainedOnAsleep', false)).toEqual(['uno-storm']);
		expect(earned('sleepCarried', true)).toEqual(['uno-sleepwalker']);
	});

	it('earns the astronaut ones: spotting it, watching it fly past 10 times, and spelling it over', () => {
		const earned = (happening: Omit<Happening, 'byPlayer'>) =>
			newlyEarned({ ...happening, byPlayer: true }, [], ACHIEVEMENTS).map(
				(achievement) => achievement.id
			);

		expect(earned({ what: 'spotAstronaut', character: 'Astronaut' })).toEqual([
			'astronaut-spotted'
		]);
		expect(earned({ what: 'flyby', character: 'Astronaut', size: 9 })).toEqual([]);
		expect(earned({ what: 'flyby', character: 'Astronaut', size: 10 })).toEqual([
			'astronaut-flybys'
		]);
		expect(earned({ what: 'spaceWord', character: 'Uno', target: 'star' })).toEqual([
			'astronaut-orbit'
		]);
	});

	it('gives the astronaut a lift only with Grum, whoever was steering', () => {
		const hitch = (character: string, byPlayer: boolean) =>
			newlyEarned({ what: 'hitchhike', character, byPlayer }, [], ACHIEVEMENTS).map(
				(achievement) => achievement.id
			);

		expect(hitch('Grum', false)).toEqual(['grum-hitchhiker']);
		expect(hitch('Grum', true)).toEqual(['grum-hitchhiker']);
		expect(hitch('Uno', true)).toEqual([]);
	});

	it('is complete once everything but the one for finding them all is earned', () => {
		const others = ACHIEVEMENTS.filter((achievement) => achievement.what !== 'complete').map(
			(achievement) => achievement.id
		);

		expect(isComplete(others)).toBe(true);
		expect(isComplete(others.slice(1))).toBe(false);
	});
});

describe('the achievements book', () => {
	it('puts what the player earns on your page, and what characters earn on their own on theirs', () => {
		expect(pageFor(PLAYER, ['drive-uno'], list)).toEqual({
			found: [list[0]],
			hidden: [list[1], list[4]]
		});
		expect(pageFor('Uno', [], list)).toEqual({ found: [], hidden: [list[2], list[3]] });
		expect(pageFor('Pikuniku', [], list)).toEqual({ found: [], hidden: [] });
	});

	it("leaves secret ones out until they're found, then shows them", () => {
		const secret: Achievement = { ...list[4], id: 'secret', secret: true };
		const withSecret = [...list, secret];

		expect(pageFor(PLAYER, [], withSecret).hidden).toEqual(pageFor(PLAYER, [], list).hidden);
		expect(pageFor(PLAYER, ['secret'], withSecret).found).toEqual([secret]);
		expect(tally(['drive-uno', 'secret'], withSecret)).toEqual({ found: 1, total: 5, secrets: 1 });
	});

	it('has secret achievements for emptying Blade, renaming it Uno, a space word, the cloud raining on every letter and Uno rained on asleep', () => {
		const secrets = ACHIEVEMENTS.filter((achievement) => achievement.secret);

		expect(secrets.map((achievement) => achievement.id)).toEqual([
			'empty-blade',
			'blade-to-uno',
			'astronaut-orbit',
			'grum-rain-all',
			'uno-storm'
		]);
	});

	it('only earns the rename for changing Blade to Uno', () => {
		const rename = (target: string) =>
			newlyEarned(
				{ what: 'rename', character: 'Uno', byPlayer: true, target },
				[],
				ACHIEVEMENTS
			).map((achievement) => achievement.id);

		expect(rename('uno')).toEqual(['blade-to-uno']);
		expect(rename('bade')).toEqual([]);
	});

	it("doesn't need the secret ones to have found them all", () => {
		const others = ACHIEVEMENTS.filter(
			(achievement) => achievement.what !== 'complete' && !achievement.secret
		).map((achievement) => achievement.id);

		expect(isComplete(others)).toBe(true);
	});

	it('stays a secret until the player has earned something', () => {
		expect(hasPlayerAchievement([], list)).toBe(false);
		expect(hasPlayerAchievement(['uno-alone'], list)).toBe(false);
		expect(hasPlayerAchievement(['drive-any'], list)).toBe(true);
	});
});

describe('saved achievements', () => {
	it('reads what was saved, leaving out anything that is no longer an achievement', () => {
		expect(parseEarned('["drive-uno","gone","drive-any"]', list)).toEqual(
			new Set(['drive-uno', 'drive-any'])
		);
	});

	it('starts afresh when nothing was saved, or it cannot be read', () => {
		expect(parseEarned(null, list)).toEqual(new Set());
		expect(parseEarned('not json', list)).toEqual(new Set());
		expect(parseEarned('{"drive-uno":true}', list)).toEqual(new Set());
	});
});

/** Storage that keeps things in memory, like the browser's */
function memoryStorage(saved: Record<string, string> = {}): Storage {
	return {
		getItem: (key) => saved[key] ?? null,
		setItem: (key, value) => {
			saved[key] = value;
		},
		removeItem: (key) => {
			delete saved[key];
		},
		clear: () => {},
		key: () => null,
		length: 0
	};
}

describe('AchievementTracker', () => {
	const happening = { what: 'control', character: 'Uno', byPlayer: true } as const;

	it('saves what is earned and queues a toast for it', () => {
		const saved: Record<string, string> = {};
		const tracker = new AchievementTracker(memoryStorage(saved));
		tracker.load();

		tracker.record(happening);

		expect(tracker.earned).toEqual(['control']);
		expect(tracker.toasts.map((toast: Toast) => toast.achievement.id)).toEqual(['control']);
		expect(tracker.toasts[0].character).toBe('Uno');
		expect(JSON.parse(saved[STORAGE_KEY])).toEqual(['control']);
	});

	it('remembers earlier visits, so nothing is announced again', () => {
		const tracker = new AchievementTracker(
			memoryStorage({ [STORAGE_KEY]: JSON.stringify(['control']) })
		);
		tracker.load();

		tracker.record(happening);

		expect(tracker.earned).toEqual(['control']);
		expect(tracker.toasts).toEqual([]);
	});

	it('keeps count between visits', () => {
		const saved: Record<string, string> = {};
		const nap = { what: 'sleep', character: 'Uno', byPlayer: false } as const;
		const first = new AchievementTracker(memoryStorage(saved));
		first.load();
		for (let time = 0; time < 4; time++) {
			first.record(nap);
		}
		expect(JSON.parse(saved[TALLY_KEY])).toEqual({ 'uno-sleep': 4 });

		const second = new AchievementTracker(memoryStorage(saved));
		second.load();
		second.record(nap);

		expect(second.earned).toEqual(['uno-sleep']);
		expect(JSON.parse(saved[TALLY_KEY])).toEqual({});
	});

	it("keeps characters' achievements quiet until the player has earned one, then announces them", () => {
		const tracker = new AchievementTracker(memoryStorage());
		const nap = { what: 'sleep', character: 'Uno', byPlayer: false } as const;
		for (let time = 0; time < 5; time++) {
			tracker.record(nap);
		}
		expect(tracker.earned).toEqual(['uno-sleep']);
		expect(tracker.toasts).toEqual([]);

		tracker.record({ what: 'control', character: 'Pikuniku', byPlayer: true });

		expect(tracker.toasts.map((toast: Toast) => [toast.achievement.id, toast.character])).toEqual([
			['control', 'Pikuniku'],
			['uno-sleep', 'Uno']
		]);
	});

	it("announces characters' achievements straight away once the book has turned up", () => {
		const tracker = new AchievementTracker(
			memoryStorage({ [STORAGE_KEY]: JSON.stringify(['control']) })
		);
		tracker.load();

		tracker.record({ what: 'emptyWord', character: 'Uno', byPlayer: true, target: 'x' });
		for (let time = 0; time < 3; time++) {
			tracker.record({ what: 'land', character: 'Pikuniku', byPlayer: false });
		}

		expect(tracker.toasts.map((toast: Toast) => toast.achievement.id)).toEqual([
			'pikuniku-platforms'
		]);
	});

	it('earns the one for finding them all along with the last of the others', () => {
		const others = ACHIEVEMENTS.filter(
			(achievement) => achievement.what !== 'complete' && achievement.id !== 'drop'
		).map((achievement) => achievement.id);
		const tracker = new AchievementTracker(
			memoryStorage({ [STORAGE_KEY]: JSON.stringify(others) })
		);
		tracker.load();

		tracker.record({ what: 'drop', character: 'Uno', byPlayer: true });

		expect(tracker.toasts.map((toast: Toast) => toast.achievement.id)).toEqual([
			'drop',
			'complete'
		]);
		expect(tracker.earned).toContain('complete');
	});

	it('takes a toast away once it has been shown', () => {
		const tracker = new AchievementTracker(memoryStorage());
		tracker.record(happening);

		tracker.dismiss(tracker.toasts[0].id);

		expect(tracker.toasts).toEqual([]);
	});

	it('forgets everything when cleared, so it can all be earned again', () => {
		const saved: Record<string, string> = {};
		const tracker = new AchievementTracker(memoryStorage(saved));
		tracker.record(happening);

		tracker.clear();

		expect(tracker.earned).toEqual([]);
		expect(tracker.toasts).toEqual([]);
		expect(saved[STORAGE_KEY]).toBeUndefined();
		expect(saved[TALLY_KEY]).toBeUndefined();
		tracker.record(happening);
		expect(tracker.earned).toEqual(['control']);
	});

	it('still earns achievements without storage', () => {
		const tracker = new AchievementTracker(null);
		tracker.load();

		tracker.record(happening);

		expect(tracker.earned).toEqual(['control']);
	});
});
