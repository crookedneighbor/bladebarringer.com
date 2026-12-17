import { blockTop, ledgeFor } from './ledges';

describe('blocks', () => {
	it('puts the top of a letter at the height of a lowercase x above its baseline', () => {
		// A box from 100 to 160 whose baseline is 12 up from the bottom, with a 26 pixel x
		expect(blockTop(160, 12, 26)).toBe(122);
	});

	it('is a ledge across the letter, for whoever has their middle over it', () => {
		const track = { left: 10, ground: 400 };

		expect(ledgeFor({ left: 110, right: 130, top: 122 }, track, 32, 0)).toEqual({
			left: 84,
			right: 104,
			height: 278
		});
	});
});
