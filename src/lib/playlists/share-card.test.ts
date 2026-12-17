import { describe, expect, it } from 'vitest';
import {
	CARD,
	CARD_VERSION,
	cardKey,
	gridFor,
	layoutCard,
	layoutPlaylistCard,
	playlistCardFor,
	playlistCardKey,
	shareCardFor,
	sharedLines,
	wrapText,
	type Measure,
	type PlaylistCard,
	type ShareCard
} from './share-card';

/** Every character half as wide as the text is tall, a little wider when bold */
const measure: Measure = (text, size, weight) => text.length * size * (weight >= 600 ? 0.55 : 0.5);

const card = (changes: Partial<ShareCard> = {}): ShareCard => ({
	version: CARD_VERSION,
	number: 7,
	name: 'Albatross',
	artist: 'English Teacher',
	img: '/playlist-art/2024/albatross.jpg',
	playlist: '2024',
	lines: [
		{ words: 'My cross flew out the window with me' },
		{ words: 'When I decided to be' },
		{ spacer: true },
		{ words: 'I gave my mum a heart attack' }
	],
	...changes
});

const textsOf = (changes: Partial<ShareCard> = {}) => layoutCard(card(changes), measure).texts;

describe('the lines on a share image', () => {
	it('are the picked ones, with the verse breaks between them', () => {
		expect(
			sharedLines([
				{ words: 'one', share: true },
				{ words: 'two' },
				{ spacer: true },
				{ spacer: true },
				{ words: 'three', share: true },
				{ words: 'four', share: true },
				{ spacer: true }
			])
		).toEqual([{ words: 'one' }, { spacer: true }, { words: 'three' }, { words: 'four' }]);
	});

	it('leave out a break before the first picked line', () => {
		expect(
			sharedLines([{ words: 'one' }, { spacer: true }, { words: 'two', share: true }])
		).toEqual([{ words: 'two' }]);
	});

	it('come from the song, with its number, name, artist and cover', () => {
		const shared = shareCardFor(
			{
				number: 3,
				name: 'Song',
				artist: 'Band',
				img: '/art.jpg',
				lines: [{ words: 'yes', share: true }, { words: 'no' }]
			},
			'2025'
		);
		expect(shared).toEqual({
			version: CARD_VERSION,
			number: 3,
			name: 'Song',
			artist: 'Band',
			img: '/art.jpg',
			playlist: '2025',
			lines: [{ words: 'yes' }]
		});
	});
});

describe("a share image's key", () => {
	it('is the same for the same picture, and changes with anything on it', () => {
		expect(cardKey(card())).toBe(cardKey(card()));
		expect(cardKey(card({ name: 'Other' }))).not.toBe(cardKey(card()));
		expect(cardKey(card({ lines: [] }))).not.toBe(cardKey(card()));
		expect(cardKey(card({ version: CARD_VERSION + 1 }))).not.toBe(cardKey(card()));
	});
});

describe('wrapping text', () => {
	const byLetter = (text: string) => text.length;

	it('breaks between words to fit', () => {
		expect(wrapText('one two three four', 9, byLetter)).toEqual(['one two', 'three', 'four']);
	});

	it('gives a word too long for a line one of its own', () => {
		expect(wrapText('a supercalifragilistic b', 10, byLetter)).toEqual([
			'a',
			'supercalifragilistic',
			'b'
		]);
	});
});

