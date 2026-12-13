import { describe, expect, it } from 'vitest';
import { touch } from './touch';

function keys() {
	return {
		held: { left: false, right: false, sleep: false, jump: false, jumpHeld: false },
		cloudHeld: { left: false, right: false, up: false, down: false, rain: false }
	};
}

describe('touch', () => {
	it('holds left and right while touched', () => {
		const { held, cloudHeld } = keys();
		touch('left', true, false, held, cloudHeld);
		expect(held.left).toBe(true);
		touch('left', false, false, held, cloudHeld);
		expect(held.left).toBe(false);
	});

	it('jumps on up, and lets go of it without cancelling the jump', () => {
		const { held, cloudHeld } = keys();
		touch('up', true, false, held, cloudHeld);
		touch('up', false, false, held, cloudHeld);
		expect(held.jump).toBe(true);
	});

	it('knows how long up is held, for how high to jump', () => {
		const { held, cloudHeld } = keys();
		touch('up', true, false, held, cloudHeld);
		expect(held.jumpHeld).toBe(true);
		touch('up', false, false, held, cloudHeld);
		expect(held.jumpHeld).toBe(false);
	});

	it('holds down to sleep or drop', () => {
		const { held, cloudHeld } = keys();
		touch('down', true, false, held, cloudHeld);
		expect(held.sleep).toBe(true);
		touch('down', false, false, held, cloudHeld);
		expect(held.sleep).toBe(false);
	});

	it('steers the cloud every way, and rains, without touching the character keys', () => {
		const { held, cloudHeld } = keys();
		for (const control of ['left', 'right', 'up', 'down', 'rain'] as const) {
			touch(control, true, true, held, cloudHeld);
			expect(cloudHeld[control]).toBe(true);
		}
		expect(Object.values(held).some(Boolean)).toBe(false);
	});

	it('ignores rain for a character', () => {
		const { held, cloudHeld } = keys();
		touch('rain', true, false, held, cloudHeld);
		expect(Object.values(held).some(Boolean)).toBe(false);
		expect(cloudHeld.rain).toBe(false);
	});
});
