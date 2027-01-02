import type { Month } from './timeline.js';

/** A tiny game made for a game jam */
export type Game = {
	name: string;
	href: string;
	/** When it came out */
	month: Month;
	/** What it's about, in a line of Markdown */
	blurb: string;
	/** Its cover from itch.io, 315 by 250, in `static/game-covers` */
	cover?: string;
	jam: {
		name: string;
		/** What everyone made a game about, when it's known */
		theme?: string;
		/** Its entry in the jam, with its ratings and comments */
		href: string;
	};
	/** How it placed overall, out of how many entries, once the jam's results are out */
	rank?: { overall: number; of: number };
	/** Its best placing in one category, when that beat its overall placing */
	best?: { category: string; rank: number };
	/** Kept off the timeline. Still listed, so the monthly update doesn't add it again. */
	hidden?: boolean;
};

/**
 * Tiny games made for game jams (the timeline has a card for each year's), with how each placed
 * in its jam's ratings (from itch.io). Trijam is the 3 hour game jam; Tiny Game Jam is GameDev Insiders'.
 *
 * Once a month, `.github/workflows/update-games.yml` runs `scripts/update-games.ts`, which adds
 * any new jam games from itch.io to the top of this list and opens a pull request. To keep one
 * off the timeline, give it `hidden: true` rather than deleting it, or it'll be added again.
 */
export const games: Game[] = [
	{
		name: 'You Are the Intrusive Thought',
		href: 'https://bladebarringer.itch.io/you-are-the-intrusive-thought',
		month: '2026-12',
		blurb: 'Play as the intrusive thought. It’s weird.',
		cover: '/game-covers/you-are-the-intrusive-thought.png',
		jam: {
			name: 'Trijam #401',
			href: 'https://itch.io/jam/trijam-401/rate/5526252',
			theme: 'Intrusive Thoughts'
		},
		rank: { overall: 2, of: 10 },
		best: { category: 'Gameplay', rank: 1 }
	},
	{
		name: 'Forensic Sketch Artist',
		href: 'https://bladebarringer.itch.io/forensic-sketch-artist',
		month: '2026-11',
		blurb: 'Sketch the killer from a witness’s description.',
		cover: '/game-covers/forensic-sketch-artist.png',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #399', href: 'https://itch.io/jam/trijam-399/rate/5415259' },
		rank: { overall: 7, of: 17 },
		best: { category: 'Gameplay', rank: 6 }
	},
	{
		name: 'Party Escape',
		href: 'https://bladebarringer.itch.io/party-escape',
		month: '2026-11',
		blurb: 'An introvert’s worst nightmare: caught at a party, desperate to escape.',
		cover: '/game-covers/party-escape.png',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #397', href: 'https://itch.io/jam/trijam-397/rate/5317603' },
		rank: { overall: 6, of: 18 },
		best: { category: 'Audio', rank: 1 }
	},
	{
		name: 'Grandma and the Mission to Mars',
		href: 'https://bladebarringer.itch.io/grandma-and-the-mission-to-mars',
		month: '2026-10',
		blurb: 'Help grandma feed the aliens cookies.',
		cover: '/game-covers/grandma-and-the-mission-to-mars.png',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #394', href: 'https://itch.io/jam/trijam-394/rate/5176535' },
		rank: { overall: 8, of: 17 },
		best: { category: 'Visuals', rank: 4 }
	},
	{
		name: 'But when you close your eye',
		href: 'https://bladebarringer.itch.io/but-when-you-close-your-eye',
		month: '2026-10',
		blurb: 'Navigate a maze as a wall with an eye.',
		cover: '/game-covers/but-when-you-close-your-eye.png',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #393', href: 'https://itch.io/jam/trijam-393/rate/5143118' },
		rank: { overall: 30, of: 51 },
		best: { category: 'Theme', rank: 3 }
	},
	{
		name: 'Tearful',
		href: 'https://bladebarringer.itch.io/tearful',
		month: '2026-09',
		blurb: "Run for your life! The monster's tears will drown you!",
		cover: '/game-covers/tearful.png',
		jam: {
			name: 'Trijam #390',
			href: 'https://itch.io/jam/trijam-390/rate/5034673',
			theme: 'Run for Your Life'
		},
		rank: { overall: 10, of: 24 },
		best: { category: 'Gameplay', rank: 8 }
	},
	{
		name: 'Afrogalypse',
		href: 'https://bladebarringer.itch.io/afrogalypse',
		month: '2026-09',
		blurb: 'It’s the end of the world. You’re a frog and you’re hungry.',
		cover: '/game-covers/afrogalypse.png',
		jam: {
			name: 'Trijam #388',
			href: 'https://itch.io/jam/trijam-388/rate/4973314',
			theme: '3 minutes till the end of the world'
		},
		rank: { overall: 18, of: 45 },
		best: { category: 'Audio', rank: 2 }
	},
	{
		name: 'Big Smile Stokely Bear',
		href: 'https://bladebarringer.itch.io/big-smile-stokely-bear',
		month: '2026-08',
		blurb: 'Feed the bear, before he eats you. He will always eat you.',
		cover: '/game-covers/big-smile-stokely-bear.png',
		// TODO: add the jam's theme
		jam: { name: 'Trijam #385', href: 'https://itch.io/jam/trijam-385/rate/4901742' },
		rank: { overall: 16, of: 34 },
		best: { category: 'Theme', rank: 8 }
	},
	{
		name: 'Moog Moves to the Moon',
		href: 'https://bladebarringer.itch.io/moog-moves-to-the-moon',
		month: '2026-07',
		blurb: 'Help Moog the dust bunny move to the Moon.',
		cover: '/game-covers/moog-moves-to-the-moon.png',
		// TODO: add the jam's theme
		jam: { name: 'Tiny Game Jam', href: 'https://itch.io/jam/tiny-game-jam-7-17/rate/4797661' },
		rank: { overall: 3, of: 12 },
		best: { category: 'Theme', rank: 1 }
	},
	{
		name: 'Doodle Dot',
		href: 'https://bladebarringer.itch.io/doodle-dot',
		month: '2026-05',
		blurb: 'Connect the dots without running into any obstacles.',
		cover: '/game-covers/doodle-dot.png',
		// TODO: add the jam's theme
		jam: { name: 'Tiny Game Jam', href: 'https://itch.io/jam/tiny-game-jam-5-26/rate/4613123' },
		rank: { overall: 10, of: 37 },
		best: { category: 'Theme', rank: 5 }
	}
];
