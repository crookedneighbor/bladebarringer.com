// On-screen buttons for steering on a phone or tablet, with no keyboard to
// press: each one holds down the key it stands for while it's touched.

import type { HeldKeys } from './character';
import type { CloudKeys } from './cloud';

/** The direction pad's buttons, and the cloud's rain */
export type TouchControl = 'left' | 'right' | 'up' | 'down' | 'rain';

/**
 * Press (`down`) or let go of a button, for a character or the cloud.
 * For a character, up jumps (once per press, as the jump is used up when
 * it's taken, going higher the longer it's held) and down is held to sleep or drop through an underline; the
 * cloud floats whichever way is held.
 */
export function touch(
	control: TouchControl,
	down: boolean,
	isCloud: boolean,
	held: HeldKeys,
	cloudHeld: CloudKeys
) {
	if (isCloud) {
		cloudHeld[control] = down;
		return;
	}
	if (control === 'up') {
		// Letting go doesn't cancel a jump that's not been taken yet, so a quick
		// tap still counts. It does cut short one on its way up.
		if (down) {
			held.jump = true;
		}
		held.jumpHeld = down;
	} else if (control === 'down') {
		held.sleep = down;
	} else if (control !== 'rain') {
		held[control] = down;
	}
}
