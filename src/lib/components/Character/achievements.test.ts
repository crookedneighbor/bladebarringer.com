import {
	ACHIEVEMENTS,
	PLAYER,
	hasPlayerAchievement,
	stickersFor,
	STORAGE_KEY,
	newlyEarned,
	parseEarned,
	type Achievement
} from './achievements';
import { AchievementTracker, type Toast } from './achievementTracker.svelte';

const list: Achievement[] = [
	{ id: 'drive-uno', title: 'A', description: '', what: 'control', character: 'Uno', by: 'player' },
	{ id: 'drive-any', title: 'B', description: '', what: 'control', by: 'player' },
	{ id: 'uno-alone', title: 'C', description: '', what: 'control', character: 'Uno', by: 'self' }
];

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

	it('has an achievement for taking control of each character', () => {
		for (const character of ['Uno', 'Pikuniku', 'Cloud']) {
			const earned = newlyEarned({ what: 'control', character, byPlayer: true }, []);
			expect(earned).toHaveLength(1);
		}
		expect(new Set(ACHIEVEMENTS.map((achievement) => achievement.id)).size).toBe(
			ACHIEVEMENTS.length
		);
	});
});

describe('the sticker book', () => {
	it('puts what the player earns on your page, and what characters earn on their own on theirs', () => {
		expect(stickersFor(PLAYER, ['drive-uno'], list)).toEqual({ found: [list[0]], hidden: 1 });
		expect(stickersFor('Uno', [], list)).toEqual({ found: [], hidden: 1 });
		expect(stickersFor('Pikuniku', [], list)).toEqual({ found: [], hidden: 0 });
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

		expect(tracker.earned).toEqual(['control-uno']);
		expect(tracker.toasts.map((toast: Toast) => toast.achievement.id)).toEqual(['control-uno']);
		expect(tracker.toasts[0].character).toBe('Uno');
		expect(JSON.parse(saved[STORAGE_KEY])).toEqual(['control-uno']);
	});

	it('remembers earlier visits, so nothing is announced again', () => {
		const tracker = new AchievementTracker(
			memoryStorage({ [STORAGE_KEY]: JSON.stringify(['control-uno']) })
		);
		tracker.load();

		tracker.record(happening);

		expect(tracker.earned).toEqual(['control-uno']);
		expect(tracker.toasts).toEqual([]);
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
		tracker.record(happening);
		expect(tracker.earned).toEqual(['control-uno']);
	});

	it('still earns achievements without storage', () => {
		const tracker = new AchievementTracker(null);
		tracker.load();

		tracker.record(happening);

		expect(tracker.earned).toEqual(['control-uno']);
	});
});
