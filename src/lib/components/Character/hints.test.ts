import { describe, expect, it } from 'vitest';
import { createCharacter, type CharacterState } from './character';
import {
	GLANCE_TIME,
	GLANCE_WAIT,
	KNOWN_GLANCE_WAIT,
	NOTICE_DISTANCE,
	facePointer,
	glanceWait,
	pickGlancer,
	startGlance
} from './hints';

/** Someone standing about on the grass, facing right */
const standing = (changes: Partial<CharacterState> = {}): CharacterState => ({
	...createCharacter(500, () => 0.9),
	mode: 'idle',
	facing: 'right',
	duration: 3,
	...changes
});

describe('facing the pointer', () => {
	it('turns to face the pointer when it comes near', () => {
		expect(facePointer(standing(), -40, 0).facing).toBe('left');
		expect(facePointer(standing({ facing: 'left' }), 40, -20).facing).toBe('right');
	});

	it('takes no notice of a pointer further off', () => {
		const state = standing();
		expect(facePointer(state, -(NOTICE_DISTANCE + 1), 0)).toBe(state);
		expect(facePointer(state, -10, NOTICE_DISTANCE + 1)).toBe(state);
	});

	it('does not keep turning with the pointer right above them', () => {
		const state = standing();
		expect(facePointer(state, -3, -40)).toBe(state);
	});

	it('walking, sleeping or in the air, carries on as they were', () => {
		for (const changes of [
			{ mode: 'walk' },
			{ mode: 'asleep' },
			{ grounded: false, y: 10 }
		] as Partial<CharacterState>[]) {
			const state = standing(changes);
			expect(facePointer(state, -40, 0)).toBe(state);
		}
	});
});

describe('glancing up', () => {
	it('happens every half a minute to a minute, and less often once the player knows', () => {
		expect(glanceWait(0, false)).toBe(GLANCE_WAIT.min);
		expect(glanceWait(1, false)).toBe(GLANCE_WAIT.max);
		expect(glanceWait(0, true)).toBe(KNOWN_GLANCE_WAIT.min);
		expect(glanceWait(0.5, true)).toBeGreaterThan(GLANCE_WAIT.max);
	});

	it('is someone free and on their feet', () => {
		const actors = [
			standing({ mode: 'asleep' }),
			standing({ grounded: false, y: 20 }),
			standing({ mode: 'walk' }),
			standing()
		];
		expect(pickGlancer(actors, [true, true, true, false], () => 0)).toBe(2);
		expect(pickGlancer(actors, [true, true, true, true], () => 0.99)).toBe(3);
		expect(pickGlancer(actors, [true, true, false, false])).toBeNull();
	});

	it('stops them where they are, for as long as the glance and a little after', () => {
		const glancing = startGlance(standing({ mode: 'walk', targetX: 400 }));
		expect(glancing.mode).toBe('idle');
		expect(glancing.elapsed).toBe(0);
		expect(glancing.duration).toBeGreaterThan(GLANCE_TIME);
	});
});
