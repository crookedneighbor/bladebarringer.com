// Achievements: hidden until earned, then announced with a small toast.
// Kept free of the DOM like the characters' other logic; achievements.svelte.ts
// keeps track of what's been earned in the browser.

/** Something that happened in the playground that an achievement might be for */
export type Happening = {
	/**
	 * What happened: the player took control of someone, or took every letter
	 * of a word; the cloud rained on a letter; someone jumped onto a platform;
	 * someone fell asleep; someone had a chat all the way through up on the
	 * text; the player listened in on a whole chat, or walked into one; the
	 * player picked someone up; a letter was put back where it came from, or
	 * dropped; the cloud has rained on half the letters, or every one; the
	 * player stacked characters up, spelled a word with letters they moved, or
	 * put a letter in someone else's spot; a character got up to the first
	 * line; the player took control of someone asleep; someone slept a whole
	 * minute; the cloud rained on someone; a tired cloud dropped someone; every
	 * other achievement was earned; someone bonked a letter from below; someone
	 * fell asleep getting a lift; someone was rained on in their sleep; the
	 * cloud carried someone (sized by how many different people it has this
	 * visit); someone held others up on their head, on their own (sized by how
	 * many seconds in all this visit); someone gave someone stuck on the grass a
	 * lift up onto the text; the player moved letters so that Blade,
	 * the name in the heading, says something else; the player clicked the
	 * astronaut; the astronaut flew right past (sized by how many
	 * times this visit); the player spelled a word from outer space in the
	 * heading; the cloud caught the astronaut
	 */
	what:
		| 'control'
		| 'emptyWord'
		| 'rain'
		| 'land'
		| 'sleep'
		| 'chatUpHigh'
		| 'eavesdrop'
		| 'interrupt'
		| 'pickUp'
		| 'putBack'
		| 'drop'
		| 'rainHalf'
		| 'rainAll'
		| 'stack'
		| 'spell'
		| 'rearrange'
		| 'upTop'
		| 'wake'
		| 'longNap'
		| 'rainOn'
		| 'droppedByCloud'
		| 'complete'
		| 'bonk'
		| 'sleepCarried'
		| 'rainedOnAsleep'
		| 'ferry'
		| 'holdTime'
		| 'lift'
		| 'rename'
		| 'spotAstronaut'
		| 'flyby'
		| 'spaceWord'
		| 'hitchhike';
	/** Who it happened to, by name */
	character: string;
	/** Whether the player did it, or the character did it on their own */
	byPlayer: boolean;
	/**
	 * What it happened to, for happenings that need saying: the word that was
	 * emptied or spelled, who they rained on or carried, or
	 * what the name says now, in lowercase
	 */
	target?: string;
	/**
	 * How many it happened with, for happenings that need counting: how tall a
	 * stack, how many different people the cloud has carried, or how many
	 * times the astronaut has flown past
	 */
	size?: number;
};

/** The song an achievement's title comes from */
export type Song = { artist: string; title: string };

export type Achievement = {
	id: string;
	/** A lyric line, credited to its song */
	title: string;
	song: Song;
	description: string;
	what: Happening['what'];
	/** Only for this character, by name; left out, for anyone */
	character?: string;
	/**
	 * Earned by the player, or by a character on their own, or by a character
	 * either way (with the player's help or not), on that character's page
	 */
	by: 'player' | 'self' | 'either';
	/** Only when it happened to this, such as which word; left out, to anything */
	target?: string;
	/** Only when it happened with at least this many, such as how tall a stack */
	size?: number;
	/** How many times it has to happen, across visits; left out, once */
	count?: number;
	/**
	 * Hard or hard to think of, so kept out of the book (and its count)
	 * until it's found
	 */
	secret?: boolean;
};

/**
 * Every achievement there is. Add one here, with what earns it, and record
 * the happening where it happens in the playground.
 */
