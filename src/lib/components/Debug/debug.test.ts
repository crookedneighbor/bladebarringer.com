import { describe, expect, it } from 'vitest';
import { substeps } from './debug.svelte';

describe('substeps', () => {
	it('takes one step at real speed or slower', () => {
		expect(substeps(0.1, 1)).toEqual([0.1]);
		expect(substeps(0.1, 0.25)).toEqual([0.025]);
	});

	it('takes as many steps as it needs sped up, none longer than a real one', () => {
		const steps = substeps(0.1, 4);
		expect(steps).toHaveLength(4);
		expect(steps.reduce((sum, step) => sum + step, 0)).toBeCloseTo(0.4);
		expect(Math.max(...steps)).toBeLessThanOrEqual(0.1);
	});
});
