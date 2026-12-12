<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import {
		FRAME_SIZE,
		WALK_SPEED,
		control,
		controlKeyFor,
		createCharacter,
		bonk,
		dropThrough,
		frameFor,
		isRising,
		releaseControl,
		shapeFor,
		step,
		type CharacterSprite,
		type CharacterState,
		type HeldKeys,
		type Ledge,
		type Shape
	} from './character';
	import {
		CLOUD_FRAMES,
		CLOUD_HEIGHT,
		CLOUD_NAME,
		CLOUD_WIDTH,
		RAIN_FRAMES,
		RAIN_HEIGHT,
		RAIN_LEFT,
		RAIN_TOP,
		RAIN_WIDTH,
		aimRain,
		approach,
		bobOffset,
		chatHover,
		cloudFrame,
		cloudKeyFor,
		controlCloud,
		createCloud,
		isShowering,
		isSoaked,
		rainFrame,
		rainHeight,
		releaseCloud,
		startRain,
		step as stepCloud,
		wantsToRain,
		type CloudKeys,
		type CloudState
	} from './cloud';
	import {
		BUBBLE_COLUMNS,
		CHAT_COOLDOWN,
		advanceConversation,
		currentLine,
		endChat,
		findChatPartners,
		findCloudPartner,
		chatBounds,
		chatSpots,
		findPromptPartner,
		canChat,
		isNearby,
		nearestBox,
		type Box,
		showersBeforeChat,
		gather,
		isFinished,
		startConversation,
		type Bubble,
		type Conversation
	} from './conversation';
	import {
		advance,
		currentLine as dialogueLine,
		finishTyping,
		isTyped,
		openDialogue,
		openTalkDialogue,
		talkProblems,
		typeOut,
		typedText,
		type Dialogue
	} from './dialogue';
	import {
		carry,
		cloudPlatform,
		hasRider,
		headPlatform,
		isStandingOn,
		type Platform
	} from './carry';
	import { measureLedges } from './ledges';
	import {
		FADE_STEPS,
		LetterFader,
		letterAt,
		letterBelow,
		talkMarkOf,
		talkMarksIn
	} from './letters';

	let {
		characters,
		text
	}: {
		characters: CharacterSprite[];
		/** The text above the grass. When given, a cloud floats over it and rains on it. */
		text?: HTMLElement;
	} = $props();

	// Sprites are drawn at 2× so each sheet pixel is a crisp 2×2 block
	const SCALE = 2;
	const SIZE = FRAME_SIZE * SCALE;
	const BUBBLE_COUNT = Object.keys(BUBBLE_COLUMNS).length;
	/** Coloured letters step through ::highlight(rained-1) to (rained-8), in app.css */
	const HIGHLIGHT = 'rained';
	/** How far the sky reaches above the top of the text, so the cloud can get above the first line */
	const HEADROOM = CLOUD_HEIGHT + 8;

	let width = $state(0);
	let actors = $state<CharacterState[]>([]);
	let cloud = $state<CloudState | null>(null);
	/** The cloud's index wherever characters and the cloud are counted together */
	let cloudIndex = $derived(characters.length);
	// Who the user is steering, if anyone: a character's index, or cloudIndex
	let controlled = $state<number | null>(null);
	let conversation = $state<Conversation | null>(null);
	/** Who's offering to talk with the player's character, if anyone */
	let offering = $state<number | null>(null);
	/** The text box, while the player's character is talking to someone */
	let dialogue = $state<Dialogue | null>(null);
	let textbox = $state<HTMLElement>();
	/** Where the cloud hovers while it chats */
	let hover: { x: number; y: number } | null = null;
	let buttons = $state<HTMLButtonElement[]>([]);
	let cloudButton = $state<HTMLButtonElement>();
	let track = $state<HTMLElement>();
	let skyElement = $state<HTMLElement>();
	/** The sky runs from the top of the text down to the grass */
	let skyHeight = $state(0);
	// Link underlines to land on. Read every animation frame, so not reactive.
	let ledges: Ledge[] = [];
	/** Heads and the cloud to ride on, as they were at the start of this frame */
	let platforms: Platform[] = [];
	// Read every animation frame, so these don't need to be reactive
	const held: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const NO_KEYS: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	const cloudHeld: CloudKeys = { left: false, right: false, up: false, down: false, rain: false };
	/**
	 * Which physical keys are down for the cloud, and what each does. Several
	 * can do the same thing (Shift and Space both rain), so a control is only
	 * let go once all of its keys are.
	 */
	let cloudKeysDown: Record<string, keyof CloudKeys> = {};
	// Seconds until anyone can chat again
	let cooldown = 0;
	// Showers the cloud has on its own before it next drops by for a chat
	let showersLeft = showersBeforeChat();
	// The letter the rain is landing on, and whether it's been coloured yet
	let rainTarget: Range | null = null;
	let rainTargetSoaked = false;
	let fader: LetterFader | null = null;
	/** Hides letters while a copy of them pops up, with ::highlight(bonked) in app.css */
	let bonked: Highlight | null = null;
	/** Letters popping up after a bonk from below, drawn over the hidden originals */
	type Pop = {
		id: number;
		letter: Range;
		text: string;
		left: number;
		top: number;
		height: number;
		font: { family: string; size: string; weight: string };
		color: string;
		age: number;
	};
	let pops = $state<Pop[]>([]);
	let popCount = 0;
	const hintID = $props.id();

	let maxX = $derived(Math.max(0, width - SIZE));
	let sky = $derived({ width, height: skyHeight });
	// Wait for the sky to be measured too, if there's to be a cloud
	let ready = $derived(width > 0 && (!text || skyHeight > 0));
	let reducedMotion = $derived(prefersReducedMotion.current);
	// With reduced motion they only move while someone is controlling them
	let animate = $derived(controlled !== null || !reducedMotion);
	let line = $derived(conversation ? currentLine(conversation) : undefined);

	// Taking off, they're one sprite pixel taller and one narrower on each side;
	// landing, the opposite. Whole sprite pixels keep them on the pixel grid.
	const SHAPE_SCALES: Record<Shape, { x: number; y: number }> = {
		normal: { x: 1, y: 1 },
		stretch: { x: (FRAME_SIZE - 2) / FRAME_SIZE, y: (FRAME_SIZE + 1) / FRAME_SIZE },
		squash: { x: (FRAME_SIZE + 2) / FRAME_SIZE, y: (FRAME_SIZE - 1) / FRAME_SIZE }
	};

	// Snap to the 2× pixel grid so the sprite never lands between pixels
	function snap(value: number) {
		return Math.round(value / SCALE) * SCALE;
	}

	// The down key sleeps, or drops through an underline for characters who don't sleep
	function downHint(character: CharacterSprite) {
		return character.sleep ? ', hold ↓ or S to sleep' : ', ↓ or S to drop through an underline';
	}

	function downDescription(character: CharacterSprite) {
		return character.sleep
			? ', hold the down arrow or S to sleep'
			: ', the down arrow or S to drop through an underline';
	}

	function remeasure(heading = text) {
		if (!track) {
			return;
		}
		// Unlike the grass, the sprite stands right on top of an underline
		ledges = measureLedges(track, SIZE, 0);
		const ground = track.parentElement;
		if (heading && ground) {
			const top = heading.getBoundingClientRect().top - HEADROOM;
			skyHeight = Math.max(0, ground.getBoundingClientRect().top - top);
		}
	}

	// Re-measure whenever the strip changes size (the sentence reflows with it)
	// and once web fonts have loaded and moved the text
	$effect(() => {
		// Read here so the text turning up also re-measures
		const heading = text;
		if (width > 0) {
			remeasure(heading);
		}
	});
	$effect(() => {
		let cancelled = false;
		document.fonts?.ready.then(() => {
			if (!cancelled) {
				remeasure();
			}
		});
		return () => {
			cancelled = true;
		};
	});

	// Letters the cloud has rained on or the characters have stood on fade to a
	// new colour. Browsers without the highlight API go without the colour.
	$effect(() => {
		if (!text || !('highlights' in CSS)) {
			return;
		}
		const names = Array.from({ length: FADE_STEPS }, (_, i) => `${HIGHLIGHT}-${i + 1}`);
		const highlights = names.map((name) => {
			const highlight = new Highlight();
			CSS.highlights.set(name, highlight);
			return highlight;
		});
		fader = new LetterFader(highlights);
		// Hidden letters win over coloured ones
		bonked = new Highlight();
		bonked.priority = 1;
		CSS.highlights.set('bonked', bonked);
		return () => {
			for (const name of names) {
				CSS.highlights.delete(name);
			}
			CSS.highlights.delete('bonked');
			fader = null;
			bonked = null;
		};
	});

	// In development, warn about data-talk marks and dialogue that don't line up
	$effect(() => {
		if (!import.meta.env.DEV || !text) {
			return;
		}
		for (const problem of talkProblems(talkMarksIn(text))) {
			console.warn(problem);
		}
	});

	/** How long a bonked letter takes to pop up and settle back, in seconds */
	const POP_TIME = 0.3;
	/** How far down from the top of their sprite their head starts, in pixels */
	const HEAD = 4;

	/**
	 * Look for letters with the characters and the cloud out of the way: they
	 * can be clicked, so they'd otherwise be found instead of the text behind
	 */
	function seeThrough<T>(look: () => T): T {
		const layers = [track, skyElement];
		layers.forEach((layer) => layer?.classList.add('see-through'));
		try {
			return look();
		} finally {
			layers.forEach((layer) => layer?.classList.remove('see-through'));
		}
	}

	function sameLetterAs(a: Range, b: Range) {
		return a.startContainer === b.startContainer && a.startOffset === b.startOffset;
	}

	/** Pop a letter up: hide it and draw a copy over it that hops up and settles back */
	function popLetter(letter: Range) {
		if (
			!bonked ||
			!skyElement ||
			reducedMotion ||
			pops.some((pop) => sameLetterAs(pop.letter, letter))
		) {
			return;
		}
		const rect = letter.getBoundingClientRect();
		const sky = skyElement.getBoundingClientRect();
		const style = getComputedStyle(letter.startContainer.parentElement ?? document.body);
		// Match the letter's colour, rained on or not
		const shade = fader?.shadeOf(letter) ?? 0;
		const color = shade
			? `color-mix(in oklab, var(--color-dream-teal) ${(shade / FADE_STEPS) * 100}%, var(--color-dream-navy))`
			: style.color;
		pops.push({
			id: popCount++,
			letter,
			text: letter.toString(),
			left: rect.left - sky.left,
			top: rect.top - sky.top,
			height: rect.height,
			font: { family: style.fontFamily, size: style.fontSize, weight: style.fontWeight },
			color,
			age: 0
		});
		bonked.add(letter);
	}

	function tickPops(dt: number) {
		if (pops.length === 0) {
			return;
		}
		for (const pop of pops) {
			pop.age += dt;
			if (pop.age >= POP_TIME) {
				bonked?.delete(pop.letter);
			}
		}
		pops = pops.filter((pop) => pop.age < POP_TIME);
	}

	/**
	 * Anyone jumping up into a letter marked with data-talk bonks it, like a
	 * block: they stop and fall back down, and the letter pops. The player's
	 * character then says something about it. Every other letter lets them through.
	 */
	function checkBonks() {
		if (!text || !track) {
			return;
		}
		const area = track.getBoundingClientRect();
		actors.forEach((state, index) => {
			if (!isRising(state)) {
				return;
			}
			const x = area.left + snap(state.x) + SIZE / 2;
			const head = area.bottom - snap(state.y) - SIZE + HEAD;
			const letter = seeThrough(() => letterAt(text, x, head));
			const mark = letter && talkMarkOf(letter);
			if (!letter || !mark) {
				return;
			}
			actors[index] = bonk(state);
			popLetter(letter);
			if (index === controlled && !dialogue) {
				const id = mark.dataset.talk ?? '';
				const label = mark.textContent?.replace(/\s+/g, ' ').trim() ?? id;
				const opened = openTalkDialogue(index, characters[index].name, id, label);
				dialogue = reducedMotion ? finishTyping(opened) : opened;
				releaseKeys();
			}
		});
	}

	/** In the sky's coordinates, how far down a character's feet are */
	function feetInSky(state: CharacterState) {
		// The track sits one sprite pixel below the top of the grass, where the sky ends
		return skyHeight + SCALE - state.y;
	}

	/** Where the rain would land now: the first letter below, or else the grass */
	function aim(state: CloudState): { length: number; letter: Range | null } {
		const area = skyElement?.getBoundingClientRect();
		if (!area) {
			return { length: 0, letter: null };
		}
		const top = area.top + state.y + bobOffset(state);
		const x = area.left + state.x + CLOUD_WIDTH / 2;
		const letter = text
			? seeThrough(() => letterBelow(text, x, top + CLOUD_HEIGHT, area.bottom))
			: null;
		// Splash a little way into a letter, not on the empty space above it
		const rect = letter?.getBoundingClientRect();
		const landing = rect ? rect.top + rect.height * 0.35 : area.bottom;
		return { length: Math.round(landing - (top + RAIN_TOP)), letter };
	}

	function sameLetter(a: Range | null, b: Range | null) {
		return !!a && !!b && a.startContainer === b.startContainer && a.startOffset === b.startOffset;
	}

	/** Keep the rain pointed at whatever's below, and colour letters it soaks */
	function water(state: CloudState): CloudState {
		const { length, letter } = aim(state);
		const changed = !sameLetter(letter, rainTarget);
		if (changed) {
			rainTarget = letter;
			rainTargetSoaked = false;
		}
		const next = aimRain(state, length, changed);
		if (isSoaked(next) && rainTarget && !rainTargetSoaked) {
			fader?.add(rainTarget);
			rainTargetSoaked = true;
		}
		return next;
	}

	function releaseKeys() {
		held.left = false;
		held.right = false;
		held.sleep = false;
		held.jump = false;
		cloudHeld.left = false;
		cloudHeld.right = false;
		cloudHeld.up = false;
		cloudHeld.down = false;
		cloudHeld.rain = false;
		cloudKeysDown = {};
	}

	/** Send everyone in the chat back to wandering, and give it a rest before the next one */
	function stopChatting() {
		if (!conversation) {
			return;
		}
		for (const index of conversation.between) {
			// The cloud just drifts off from where it is
			if (index !== controlled && index !== cloudIndex) {
				actors[index] = endChat(actors[index]);
			}
		}
		conversation = null;
		hover = null;
		cooldown = CHAT_COOLDOWN;
	}

	/** Whoever was offering to talk goes back to wandering */
	function withdrawOffer() {
		// The cloud just drifts off from where it is
		if (offering !== null && offering !== cloudIndex && actors[offering]) {
			actors[offering] = endChat(actors[offering]);
		}
		offering = null;
	}

	function nameOf(index: number) {
		return index === cloudIndex ? CLOUD_NAME : characters[index].name;
	}

	/** Where someone's left edge is: characters and the cloud share the same left edge */
	function leftOf(index: number) {
		return index === cloudIndex ? (cloud?.x ?? 0) : (actors[index]?.x ?? 0);
	}

	/** The cloud's box in the sky, if it's free to talk */
	function cloudBox(): Box | null {
		if (!cloud || isShowering(cloud) || conversation?.between.includes(cloudIndex)) {
			return null;
		}
		return {
			left: cloud.x,
			top: cloud.y,
			right: cloud.x + CLOUD_WIDTH,
			bottom: cloud.y + CLOUD_HEIGHT
		};
	}

	/** A character's box in the sky's coordinates, if they're free to talk */
	function characterBox(index: number): Box | null {
		const state = actors[index];
		if (!state || !canChat(state) || conversation?.between.includes(index)) {
			return null;
		}
		const feet = feetInSky(state);
		return { left: state.x, top: feet - SIZE, right: state.x + SIZE, bottom: feet };
	}

	/** Who the player's character could talk to now, if anyone */
	function findListener(player: number): number | null {
		if (player === cloudIndex) {
			const box = cloudBox();
			const others = actors.map((_, index) => characterBox(index));
			return box ? nearestBox(box, others, offering) : null;
		}
		const nearby = findPromptPartner(actors, player, offering === cloudIndex ? null : offering);
		if (nearby !== null && !conversation?.between.includes(nearby)) {
			return nearby;
		}
		// Or the cloud, if it's floating close by
		const own = canChat(actors[player]) ? characterBox(player) : null;
		const box = cloudBox();
		return own && box && isNearby(own, box, offering === cloudIndex) ? cloudIndex : null;
	}

	/** Someone close to the player's character stops and offers to talk */
	function updateOffer() {
		if (dialogue) {
			// They're talking, so whoever's listening stays put
			return;
		}
		const next = controlled === null ? null : findListener(controlled);
		if (next !== offering) {
			withdrawOffer();
			offering = next;
		}
	}

	/** Open the text box with whoever's offering, or turn its page */
	function talk() {
		if (dialogue) {
			dialogue = advance(dialogue);
			return;
		}
		if (controlled === null || offering === null) {
			return;
		}
		const opened = openDialogue(controlled, offering, nameOf(controlled), nameOf(offering));
		// With reduced motion, lines show whole rather than typing out
		dialogue = reducedMotion ? finishTyping(opened) : opened;
		// Stop walking, so they're still standing there when the box closes
		releaseKeys();
	}

	function takeControl(index: number) {
		if (controlled === index) {
			return;
		}
		letGo(index);
		controlled = index;
		// Being steered away interrupts the chat
		if (conversation?.between.includes(index)) {
			stopChatting();
		}
	}

	/**
	 * Stop steering whoever the player was. Anyone getting a lift from them, or
	 * they themselves if they were getting one, drops down to the floor below,
	 * unless `next` (who the player is switching to) is the rider or carrier.
	 */
	function letGo(next: number | null = null) {
		if (controlled === null) {
			return;
		}
		const index = controlled;
		dropRiders(index, next);
		controlled = null;
		releaseKeys();
		dialogue = null;
		withdrawOffer();
		if (index === cloudIndex) {
			cloud = cloud && releaseCloud(cloud);
		} else if (actors[index]) {
			actors[index] = releaseControl(actors[index]);
		}
	}

	/** The widest the text box gets, and how far above a character's feet it sits, in pixels */
	const TEXTBOX_WIDTH = 420;
	const TEXTBOX_RAISE = 72;

	/** Where the text box goes: centred above the two talking, kept within the strip */
	function textboxPlacement(talking: Dialogue) {
		const center = (index: number) =>
			leftOf(index) + (index === cloudIndex ? CLOUD_WIDTH : SIZE) / 2;
		const listener = talking.listener ?? talking.starter;
		const middle = (center(talking.starter) + center(listener)) / 2;
		const boxWidth = Math.min(TEXTBOX_WIDTH, width);
		const left = Math.min(Math.max(middle - boxWidth / 2, 0), width - boxWidth);
		// Above whoever's talking, wherever they're standing: up on an underline,
		// or the cloud up in the sky
		const above = (index: number) =>
			index === cloudIndex
				? skyHeight - (cloud?.y ?? skyHeight) + 8
				: snap(actors[index]?.y ?? 0) + TEXTBOX_RAISE;
		return { left, width: boxWidth, bottom: Math.max(above(talking.starter), above(listener)) };
	}

	/** The speech bubble over a character: their line in a chat, or an offer to chat */
	function bubbleFor(index: number): Bubble | undefined {
		if (line?.speaker === index) {
			return line.bubble;
		}
		// No need to offer once they're talking
		return index === offering && !dialogue ? 'talk' : undefined;
	}

	function buttonFor(index: number) {
		return index === cloudIndex ? cloudButton : buttons[index];
	}

	function onkeydown(event: KeyboardEvent) {
		if (controlled === null || event.metaKey || event.ctrlKey || event.altKey) {
			return;
		}
		if (dialogue) {
			// While talking, the keys only work the text box
			if (['e', 'E', 'Enter', ' '].includes(event.key)) {
				event.preventDefault();
				if (!event.repeat) {
					talk();
				}
			} else if (event.key === 'Escape') {
				dialogue = null;
			} else if (event.key.startsWith('Arrow')) {
				event.preventDefault();
			}
			return;
		}
		if (event.key === 'e' || event.key === 'E') {
			if (!event.repeat) {
				talk();
			}
			return;
		}
		if (event.key === 'Escape') {
			const button = buttonFor(controlled);
			letGo();
			button?.blur();
			return;
		}
		if (controlled === cloudIndex) {
			const key = cloudKeyFor(event.key);
			if (key) {
				// Arrow keys would otherwise scroll the page
				event.preventDefault();
				cloudKeysDown[event.code] = key;
				cloudHeld[key] = true;
			}
			return;
		}
		const key = controlKeyFor(event.key);
		if (key) {
			event.preventDefault();
			// A jump happens once per press, so ignore the repeats from holding the key
			if (key !== 'jump' || !event.repeat) {
				held[key] = true;
			}
		}
	}

	function onkeyup(event: KeyboardEvent) {
		if (event.key === ' ' && controlled !== null) {
			// Space is a control, so it shouldn't also click the focused character
			event.preventDefault();
		}
		const cloudKey = cloudKeysDown[event.code] ?? cloudKeyFor(event.key);
		if (cloudKey) {
			delete cloudKeysDown[event.code];
			cloudHeld[cloudKey] = Object.values(cloudKeysDown).includes(cloudKey);
		}
		const key = controlKeyFor(event.key);
		// A jump is cleared once it's used, so a quick tap still counts
		if (key && key !== 'jump') {
			held[key] = false;
		}
	}

	function onpointerdown(event: PointerEvent) {
		// Clicking a character or the cloud takes control of them (in their click
		// handler); clicking anything else lets go
		const target = event.target;
		// Clicking the text box turns its page, like pressing E
		if (target instanceof Node && textbox?.contains(target)) {
			event.preventDefault();
			talk();
			return;
		}
		const ours = [...buttons, cloudButton];
		if (target instanceof Node && ours.some((button) => button?.contains(target))) {
			return;
		}
		letGo();
	}

	/** Whether everyone in the chat has reached their spot */
	function hasGathered(chat: Conversation) {
		return chat.between.every((index, seat) => {
			if (index === cloudIndex) {
				return !!cloud && !!hover && cloud.x === hover.x && cloud.y === hover.y;
			}
			return actors[index]?.x === chat.spots[seat];
		});
	}

	/** Everything there is to ride on: everyone's head, and the top of the cloud */
	function measurePlatforms(): Platform[] {
		const heads = actors.map((state, index) => headPlatform(state, index, SIZE));
		return cloud ? [...heads, cloudPlatform(cloud, cloudIndex, skyHeight + SCALE, SIZE)] : heads;
	}

	/** What someone can stand on: the underlines, and anything they could ride */
	function ledgesFor(index: number): Ledge[] {
		return [...ledges, ...platforms.filter((platform) => platform.carrier !== index)];
	}

	/** Whether someone has someone else riding on them */
	function isCarrying(index: number) {
		const own = platforms.find((platform) => platform.carrier === index);
		return !!own && hasRider(actors, own);
	}

	/** Who someone is riding on, if anyone */
	function carrierOf(index: number): number | null {
		const state = actors[index];
		const platform = state && platforms.find((p) => isStandingOn(state, index, p));
		return platform ? platform.carrier : null;
	}

	function dropRiders(was: number, next: number | null) {
		actors = actors.map((state, index) => {
			const carrier = carrierOf(index);
			const involved = index === was || carrier === was;
			const staying = index === next || carrier === next;
			return carrier !== null && involved && !staying ? dropThrough(state) : state;
		});
	}

	/** Whether someone is giving or getting a lift, so shouldn't wander off to chat */
	function isLifting(index: number) {
		return carrierOf(index) !== null || isCarrying(index);
	}

	function tickCharacters(dt: number) {
		const chat = conversation;
		actors = actors.map((state, index) => {
			const character = characters[index];
			const speed = character.speed?.wander ?? WALK_SPEED;
			const seat = chat?.between.indexOf(index) ?? -1;
			if (chat && seat !== -1) {
				// Walk over to their spot (so they're not on top of each other), then
				// stand and chat. The player's character too, if they started it.
				return gather(state, chat.spots[seat], chat.spots[1 - seat], speed, dt);
			}
			if (index === controlled && dialogue) {
				// Stand still, turned toward whoever they're talking to
				if (dialogue.listener === null) {
					// Bonked something: come back down and stand there
					return control(state, character, NO_KEYS, dt, maxX, ledgesFor(index));
				}
				return gather(state, state.x, leftOf(dialogue.listener), speed, dt);
			}
			if (index === controlled) {
				return control(state, character, held, dt, maxX, ledgesFor(index));
			}
			if (index === offering && controlled !== null) {
				// Stand still, turned toward the player's character
				return gather(state, state.x, leftOf(controlled), speed, dt);
			}
			if (reducedMotion) {
				return state;
			}
			if (controlled !== null && carrierOf(index) === controlled) {
				// Getting a lift from the player: sit tight and enjoy the ride
				return control(state, character, NO_KEYS, dt, maxX, ledgesFor(index));
			}
			if (isCarrying(index)) {
				// Stand still while someone's riding, so they can hop off
				return control(state, character, NO_KEYS, dt, maxX, ledgesFor(index));
			}
			// On their own they only hop up onto underlines, not onto anyone
			const footing = carrierOf(index) === null ? ledges : ledgesFor(index);
			return step(state, character, dt, maxX, Math.random, footing);
		});
		held.jump = false;
	}

	function tickCloud(dt: number) {
		if (!cloud) {
			return;
		}
		let next = cloud;
		const chat = conversation;
		const seat = chat?.between.indexOf(cloudIndex) ?? -1;
		const here = { x: next.x, y: next.y };
		if (controlled === cloudIndex && dialogue) {
			// Hold still, turned toward whoever it's talking to
			next = approach(next, here, leftOf(dialogue.listener ?? cloudIndex), dt, sky);
		} else if (controlled === cloudIndex) {
			next = controlCloud(next, cloudHeld, dt, sky);
		} else if (offering === cloudIndex && controlled !== null) {
			// Stop and turn toward the player's character, to talk
			next = approach(next, here, leftOf(controlled), dt, sky);
		} else if (chat && hover && seat !== -1) {
			next = approach(next, hover, chat.spots[1 - seat], dt, sky);
		} else if (isCarrying(cloudIndex)) {
			// Hold still while someone's riding it, so they can hop off
			next = approach(next, here, next.facing === 'left' ? next.x - 1 : next.x + 1, dt, sky);
		} else if (!reducedMotion) {
			next = stepCloud(next, dt, sky);
			// Now and then it rains on its own, but only on a letter
			if (wantsToRain(next, dt)) {
				const { length, letter } = aim(next);
				if (letter) {
					next = startRain(next, length);
					showersLeft = Math.max(0, showersLeft - 1);
				}
			}
		}
		cloud = isShowering(next) ? water(next) : next;
	}

	function startChats(dt: number) {
		if (conversation || cooldown > 0 || reducedMotion) {
			return;
		}
		const free = actors.map(
			(_, index) => index !== controlled && index !== offering && !isLifting(index)
		);
		const between = findChatPartners(actors, free, dt);
		if (between) {
			const [a, b] = between;
			const bounds = chatBounds(actors[a], ledges, maxX);
			conversation = startConversation(between, chatSpots(actors[a], actors[b], bounds));
			return;
		}
		// The cloud drops by to chat with someone when it's floating about on its
		// own, once it's had its few showers since the last visit
		const busy = controlled === cloudIndex || offering === cloudIndex || isLifting(cloudIndex);
		if (!cloud || busy || isShowering(cloud) || showersLeft > 0) {
			return;
		}
		const partner = findCloudPartner(cloud.x + CLOUD_WIDTH / 2, actors, free, SIZE, dt);
		if (partner !== null) {
			const them = actors[partner];
			hover = chatHover(cloud, them.x, SIZE, feetInSky(them), sky);
			showersLeft = showersBeforeChat();
			conversation = startConversation([partner, cloudIndex], [them.x, hover.x]);
		}
	}

	function tick(dt: number) {
		cooldown = Math.max(0, cooldown - dt);

		if (conversation) {
			conversation = advanceConversation(conversation, hasGathered(conversation), dt);
			if (isFinished(conversation)) {
				stopChatting();
			}
		}

		const before = measurePlatforms();
		platforms = before;
		tickCharacters(dt);
		checkBonks();
		tickPops(dt);
		updateOffer();
		tickCloud(dt);
		// Riders move with whatever they're riding, and anything rising up
		// through someone lifts them onto it. The cloud, while steered, picks up
		// anyone it rises into.
		const grabber = controlled === cloudIndex ? cloudIndex : null;
		actors = carry(actors, before, measurePlatforms(), maxX, grabber);
		platforms = measurePlatforms();
		startChats(dt);
		fader?.tick(dt);
		if (dialogue) {
			dialogue = reducedMotion ? finishTyping(dialogue) : typeOut(dialogue, dt);
		}
	}

	$effect(() => {
		if (!ready) {
			return;
		}

		const start = untrack(() =>
			characters.map((_, index) => actors[index] ?? createCharacter(maxX))
		);
		const startCloud = untrack(() => (text ? (cloud ?? createCloud(sky)) : null));

		if (!animate) {
			// Stay put and hold still
			actors = start.map((state) => ({ ...state, mode: 'idle', elapsed: 0 }));
			cloud = startCloud && { ...startCloud, mode: 'float', nextBlink: Infinity };
			conversation = null;
			hover = null;
			// Nothing's moving to finish a fade, so settle any on their final colour
			untrack(() => fader?.finish());
			return;
		}

		actors = start;
		cloud = startCloud;
		let last = performance.now();
		let id = requestAnimationFrame(function frame(now) {
			// Cap the step so returning to a background tab doesn't teleport them
			const dt = Math.min((now - last) / 1000, 0.1);
			last = now;
			tick(dt);
			id = requestAnimationFrame(frame);
		});

		return () => cancelAnimationFrame(id);
	});
