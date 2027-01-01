import { bmpPixels, standoutColor } from './cover-color.js';

type RGB = [number, number, number];

function fill(count: number, color: RGB) {
	return Array.from({ length: count }, (): RGB => [...color]);
}

describe('standoutColor', () => {
	it('picks a colorful part over a bigger grey one', () => {
		expect(standoutColor([...fill(80, [120, 120, 120]), ...fill(20, [200, 30, 40])])).toBe(
			'#c81e28'
		);
	});

	it('has nothing for a cover in black and white', () => {
		expect(standoutColor([...fill(50, [10, 10, 10]), ...fill(50, [240, 238, 235])])).toBe(
			undefined
		);
	});
});

describe('bmpPixels', () => {
	it('reads 24-bit pixels, skipping the padding at the end of each row', () => {
		const bmp = Buffer.alloc(54 + 8);
		bmp.writeUInt32LE(54, 10);
		bmp.writeInt32LE(1, 18);
		bmp.writeInt32LE(2, 22);
		bmp.writeUInt16LE(24, 28);
		bmp.set([3, 2, 1, 0, 6, 5, 4, 0], 54);

		expect(bmpPixels(bmp)).toEqual([
			[1, 2, 3],
			[4, 5, 6]
		]);
	});
});