export const ACHIEVEMENTS: Achievement[] = [
	{
		id: 'control',
		title: 'I promise, I’ll keep this under my control',
		song: { artist: 'Menomena', title: 'Strongest Man in the World' },
		description: 'Took control of a character',
		what: 'control',
		by: 'player'
	},
	{
		id: 'pick-up',
		title: 'Two-headed boy',
		song: { artist: 'Neutral Milk Hotel', title: 'Two-Headed Boy' },
		description: 'Picked up another character',
		what: 'pickUp',
		by: 'player'
	},
	{
		id: 'put-back',
		title: 'Everything in Its Right Place',
		song: { artist: 'Radiohead', title: 'Everything in Its Right Place' },
		description: 'Put a letter back where it came from',
		what: 'putBack',
		by: 'player'
	},
	{
		id: 'drop',
		title: 'Let go, let go, let go, let go',
		song: { artist: 'Son Lux', title: 'Let Go' },
		description: 'Dropped a letter',
		what: 'drop',
		by: 'player'
	},
	{
		id: 'stack-3',
		title: 'Their shoulders are forming a mountain range',
		song: { artist: 'Andrew Bird', title: 'Shoulder Mountain' },
		description: 'Stacked three characters on top of each other',
		what: 'stack',
		size: 3,
		by: 'player'
	},
	{
		id: 'spell',
		title: 'All of them, all of them all lined up',
		song: { artist: 'The Mountain Goats', title: 'Idylls of the King' },
		description: 'Lined up the letters of a word somewhere else',
		what: 'spell',
		by: 'player'
	},
	{
		id: 'rearrange',
		title: 'I can change, I can change',
		song: { artist: 'LCD Soundsystem', title: 'I Can Change' },
		description: 'Put a letter in a different spot',
		what: 'rearrange',
		by: 'player'
	},
	{
		id: 'up-top',
		title: 'Livin’ it up on top',
		song: { artist: 'Anaïs Mitchell', title: 'Livin’ It Up on Top' },
		description: 'Got a character up to the top line',
		what: 'upTop',
		by: 'player'
	},
	{
		id: 'wake',
		title: 'Rise if you’re sleeping, stay awake',
		song: { artist: 'The Mountain Goats', title: 'High Hawk Season' },
		description: 'Took control while a character was sleeping',
		what: 'wake',
		by: 'player'
	},
	{
		id: 'astronaut-flybys',
		title: 'Some mysterious chunk of space debris',
		song: {
			artist: 'The Mountain Goats',
			title: 'Pigs That Ran Straightaway Into the Water, Triumph Of'
		},
		description: 'Watched the astronaut fly past 10 times in one visit',
		what: 'flyby',
		by: 'player',
		size: 10
	},
	{
		id: 'dropped-by-cloud',
		title: 'And I will jettison all dead weight',
		song: { artist: 'The Mountain Goats', title: 'Island Garden Song' },
		description: 'Got dropped when Grum got tired',
		what: 'droppedByCloud',
		by: 'player'
	},
	{
		id: 'complete',
		title: 'Expert in a dying field',
		song: { artist: 'The Beths', title: 'Expert in a Dying Field' },
		description: 'Found every other achievement',
		what: 'complete',
		by: 'player'
	},
	{
		id: 'empty-blade',
		title: 'I am a faceless, nameless acolyte',
		song: { artist: 'The Mountain Goats', title: 'Rat Queen' },
		description: 'Took all the letters from Blade',
		what: 'emptyWord',
		target: 'Blade',
		by: 'player',
		secret: true
	},
	{
		id: 'blade-to-uno',
		title: 'But that’s not my name anymore',
		song: { artist: 'The Mountain Goats', title: 'Going to Cleveland' },
		description: 'Changed Blade to Uno',
		what: 'rename',
		target: 'uno',
		by: 'player',
		secret: true
	},
	{
		id: 'astronaut-spotted',
		title: 'We’re out looking for astronauts',
		song: { artist: 'The National', title: 'Looking for Astronauts' },
		description: 'Interrupted the astronaut as it flew through',
		what: 'spotAstronaut',
		by: 'player'
	},
	{
		id: 'astronaut-orbit',
		title: 'Nothing comes of wishing on stars',
		song: { artist: 'Anaïs Mitchell', title: 'Hades & Persephone' },
		description: 'Spelled a space themed word',
		what: 'spaceWord',
		by: 'player',
		secret: true
	},
	{
		id: 'grum-rain',
		title: 'Rain is coming, rain is coming',
		song: { artist: 'Menomena', title: 'Air Aid' },
		description: 'Rained on 10 letters',
		what: 'rain',
		character: 'Grum',
		by: 'either',
		count: 10
	},
	{
		id: 'grum-rain-half',
		title: 'Everywhere I go I bring the rain',
		song: { artist: 'Caroline Rose', title: 'Everywhere I Go I Bring the Rain' },
		description: 'Rained on half the letters',
		what: 'rainHalf',
		character: 'Grum',
		by: 'either'
	},
	{
		id: 'grum-rain-all',
		title: 'A hard rain’s a-gonna fall',
		song: { artist: 'Bob Dylan', title: 'A Hard Rain’s a-Gonna Fall' },
		description: 'Rained on every letter',
		what: 'rainAll',
		character: 'Grum',
		by: 'either',
		secret: true
	},
	{
		id: 'grum-rain-friend',
		title: 'The rain was light and it felt soft on my face',
		song: { artist: 'The Mountain Goats', title: 'Historiography' },
		description: 'Rained on someone',
		what: 'rainOn',
		character: 'Grum',
		by: 'either'
	},
	{
		id: 'grum-ferry',
		title: 'Carry you all away',
		song: { artist: 'Andrew Bird', title: 'Nomenclature' },
		description: 'Carried at least two characters',
		what: 'ferry',
		character: 'Grum',
		by: 'either',
		size: 2
	},
	{
		id: 'grum-hitchhiker',
		title: 'All roads lead toward the same blocked intersection',
		song: { artist: 'The Mountain Goats', title: 'Sax Rohmer #1' },
		description: 'Gave the astronaut a lift',
		what: 'hitchhike',
		character: 'Grum',
		by: 'either'
	},
	{
		id: 'pikuniku-platforms',
		title: 'Did he jump or did he fall',
		song: { artist: 'Andrew Bird', title: 'Sisyphus' },
		description: 'Jumped onto 3 platforms without your help',
		what: 'land',
		character: 'Pikuniku',
		by: 'self',
		count: 3
	},
	{
		id: 'pikuniku-piggyback',
		title: 'Make me cry and carry on',
		song: { artist: 'Anaïs Mitchell', title: 'Young Man in America' },
		description: 'Carried someone for a total of 30 seconds',
		what: 'holdTime',
		character: 'Pikuniku',
		size: 30,
		by: 'self'
	},
	{
		id: 'pikuniku-lift',
		title: 'I get by with a little help from my friends',
		song: { artist: 'The Beatles', title: 'With a Little Help from My Friends' },
		description: 'Gave Uno a lift up off the grass',
		what: 'lift',
		character: 'Pikuniku',
		target: 'Uno',
		by: 'either'
	},
	{
		id: 'pikuniku-eavesdrop',
		title: 'There’s someone listening in',
		song: { artist: 'Radiohead', title: 'Life in a Glasshouse' },
		description: 'Stood close by for a whole chat without butting in',
		what: 'eavesdrop',
		character: 'Pikuniku',
		by: 'player'
	},
	{
		id: 'pikuniku-interrupt',
		title: 'Shocked to see us interrupting their delight',
		song: { artist: 'Spoon', title: 'Was It You?' },
		description: 'Walked right into the middle of a chat',
		what: 'interrupt',
		character: 'Pikuniku',
		by: 'player'
	},
	{
		id: 'pikuniku-bonk',
		title: 'I squint my eyes, I reach out my arms - I would bump into things',
		song: { artist: 'Breathe Owl Breathe', title: 'House of Gold' },
		description: 'Bonked 10 letters',
		what: 'bonk',
		character: 'Pikuniku',
		by: 'either',
		count: 10
	},
	{
		id: 'uno-sleep',
		title: 'It’s oh so quiet',
		song: { artist: 'Björk', title: 'It’s Oh So Quiet' },
		description: 'Fell asleep 5 times',
		what: 'sleep',
		character: 'Uno',
		by: 'self',
		count: 5
	},
	{
		id: 'uno-long-nap',
		title: 'I hope it stays dark forever',
		song: { artist: 'The Mountain Goats', title: 'No Children' },
		description: 'Slept for a whole minute',
		what: 'longNap',
		character: 'Uno',
		by: 'either'
	},
	{
		id: 'uno-storm',
		title: 'Soaked with surroundings that just make me yawn',
		song: { artist: 'John K. Samson', title: 'Sunday Afternoon' },
		description: 'Got rained on while asleep',
		what: 'rainedOnAsleep',
		character: 'Uno',
		by: 'either',
		secret: true
	},
	{
		id: 'uno-sleepwalker',
		title: 'You’ve been sleepwalking',
		song: { artist: 'Cloud Cult', title: 'Sleepwalker' },
		description: 'Fell asleep while getting a lift',
		what: 'sleepCarried',
		character: 'Uno',
		by: 'either'
	},
	{
		id: 'uno-chat-up-high',
		title: 'It’s heaven up here',
		song: { artist: 'The Mountain Goats', title: 'Going to Spain' },
		description: 'Had a chat up on the text, off the grass',
		what: 'chatUpHigh',
		character: 'Uno',
		by: 'self'
	}
];

