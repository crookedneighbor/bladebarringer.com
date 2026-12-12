<script lang="ts">
	import { untrack } from 'svelte';
	import Achievements, { type Owner } from './Achievements.svelte';
	import { PLAYER } from './achievements';
	import { AchievementTracker } from './achievementTracker.svelte';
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
		isOver,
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
		typeOut,
		typedText,
		type Dialogue
	} from './dialogue';
	import {
		HEAD_HEIGHT,
		carry,
		cloudPlatform,
		hasRider,
		headPlatform,
		isStandingOn,
		type Platform
	} from './carry';
	import { measureBlocks, measureLedges, type Block } from './ledges';
	import { FADE_STEPS, LetterFader, letterAt, letterBelow, pickMarkOf } from './letters';
	import {
		dropLetter,
		floorBelow,
		heldBy,
		moveLetters,
		restingLedges,
		type Ink,
		type LetterLedge,
		pickUp,
		type LooseLetter
	} from './pickup';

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
	let underlines: Ledge[] = [];
	/** Letters that can be picked up (data-pick), which characters can stand on */
	let blocks: Block[] = [];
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
	/** How a letter looks on the page, to draw a copy of it */
	type Look = {
		font: { family: string; size: string; weight: string };
		color: string;
		/** The height of its line box, and from the bottom of that up to the bottom of the letter */
		height: number;
		gap: number;
		/** The size of the letter itself, to stand on once it's dropped */
		ink: Ink;
	};
	/** Letters lifted out of the text, carried or lying on the floor */
	let loose = $state.raw<LooseLetter<Range>[]>([]);
	let looseCount = 0;
	/** How each loose letter looks, by id. Set before the letter's added, so it needn't be reactive. */
	const looks: Record<number, Look> = {};
	/** The letters lying on the floor, as ledges to stand on */
	let letterLedges: LetterLedge[] = [];
	/** Leaves a faint ghost where a picked-up letter was, with ::highlight(picked) in app.css */
	let picked: Highlight | null = null;
	let measureCanvas: HTMLCanvasElement | null = null;
	const hintID = $props.id();
	const achievements = new AchievementTracker();
	/** Whether the achievements book is open */
	let achievementsOpen = $state(false);
	/** The newest achievement to announce, in a bubble over whoever it's about */
	let achievementToast = $derived(achievements.toasts[0]);
	let toastWidth = $state(0);
	/** The achievements book's tabs: yours, then each character's, with their sprite */
	let owners = $derived<Owner[]>([
		{ name: PLAYER, label: 'You' },
		...characters.map((character) => ({
			name: character.name,
			label: character.name,
			icon: {
				src: character.src,
				width: SIZE,
				height: SIZE,
				size: `${character.columns * SIZE}px ${character.rows * SIZE}px`
			}
		})),
		...(text
			? [
					{
						name: CLOUD_NAME,
						label: CLOUD_NAME,
						icon: {
							src: '/cloud.png',
							width: CLOUD_WIDTH,
							height: CLOUD_HEIGHT,
							size: `${CLOUD_FRAMES * CLOUD_WIDTH}px ${CLOUD_HEIGHT}px`
						}
					}
				]
			: [])
	]);
	// The book takes over the keyboard while it's open, so let go of any held keys
	$effect(() => {
		if (achievementsOpen) {
			untrack(releaseKeys);
		}
	});
	// What was earned on earlier visits, once in the browser
	$effect(() => {
		achievements.load();
	});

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

	/** Measure the letters to stand on again, say once one's been picked up and left a gap */
	function remeasureBlocks(heading = text) {
		const area = track;
		// Not reactive: this runs inside effects, and the loose letters change every frame
		blocks = heading && area ? untrack(() => measureBlocks(heading, area, SIZE, isLoose)) : [];
		ledges = [...underlines, ...blocks];
	}

	function remeasure(heading = text) {
		if (!track) {
			return;
		}
		// Unlike the grass, the sprite stands right on top of an underline
		underlines = measureLedges(track, SIZE, 0);
		remeasureBlocks(heading);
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
		picked = new Highlight();
		picked.priority = 2;
		CSS.highlights.set('picked', picked);
		return () => {
			for (const name of names) {
				CSS.highlights.delete(name);
			}
			CSS.highlights.delete('bonked');
			CSS.highlights.delete('picked');
			fader = null;
			bonked = null;
			picked = null;
		};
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

	/** How a letter on the page looks: its font, its colour (rained on or not) and its line box */
	function letterLook(letter: Range): Look {
		const rect = letter.getBoundingClientRect();
		const style = getComputedStyle(letter.startContainer.parentElement ?? document.body);
		const shade = fader?.shadeOf(letter) ?? 0;
		const color = shade
			? `color-mix(in oklab, var(--color-dream-teal) ${(shade / FADE_STEPS) * 100}%, var(--color-dream-navy))`
			: style.color;
		const font = { family: style.fontFamily, size: style.fontSize, weight: style.fontWeight };
		return {
			font,
			color,
			height: rect.height,
			...measureGlyph(letter.toString(), font, rect.height)
		};
	}

	/**
	 * How big a letter's ink is, and how far its bottom is above the bottom of
	 * its line box, so a copy of it can sit right on someone's head or the floor
	 */
	function measureGlyph(letter: string, font: Look['font'], height: number) {
		measureCanvas ??= document.createElement('canvas');
		const context = measureCanvas.getContext('2d');
		if (!context) {
			return { gap: 0, ink: { width: height / 2, height: height / 2 } };
		}
		context.font = `${font.weight} ${font.size} ${font.family}`;
		const metrics = context.measureText(letter);
		const ascent = metrics.fontBoundingBoxAscent;
		const descent = metrics.fontBoundingBoxDescent;
		// The text sits in the middle of its line box, on its baseline
		const baseline = (height - (ascent + descent)) / 2 + ascent;
		const ink = {
			width: metrics.actualBoundingBoxLeft + metrics.actualBoundingBoxRight,
			height: metrics.actualBoundingBoxAscent + metrics.actualBoundingBoxDescent
		};
		return { gap: Math.max(0, height - (baseline + metrics.actualBoundingBoxDescent)), ink };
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
		const { font, color } = letterLook(letter);
		pops.push({
			id: popCount++,
			letter,
			text: letter.toString(),
			left: rect.left - sky.left,
			top: rect.top - sky.top,
			height: rect.height,
			font,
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
	 * Anyone jumping up into a letter marked with data-pick bonks it, like a
	 * block: they stop and fall back down, and it pops. Carrying a letter, the
	 * player's character puts it back by bonking its empty spot. Every other
	 * letter lets them through.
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
			if (!letter || !pickMarkOf(letter)) {
				return;
			}
			const carrying = heldBy(loose, index);
			const putBack = !!carrying && sameLetterAs(letter, carrying.letter);
			// An empty spot only stops whoever's carrying its letter
			if (isLoose(letter) && !putBack) {
				return;
			}
			actors[index] = bonk(state);
			if (carrying && putBack) {
				putLetterBack(carrying);
				popLetter(letter);
			} else {
				popLetter(letter);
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
			achievements.record({
				what: 'rain',
				character: CLOUD_NAME,
				byPlayer: controlled === cloudIndex
			});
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

	function isLoose(letter: Range) {
		return loose.some((piece) => sameLetterAs(piece.letter, letter));
	}

	/** Where a carried letter sits: on top of its holder's head */
	function headOf(holder: number) {
		const state = actors[holder];
		return state ? { x: snap(state.x) + SIZE / 2, y: snap(state.y) + HEAD_HEIGHT } : null;
	}

	/** E with nobody to talk to: drop the letter they're carrying */
	function useLetter() {
		if (controlled === null || controlled === cloudIndex) {
			return;
		}
		const index = controlled;
		const state = actors[index];
		if (!state) {
			return;
		}
		const carrying = heldBy(loose, index);
		if (carrying) {
			// Onto whatever's below: an underline, a letter, or the grass
			const floor = floorBelow([...ledges, ...letterLedges], state.x, state.y);
			loose = loose.map((piece) => (piece === carrying ? dropLetter(piece, floor) : piece));
			updateLetterLedges();
		}
	}

	function updateLetterLedges() {
		letterLedges = restingLedges(loose, (id) => looks[id]?.ink, SIZE);
	}

	/** Put a carried letter back in the text where it came from */
	function putLetterBack(piece: LooseLetter<Range>) {
		picked?.delete(piece.letter);
		loose = loose.filter((other) => other.id !== piece.id);
		delete looks[piece.id];
		remeasureBlocks();
		updateLetterLedges();
	}

	/** Lift a letter out of the text onto someone's head, leaving a ghost of it behind */
	function liftLetter(letter: Range, holder: number) {
		const head = headOf(holder);
		if (!head) {
			return;
		}
		const id = looseCount++;
		looks[id] = letterLook(letter);
		const piece = { id, letter, text: letter.toString(), holder, ...head, vy: 0, floor: 0 };
		loose = [...loose, piece];
		picked?.add(letter);
		remeasureBlocks();
		const word = pickMarkOf(letter);
		if (word && isEmptied(word)) {
			achievements.record({
				what: 'emptyWord',
				character: nameOf(holder),
				byPlayer: true,
				target: word.textContent?.trim()
			});
		}
	}

	/** Whether every letter of a word that can be picked up is out of it at once */
	function isEmptied(word: HTMLElement) {
		const letters = (word.textContent ?? '').replace(/\s/g, '').length;
		const taken = loose.filter((piece) => pickMarkOf(piece.letter) === word).length;
		return letters > 0 && taken >= letters;
	}

	/** The letter someone's standing on, if any */
	function blockUnder(index: number): Block | undefined {
		const state = actors[index];
		if (!state?.grounded) {
			return undefined;
		}
		return blocks.find((block) => isOver(block, state.x) && Math.abs(block.height - state.y) < 1);
	}

	/** The dropped letter someone's standing on, if any */
	function droppedUnder(index: number): LooseLetter<Range> | undefined {
		const state = actors[index];
		if (!state?.grounded) {
			return undefined;
		}
		const ledge = letterLedges.find(
			(other) => isOver(other, state.x) && Math.abs(other.height - state.y) < 1
		);
		return ledge && loose.find((piece) => piece.id === ledge.id);
	}

	/**
	 * The letter the player's character could pick up from under their feet:
	 * one in the text, or one they dropped
	 */
	function letterToPick(): { block?: Block; dropped?: LooseLetter<Range> } | undefined {
		if (controlled === null || controlled === cloudIndex || dialogue) {
			return undefined;
		}
		if (heldBy(loose, controlled)) {
			return undefined;
		}
		const dropped = droppedUnder(controlled);
		if (dropped) {
			return { dropped };
		}
		const block = blockUnder(controlled);
		return block && { block };
	}

	/**
	 * E: turn the text box's page; pick up the letter underfoot (in the text,
	 * or one they dropped); talk with whoever's offering; or drop a letter
	 */
	function interact() {
		const underfoot = letterToPick();
		if (dialogue) {
			talk();
		} else if (underfoot && controlled !== null) {
			const holder = controlled;
			if (underfoot.dropped) {
				const lying = underfoot.dropped;
				loose = loose.map((piece) => (piece.id === lying.id ? pickUp(piece, holder) : piece));
				updateLetterLedges();
			} else if (underfoot.block) {
				liftLetter(underfoot.block.letter, holder);
			}
		} else if (offering !== null) {
			talk();
		} else {
			useLetter();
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
		achievements.record({ what: 'control', character: nameOf(index), byPlayer: true });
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
		const middle = (center(talking.starter) + center(talking.listener)) / 2;
		const boxWidth = Math.min(TEXTBOX_WIDTH, width);
		const left = Math.min(Math.max(middle - boxWidth / 2, 0), width - boxWidth);
		// Above whoever's talking, wherever they're standing: up on an underline,
		// or the cloud up in the sky
		const above = (index: number) =>
			index === cloudIndex
				? skyHeight - (cloud?.y ?? skyHeight) + 8
				: snap(actors[index]?.y ?? 0) + TEXTBOX_RAISE;
		return {
			left,
			width: boxWidth,
			bottom: Math.max(above(talking.starter), above(talking.listener))
		};
	}

	/** The speech bubble over a character: their line in a chat, or an offer to chat */
	function bubbleFor(index: number): Bubble | undefined {
		if (line?.speaker === index) {
			return line.bubble;
		}
		// Standing on a letter, E picks it up rather than talking
		const underfoot = letterToPick();
		if (underfoot) {
			return index === controlled ? 'talk' : undefined;
		}
		// No need to offer once they're talking
		return index === offering && !dialogue ? 'talk' : undefined;
	}

	function buttonFor(index: number) {
		return index === cloudIndex ? cloudButton : buttons[index];
	}

	function onkeydown(event: KeyboardEvent) {
		if (controlled === null || achievementsOpen || event.metaKey || event.ctrlKey || event.altKey) {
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
				interact();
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

	/**
	 * Where an achievement's bubble goes: centred over the head of whoever it's
	 * about (above any speech bubble), in pixels from the left and up from the
	 * bottom of the strip
	 */
	function toastAnchor(name: string): { center: number; bottom: number } | null {
		if (name === CLOUD_NAME) {
			return cloud
				? {
						center: cloud.x + CLOUD_WIDTH / 2,
						bottom: skyHeight + SCALE - (cloud.y + bobOffset(cloud)) + 6
					}
				: null;
		}
		const index = characters.findIndex((character) => character.name === name);
		const state = actors[index];
		if (!state) {
			return null;
		}
		const above = bubbleFor(index) ? SIZE + 8 : 6;
		return { center: snap(state.x) + SIZE / 2, bottom: snap(state.y) + SIZE + above };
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
		const riding = platforms.filter((platform) => platform.carrier !== index);
		return [...ledges, ...letterLedges, ...riding];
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
			const footing = carrierOf(index) === null ? [...ledges, ...letterLedges] : ledgesFor(index);
			const next = step(state, character, dt, maxX, Math.random, footing);
			noticeOnTheirOwn(character.name, state, next);
			return next;
		});
		held.jump = false;
	}

	/** Count what a character does on their own toward their achievements: naps, and landing on platforms */
	function noticeOnTheirOwn(name: string, was: CharacterState, next: CharacterState) {
		if (was.mode !== 'fallAsleep' && next.mode === 'fallAsleep') {
			achievements.record({ what: 'sleep', character: name, byPlayer: false });
		}
		if (!was.grounded && next.grounded && next.y > 0) {
			achievements.record({ what: 'land', character: name, byPlayer: false });
		}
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
			next = approach(next, here, leftOf(dialogue.listener), dt, sky);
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
				// Chats only start on their own, and the player stepping in stops
				// them, so one that runs to the end was had all on their own
				const [a, b] = conversation.between.map(nameOf);
				achievements.record({ what: 'chat', character: a, target: b, byPlayer: false });
				achievements.record({ what: 'chat', character: b, target: a, byPlayer: false });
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
		if (loose.length > 0) {
			// With reduced motion, dropped letters land straight away
			loose = moveLetters(loose, headOf, reducedMotion ? 1 : dt);
			updateLetterLedges();
		}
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

<Achievements tracker={achievements} {owners} bind:open={achievementsOpen} />

<!-- Sits one sprite pixel low so the characters' bottom outline overlaps the top of the grass -->
<div
	class="track"
	style:height="{SIZE}px"
	style:bottom="calc(100% - {SCALE}px)"
	bind:clientWidth={width}
	bind:this={track}
	data-testid="character-track"
>
	{#each loose as piece (piece.id)}
		{@const look = looks[piece.id]}
		<span
			class="loose-letter"
			aria-hidden="true"
			data-testid="loose-letter"
			style:left="{piece.x}px"
			style:bottom="{piece.y - look.gap}px"
			style:height="{look.height}px"
			style:line-height="{look.height}px"
			style:font-family={look.font.family}
			style:font-size={look.font.size}
			style:font-weight={look.font.weight}
			style:color={look.color}
		>
			{piece.text}
		</span>
	{/each}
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
	{#if achievementToast}
		{@const anchor = toastAnchor(achievementToast.character)}
		{#if anchor}
			{@const left = Math.min(Math.max(anchor.center - toastWidth / 2, 0), width - toastWidth)}
			{#key achievementToast.id}
				<div
					class="achievement-toast"
					aria-hidden="true"
					data-testid="achievement-toast"
					bind:offsetWidth={toastWidth}
					style:left="{left}px"
					style:bottom="{anchor.bottom}px"
				>
					<span class="toast-star" aria-hidden="true">★</span>
					<span class="toast-text">
						<span class="toast-label">Achievement</span>
						<span class="toast-title">{achievementToast.achievement.title}</span>
					</span>
					<span class="toast-tail" style:left="{anchor.center - left}px"></span>
				</div>
			{/key}
		{/if}
	{/if}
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
	/* A letter lifted out of the text, centred on whoever's carrying it */
	.loose-letter {
		position: absolute;
		white-space: pre;
		transform: translateX(-50%);
	}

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

	/* An achievement, in a bubble over whoever it's about, pointing down at them */
	.achievement-toast {
		position: absolute;
		z-index: 2;
		display: flex;
		align-items: center;
		gap: 8px;
		padding: 6px 12px;
		border: 3px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		color: var(--color-dream-navy);
		white-space: nowrap;
		pointer-events: none;
		transform-origin: bottom center;
		animation:
			bubble-in 0.24s steps(4, end) both,
			toast-out 0.2s steps(3, end) 3.8s forwards;
	}

	.toast-star {
		flex-shrink: 0;
		color: var(--color-dream-teal);
		font-size: 18px;
		line-height: 1;
	}

	.toast-text {
		display: flex;
		flex-direction: column;
		line-height: 1.25;
	}

	.toast-label {
		color: var(--color-dream-teal);
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
	}

	.toast-title {
		font-size: 15px;
		font-weight: 600;
	}

	.toast-tail {
		position: absolute;
		bottom: -9px;
		width: 12px;
		height: 12px;
		border-right: 3px solid var(--color-dream-navy);
		border-bottom: 3px solid var(--color-dream-navy);
		background: var(--color-dream-cream);
		transform: translateX(-50%) rotate(45deg);
	}

	@keyframes toast-out {
		100% {
			opacity: 0;
		}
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
		.more,
		.achievement-toast {
			animation: none;
		}
	}
</style>
