import {
	addGames,
	decodeEntities,
	findTheme,
	coverFile,
	gameSource,
	listedGames,
	parseCovers,
	parseGamePage,
	parseJamPage,
	parseProfile,
	parseResults,
	shortCategory,
	shortJamName
} from './itch.js';

// Cut down from the real pages, keeping the markup that's read

const trijamResults = `<div class="stats_container"><div class="stat_box"><a href="/jam/trijam-401/entries"><div class="stat_value">10</div><div class="stat_label">Entries</div></a></div></div>
<table class="nice_table ranking_results_table"><thead><tr><td class="crit_name_col">Criteria</td><td class="rank_col">Rank</td><td class="score_col">Score*</td><td class="raw_score">Raw Score</td></tr></thead><tr><td><a href="/jam/trijam-401/results/gameplay">Gameplay</a></td><td>#1</td><td>3.833</td><td>3.833</td></tr><tr><td><a href="/jam/trijam-401/results/how-well-does-the-game-fit-the-themes">How well does the game fit the themes?</a></td><td>#2</td><td>4.333</td><td>4.333</td></tr><tr><td><a href="/jam/trijam-401/results">How do you rate the game overall (you can consider fun, dev time, etc.)?</a></td><td>#2</td><td>4.000</td><td>4.000</td></tr></table>`;

const tinyJamResults = `<div class="stat_value">37</div><div class="stat_label">Entries</div>
<table class="nice_table ranking_results_table"><tr><td><a href="/jam/tiny-game-jam-5-26/results/theme-how-well-did-it-incorporate-the-jam-theme">Theme - How well did it incorporate the jam theme?</a></td><td>#5</td><td>4.133</td><td>4.133</td></tr><tr><td>Overall</td><td>#10</td><td>3.440</td><td>3.440</td></tr><tr><td><a href="/jam/tiny-game-jam-5-26/results/overall-as-a-final-product-what-is-your-overall-rating">Overall - As a final product, what is your overall rating?</a></td><td>#18</td><td>3.000</td><td>3.000</td></tr></table>`;

describe('decodeEntities', () => {
	it('decodes named and numbered entities', () => {
		expect(decodeEntities('It&#039;s &amp; &quot;it&#x27;s&quot;')).toBe('It\'s & "it\'s"');
	});
});

describe('parseProfile', () => {
	it('lists each game once, in order', () => {
		const html = `<a href="https://bladebarringer.itch.io/tearful"><img></a>
			<a href="https://bladebarringer.itch.io/tearful">Tearful</a>
			<a href="https://bladebarringer.itch.io/doodle-dot">Doodle Dot</a>
			<a href="https://itch.io/jam/trijam-390">Trijam</a>`;
		expect(parseProfile(html)).toEqual([
			'https://bladebarringer.itch.io/tearful',
			'https://bladebarringer.itch.io/doodle-dot'
		]);
	});
});

describe('parseCovers and coverFile', () => {
	it('finds each game’s cover, and names its file after the game', () => {
		const html = `<div class="game_thumb"><a href="https://bladebarringer.itch.io/tearful" class="thumb_link game_link" tabindex="-1"><img data-lazy_src="https://img.itch.zone/aW1n==/315x250%23c/aVJ25s.png" class="lazy_loaded" height="250" width="315"/></a></div>`;
		const href = 'https://bladebarringer.itch.io/tearful';
		const cover = parseCovers(html).get(href);
		expect(cover).toBe('https://img.itch.zone/aW1n==/315x250%23c/aVJ25s.png');
		expect(coverFile(href, cover!)).toBe('tearful.png');
	});
});

describe('parseGamePage', () => {
	it('reads its name, its tagline and its jam', () => {
		const html = `<meta name="description" content="It&#039;s the end of the world. You&#039;re a frog and you&#039;re hungry."/>
			<h1 itemprop="name" class="game_title">Afrogalypse</h1>
			<a href="https://itch.io/jam/trijam-388/rate/4973314" class="action_btn">Rate this game</a>
			<a href="https://itch.io/jam/trijam-388/rate/4973314">Trijam #388: The 3 hour game jam</a>`;
		expect(parseGamePage(html)).toEqual({
			name: 'Afrogalypse',
			blurb: "It's the end of the world. You're a frog and you're hungry.",
			jam: {
				name: 'Trijam #388',
				href: 'https://itch.io/jam/trijam-388/rate/4973314',
				slug: 'trijam-388'
			}
		});
	});

	it('has no jam for a game that was never entered in one', () => {
		const html = `<h1 class="game_title">Something</h1><meta name="description" content="A game"/>`;
		expect(parseGamePage(html).jam).toBeUndefined();
	});
});