/** Whether a happening counts toward an achievement */
function countsToward(achievement: Achievement, happening: Happening) {
	return (
		achievement.what === happening.what &&
		(achievement.character === undefined || achievement.character === happening.character) &&
		(achievement.target === undefined || achievement.target === happening.target) &&
		(achievement.size === undefined || (happening.size ?? 0) >= achievement.size) &&
		(achievement.by === 'either' || (achievement.by === 'player') === happening.byPlayer)
	);
}

/** How many times each achievement still being worked toward has happened, by id */
export type Tallies = Record<string, number>;

/**
 * Count a happening toward the achievements it's for that haven't been
 * earned already: those it's happened enough times for are earned, and the
 * rest keep their new tally
 */
export function progress(
	happening: Happening,
	earned: readonly string[],
	tallies: Tallies,
	achievements: Achievement[] = ACHIEVEMENTS
): { earned: Achievement[]; tallies: Tallies } {
	const fresh: Achievement[] = [];
	const next = { ...tallies };
	for (const achievement of achievements) {
		if (earned.includes(achievement.id) || !countsToward(achievement, happening)) {
			continue;
		}
		const times = (next[achievement.id] ?? 0) + 1;
		if (times >= (achievement.count ?? 1)) {
			fresh.push(achievement);
			delete next[achievement.id];
		} else {
			next[achievement.id] = times;
		}
	}
	return { earned: fresh, tallies: next };
}