describe('laying out a share image', () => {
	it('puts the number, name and artist at the top and the address at the bottom', () => {
		const texts = textsOf();
		expect(texts.map((text) => text.text)).toEqual(
			expect.arrayContaining([
				'7.',
				'Albatross',
				'by English Teacher',
				'bladebarringer.com/playlists/2024'
			])
		);
		const name = texts.find((text) => text.text === 'Albatross')!;
		const address = texts.find((text) => text.text.startsWith('bladebarringer.com'))!;
		expect(name.y).toBeLessThan(100);
		expect(address.y + address.size).toBeGreaterThan(CARD.height - 100);
	});

	it('keeps all the text clear of the cover, and inside the picture', () => {
		const long = card({
			name: 'A Very Long Song Title That Goes On and On and On Forever',
			artist: 'An Artist With an Extremely Long Name Indeed, and Friends',
			lines: Array.from({ length: 30 }, (_, index) => ({
				words: `A long line of the song, number ${index}`
			}))
		});
		const layout = layoutCard(long, measure);
		for (const text of layout.texts) {
			const right = text.x + measure(text.text, text.size, text.weight);
			expect(right).toBeLessThanOrEqual(layout.pictures[0].x);
			expect(text.y).toBeGreaterThanOrEqual(0);
			expect(text.y + text.size).toBeLessThanOrEqual(CARD.height);
		}
	});

	it('shrinks a long name, and keeps it to two lines', () => {
		const short = textsOf().find((text) => text.text === 'Albatross')!;
		const long = textsOf({
			name: 'A Very Long Song Title That Goes On and On and On Forever and Ever'
		});
		const nameRows = long.filter(
			(text) => text.y < 200 && text.weight === 600 && text.text !== '7.'
		);
		expect(nameRows.length).toBe(2);
		expect(nameRows[0].size).toBeLessThan(short.size);
		expect(nameRows[1].text.endsWith('…')).toBe(true);
	});

	it('shows the lines as big as they fit, smaller when there are more', () => {
		const lyricSize = (lines: ShareCard['lines']) =>
			textsOf({ lines }).find((text) => text.text.startsWith('line'))!.size;
		const few = lyricSize([{ words: 'line one' }, { words: 'line two' }]);
		const many = lyricSize(Array.from({ length: 12 }, (_, index) => ({ words: `line ${index}` })));
		expect(many).toBeLessThan(few);
	});

	it('leaves a gap for a verse break', () => {
		const texts = textsOf({
			lines: [
				{ words: 'line one' },
				{ words: 'line two' },
				{ spacer: true },
				{ words: 'line three' }
			]
		});
		const [first, second, third] = ['line one', 'line two', 'line three'].map((words) =>
			texts.find((text) => text.text === words)!
		);
		expect(third.y - second.y).toBeGreaterThan(second.y - first.y);
	});

	it('cuts the lines short, with an ellipsis, when even the smallest size has too many', () => {
		const lines = Array.from({ length: 40 }, (_, index) => ({ words: `line ${index}` }));
		const shown = textsOf({ lines }).filter((text) => text.text.startsWith('line'));
		expect(shown.length).toBeLessThan(40);
		expect(shown.at(-1)!.text.endsWith('…')).toBe(true);
	});

	it('with no lines picked, shows the rest without them', () => {
		const texts = textsOf({ lines: [] });
		expect(texts.map((text) => text.text)).toEqual([
			'7.',
			'Albatross',
			'by English Teacher',
			'bladebarringer.com/playlists/2024'
		]);
	});
});

const playlistCard = (changes: Partial<PlaylistCard> = {}): PlaylistCard => ({
	...playlistCardFor(
		{ slug: '2024', name: '2024 - Patterns in Repeat', image: '/covers/2024.jpg' },
		[
			{ number: 2, img: '/art/two.jpg' },
			{ number: 1, img: '/art/one.jpg' },
			{ number: 3, img: '/art/three.jpg' }
		]
	),
	...changes
});

describe("a playlist's share image", () => {
	it("has every song's cover, in order", () => {
		expect(playlistCard().covers).toEqual(['/art/one.jpg', '/art/two.jpg', '/art/three.jpg']);
	});

	it('has a key that changes with anything on it', () => {
		const key = playlistCardKey(playlistCard());
		expect(playlistCardKey(playlistCard())).toBe(key);
		expect(playlistCardKey(playlistCard({ name: '2024 - Other' }))).not.toBe(key);
		expect(playlistCardKey(playlistCard({ covers: ['/art/one.jpg'] }))).not.toBe(key);
		expect(playlistCardKey(playlistCard({ version: CARD_VERSION + 1 }))).not.toBe(key);
	});

	it('shows the year and number of songs over the title, and the address', () => {
		const texts = layoutPlaylistCard(playlistCard(), measure).texts.map((text) => text.text);
		expect(texts).toEqual([
			'2024 · 3 SONGS',
			'Patterns in Repeat',
			'bladebarringer.com/playlists/2024'
		]);
	});

	it('leaves out the year for a name without one', () => {
		const texts = layoutPlaylistCard(playlistCard({ name: 'Road Trip' }), measure).texts;
		expect(texts.map((text) => text.text).slice(0, 2)).toEqual(['3 SONGS', 'Road Trip']);
	});

	it('keeps the covers and text inside the picture, clear of the playlist cover and each other', () => {
		const covers = Array.from({ length: 40 }, (_, index) => `/art/${index}.jpg`);
		const layout = layoutPlaylistCard(
			playlistCard({ covers, name: '2024 - A Very Long Playlist Title That Goes On and On' }),
			measure
		);
		const [cover, ...grid] = layout.pictures;
		expect(grid).toHaveLength(40);
		const title = layout.texts.filter((text) => text.weight === 600).at(-1)!;
		const address = layout.texts.at(-1)!;
		for (const tile of grid) {
			expect(tile.x).toBeGreaterThan(cover.x + cover.width);
			expect(tile.x + tile.width).toBeLessThanOrEqual(CARD.width);
			expect(tile.y).toBeGreaterThan(title.y + title.size);
			expect(tile.y + tile.height).toBeLessThan(address.y);
		}
		for (const text of layout.texts) {
			expect(text.x + measure(text.text, text.size, text.weight)).toBeLessThanOrEqual(CARD.width);
		}
	});
});

describe('a grid of covers', () => {
	it('picks the columns that make the biggest squares', () => {
		expect(gridFor(4, 200, 200, 0)).toEqual({ columns: 2, rows: 2, size: 100 });
		expect(gridFor(4, 400, 100, 0)).toEqual({ columns: 4, rows: 1, size: 100 });
	});
});
