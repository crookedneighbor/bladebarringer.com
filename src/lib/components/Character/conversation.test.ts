import type { CharacterState } from './character';
import {
	CHAT_DISTANCE,
	CHAT_SPACING,
	LINE_TIME,
	CLOUD_CHAT_REACH,
	advanceConversation,
	boxGap,
	nearestBox,
	chatBounds,
	chatSpots,
	currentLine,
	endChat,
	gather,
	findChatPartners,
	findCloudPartner,
	findPromptPartner,
	showersBeforeChat,
	isFinished,
	pickBubble,
	startConversation
} from './conversation';

function makeState(overrides: Partial<CharacterState> = {}): CharacterState {
	return {
		mode: 'walk',
		facing: 'right',
		x: 100,
		targetX: 300,
		elapsed: 0,
		duration: 0,
		y: 0,
		vy: 0,
		squash: 0,
		stretch: 0,
		grounded: true,
		...overrides
	};
}

const always = () => 0;
const never = () => 0.99;

describe('findChatPartners', () => {
	const near = [makeState({ x: 100 }), makeState({ x: 100 + CHAT_DISTANCE })];
	const bothFree = [true, true];

	it('pairs up characters who are close, sometimes', () => {
		expect(findChatPartners(near, bothFree, 0.1, always)).toEqual([0, 1]);
		expect(findChatPartners(near, bothFree, 0.1, never)).toBeNull();
	});

	it('leaves characters who are far apart', () => {
		const far = [makeState({ x: 100 }), makeState({ x: 100 + CHAT_DISTANCE + 1 })];

		expect(findChatPartners(far, bothFree, 0.1, always)).toBeNull();
	});

	it('leaves out a character the player is steering', () => {
		expect(findChatPartners(near, [true, false], 0.1, always)).toBeNull();
	});

	it('leaves out characters who are jumping or asleep', () => {
		const jumping = [near[0], makeState({ x: 120, y: 30, vy: 50, grounded: false })];
		const asleep = [near[0], makeState({ x: 120, mode: 'asleep' })];

		expect(findChatPartners(jumping, bothFree, 0.1, always)).toBeNull();
		expect(findChatPartners(asleep, bothFree, 0.1, always)).toBeNull();
	});

	it('leaves characters standing on different things', () => {
		const onLedge = [near[0], makeState({ x: 120, y: 60 })];

		expect(findChatPartners(onLedge, bothFree, 0.1, always)).toBeNull();
	});
});

describe('startConversation', () => {
	it('takes turns', () => {
		const chat = startConversation([0, 1], [100, 140], always);

		expect(chat.lines.map((line) => line.speaker)).toEqual([0, 1, 0]);
	});

	it('lasts three to five lines', () => {
		expect(startConversation([0, 1], [100, 140], always).lines).toHaveLength(3);
		expect(startConversation([0, 1], [100, 140], never).lines).toHaveLength(5);
	});
});

describe('pickBubble', () => {
	it('mostly picks "…", and sometimes "!" or "?"', () => {
		const rolls = Array.from({ length: 100 }, (_, i) => i / 100);
		const counts = { exclaim: 0, question: 0, ellipsis: 0, talk: 0 };
		for (const roll of rolls) {
			counts[pickBubble(roll)]++;
		}

		expect(counts).toEqual({ exclaim: 15, question: 15, ellipsis: 70, talk: 0 });
	});
});

