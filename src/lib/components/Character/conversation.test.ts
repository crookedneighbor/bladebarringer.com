import type { CharacterState } from './character';
import {
	CHAT_DISTANCE,
	CHAT_SPACING,
	LINE_TIME,
	CLOUD_CHAT_REACH,
	advanceConversation,
	chatBounds,
	chatSpots,
	currentLine,
	endChat,
	gather,
	findChatPartners,
	findCloudPartner,
	showersBeforeChat,
	isFinished,
	pickBubble,
	placeFromChat,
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

describe('placeFromChat', () => {
	const SIZE = 32;
	const chat = [
		{ center: 100, y: 0 },
		{ center: 140, y: 0 }
	];

	it('finds someone standing between the two talking', () => {
		expect(placeFromChat({ center: 120, y: 0 }, chat, SIZE)).toBe('between');
	});

	it('finds someone close by, either side, as near enough to hear', () => {
		expect(placeFromChat({ center: 60, y: 0 }, chat, SIZE)).toBe('near');
		expect(placeFromChat({ center: 140 + SIZE * 3, y: 0 }, chat, SIZE)).toBe('near');
	});

	it('finds someone further off as too far', () => {
		expect(placeFromChat({ center: 140 + SIZE * 3 + 1, y: 0 }, chat, SIZE)).toBe('far');
	});

	it('lets someone pass over the top of a chat without walking into it', () => {
		expect(placeFromChat({ center: 120, y: SIZE * 1.5 }, chat, SIZE)).toBe('near');
		expect(placeFromChat({ center: 120, y: SIZE * 3 }, chat, SIZE)).toBe('far');
	});

	it('goes by the height of whoever is on the ground in a chat with the cloud', () => {
		const withCloud = [{ center: 100, y: 40 }, { center: 130 }];
		expect(placeFromChat({ center: 115, y: 40 }, withCloud, SIZE)).toBe('between');
		expect(placeFromChat({ center: 115, y: 0 }, withCloud, SIZE)).toBe('near');
	});
});
