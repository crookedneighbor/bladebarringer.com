import type { CharacterState } from './character';
import {
	CHAT_DISTANCE,
	LINE_TIME,
	currentLine,
	endChat,
	faceEachOther,
	findChatPartners,
	isFinished,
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
	it('takes turns, opening with "!"', () => {
		const chat = startConversation([0, 1], always);

		expect(chat.lines[0]).toEqual({ speaker: 0, bubble: 'exclaim' });
		expect(chat.lines.map((line) => line.speaker)).toEqual([0, 1, 0]);
	});

	it('lasts three to five lines', () => {
		expect(startConversation([0, 1], always).lines).toHaveLength(3);
		expect(startConversation([0, 1], never).lines).toHaveLength(5);
	});
});

describe('currentLine', () => {
	const chat = startConversation([0, 1], always);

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

describe('faceEachOther', () => {
	it('stops both characters, turned toward each other, for as long as the chat lasts', () => {
		const [a, b] = faceEachOther(makeState({ x: 100 }), makeState({ x: 130, facing: 'right' }));

		expect(a).toMatchObject({ mode: 'idle', facing: 'right', duration: Infinity });
		expect(b).toMatchObject({ mode: 'idle', facing: 'left', duration: Infinity });
	});
});

describe('endChat', () => {
	it('goes back to wandering soon after', () => {
		const [chatting] = faceEachOther(makeState({ x: 100 }), makeState({ x: 130 }));

		expect(endChat(chatting, always).duration).toBe(1);
	});
});