/**
 * Whether every achievement but the one for finding all the others has been
 * earned, so that one's earned too. Secret ones are extra, so not needed.
 */
export function isComplete(earned: readonly string[], achievements: Achievement[] = ACHIEVEMENTS) {
	return achievements.every(
		(achievement) =>
			achievement.what === 'complete' || achievement.secret || earned.includes(achievement.id)
	);
}

/**
 * How many achievements have been found out of how many there are to find,
 * leaving out secret ones, and how many secret ones have been found besides
 */
export function tally(earned: readonly string[], achievements: Achievement[] = ACHIEVEMENTS) {
	const found = achievements.filter((achievement) => earned.includes(achievement.id));
	return {
		found: found.filter((achievement) => !achievement.secret).length,
		total: achievements.filter((achievement) => !achievement.secret).length,
		secrets: found.filter((achievement) => achievement.secret).length
	};
}

/** Where in the browser's storage the earned achievements are kept */
export const STORAGE_KEY = 'playground-achievements';
/** And where the tallies toward the ones that take more than once are kept */
export const TALLY_KEY = 'playground-achievement-tallies';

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

/**
 * The saved tallies, ignoring any that aren't for a known achievement or
 * aren't a count, and anything that can't be read
 */
export function parseTallies(
	saved: string | null,
	achievements: Achievement[] = ACHIEVEMENTS
): Tallies {
	const known = new Set(achievements.map((achievement) => achievement.id));
	try {
		const tallies: unknown = JSON.parse(saved ?? '{}');
		if (!tallies || typeof tallies !== 'object' || Array.isArray(tallies)) {
			return {};
		}
		return Object.fromEntries(
			Object.entries(tallies).filter(
				([id, times]) => known.has(id) && Number.isInteger(times) && times > 0
			)
		);
	} catch {
		return {};
	}
}

/** Whose page of the achievements book an achievement is on: yours, or the character who earns it on their own */
export const PLAYER = 'You';

export function ownerOf(achievement: Achievement): string {
	return achievement.by === 'player' ? PLAYER : (achievement.character ?? PLAYER);
}

/**
 * One page of the achievements book: what's been found, and what's still to
 * find (shown by its lyric, as a hint). Secret ones stay out until they're found.
 */
export function pageFor(
	owner: string,
	earned: readonly string[],
	achievements: Achievement[] = ACHIEVEMENTS
): { found: Achievement[]; hidden: Achievement[] } {
	const theirs = achievements.filter((achievement) => ownerOf(achievement) === owner);
	const found = theirs.filter((achievement) => earned.includes(achievement.id));
	const hidden = theirs.filter(
		(achievement) => !achievement.secret && !earned.includes(achievement.id)
	);
	return { found, hidden };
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