describe('parseGamePage, without a tagline', () => {
	const html = `<h1 class="game_title">Tearful</h1>
		<div class="left_col column"><div class="formatted_description user_formatted"><p>Made for Trijam #390. Theme:&nbsp;Run for Your Life</p>
		<p>Movement:&nbsp;Left &amp; Right</p></div></div>
		<a href="https://itch.io/jam/trijam-390/rate/5034673">Trijam #390: The 3 hour game jam</a>`;

	it('takes the first sentence of its description, and the theme it gives', () => {
		expect(parseGamePage(html)).toMatchObject({
			blurb: 'Made for Trijam #390.',
			jam: { name: 'Trijam #390', theme: 'Run for Your Life' }
		});
	});
});

describe('findTheme', () => {
	it('finds a quoted theme', () => {
		expect(findTheme(['Made for https://itch.io/jam/trijam-388 - theme "3 minutes left"'])).toBe(
			'3 minutes left'
		);
	});

	it('finds nothing in a description without one', () => {
		expect(findTheme(['Feed the bear, before he eats you'])).toBeUndefined();
	});
});

describe('shortJamName', () => {
	it('drops the tagline and the host', () => {
		expect(shortJamName('Trijam #401: The 3 hour game jam')).toBe('Trijam #401');
		expect(shortJamName('GameDev Insiders - Tiny Game Jam')).toBe('Tiny Game Jam');
	});
});

describe('parseJamPage', () => {
	it('reads when entries were due and when the results came out', () => {
		const html = `{"start_date":"2026-12-04 10:00:00","end_date":"2026-12-07 10:00:00","voting_end_date":"2026-12-09 18:00:00"}`;
		expect(parseJamPage(html)).toEqual({ end: '2026-12-07', votingEnd: '2026-12-09 18:00:00' });
	});
});

describe('shortCategory', () => {
	it('shortens a category to a word or two', () => {
		expect(shortCategory('How well does the game fit the themes?')).toBe('Theme');
		expect(shortCategory('Polish – Did the slice feel like a finished game?')).toBe('Polish');
		expect(shortCategory('Audio')).toBe('Audio');
	});
});

describe('parseResults', () => {
	it("takes the overall rank from the category linking to the jam's results", () => {
		expect(parseResults(trijamResults, 'trijam-401')).toEqual({
			rank: { overall: 2, of: 10 },
			best: { category: 'Gameplay', rank: 1 }
		});
	});

	it('prefers an unlinked Overall across every category, and never counts another overall', () => {
		expect(parseResults(tinyJamResults, 'tiny-game-jam-5-26')).toEqual({
			rank: { overall: 10, of: 37 },
			best: { category: 'Theme', rank: 5 }
		});
	});

	it('leaves out the best category when it did no better than overall', () => {
		const html = trijamResults
			.replace('<td>#1</td>', '<td>#3</td>')
			.replace('<td>#2</td><td>4.333', '<td>#4</td><td>4.333');
		expect(parseResults(html, 'trijam-401')).toEqual({ rank: { overall: 2, of: 10 } });
	});

	it('is empty before the results are out', () => {
		expect(parseResults('<div class="stat_value">10</div>', 'trijam-401')).toEqual({});
	});
});

describe('listedGames, gameSource and addGames', () => {
	const source = `export const games: Game[] = [
	{
		name: 'Tearful',
		href: 'https://bladebarringer.itch.io/tearful',
		hidden: true
	}
];
`;

	it('finds the games already listed, hidden ones too', () => {
		expect(listedGames(source)).toEqual(new Set(['https://bladebarringer.itch.io/tearful']));
	});

	it('adds new games to the top, with TODOs', () => {
		const entry = gameSource({
			name: 'New Game',
			href: 'https://bladebarringer.itch.io/new-game',
			month: '2027-01',
			blurb: 'Something "new"',
			jam: { name: 'Trijam #405', href: 'https://itch.io/jam/trijam-405/rate/1' }
		});
		const updated = addGames(source, [entry]);

		expect(updated.indexOf('New Game')).toBeLessThan(updated.indexOf('Tearful'));
		expect(entry).toContain("// TODO: add the jam's theme");
		expect(entry).toContain("// TODO: add its placing once the jam's results are out");
		expect(entry).toContain('blurb: "Something \\"new\\"",');
		expect(listedGames(updated).size).toBe(2);
	});
});