</script>

<svelte:window
	{onkeydown}
	{onkeyup}
	{onpointerdown}
	onblur={releaseKeys}
	onresize={() => remeasure()}
/>

{#snippet speechBubble(bubble: keyof typeof BUBBLE_COLUMNS, left: number)}
	<span
		class="bubble"
		aria-hidden="true"
		data-testid="speech-bubble"
		data-bubble={bubble}
		style:left="{left}px"
		style:width="{SIZE}px"
		style:height="{SIZE}px"
		style:background-size="{BUBBLE_COUNT * SIZE}px {SIZE}px"
		style:background-position="{-BUBBLE_COLUMNS[bubble] * SIZE}px 0"
	></span>
{/snippet}

{#if text}
	<!-- The cloud's sky: from a little above the top of the text down to the grass. Drawn first,
	     so the characters stand in front of the cloud. -->
	<div class="sky" style:height="{skyHeight}px" bind:this={skyElement} data-testid="cloud-sky">
		{#each pops as pop (pop.id)}
			<span
				class="popped"
				aria-hidden="true"
				data-testid="popped-letter"
				style:left="{pop.left}px"
				style:top="{pop.top}px"
				style:height="{pop.height}px"
				style:line-height="{pop.height}px"
				style:font-family={pop.font.family}
				style:font-size={pop.font.size}
				style:font-weight={pop.font.weight}
				style:color={pop.color}
				style:animation-duration="{POP_TIME}s"
			>
				{pop.text}
			</span>
		{/each}
		{#if cloud}
			{@const fallen = rainHeight(cloud)}
			{@const pressed = controlled === cloudIndex}
			{@const bubble = bubbleFor(cloudIndex)}
			<button
				bind:this={cloudButton}
				type="button"
				class="character cloud"
				data-testid="cloud"
				data-mode={cloud.mode}
				aria-pressed={pressed}
				aria-label={CLOUD_NAME}
				aria-describedby="{hintID}-cloud"
				title={pressed
					? undefined
					: 'Click to control the cloud: arrow keys or WASD to float, hold Shift or Space to rain, E to talk to someone nearby'}
				onclick={() => takeControl(cloudIndex)}
				style:width="{CLOUD_WIDTH}px"
				style:height="{CLOUD_HEIGHT}px"
				style:transform="translate({Math.round(cloud.x)}px, {Math.round(cloud.y) +
					bobOffset(cloud)}px)"
			>
				{#if fallen > 0}
					<span
						class="rain"
						data-testid="rain"
						style:left="{RAIN_LEFT}px"
						style:top="{RAIN_TOP}px"
						style:width="{RAIN_WIDTH}px"
						style:height="{Math.round(fallen)}px"
						style:background-size="{RAIN_FRAMES * RAIN_WIDTH}px {RAIN_HEIGHT}px"
						style:background-position="{-rainFrame(cloud) * RAIN_WIDTH}px bottom"
					></span>
				{/if}
				<span
					class="cloud-sprite"
					style:background-size="{CLOUD_FRAMES * CLOUD_WIDTH}px {CLOUD_HEIGHT}px"
					style:background-position="{-cloudFrame(cloud) * CLOUD_WIDTH}px 0"
					style:transform={cloud.facing === 'left' ? 'scaleX(-1)' : undefined}
				></span>
				{#if bubble}
					{@render speechBubble(bubble, (CLOUD_WIDTH - SIZE) / 2)}
				{/if}
			</button>
			<span id="{hintID}-cloud" class="sr-only">
				Press to control the cloud. Then use the arrow keys or W, A, S and D to float around, and
				hold Shift or Space to rain. When someone nearby shows a speech bubble, press E to talk to
				them. Press Escape to let go.
			</span>
		{/if}
	</div>
{/if}

{#if dialogue}
	{@const place = textboxPlacement(dialogue)}
	{@const typed = typedText(dialogue)}
	<!-- Shown to the eye; screen readers hear it from the live region below. Clicking it
	     or pressing E, Enter or Space turns the page. -->
	<div
		bind:this={textbox}
		class="textbox"
		aria-hidden="true"
		data-testid="textbox"
		style:left="{place.left}px"
		style:width="{place.width}px"
		style:bottom="calc(100% + {place.bottom}px)"
	>
		<span class="speaker">{dialogueLine(dialogue).speaker}</span>
		<!-- The rest of the line is laid out but hidden, so the box doesn't grow as it types -->
		{typed.shown}<span class="untyped">{typed.hidden}</span>
		{#if isTyped(dialogue)}
			<span class="more">▼</span>
		{/if}
	</div>
{/if}
<div class="sr-only" aria-live="polite">
	{#if dialogue}
		{dialogueLine(dialogue).speaker}: {dialogueLine(dialogue).text}. Press E to continue.
	{/if}
</div>

<!-- Sits one sprite pixel low so the characters' bottom outline overlaps the top of the grass -->
<div
	class="track"
	style:height="{SIZE}px"
	style:bottom="calc(100% - {SCALE}px)"
	bind:clientWidth={width}
	bind:this={track}
	data-testid="character-track"
>
	{#each actors as current, index (characters[index].name)}
		{@const character = characters[index]}
		{@const frame = frameFor(current, character)}
		{@const shape = SHAPE_SCALES[shapeFor(current)]}
		{@const pressed = controlled === index}
		{@const bubble = bubbleFor(index)}
		<button
			bind:this={buttons[index]}
			type="button"
			class="character"
			data-testid="character"
			data-name={character.name}
			data-mode={current.mode}
			aria-pressed={pressed}
			aria-label={character.name}
			aria-describedby="{hintID}-{index}"
			title={pressed
				? undefined
				: `Click to control ${character.name}: ← → or A D to walk, ↑, W or Space to jump${downHint(character)}, E to talk to someone nearby`}
			onclick={() => takeControl(index)}
			style:width="{SIZE}px"
			style:height="{SIZE}px"
			style:transform="translate({snap(current.x)}px, {-snap(current.y)}px)"
		>
			<span
				class="sprite"
				style:background-image="url('{character.src}')"
				style:background-size="{character.columns * SIZE}px {character.rows * SIZE}px"
				style:background-position="{-frame.column * SIZE}px {-frame.row * SIZE}px"
				style:transform="scale({frame.mirror ? -shape.x : shape.x}, {shape.y})"
			></span>
			{#if bubble}
				{@render speechBubble(bubble, 0)}
			{/if}
		</button>
		<span id="{hintID}-{index}" class="sr-only">
			Press to control {character.name}. Then use the left and right arrows or A and D to walk, and
			the up arrow, W or Space to jump{downDescription(character)}. When someone nearby shows a
			speech bubble, press E to talk to them. Press Escape to let go.
		</span>
	{/each}
</div>

<style>
	.track,
	.sky {
		position: absolute;
		inset-inline: 0;
		pointer-events: none;
	}

	/* Above the grass, up to the top of the text */
	.sky {
		bottom: 100%;
	}

	.character {
		position: absolute;
		bottom: 0;
		left: 0;
		display: block;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		pointer-events: auto;
	}

	/* While looking for the letters behind them */
	.track:global(.see-through) .character,
	.sky:global(.see-through) .character {
		pointer-events: none;
	}

	.cloud {
		top: 0;
		bottom: auto;
	}

	.character:focus-visible {
		/* Matches the text around them, so it shows on a light or dark background */
		outline: 2px solid currentColor;
		outline-offset: 4px;
	}

	/* Once they're being controlled, the outline just gets in the way */
	.character[aria-pressed='true']:focus-visible {
		outline: none;
	}

	.sprite {
		display: block;
		width: 100%;
		height: 100%;
		background-repeat: no-repeat;
		image-rendering: pixelated;
		/* Squash down into the grass, not toward the middle */
		transform-origin: bottom center;
	}

	/* A bonked letter hopping up and settling back, over the hidden original */
	.popped {
		position: absolute;
		white-space: pre;
		animation-name: letter-pop;
		animation-timing-function: ease-out;
		animation-fill-mode: both;
	}

	@keyframes letter-pop {
		0% {
			transform: translateY(0);
		}
		35% {
			transform: translateY(-10px);
		}
		75% {
			transform: translateY(1px);
		}
		100% {
			transform: translateY(0);
		}
	}

	.cloud-sprite,
	.rain {
		position: absolute;
		image-rendering: pixelated;
	}

	.cloud-sprite {
		inset: 0;
		background-image: url('/cloud.png');
		background-repeat: no-repeat;
	}

	/* Tiles down from the cloud to whatever it lands on, behind the cloud's base */
	.rain {
		background-image: url('/rain.png');
		background-repeat: repeat-y;
		pointer-events: none;
	}

	/* Floats just above their head, unaffected by facing or squashing */
	.bubble {
		position: absolute;
		bottom: calc(100% + 2px);
		background-image: url('/speech-bubbles.png');
		background-repeat: no-repeat;
		image-rendering: pixelated;
		pointer-events: none;
		/* Grows out of its tail, which points down at the speaker */
		transform-origin: bottom center;
		/* A few chunky steps rather than a smooth tween, to suit the pixel art */
		animation: bubble-in 0.24s steps(4, end) both;
	}

	@keyframes bubble-in {
		0% {
			opacity: 0;
			transform: translateY(4px) scale(0.25);
		}
		60% {
			opacity: 1;
			transform: translateY(-2px) scale(1.125);
		}
		100% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
	}

	/* A game-style text box: navy with a cream border, ringed in navy so it shows on
	   light and dark backgrounds alike */
	.textbox {
		position: absolute;
		z-index: 1;
		padding: 10px 16px 14px;
		border: 3px solid var(--color-dream-cream);
		background: var(--color-dream-navy);
		box-shadow: 0 0 0 3px var(--color-dream-navy);
		color: var(--color-dream-cream);
		font-size: 16px;
		line-height: 1.4;
		cursor: pointer;
		pointer-events: auto;
		user-select: none;
		animation: textbox-in 0.2s steps(3, end) both;
	}

	.speaker {
		display: block;
		margin-bottom: 2px;
		color: var(--color-dream-mint);
		font-size: 13px;
		font-weight: 600;
	}

	.untyped {
		visibility: hidden;
	}

	/* Blinks in the corner to say there's more: press E to go on */
	.more {
		position: absolute;
		right: 10px;
		bottom: 4px;
		font-size: 10px;
		animation: blink 1s steps(1, end) infinite;
	}

	@keyframes textbox-in {
		0% {
			opacity: 0;
			transform: translateY(6px);
		}
		100% {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@keyframes blink {
		50% {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bubble,
		.textbox,
		.more {
			animation: none;
		}
	}
</style>