describe('currentLine', () => {
	const chat = { ...startConversation([0, 1], [100, 140], always), gathered: true };

	it('stays quiet until they have both reached their spots', () => {
		expect(currentLine({ ...chat, gathered: false })).toBeUndefined();
		expect(isFinished({ ...chat, gathered: false, elapsed: 100 })).toBe(false);
	});

	it('shows each line in turn', () => {
		expect(currentLine({ ...chat, elapsed: 0 })).toBe(chat.lines[0]);
		expect(currentLine({ ...chat, elapsed: LINE_TIME + 0.1 })).toBe(chat.lines[1]);
	});

	it('pauses briefly between lines', () => {
		expect(currentLine({ ...chat, elapsed: LINE_TIME - 0.05 })).toBeUndefined();
	});

	it('finishes after the last line', () => {
		expect(isFinished({ ...chat, elapsed: chat.lines.length * LINE_TIME - 0.1 })).toBe(false);
		expect(isFinished({ ...chat, elapsed: chat.lines.length * LINE_TIME })).toBe(true);
	});
});

describe('chatBounds', () => {
	const ledges = [{ left: 50, right: 150, height: 60 }];

	it('lets them use the whole strip on the grass', () => {
		expect(chatBounds(makeState({ x: 100 }), ledges, 500)).toEqual([0, 500]);
	});

	it('keeps them on the underline they are standing on', () => {
		expect(chatBounds(makeState({ x: 100, y: 60 }), ledges, 500)).toEqual([50, 150]);
	});
});

describe('chatSpots', () => {
	it('spreads them apart around where they met, keeping their sides', () => {
		const spots = chatSpots(makeState({ x: 110 }), makeState({ x: 100 }), [0, 500]);

		expect(spots).toEqual([125, 85]);
		expect(spots[0] - spots[1]).toBe(CHAT_SPACING);
	});

	it('stays within bounds', () => {
		expect(chatSpots(makeState({ x: 0 }), makeState({ x: 5 }), [0, 500])).toEqual([
			0,
			CHAT_SPACING
		]);
		expect(chatSpots(makeState({ x: 500 }), makeState({ x: 495 }), [0, 500])).toEqual([
			500,
			500 - CHAT_SPACING
		]);
	});

	it('gets as far apart as a short underline allows', () => {
		expect(chatSpots(makeState({ x: 60 }), makeState({ x: 70 }), [50, 70])).toEqual([50, 70]);
	});
});

describe('gather', () => {
	it('walks toward the spot', () => {
		const next = gather(makeState({ x: 100, mode: 'idle', facing: 'right' }), 80, 120, 40, 0.1);

		expect(next).toMatchObject({ mode: 'walk', facing: 'left', x: 96 });
	});

	it('stops on the spot, facing the other character, until the chat ends', () => {
		const next = gather(makeState({ x: 81, facing: 'left' }), 80, 120, 40, 0.1);

		expect(next).toMatchObject({ mode: 'idle', facing: 'right', x: 80, duration: Infinity });
	});
});

describe('advanceConversation', () => {
	const chat = startConversation([0, 1], [100, 140], always);

	it('waits for both to arrive before the talking starts', () => {
		expect(advanceConversation(chat, false, 0.1)).toMatchObject({ gathered: false, elapsed: 0 });
		expect(advanceConversation(chat, true, 0.1)).toMatchObject({ gathered: true, elapsed: 0 });
	});

	it('runs the clock once they are talking', () => {
		const talking = { ...chat, gathered: true };

		expect(advanceConversation(talking, true, 0.1).elapsed).toBeCloseTo(0.1);
	});
});

describe('findCloudPartner', () => {
	const size = 32;
	const states = [makeState({ x: 100 }), makeState({ x: 300 })];

	it('drops by the nearest character within reach, now and then', () => {
		expect(findCloudPartner(290, states, [true, true], size, 0.1, always)).toBe(1);
		expect(findCloudPartner(290, states, [true, true], size, 0.1, never)).toBeNull();
	});

	it('leaves characters who are too far away', () => {
		const far = 316 + CLOUD_CHAT_REACH + 1;

		expect(findCloudPartner(far, states, [true, true], size, 0.1, always)).toBeNull();
	});

	it('leaves characters who are busy or being steered', () => {
		const asleep = [makeState({ x: 100 }), makeState({ x: 300, mode: 'asleep' })];

		expect(findCloudPartner(290, states, [true, false], size, 0.1, always)).toBe(0);
		expect(findCloudPartner(290, asleep, [true, true], size, 0.1, always)).toBe(0);
	});
});

