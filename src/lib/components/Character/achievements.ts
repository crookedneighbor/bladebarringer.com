// Achievements: hidden until earned, then announced with a small toast.
// Kept free of the DOM like the characters' other logic; achievements.svelte.ts
// keeps track of what's been earned in the browser.

/** Something that happened in the playground that an achievement might be for */
export type Happening = {
	/** What happened: the player took control of someone */
	what: 'control';
	/** Who it happened to, by name */
	character: string;
	/** Whether the player did it, or the character did it on their own */
	byPlayer: boolean;
};

export type Achievement = {
	id: string;
	title: string;
	description: string;
	what: Happening['what'];
	/** Only for this character, by name; left out, for anyone */
	character?: string;
	/** Earned by the player, or by a character on their own */
	by: 'player' | 'self';
};

/**
 * Every achievement there is. Add one here, with what earns it, and record
 * the happening where it happens in the playground.
 */
export const ACHIEVEMENTS: Achievement[] = [
	{
		id: 'control-uno',
		title: 'Slow and steady',
		description: 'Took control of Uno',
		what: 'control',
		character: 'Uno',
		by: 'player'
	},
	{
		id: 'control-pikuniku',
		title: 'Spring in your step',
		description: 'Took control of Pikuniku',
		what: 'control',
		character: 'Pikuniku',
		by: 'player'
	},
	{
		id: 'control-cloud',
		title: 'Head in the clouds',
		description: 'Took control of the cloud',
		what: 'control',
		character: 'Cloud',
		by: 'player'
	}
];

/** The achievements a happening earns that haven't been earned already */
export function newlyEarned(
	happening: Happening,
	earned: readonly string[],
	achievements: Achievement[] = ACHIEVEMENTS
): Achievement[] {
	return achievements.filter(
		(achievement) =>
			!earned.includes(achievement.id) &&
			achievement.what === happening.what &&
			(achievement.character === undefined || achievement.character === happening.character) &&
			(achievement.by === 'player') === happening.byPlayer
	);
}

/** Where in the browser's storage the earned achievements are kept */
export const STORAGE_KEY = 'playground-achievements';

/**
 * The earned achievements kept in storage, ignoring anything that isn't one
 * (say, one since removed) and anything that can't be read
 */
export function parseEarned(
	saved: string | null,
	achievements: Achievement[] = ACHIEVEMENTS
): Set<string> {
	const known = new Set(achievements.map((achievement) => achievement.id));
	try {
		const ids: unknown = JSON.parse(saved ?? '[]');
		return new Set(
			Array.isArray(ids)
				? ids.filter((id): id is string => typeof id === 'string' && known.has(id))
				: []
		);
	} catch {
		return new Set();
	}
}

/** Whose page of the achievements book an achievement is on: yours, or the character who earns it on their own */
export const PLAYER = 'You';

export function ownerOf(achievement: Achievement): string {
	return achievement.by === 'player' ? PLAYER : (achievement.character ?? PLAYER);
}

/** One page of the achievements book: what's been found, and how many are still to find */
export function pageFor(
	owner: string,
	earned: readonly string[],
	achievements: Achievement[] = ACHIEVEMENTS
): { found: Achievement[]; hidden: number } {
	const theirs = achievements.filter((achievement) => ownerOf(achievement) === owner);
	const found = theirs.filter((achievement) => earned.includes(achievement.id));
	return { found, hidden: theirs.length - found.length };
}

/** Whether the player has earned anything yet: until then, achievements stay a secret */
export function hasPlayerAchievement(
	earned: readonly string[],
	achievements: Achievement[] = ACHIEVEMENTS
) {
	return achievements.some(
		(achievement) => achievement.by === 'player' && earned.includes(achievement.id)
	);
}
