import { contrast, isHexColor, pageColors } from './page-colors';

describe('isHexColor', () => {
	it('takes six-digit hex colors only', () => {
		expect(isHexColor('#d12626')).toBe(true);
		expect(isHexColor('#D12626')).toBe(true);
		expect(isHexColor('#d12')).toBe(false);
		expect(isHexColor('red')).toBe(false);
		expect(isHexColor('#d12626; color: red')).toBe(false);
	});
});

describe('pageColors', () => {
	it('uses the cover’s color as it is when text reads on it', () => {
		expect(pageColors({ color: '#264d9f', number: 3 }).background).toBe('#264d9f');
		expect(pageColors({ color: '#fe947e', number: 25 }).background).toBe('#fe947e');
	});

	it('puts light text on dark colors, and dark text on light ones', () => {
		expect(pageColors({ color: '#264d9f', number: 3 }).ink).toBe('#ecf2cb');
		expect(pageColors({ color: '#eec804', number: 5 }).ink).toBe('#141a42');
	});

	it('uses a color picked by hand over the cover’s', () => {
		const track = { color: '#eec804', colorOverride: '#264d9f', number: 5 };
		expect(pageColors(track).background).toBe('#264d9f');
		expect(pageColors({ ...track, colorOverride: undefined }).background).toBe('#eec804');
	});

	it('always has enough contrast for small text', () => {
		const steps = ['00', '33', '66', '99', 'cc', 'ff'];
		for (const r of steps) {
			for (const g of steps) {
				for (const b of steps) {
					const { background, ink } = pageColors({ color: `#${r}${g}${b}`, number: 1 });
					expect(contrast(background, ink)).toBeGreaterThanOrEqual(4.5);
				}
			}
		}
	});

	it('takes turns with the site’s colors for covers in black and white', () => {
		const backgrounds = [1, 2, 3].map((number) => pageColors({ number }).background);
		expect(new Set(backgrounds).size).toBe(3);
	});
});