describe('endChat', () => {
	it('goes back to wandering soon after', () => {
		const chatting = gather(makeState({ x: 100 }), 100, 140, 40, 0.1);

		expect(endChat(chatting, always).duration).toBe(1);
	});
});

describe('showersBeforeChat', () => {
	it('waits three to five showers, about four on average', () => {
		expect(showersBeforeChat(always)).toBe(3);
		expect(showersBeforeChat(() => 0.5)).toBe(4);
		expect(showersBeforeChat(never)).toBe(5);
	});
});

describe('findPromptPartner', () => {
	it('offers a chat with someone close by on the same ground', () => {
		const states = [makeState({ x: 100 }), makeState({ x: 100 + CHAT_DISTANCE })];

		expect(findPromptPartner(states, 0, null)).toBe(1);
	});

	it('picks the nearest when there are several', () => {
		const states = [makeState({ x: 100 }), makeState({ x: 135 }), makeState({ x: 80 })];

		expect(findPromptPartner(states, 0, null)).toBe(2);
	});

	it('leaves characters who are far away, up on an underline, or asleep', () => {
		const far = [makeState({ x: 100 }), makeState({ x: 100 + CHAT_DISTANCE + 1 })];
		const above = [makeState({ x: 100 }), makeState({ x: 110, y: 60 })];
		const asleep = [makeState({ x: 100 }), makeState({ x: 110, mode: 'asleep' })];

		expect(findPromptPartner(far, 0, null)).toBeNull();
		expect(findPromptPartner(above, 0, null)).toBeNull();
		expect(findPromptPartner(asleep, 0, null)).toBeNull();
	});

	it("keeps offering until the player's moved a little further away", () => {
		const states = [makeState({ x: 100 }), makeState({ x: 100 + CHAT_DISTANCE + 4 })];

		expect(findPromptPartner(states, 0, null)).toBeNull();
		expect(findPromptPartner(states, 0, 1)).toBe(1);
	});

	it("doesn't offer while the player is in the air", () => {
		const states = [makeState({ x: 100, y: 10, vy: 50, grounded: false }), makeState({ x: 110 })];

		expect(findPromptPartner(states, 0, null)).toBeNull();
	});

	it('never shows the talk bubble in a chat', () => {
		for (let roll = 0; roll < 1; roll += 0.01) {
			expect(pickBubble(roll)).not.toBe('talk');
		}
	});
});

describe('nearestBox', () => {
	const cloud = { left: 100, top: 100, right: 148, bottom: 140 };

	it('measures the gap between boxes, edge to edge', () => {
		expect(boxGap(cloud, { left: 158, top: 120, right: 190, bottom: 152 })).toBe(10);
		expect(boxGap(cloud, { left: 120, top: 150, right: 152, bottom: 182 })).toBe(10);
		expect(boxGap(cloud, { left: 120, top: 120, right: 152, bottom: 152 })).toBe(0);
	});

	it('finds the nearest one close enough, skipping any that are busy', () => {
		const near = { left: 160, top: 120, right: 192, bottom: 152 };
		const nearer = { left: 150, top: 120, right: 182, bottom: 152 };
		const far = { left: 300, top: 120, right: 332, bottom: 152 };

		expect(nearestBox(cloud, [near, nearer, far], null)).toBe(1);
		expect(nearestBox(cloud, [near, null, far], null)).toBe(0);
		expect(nearestBox(cloud, [far], null)).toBeNull();
	});

	it('keeps someone who is already offering a little longer', () => {
		const edge = { left: 148 + 28, top: 120, right: 208, bottom: 152 };

		expect(nearestBox(cloud, [edge], null)).toBeNull();
		expect(nearestBox(cloud, [edge], 0)).toBe(0);
	});
});
