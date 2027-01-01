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
	colors: { background: '#264d9f', ink: '#ecf2cb' },
	playlist: '2024',
	...changes
});

const textsOf = (changes: Partial<ShareCard> = {}) => layoutCard(card(changes), measure).texts;

describe('what goes on a share image', () => {
	it('comes from the song: its number, name, artist, cover and color', () => {
		const shared = shareCardFor(
			{
				number: 3,
				name: 'Song',
				artist: 'Band',
				img: '/art.jpg',
				color: '#264d9f'
			},
			'2025'
		);
		expect(shared).toEqual({
			version: CARD_VERSION,
			number: 3,
			name: 'Song',
			artist: 'Band',
			img: '/art.jpg',
			colors: { background: '#264d9f', ink: '#ecf2cb' },
			playlist: '2025'
		});
	});
});

describe("a share image's key", () => {
	it('is the same for the same picture, and changes with anything on it', () => {
		expect(cardKey(card())).toBe(cardKey(card()));
		expect(cardKey(card({ name: 'Other' }))).not.toBe(cardKey(card()));
		expect(cardKey(card({ colors: { background: '#d12626', ink: '#ecf2cb' } }))).not.toBe(
			cardKey(card())
		);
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
	it('puts the number over the name over the artist, and the address at the bottom', () => {
		const texts = textsOf().toSorted((a, b) => a.y - b.y);
		expect(texts.map((text) => text.text)).toEqual([
			'No. 7',
			'Albatross',
			'by English Teacher',
			'bladebarringer.com/playlists/2024'
		]);
		const address = texts.at(-1)!;
		expect(address.y + address.size).toBeGreaterThan(CARD.height - 100);
	});

	it('keeps a bracket on the line with its word', () => {
		const rows = textsOf({ name: '..THUS IS WHY ( I DON’T SPRING 4 LOVE )' }).map(
			({ text }) => text
		);
		expect(rows.some((row) => /^[()]$|\($|^\)/.test(row.trim()))).toBe(false);
	});

	it('puts who’s featured on a line of its own', () => {
		const texts = textsOf({ name: 'Theme (feat. Kafari)' }).toSorted((a, b) => a.y - b.y);
		expect(texts.map((text) => text.text).slice(1, 3)).toEqual(['Theme', '(feat. Kafari)']);
	});

	it('keeps all the text on the song’s color, and clear of each other', () => {
		const long = card({
			name: 'A Very Long Song Title That Goes On and On and On Forever (feat. Everyone)',
			artist: 'An Artist With an Extremely Long Name Indeed, and Friends'
		});
		const layout = layoutCard(long, measure);
		for (const text of layout.texts) {
			const right = text.x + measure(text.text, text.size, text.weight);
			const color = layout.rects.find((rect) => rect.color === long.colors.background)!;
			expect(text.x).toBeGreaterThan(color.x);
			expect(right).toBeLessThanOrEqual(CARD.width);
			expect(text.y).toBeGreaterThanOrEqual(0);
			expect(text.y + text.size).toBeLessThanOrEqual(CARD.height);
		}
		const texts = layout.texts.toSorted((a, b) => a.y - b.y);
		texts.slice(1).forEach((text, index) => {
			expect(text.y).toBeGreaterThanOrEqual(texts[index].y + texts[index].size);
		});
	});

	it('shrinks a long name, and keeps it to three lines', () => {
		const short = textsOf().find((text) => text.text === 'Albatross')!;
		const long = textsOf({
			name: 'A Very Long Song Title That Goes On and On and On Forever and Ever and Then Some'
		});
		const nameRows = long.slice(2, -1);
		expect(nameRows.length).toBe(3);
		expect(nameRows[0].size).toBeLessThan(short.size);
		expect(nameRows[2].text.endsWith('…')).toBe(true);
	});
});

const playlistCard = (changes: Partial<PlaylistCard> = {}): PlaylistCard => ({
	...playlistCardFor(
		{ slug: '2024', name: '2024 - Patterns in Repeat', image: '/covers/2024.jpg' },
		[
			{ number: 2, img: '/art/two.jpg', color: '#eec804' },
			{ number: 1, img: '/art/one.jpg', color: '#264d9f' },
			{ number: 3, img: '/art/three.jpg' }
		]
	),
	...changes
});

describe("a playlist's share image", () => {
	it("has every song's color, in order", () => {
		expect(playlistCard().colors.slice(0, 2)).toEqual(['#264d9f', '#eec804']);
		const colors = layoutPlaylistCard(playlistCard(), measure).rects.map((rect) => rect.color);
		expect(colors).toEqual(expect.arrayContaining(playlistCard().colors));
	});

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
			'2024 · 3 songs',
			'Patterns in Repeat',
			'bladebarringer.com/playlists/2024'
		]);
	});

	it('leaves out the year for a name without one', () => {
		const texts = layoutPlaylistCard(playlistCard({ name: 'Road Trip' }), measure).texts;
		expect(texts.map((text) => text.text).slice(0, 2)).toEqual(['3 songs', 'Road Trip']);
	});

	it('keeps the covers and text inside the picture, clear of the playlist cover and each other', () => {
		const covers = Array.from({ length: 40 }, (_, index) => `/art/${index}.jpg`);
		const layout = layoutPlaylistCard(
			playlistCard({
				covers,
				colors: covers.map(() => '#264d9f'),
				name: '2024 - A Very Long Playlist Title That Goes On and On'
			}),
			measure
		);
		const [cover, ...grid] = layout.pictures;
		expect(grid).toHaveLength(40);
		const title = layout.texts.at(-2)!;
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
		expect(gridFor(4, 400, 200, 0, 2)).toEqual({ columns: 2, rows: 2, size: 100 });
	});
});
