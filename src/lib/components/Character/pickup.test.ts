import {
	dropLetter,
	floorBelow,
	heldBy,
	moveLetters,
	onFloorAt,
	pickUp,
	FLOOR_REACH,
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

	it('finds the nearest letter lying where someone stands', () => {
		const letters = [
			makeLetter({ id: 1, x: 100 + FLOOR_REACH }),
			makeLetter({ id: 2, x: 104 }),
			makeLetter({ id: 3, x: 100, y: 80, floor: 80 }),
			makeLetter({ id: 4, x: 100, holder: 1 })
		];

		expect(onFloorAt(letters, 100, 0)?.id).toBe(2);
		expect(onFloorAt(letters, 100, 80)?.id).toBe(3);
		expect(onFloorAt(letters, 100 + FLOOR_REACH * 3, 0)).toBeUndefined();
	});

	it("can't pick up a letter that's still falling", () => {
		const falling = makeLetter({ y: 40, vy: -100 });

		expect(onFloorAt([falling], 100, 0)).toBeUndefined();
	});
});
