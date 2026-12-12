import {
	dropLetter,
	floorBelow,
	heldBy,
	moveLetters,
	pickUp,
	restingLedges,
	spelledWords,
	type LooseLetter
} from './pickup';

function makeLetter(overrides: Partial<LooseLetter<string>> = {}): LooseLetter<string> {
	return {
		id: 0,
		letter: 'a',
		text: 'a',
		holder: null,
		x: 100,
		y: 0,
		vy: 0,
		floor: 0,
		...overrides
	};
}

const dt = 1 / 120;

/** Let dropped letters fall for a while */
function settle(letters: LooseLetter<string>[], seconds = 2) {
	for (let t = 0; t < seconds; t += dt) {
		letters = moveLetters(letters, () => null, dt);
	}
	return letters;
}

describe('carrying letters', () => {
	it('keeps a carried letter on its holder’s head', () => {
		const carried = makeLetter({ holder: 1 });
		const head = (holder: number) => (holder === 1 ? { x: 140, y: 30 } : null);

		expect(moveLetters([carried], head, dt)[0]).toMatchObject({ x: 140, y: 30 });
	});

	it('knows who is carrying what', () => {
		const letters = [makeLetter({ id: 1, holder: 0 }), makeLetter({ id: 2 })];

		expect(heldBy(letters, 0)?.id).toBe(1);
		expect(heldBy(letters, 1)).toBeUndefined();
	});

	it('drops a letter to fall to the floor, then rest there', () => {
		const dropped = dropLetter(makeLetter({ holder: 0, y: 110 }), 80);
		const falling = moveLetters([dropped], () => null, dt)[0];

		expect(falling.holder).toBeNull();
		expect(falling.y).toBeLessThan(110);
		expect(settle([dropped])[0]).toMatchObject({ y: 80, vy: 0 });
	});

	it('picks a letter back up off the floor', () => {
		expect(pickUp(makeLetter(), 1)).toMatchObject({ holder: 1, vy: 0 });
	});
});

describe('the floor', () => {
	const underline = { left: 50, right: 150, height: 80 };

	it('is the underline someone is standing over, or the grass', () => {
		expect(floorBelow([underline], 100, 80)).toBe(80);
		expect(floorBelow([underline], 100, 110)).toBe(80);
		expect(floorBelow([underline], 200, 110)).toBe(0);
	});

	it("isn't an underline above them", () => {
		expect(floorBelow([underline], 100, 30)).toBe(0);
	});

	it('lets characters stand on letters lying on the floor', () => {
		const inks = { 1: { width: 20, height: 26 }, 2: { width: 10, height: 30 } };
		const letters = [
			makeLetter({ id: 1, x: 100, y: 80, floor: 80 }),
			makeLetter({ id: 2, x: 200 }),
			makeLetter({ id: 3, x: 300, holder: 0 }),
			makeLetter({ id: 4, x: 400, y: 40, vy: -100 })
		];
		const inkOf = (id: number) => inks[id as keyof typeof inks];

		expect(restingLedges(letters, inkOf, 32)).toEqual([
			{ id: 1, left: 74, right: 94, height: 106 },
			{ id: 2, left: 179, right: 189, height: 30 }
		]);
	});
});

describe('spelling', () => {
	const lying = (text: string, x: number, floor = 0) =>
		makeLetter({ id: x, text, x, y: floor, floor });

	it('finds a word spelled left to right on one floor, whatever order they were dropped in', () => {
		const letters = [lying('c', 40), lying('M', 0), lying('g', 20), lying('a', 10), lying('i', 30)];

		expect(spelledWords(letters, ['Magic', 'Blade'], 15)).toEqual(['Magic']);
	});

	it('ignores spaces in the word, and letters either side', () => {
		const letters = [lying('x', 0), lying('h', 10), lying('i', 20), lying('y', 30)];

		expect(spelledWords(letters, ['h i'], 15)).toEqual(['h i']);
	});

	it("doesn't count letters too far apart, on different floors or still being carried", () => {
		const apart = [lying('h', 0), lying('i', 40)];
		const floors = [lying('h', 0), lying('i', 10, 50)];
		const carried = [lying('h', 0), makeLetter({ text: 'i', x: 10, holder: 1 })];

		expect(spelledWords(apart, ['hi'], 15)).toEqual([]);
		expect(spelledWords(floors, ['hi'], 15)).toEqual([]);
		expect(spelledWords(carried, ['hi'], 15)).toEqual([]);
	});
});
