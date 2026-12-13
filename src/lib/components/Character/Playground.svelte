<script lang="ts">
	import { untrack } from 'svelte';
	import Achievements, { type Owner } from './Achievements.svelte';
	import { ACHIEVEMENTS, PLAYER, ownerOf } from './achievements';
	import { AchievementTracker } from './achievementTracker.svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import {
		FRAME_SIZE,
		LANDING_SQUASH_TIME,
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
		advance as advanceGrapple,
		curl,
		curled,
		earsTo,
		findHold,
		reeledTo,
		release,
		type Aim,
		type Grapple,
		type Point
	} from './grapple';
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
		isTired,
		sink,
		TIRED_HOLD_TIME,
		TIRED_REST_TIME,
		tire,
		CARRY_STAMINA,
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
		showersBeforeChat,
		gather,
		isFinished,
		startConversation,
		type Bubble,
		type Conversation
	} from './conversation';
	import {
		HEAD_HEIGHT,
		RIDE_HEIGHT,
		carry,
		cloudPlatform,
		findGrabbable,
		grab,
		hangFrom,
		hasRider,
		headPlatform,
		isRightAbove,
		isStandingOn,
		pickUpFrom,
		type Platform
	} from './carry';
	import { measureBlocks, measureLedges, type Block } from './ledges';
	import {
		FADE_STEPS,
		LetterFader,
		letterAt,
		letterBelow,
		letterKey,
		letterKeys,
		pickMarkOf,
		lettersIn,
		replaceLetter,
		wordReads
	} from './letters';
	import type { AstronautSky } from '../Astronaut/astronautSky.svelte';
	import {
		dropLetter,
		floorBelow,
		heldBy,
		moveLetters,
		restingLedges,
		spelledWords,
		type Ink,
		type LetterLedge,
		pickUp,
		type LooseLetter
	} from './pickup';

	let {
		characters,
		text,
		astronaut
	}: {
		characters: CharacterSprite[];
		/** The text above the grass. When given, a cloud floats over it and rains on it. */
		text?: HTMLElement;
		/** The astronaut flying past behind the text, if there is one, to catch and play with */
		astronaut?: AstronautSky;
	} = $props();

	// Sprites are drawn at 2× so each sheet pixel is a crisp 2×2 block
	const SCALE = 2;
	const SIZE = FRAME_SIZE * SCALE;
	const BUBBLE_COUNT = Object.keys(BUBBLE_COLUMNS).length;
	/**
	 * Moog's ears, at full size like its body: each frame of the ear sheet is
	 * 24×21. Where each ear's foot sits across its 64px drawing, how far down
	 * from the top of it, and how far down each body frame's head sits.
	 */
	const EAR_WIDTH = 24;
	const EAR_HEIGHT = 21;
	const EAR_BASES = [26, 37];
	/** Where the foot of each ear is in its own frame: the left ear's is further right */
	const EAR_FEET = [13, 10];
	const EAR_TOP = 15;
	const HEAD_DROP = [0, 1, 2, 0, 0, 0, 2];
	/** How much of a stretched ear is its curly tip, drawn from the ear sheet, in pixels */
	const EAR_TIP_LENGTH = 14;
	/** How far Moog's ears lean over on its head while the player holds left or right, in degrees */
	const EAR_LEAN = 30;
	/** How wide an ear's stalk is, stretched out */
	const STALK_WIDTH = 5;
	/** Coloured letters step through ::highlight(rained-1) to (rained-8), in app.css */
	const HIGHLIGHT = 'rained';
	/** How far the sky reaches above the top of the text, so the cloud can get above the first line */
	const HEADROOM = CLOUD_HEIGHT + 8;

	let width = $state(0);
	let actors = $state<CharacterState[]>([]);
	let cloud = $state<CloudState | null>(null);
	/** How much longer the cloud can carry someone before it's too tired to rise, in seconds */
	let stamina = CARRY_STAMINA;
	/**
	 * How long it's been sinking under someone's weight, in seconds: too long,
	 * and it drops them
	 */
	let tiredFor = 0;
	/** How much longer it's worn out, in seconds: it can't pick anyone up until it's rested */
	let restLeft = $state(0);
	/** Whether it's worn out, shown by its tired face */
	let cloudTired = $derived(restLeft > 0);
	/** The cloud's index wherever characters and the cloud are counted together */
	let cloudIndex = $derived(characters.length);
	// Who the user is steering, if anyone: a character's index, or cloudIndex
	let controlled = $state<number | null>(null);
	let conversation = $state<Conversation | null>(null);
	/** Who's hanging from the bottom of the cloud, being carried, if anyone */
	let hanging = $state<number | null>(null);
	/** Who the player's character is close enough to grab, if anyone */
	let reaching = $state<number | null>(null);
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
	/** How high the bottom of the text's first line is above the grass, to stand up on */
	let firstLine = Infinity;
	// Read every animation frame, so these don't need to be reactive
	const held: HeldKeys = { left: false, right: false, sleep: false, jump: false };
	/** Which way Moog's ears lean on its head: -1 left, 1 right, kept in step with `held` */
	let earLean = $state(0);
	/** Whether the jump key's held down, for Moog curling its ears up until it's let go */
	let jumpHeld = false;
	/** Moog's ears, while it's curling them up, shooting them out or being reeled in, by index */
	let grapples = $state<Record<number, Grapple>>({});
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
	/** Or who it's landing on */
	let rainFriend: number | null = null;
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
		/** How far it leans, in degrees: bonked loose letters lean more each time */
		tilt: number;
		age: number;
	};
	let pops = $state<Pop[]>([]);
	let popCount = 0;
	/**
	 * Letters the player has bonked but not yet knocked out, leaning a little
	 * further each time: drawn as a copy over the hidden original, like a pop
	 */
	type Tilt = Omit<Pop, 'id' | 'age' | 'tilt'> & { key: string; angle: number };
	let tilts = $state<Tilt[]>([]);
	/** How a letter looks on the page, to draw a copy of it */
	type Look = {
		font: { family: string; size: string; weight: string };
		color: string;
		/** The height of its line box, and from the bottom of that up to the bottom of the letter */
		height: number;
		gap: number;
		/** The size of the letter itself, to stand on once it's dropped */
		ink: Ink;
		/** How far it's tipped as it falls, in degrees: it rights itself once it lands */
		tilt?: number;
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
		...characters.filter(hasAchievements).map((character) => ({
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
	/** Whether there's anything in the book for a character: there's no page for one without */
	function hasAchievements(character: CharacterSprite) {
		return ACHIEVEMENTS.some((achievement) => ownerOf(achievement) === character.name);
	}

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
	/** Who achievements for spotting the astronaut, or watching it, are about */
	const ASTRONAUT = 'Astronaut';
	// Clicked as it flies past, or seen right across
	$effect(() => {
		return astronaut?.listen((event) => {
			if (event.type === 'spotted') {
				achievements.record({ what: 'spotAstronaut', character: ASTRONAUT, byPlayer: true });
			} else {
				achievements.record({
					what: 'flyby',
					character: ASTRONAUT,
					byPlayer: true,
					size: event.watched
				});
			}
		});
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

	/** How to steer a character, for the tooltip */
	function controlsHint(character: CharacterSprite) {
		if (character.grapple) {
			return `Click to control ${character.name}: hold ↑, W or Space to curl its ears, aim with ← → or A D, and let go to shoot them out; ↓ or S to drop down, E to pick up someone close by`;
		}
		return `Click to control ${character.name}: ← → or A D to walk, ↑, W or Space to jump${downHint(character)}, E to pick up someone close by`;
	}

	/** How to steer a character, read out once it's focused */
	function controlsDescription(character: CharacterSprite) {
		if (character.grapple) {
			return `Hold the up arrow, W or Space to curl ${character.name}'s ears, aim with the left and right arrows or A and D, and let go to shoot them out to catch hold of what's above. The down arrow or S drops down.`;
		}
		return `Use the left and right arrows or A and D to walk, and the up arrow, W or Space to jump${downDescription(character)}.`;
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

	/** How far above the grass the bottom of the first line of `heading` is */
	function measureFirstLine(heading: HTMLElement, area: HTMLElement) {
		const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const offset = node.textContent?.search(/\S/) ?? -1;
			if (offset !== -1) {
				const letter = document.createRange();
				letter.setStart(node, offset);
				letter.setEnd(node, offset + 1);
				return area.getBoundingClientRect().bottom - letter.getBoundingClientRect().bottom;
			}
		}
		return Infinity;
	}

	function remeasure(heading = text) {
		if (!track) {
			return;
		}
		// Unlike the grass, the sprite stands right on top of an underline
		underlines = measureLedges(track, SIZE, 0);
		remeasureBlocks(heading);
		replaceTilts();
		firstLine = heading ? measureFirstLine(heading, track) : Infinity;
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

	/**
	 * A word that can be picked up, as it was first written: letters put in
	 * other spots change its text, so remember it
	 */
	function wordOf(mark: HTMLElement) {
		mark.dataset.word ??= (mark.textContent ?? '').trim();
		return mark.dataset.word;
	}
	/** Every word that can be picked up, to spell out somewhere else */
	let words: string[] = [];
	$effect(() => {
		words = text ? Array.from(text.querySelectorAll<HTMLElement>('[data-pick]'), wordOf) : [];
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

	/**
	 * Take a letter out of a highlight. Highlights hold ranges, not letters,
	 * and the same letter can be in one by way of different ranges (say, one
	 * found by bonking it), so take out every range over it.
	 */
	function unhighlight(highlight: Highlight | null, letter: Range) {
		for (const range of highlight ?? []) {
			if (range instanceof Range && sameLetterAs(range, letter)) {
				highlight?.delete(range);
			}
		}
	}

	/** How a letter on the page looks: its font, its colour (rained on or not) and its line box */
	function letterLook(letter: Range): Look {
		const rect = letter.getBoundingClientRect();
		const style = getComputedStyle(letter.startContainer.parentElement ?? document.body);
		const font = { family: style.fontFamily, size: style.fontSize, weight: style.fontWeight };
		return {
			font,
			color: letterColor(letter, style),
			height: rect.height,
			...measureGlyph(letter.toString(), font, rect.height)
		};
	}

	/** A letter's colour on the page: its own, or as rained on as it is */
	function letterColor(
		letter: Range,
		style = getComputedStyle(letter.startContainer.parentElement ?? document.body)
	) {
		const shade = fader?.shadeOf(letter) ?? 0;
		return shade
			? `color-mix(in oklab, var(--color-dream-teal) ${(shade / FADE_STEPS) * 100}%, var(--color-dream-navy))`
			: style.color;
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
			tilt: tiltOf(letter),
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
			if (pop.age >= POP_TIME && !tiltOf(pop.letter)) {
				unhighlight(bonked, pop.letter);
			}
		}
		pops = pops.filter((pop) => pop.age < POP_TIME);
	}

	/** How many bonks from the player it takes to knock a letter out: one to three, decided at the first */
	const BONKS_TO_FALL = { min: 1, max: 3 };
	/** How much further a bonked letter leans each time, in degrees */
	const LEAN = 9;
	/** Bonks so far on letters the player hasn't knocked out yet, by letterKey, and which way each leans */
	let loosening: Record<string, { bonks: number; needed: number; side: 1 | -1 }> = {};

	/** How far a letter in the text leans, in degrees: 0 unless it's been bonked */
	function tiltOf(letter: Range) {
		return tilts.find((tilt) => sameLetterAs(tilt.letter, letter))?.angle ?? 0;
	}

	/**
	 * The player bonks a letter: it comes a little looser, leaning further,
	 * until it's had enough and is knocked out. Says whether it's knocked out,
	 * and how far it leans now.
	 */
	function loosen(letter: Range): { knocked: boolean; angle: number } {
		const key = text ? letterKey(text, letter) : null;
		if (key === null) {
			return { knocked: true, angle: 0 };
		}
		const { min, max } = BONKS_TO_FALL;
		const was = loosening[key] ?? {
			bonks: 0,
			needed: min + Math.floor(Math.random() * (max - min + 1)),
			side: Math.random() < 0.5 ? -1 : 1
		};
		const now = { ...was, bonks: was.bonks + 1 };
		const angle = now.side * LEAN * now.bonks;
		if (now.bonks >= now.needed) {
			return { knocked: true, angle };
		}
		loosening = { ...loosening, [key]: now };
		lean(letter, key, angle);
		return { knocked: false, angle };
	}

	/** Keep the tilted copies the colour of their letters, as the rain on them fades */
	function recolorTilts() {
		if (tilts.length === 0) {
			return;
		}
		const colors = tilts.map((tilt) => letterColor(tilt.letter));
		if (colors.some((color, index) => color !== tilts[index].color)) {
			tilts = tilts.map((tilt, index) => ({ ...tilt, color: colors[index] }));
		}
	}

	/** Lean a letter in the text: hide it and draw a tilted copy over it */
	function lean(letter: Range, key: string, angle: number) {
		const placed = placeTilt(letter);
		if (!placed || !bonked) {
			return;
		}
		tilts = [...tilts.filter((tilt) => tilt.key !== key), { ...placed, key, angle }];
		bonked.add(letter);
	}

	/** Where a tilted copy of a letter goes over it, and how it looks */
	function placeTilt(letter: Range): Omit<Tilt, 'key' | 'angle'> | null {
		if (!skyElement) {
			return null;
		}
		const rect = letter.getBoundingClientRect();
		const sky = skyElement.getBoundingClientRect();
		const { font, color } = letterLook(letter);
		return {
			letter,
			text: letter.toString(),
			left: rect.left - sky.left,
			top: rect.top - sky.top,
			height: rect.height,
			font,
			color
		};
	}

	/** Stand a letter back up straight, forgetting its bonks: it's been taken out of the text */
	function straighten(letter: Range) {
		const key = text ? letterKey(text, letter) : null;
		if (key !== null && key in loosening) {
			loosening = Object.fromEntries(Object.entries(loosening).filter(([other]) => other !== key));
		}
		if (tiltOf(letter)) {
			tilts = tilts.filter((tilt) => !sameLetterAs(tilt.letter, letter));
			unhighlight(bonked, letter);
		}
	}

	/**
	 * Put the tilted copies back over their letters, once the text has moved.
	 * Not reactive: this runs inside the effects that re-measure.
	 */
	function replaceTilts() {
		untrack(() => {
			if (tilts.length === 0) {
				return;
			}
			tilts = tilts.flatMap((tilt) => {
				const placed = placeTilt(tilt.letter);
				return placed ? [{ ...tilt, ...placed }] : [];
			});
		});
	}

	/**
	 * Anyone jumping up into a letter marked with data-pick bonks it, like a
	 * block: they stop and fall back down. Bonked by the player one to three
	 * times, leaning further each time, it's knocked out and falls; on their
	 * own, it just pops and settles back. Carrying a
	 * letter, bonking its empty spot puts it back, and bonking another empty
	 * spot puts it there instead. Every other letter lets them through.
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
			// An empty spot only stops someone carrying a letter to fill it
			if (isLoose(letter) && !carrying) {
				return;
			}
			actors[index] = bonk(state);
			achievements.record({
				what: 'bonk',
				character: nameOf(index),
				byPlayer: index === controlled
			});
			if (carrying && sameLetterAs(letter, carrying.letter)) {
				putLetterBack(carrying);
				achievements.record({
					what: 'putBack',
					character: nameOf(index),
					byPlayer: index === controlled
				});
				noticeSpaceWord(letter, index);
			} else if (carrying && isLoose(letter)) {
				putLetterIn(carrying, letter);
				achievements.record({
					what: 'rearrange',
					character: nameOf(index),
					byPlayer: index === controlled
				});
				noticeRename(letter, index);
				noticeSpaceWord(letter, index);
			} else if (index === controlled) {
				const { knocked, angle } = loosen(letter);
				if (knocked) {
					// Knocked loose, it falls to whatever's below, still leaning. Only
					// when the player does it: on their own, they'd slowly empty the heading.
					knockLetter(letter, 'below', angle);
					noticeTakenOut(letter, index, true);
					return;
				}
			}
			popLetter(letter);
		});
	}

	/** In the sky's coordinates, how far down a character's feet are */
	function feetInSky(state: CharacterState) {
		// The track sits one sprite pixel below the top of the grass, where the sky ends
		return skyHeight + SCALE - state.y;
	}

	/**
	 * Where the rain would land now: on the first letter below or someone's
	 * head, whichever's higher, or else the grass
	 */
	function aim(state: CloudState): { length: number; letter: Range | null; friend: number | null } {
		const area = skyElement?.getBoundingClientRect();
		if (!area) {
			return { length: 0, letter: null, friend: null };
		}
		const top = area.top + state.y + bobOffset(state);
		const x = area.left + state.x + CLOUD_WIDTH / 2;
		const letter = text
			? seeThrough(() => letterBelow(text, x, top + CLOUD_HEIGHT, area.bottom))
			: null;
		// Splash a little way into a letter, not on the empty space above it
		const rect = letter?.getBoundingClientRect();
		const landing = rect ? rect.top + rect.height * 0.35 : area.bottom;
		const friend = friendBelow(state, top + CLOUD_HEIGHT - area.top, landing - area.top);
		if (friend) {
			return {
				length: Math.round(area.top + friend.head - (top + RAIN_TOP)),
				letter: null,
				friend: friend.index
			};
		}
		return { length: Math.round(landing - (top + RAIN_TOP)), letter, friend: null };
	}

	/**
	 * The highest character whose head is right under the middle of the cloud,
	 * between `top` and `bottom` in the sky's coordinates, if any
	 */
	function friendBelow(
		state: CloudState,
		top: number,
		bottom: number
	): { index: number; head: number } | null {
		const x = state.x + CLOUD_WIDTH / 2;
		const heads = actors.flatMap((other, index) => {
			const left = snap(other.x);
			const head = feetInSky(other) - (characters[index]?.headHeight ?? SIZE - HEAD);
			// The middle half of the sprite, where their head is
			const under = x >= left + SIZE / 4 && x <= left + (SIZE * 3) / 4;
			return under && head >= top && head < bottom ? [{ index, head }] : [];
		});
		return heads.reduce<{ index: number; head: number } | null>(
			(highest, each) => (!highest || each.head < highest.head ? each : highest),
			null
		);
	}

	/** Every letter the cloud has rained on on its own this visit, by letterKey */
	let rainedOnAlone: Record<string, true> = {};

	/**
	 * Keep track of how much of the text the cloud has covered, for its
	 * achievements: half the letters, and every letter, on its own. Letters
	 * lifted out of the text can't be rained on, so they don't need to be.
	 */
	function countRain(letter: Range) {
		if (!text) {
			return;
		}
		const key = letterKey(text, letter);
		if (key === null) {
			return;
		}
		if (controlled === cloudIndex) {
			return;
		}
		rainedOnAlone[key] = true;
		const root = text;
		const keys = letterKeys(root);
		if (Object.keys(rainedOnAlone).length * 2 >= keys.length) {
			achievements.record({ what: 'rainHalf', character: CLOUD_NAME, byPlayer: false });
		}
		const liftedOut = loose.map((piece) => letterKey(root, piece.letter));
		if (keys.every((each) => rainedOnAlone[each] || liftedOut.includes(each))) {
			achievements.record({ what: 'rainAll', character: CLOUD_NAME, byPlayer: false });
		}
	}

	function sameLetter(a: Range | null, b: Range | null) {
		return !!a && !!b && a.startContainer === b.startContainer && a.startOffset === b.startOffset;
	}

	/** Keep the rain pointed at whatever's below, and colour letters it soaks */
	function water(state: CloudState): CloudState {
		const { length, letter, friend } = aim(state);
		const changed = friend !== rainFriend || (friend === null && !sameLetter(letter, rainTarget));
		if (changed) {
			rainTarget = letter;
			rainFriend = friend;
			rainTargetSoaked = false;
		}
		const next = aimRain(state, length, changed);
		if (isSoaked(next) && rainFriend !== null && !rainTargetSoaked) {
			rainTargetSoaked = true;
			achievements.record({
				what: 'rainOn',
				character: CLOUD_NAME,
				byPlayer: controlled === cloudIndex,
				target: nameOf(rainFriend)
			});
			if (isSleeping(actors[rainFriend])) {
				achievements.record({
					what: 'rainedOnAsleep',
					character: nameOf(rainFriend),
					byPlayer: controlled === cloudIndex || controlled === rainFriend
				});
			}
		}
		if (isSoaked(next) && rainTarget && !rainTargetSoaked) {
			fader?.add(rainTarget);
			rainTargetSoaked = true;
			achievements.record({
				what: 'rain',
				character: CLOUD_NAME,
				byPlayer: controlled === cloudIndex
			});
			countRain(rainTarget);
		}
		return next;
	}

	function releaseKeys() {
		held.left = false;
		held.right = false;
		held.sleep = false;
		held.jump = false;
		earLean = 0;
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

	function nameOf(index: number) {
		return index === cloudIndex ? CLOUD_NAME : characters[index].name;
	}

	/** Keep track of who the player's character could grab, if anyone */
	function updateReach() {
		const player = controlled;
		if (player === null || player === cloudIndex || isCarrying(player)) {
			reaching = null;
			return;
		}
		// Not anyone getting or giving a lift already
		reaching = findGrabbable(actors, player, reaching, (index) => !isLifting(index));
	}

	function isLoose(letter: Range) {
		return loose.some((piece) => sameLetterAs(piece.letter, letter));
	}

	/** Where a carried letter sits: on top of its holder's head */
	function headOf(holder: number) {
		const state = actors[holder];
		return state ? { x: snap(state.x) + SIZE / 2, y: snap(state.y) + headHeightOf(holder) } : null;
	}

	/** E with nothing else to do: drop the letter they're carrying */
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
			achievements.record({ what: 'drop', character: nameOf(index), byPlayer: true });
		}
	}

	function updateLetterLedges() {
		letterLedges = restingLedges(loose, (id) => looks[id]?.ink, SIZE);
	}

	/**
	 * What each spot in the text said to begin with, by letterKey: an empty
	 * spot's ghost always shows that, whichever letter it's waiting for
	 */
	const originals: Record<string, string> = {};

	/**
	 * Leave a ghost where a letter's been taken out of the text, showing what
	 * the spot said to begin with. A spot's only filled once it's been emptied,
	 * so the first time it's emptied it still says that.
	 */
	function leaveGhost(spot: Range) {
		straighten(spot);
		const key = text ? letterKey(text, spot) : null;
		if (key !== null) {
			originals[key] ??= spot.toString();
		}
		picked?.add(spot);
		const original = key === null ? undefined : originals[key];
		if (original !== undefined && original !== spot.toString()) {
			replaceLetter(spot, original);
			// The letters are different widths, so the text may have moved
			remeasure();
		} else {
			remeasureBlocks();
		}
	}

	/** Fill an empty spot in the text with a letter, in place of its ghost */
	function fillSpot(spot: Range, letter: string) {
		unhighlight(picked, spot);
		if (spot.toString() !== letter) {
			replaceLetter(spot, letter);
			remeasure();
		} else {
			remeasureBlocks();
		}
	}

	/** Put a carried letter back in the text where it came from */
	function putLetterBack(piece: LooseLetter<Range>) {
		loose = loose.filter((other) => other.id !== piece.id);
		fillSpot(piece.letter, piece.text);
		delete looks[piece.id];
		updateLetterLedges();
	}

	/**
	 * Put a carried letter in someone else's empty spot. That letter, wherever
	 * it is, takes the carried one's spot instead, so every letter out of the
	 * text still has a spot to go back to. That spot's ghost already shows
	 * what it said to begin with.
	 */
	function putLetterIn(piece: LooseLetter<Range>, spot: Range) {
		const owner = loose.find((other) => sameLetterAs(other.letter, spot));
		if (!owner) {
			return;
		}
		loose = loose.flatMap((other) => {
			if (other.id === piece.id) {
				return [];
			}
			return other.id === owner.id ? [{ ...other, letter: piece.letter }] : [other];
		});
		fillSpot(spot, piece.text);
		delete looks[piece.id];
		updateLetterLedges();
	}

	/** The word in the heading that's a name: changing what it says is renaming someone */
	const NAME = 'Blade';

	/** Count the player changing the name in the heading to something else */
	function noticeRename(spot: Range, index: number) {
		const word = pickMarkOf(spot);
		if (!word || wordOf(word) !== NAME) {
			return;
		}
		const reads = wordReads(word, isLoose).toLowerCase();
		if (reads !== NAME.toLowerCase()) {
			achievements.record({
				what: 'rename',
				character: nameOf(index),
				byPlayer: index === controlled,
				target: reads
			});
		}
	}

	/** Words from outer space: spelled in the heading, the astronaut can't resist them */
	const SPACE_WORDS = ['star', 'stars', 'astro', 'orbit', 'sun'];
	/** The spacey word the astronaut is on its way to knock down, if any */
	let knocking: HTMLElement | null = null;
	/** How fast a knocked letter hops up before it falls, in pixels per second */
	const KNOCK_HOP = 260;

	/** Whether the word a letter's in now says something spacey: then here comes the astronaut */
	function noticeSpaceWord(letter: Range, index: number) {
		const word = pickMarkOf(letter);
		const reads = word && wordReads(word, isLoose).toLowerCase();
		if (!word || !reads || !SPACE_WORDS.includes(reads)) {
			return;
		}
		achievements.record({
			what: 'spaceWord',
			character: nameOf(index),
			byPlayer: index === controlled,
			target: reads
		});
		const rect = word.getBoundingClientRect();
		knocking = word;
		astronaut?.launch(rect.top + rect.height / 2);
	}

	/** The astronaut, on its way through a spacey word, knocks down every letter it runs into */
	function knockLetters() {
		const word = knocking;
		if (!word) {
			return;
		}
		if (!astronaut?.flight?.aimed) {
			knocking = null;
			return;
		}
		const box = astronaut.box();
		if (!box) {
			return;
		}
		for (const letter of lettersIn(word)) {
			const rect = letter.getBoundingClientRect();
			const hit =
				rect.right > box.left &&
				rect.left < box.right &&
				rect.bottom > box.top &&
				rect.top < box.bottom;
			if (hit && !isLoose(letter)) {
				// Shoved over the way it's flying, each by a different amount
				const way = astronaut.flight.leftward ? -1 : 1;
				knockLetter(letter, 'grass', way * (12 + Math.random() * 18));
			}
		}
	}

	/**
	 * Knock a letter out of the text: it hops up and falls, leaving a ghost
	 * behind. Knocked clean through by the astronaut, it falls past the
	 * underlines all the way to the grass; bonked from below, it falls to
	 * whatever's below, like one that's dropped.
	 */
	function knockLetter(letter: Range, to: 'grass' | 'below' = 'grass', tilt = 0) {
		if (!track) {
			return;
		}
		const area = track.getBoundingClientRect();
		const rect = letter.getBoundingClientRect();
		const id = looseCount++;
		const look = { ...letterLook(letter), tilt };
		looks[id] = look;
		const x = rect.left + rect.width / 2 - area.left;
		const y = area.bottom - rect.bottom + look.gap;
		const below = to === 'grass' ? letterLedges : [...ledges, ...letterLedges];
		const floor = floorBelow(below, x - SIZE / 2, y);
		const piece = { id, letter, text: letter.toString(), holder: null, x, y, vy: KNOCK_HOP, floor };
		loose = [...loose, piece];
		leaveGhost(letter);
	}

	/** How long the cloud carries the astronaut once it's caught it, in seconds */
	const HITCH_TIME = 4;
	/** How likely the cloud is to catch the astronaut on its own, when they touch */
	const HITCH_CHANCE = 1 / 5;
	/** The flight the cloud last bumped into on its own: one chance to catch it a flight */
	let bumped: number | null = null;

	/**
	 * The cloud floating into the astronaut catches it, if its hands aren't
	 * full, and carries it for a while before it kicks off again. Steered, it
	 * always does; on its own, only now and then, deciding the first time they
	 * touch. Not one on its way to knock a word down: it's busy.
	 */
	function catchAstronaut() {
		if (!astronaut?.flight || !cloud || !skyElement) {
			return;
		}
		const area = skyElement.getBoundingClientRect();
		const left = area.left + cloud.x;
		const top = area.top + cloud.y + bobOffset(cloud);
		// Hanging on just under it, the top of its helmet tucked in
		const underside = { x: left + CLOUD_WIDTH / 2, y: top + CLOUD_HEIGHT - 4 };
		if (astronaut.isHeld) {
			astronaut.carryTo(underside);
			return;
		}
		const box = astronaut.box();
		if (!box || !astronaut.canBeCaught || astronaut.flight.aimed || hanging !== null) {
			return;
		}
		const touching =
			box.left < left + CLOUD_WIDTH &&
			box.right > left &&
			box.top < top + CLOUD_HEIGHT &&
			box.bottom > top;
		if (!touching) {
			return;
		}
		const steered = controlled === cloudIndex;
		if (!steered) {
			if (bumped === astronaut.flight.id) {
				return;
			}
			bumped = astronaut.flight.id;
			if (Math.random() >= HITCH_CHANCE) {
				return;
			}
		}
		astronaut.catch(HITCH_TIME, underside);
		achievements.record({ what: 'hitchhike', character: CLOUD_NAME, byPlayer: steered });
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
		leaveGhost(letter);
		noticeTakenOut(letter, holder, true);
	}

	/** Count someone taking a letter out of a word: it might empty it, or leave it saying something spacey */
	function noticeTakenOut(letter: Range, index: number, byPlayer: boolean) {
		noticeSpaceWord(letter, index);
		const word = pickMarkOf(letter);
		if (word && isEmptied(word)) {
			achievements.record({
				what: 'emptyWord',
				character: nameOf(index),
				byPlayer,
				target: wordOf(word)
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
		if (controlled === null || controlled === cloudIndex) {
			return undefined;
		}
		// Their head's taken, by a letter or by someone they're carrying
		if (heldBy(loose, controlled) || isCarrying(controlled)) {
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
	 * E: pick up the letter underfoot (in the text, or one they dropped); grab
	 * whoever's close by; put down whoever they're carrying; or drop a letter
	 */
	function interact() {
		const underfoot = letterToPick();
		const person = underfoot ? undefined : personToPick();
		if (underfoot && controlled !== null) {
			const holder = controlled;
			if (underfoot.dropped) {
				const lying = underfoot.dropped;
				loose = loose.map((piece) => (piece.id === lying.id ? pickUp(piece, holder) : piece));
				updateLetterLedges();
			} else if (underfoot.block) {
				liftLetter(underfoot.block.letter, holder);
			}
		} else if (person !== undefined && controlled !== null) {
			pickUpPerson(controlled, person);
		} else if (isCarrying(controlled ?? -1)) {
			putDown();
		} else {
			useLetter();
		}
	}

	/**
	 * Who the player could pick up with E: whoever their character is standing
	 * on or is close to, or whoever's right under the cloud. Not while carrying
	 * something or someone already.
	 */
	function personToPick(): number | undefined {
		if (controlled === null || heldBy(loose, controlled) || isCarrying(controlled)) {
			return undefined;
		}
		if (controlled === cloudIndex) {
			// Worn out, it has to rest before it can carry anyone again
			if (cloudTired) {
				return undefined;
			}
			const underside = cloudUnderside();
			const below = underside && actors.findIndex((state) => isRightAbove(state, underside));
			return below !== null && below !== -1 ? below : undefined;
		}
		const carrier = carrierOf(controlled);
		if (carrier !== null) {
			return carrier === cloudIndex ? undefined : carrier;
		}
		return reaching ?? undefined;
	}

	/** Pick someone up: onto the player's character's head, or up under the cloud */
	/** Everyone the cloud has carried this visit, by name */
	let passengers: string[] = [];

	function pickUpPerson(picker: number, picked: number) {
		// Being picked up interrupts their chat
		if (conversation?.between.includes(picked)) {
			stopChatting();
		}
		if (picker === cloudIndex) {
			const underside = cloudUnderside();
			if (underside) {
				hanging = picked;
				actors[picked] = hangFrom(actors[picked], underside, headHeightOf(picked));
				if (!passengers.includes(nameOf(picked))) {
					passengers = [...passengers, nameOf(picked)];
				}
				achievements.record({
					what: 'ferry',
					character: CLOUD_NAME,
					byPlayer: true,
					target: nameOf(picked),
					size: passengers.length
				});
			}
		} else if (carrierOf(picker) === picked) {
			// Standing on them: swap places, so they end up on top
			actors = pickUpFrom(actors, picker, picked, rideHeightOf(picker));
		} else {
			actors = grab(actors, picker, picked, rideHeightOf(picker));
		}
		reaching = null;
		platforms = measurePlatforms();
		achievements.record({ what: 'pickUp', character: nameOf(picker), byPlayer: true });
	}

	/** E while carrying someone: let them down, to fall to whatever's below */
	function putDown() {
		if (controlled === cloudIndex) {
			letGoOfHanging();
			return;
		}
		const carrier = controlled;
		actors = actors.map((state, index) =>
			carrierOf(index) === carrier ? dropThrough(state) : state
		);
	}

	function takeControl(index: number) {
		if (controlled === index) {
			return;
		}
		const mode = actors[index]?.mode;
		letGo(index);
		controlled = index;
		achievements.record({ what: 'control', character: nameOf(index), byPlayer: true });
		if (mode === 'asleep' || mode === 'fallAsleep') {
			achievements.record({ what: 'wake', character: nameOf(index), byPlayer: true });
		}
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
		reaching = null;
		if (index === cloudIndex) {
			cloud = cloud && releaseCloud(cloud);
		} else if (actors[index]) {
			actors[index] = releaseControl(actors[index]);
		}
	}

	/**
	 * The speech bubble over a character: their line in a chat, or over the
	 * player's character, E to pick up the letter or person there
	 */
	function bubbleFor(index: number): Bubble | undefined {
		if (line?.speaker === index) {
			return line.bubble;
		}
		if (index !== controlled) {
			return undefined;
		}
		return (letterToPick() ?? personToPick()) === undefined ? undefined : 'talk';
	}

	function buttonFor(index: number) {
		return index === cloudIndex ? cloudButton : buttons[index];
	}

	function onkeydown(event: KeyboardEvent) {
		if (controlled === null || achievementsOpen || event.metaKey || event.ctrlKey || event.altKey) {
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
			earLean = Number(held.right) - Number(held.left);
			if (key === 'jump') {
				jumpHeld = true;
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
		earLean = Number(held.right) - Number(held.left);
		if (key === 'jump') {
			jumpHeld = false;
		}
	}

	function onpointerdown(event: PointerEvent) {
		// Clicking a character or the cloud takes control of them (in their click
		// handler); clicking anything else lets go
		const target = event.target;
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
		if (name === ASTRONAUT) {
			const box = astronaut?.box();
			const area = track?.getBoundingClientRect();
			if (box && area) {
				return {
					center: (box.left + box.right) / 2 - area.left,
					bottom: area.bottom - box.top + 6
				};
			}
			// Flown off, so over whoever's being played, or the first character
			const player = controlled !== null && controlled !== cloudIndex ? controlled : 0;
			return characters[player] ? toastAnchor(characters[player].name) : null;
		}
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
		const top = sizeOf(characters[index]);
		return { center: snap(state.x) + SIZE / 2, bottom: snap(state.y) + top + above };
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

	/** Everything there is to ride on: everyone's head. The cloud carries people underneath. */
	function measurePlatforms(): Platform[] {
		return actors.map((state, index) => headPlatform(state, index, SIZE, rideHeightOf(index)));
	}

	/** How high above someone's feet anyone riding on their head stands */
	function rideHeightOf(index: number) {
		return characters[index]?.rideHeight ?? RIDE_HEIGHT;
	}

	/** How big a character's drawn: bigger ones are centred over the usual footprint */
	function sizeOf(character: CharacterSprite) {
		return character.size ?? SIZE;
	}

	/** How far a bigger character's drawing hangs out past each side of its footprint */
	function overhangOf(character: CharacterSprite) {
		return (sizeOf(character) - SIZE) / 2;
	}

	/** How far up from someone's feet the top of their head is */
	function headHeightOf(index: number) {
		return characters[index]?.headHeight ?? HEAD_HEIGHT;
	}

	/** Moog's body, for its ears: what it stands on, and how far up its head is */
	function bodyOf(index: number) {
		return { width: SIZE, height: characters[index]?.headHeight ?? SIZE };
	}

	/** The cloud, as a platform: its underside is what someone hangs from */
	function cloudUnderside(): Platform | null {
		return cloud && cloudPlatform(cloud, cloudIndex, skyHeight + SCALE, SIZE);
	}

	/** Whoever's hanging from the cloud lets go, to fall to whatever's below */
	function letGoOfHanging() {
		if (hanging !== null && actors[hanging]) {
			actors[hanging] = { ...actors[hanging], vy: 0, grounded: false };
		}
		hanging = null;
	}

	/**
	 * Whoever's hanging from the cloud goes where it went. Brought down to the
	 * grass, they're set down on it.
	 */
	function moveHanging() {
		const underside = cloudUnderside();
		if (hanging === null || !actors[hanging] || !underside) {
			return;
		}
		const hung = hangFrom(actors[hanging], underside, headHeightOf(hanging));
		if (hung.y <= 0) {
			actors[hanging] = { ...hung, y: 0, grounded: true };
			hanging = null;
		} else {
			actors[hanging] = hung;
		}
	}

	/** What someone can stand on: the underlines, and anything they could ride */
	function ledgesFor(index: number): Ledge[] {
		const riding = platforms.filter((platform) => platform.carrier !== index);
		return [...ledges, ...letterLedges, ...riding];
	}

	/** Whether someone has someone else riding on them, or hanging from the cloud */
	function isCarrying(index: number) {
		if (index === cloudIndex) {
			return hanging !== null;
		}
		const own = platforms.find((platform) => platform.carrier === index);
		return !!own && hasRider(actors, own);
	}

	/** Who someone is riding on or hanging from, if anyone */
	function carrierOf(index: number): number | null {
		if (index === hanging) {
			return cloudIndex;
		}
		const state = actors[index];
		const platform = state && platforms.find((p) => isStandingOn(state, index, p));
		return platform ? platform.carrier : null;
	}

	function dropRiders(was: number, next: number | null) {
		// Letting go of the cloud, or of whoever's hanging from it, lets them fall
		if (was === cloudIndex || was === hanging) {
			letGoOfHanging();
		}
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
			if (index === hanging) {
				// Carried along under the cloud, which moves them
				letGoOfGrapple(index);
				return state;
			}
			if (character.grapple) {
				const moved = moveByEars(index, state, character, dt);
				if (moved) {
					return moved;
				}
			}
			if (index === controlled) {
				return control(state, character, held, dt, maxX, ledgesFor(index));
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

	/** How likely Moog is, on its own, to shoot its ears out at something in reach, or drop down, per second */
	const GRAPPLE_RATE = 0.15;
	const DROP_RATE = 0.05;
	/** How long Moog holds its ears curled up on its own before letting go, in seconds */
	const CURL_HOLD = 0.5;

	function letGoOfGrapple(index: number) {
		if (index in grapples) {
			grapples = Object.fromEntries(
				Object.entries(grapples).filter(([other]) => Number(other) !== index)
			);
		}
	}

	/** Which way the player's aiming Moog's ears: off to the side if they're holding one */
	function heldAim(): Aim {
		if (held.left === held.right) {
			return 'up';
		}
		return held.left ? 'left' : 'right';
	}

	/**
	 * Moog getting about by its ears: curling them up (the player holding the
	 * jump key, or now and then on its own), then shooting them out to catch
	 * hold of something above and being reeled up onto it. Gives back where it
	 * is now, or null to move it the usual way (falling, dropping down, idling).
	 */
	function moveByEars(
		index: number,
		state: CharacterState,
		character: CharacterSprite,
		dt: number
	): CharacterState | null {
		const reach = character.grapple?.reach ?? 0;
		const mine = index === controlled;
		const grapple = grapples[index];
		// Lifted, riding or chatting, its ears stay put
		if (carrierOf(index) !== null || conversation?.between.includes(index)) {
			letGoOfGrapple(index);
			return null;
		}
		if (!grapple) {
			if (state.grounded && (mine ? held.jump : wantsToGrapple(index, state, reach, dt))) {
				const aim = mine ? heldAim() : (randomAim(index, state, reach) ?? 'up');
				grapples = { ...grapples, [index]: curl(aim) };
				return { ...state, mode: 'idle', elapsed: 0 };
			}
			if (
				!mine &&
				!reducedMotion &&
				state.grounded &&
				state.y > 0 &&
				Math.random() < DROP_RATE * dt
			) {
				return dropThrough(state);
			}
			return null;
		}
		const body = bodyOf(index);
		let next: Grapple | null = advanceGrapple(grapple, dt, body);
		if (next?.phase === 'curl') {
			next = { ...next, aim: mine ? heldAim() : next.aim };
			const letGo = mine ? !jumpHeld : next.time >= CURL_HOLD;
			if (letGo) {
				const from = { x: state.x, y: state.y };
				const hold = findHold(from, next.aim, ledgesFor(index), reach, maxX);
				next = release(next, from, hold, reach, body);
			}
		}
		if (!next) {
			letGoOfGrapple(index);
			const landed = grapple.phase === 'reel' && grapple.hold;
			return landed
				? { ...state, ...grapple.hold, vy: 0, grounded: true, squash: LANDING_SQUASH_TIME }
				: state;
		}
		grapples = { ...grapples, [index]: next };
		const reeled = reeledTo(next, body);
		return reeled ? { ...state, ...reeled, vy: 0, grounded: false } : state;
	}

	/** Whether Moog, on its own and standing about, feels like catching hold of something in reach */
	function wantsToGrapple(index: number, state: CharacterState, reach: number, dt: number) {
		return (
			!reducedMotion &&
			state.mode === 'idle' &&
			!isCarrying(index) &&
			Math.random() < GRAPPLE_RATE * dt &&
			randomAim(index, state, reach) !== null
		);
	}

	/** A way to aim with something in reach that way, picked at random; or null for none */
	function randomAim(index: number, state: CharacterState, reach: number): Aim | null {
		const from = { x: state.x, y: state.y };
		const aims = (['up', 'left', 'right'] as const).filter(
			(aim) => findHold(from, aim, ledgesFor(index), reach, maxX) !== null
		);
		return aims.length > 0 ? aims[Math.floor(Math.random() * aims.length)] : null;
	}

	/** Where Moog's two ears start, at the top of its head, standing at `at` */
	function earBases(character: CharacterSprite, at: Point): Point[] {
		const left = at.x - overhangOf(character);
		const top = at.y + sizeOf(character) - EAR_TOP;
		return EAR_BASES.map((base) => ({ x: left + base, y: top }));
	}

	/** Moog's ears stretched out from its head toward `tip`, a little apart, as a stalk and a tip each */
	function stretchedEars(character: CharacterSprite, state: CharacterState, tip: Point) {
		return earBases(character, { x: snap(state.x), y: snap(state.y) }).map((base, side) => {
			const end = { x: tip.x + (side === 0 ? -5 : 5), y: tip.y };
			const across = end.x - base.x;
			const up = end.y - base.y;
			return {
				side,
				base,
				length: Math.max(0, Math.hypot(across, up) - EAR_TIP_LENGTH),
				angle: Math.atan2(across, up)
			};
		});
	}

	/** Which frame of Moog's body to show while it's using its ears: squinting, then squinched shut */
	function grappleColumn(grapple: Grapple | undefined): number | null {
		if (!grapple) {
			return null;
		}
		const amount = curled(grapple);
		if (amount < 0.5) {
			return null;
		}
		return amount < 1 ? 5 : 6;
	}

	/** Who someone is riding on, who that's riding on, and so on down */
	function carriersOf(index: number): number[] {
		const carriers: number[] = [];
		let carrier = carrierOf(index);
		// The cloud doesn't ride anyone; the limit's in case of a loop
		while (carrier !== null && carriers.length <= actors.length) {
			carriers.push(carrier);
			carrier = carrier === cloudIndex ? null : carrierOf(carrier);
		}
		return carriers;
	}

	/** The tallest stack there's been since everyone last got down */
	let tallestStack = 1;

	/** Count the player stacking everyone up: someone on someone on the cloud, say */
	function noticeStacks() {
		const tallest = Math.max(1, ...actors.map((_, index) => carriersOf(index).length + 1));
		if (tallest > tallestStack && tallest >= 3 && controlled !== null) {
			achievements.record({
				what: 'stack',
				character: nameOf(controlled),
				byPlayer: true,
				size: tallest
			});
		}
		tallestStack = tallest;
	}

	/** Who's standing up on the first line now, so it's only counted when they get there */
	let upTop: boolean[] = [];

	/** Count anyone the player's got up to the first line, without the cloud's help */
	function noticeUpTop() {
		const now = actors.map((state, index) => {
			const carriers = carriersOf(index);
			return (
				state.grounded &&
				state.y >= firstLine - 1 &&
				controlled !== null &&
				(index === controlled || carriers.includes(controlled)) &&
				!carriers.includes(cloudIndex)
			);
		});
		now.forEach((up, index) => {
			if (up && !upTop[index]) {
				achievements.record({ what: 'upTop', character: nameOf(index), byPlayer: true });
			}
		});
		upTop = now;
	}

	function isSleeping(state: CharacterState | undefined) {
		return state?.mode === 'fallAsleep' || state?.mode === 'asleep';
	}

	/** Count anyone nodding off while getting a lift, given how everyone was before this tick */
	function noticeSleepwalking(before: CharacterState[]) {
		actors.forEach((state, index) => {
			if (state.mode === 'fallAsleep' && !isSleeping(before[index]) && carrierOf(index) !== null) {
				achievements.record({
					what: 'sleepCarried',
					character: nameOf(index),
					byPlayer: index === controlled || carrierOf(index) === controlled
				});
			}
		});
	}

	/**
	 * How far each ride has gone, by who's riding: who's carrying them, and the
	 * furthest left and right they've been carried since getting on
	 */
	let rides: ({ carrier: number; left: number; right: number } | null)[] = [];
	/** How much of the page a ride has to cross to count as crossing it */
	const ACROSS = 0.75;

	/** Count anyone carried most of the way across the page on someone's head */
	function noticeRides() {
		rides = actors.map((state, index) => {
			const carrier = carrierOf(index);
			if (carrier === null || carrier === cloudIndex) {
				return null;
			}
			const was = rides[index];
			const ride =
				was && was.carrier === carrier
					? { carrier, left: Math.min(was.left, state.x), right: Math.max(was.right, state.x) }
					: { carrier, left: state.x, right: state.x };
			const across = maxX * ACROSS;
			if (ride.right - ride.left >= across && (!was || was.right - was.left < across)) {
				achievements.record({
					what: 'piggyback',
					character: nameOf(carrier),
					byPlayer: carrier === controlled || index === controlled,
					target: nameOf(index)
				});
			}
			return ride;
		});
	}

	/** How long each character has been asleep, in seconds */
	let napping: number[] = [];
	/** How long a nap has to be to count as a long one, in seconds */
	const LONG_NAP = 60;

	/** Count anyone who sleeps a whole minute, with the player holding them down or not */
	function noticeNaps(dt: number) {
		napping = actors.map((state, index) => {
			const before = napping[index] ?? 0;
			if (state.mode !== 'asleep') {
				return 0;
			}
			const slept = before + dt;
			if (slept >= LONG_NAP && before < LONG_NAP) {
				achievements.record({
					what: 'longNap',
					character: nameOf(index),
					byPlayer: index === controlled
				});
			}
			return slept;
		});
	}

	/** Whether a dropped letter has just come to rest */
	function hasLanded(was: LooseLetter<Range> | undefined, now: LooseLetter<Range>) {
		return now.holder === null && now.y === now.floor && was?.y !== now.y;
	}

	/** Once a dropped letter lands, see whether the letters on the floor spell a word */
	function checkSpelling() {
		if (controlled === null) {
			return;
		}
		// Side by side: no more than a character's width apart
		for (const word of spelledWords(loose, words, SIZE)) {
			achievements.record({
				what: 'spell',
				character: nameOf(controlled),
				byPlayer: true,
				target: word
			});
		}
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
		stamina = tire(stamina, isCarrying(cloudIndex), dt);
		// Too tired to rise any more with someone on board: it sinks instead
		const sinking = isCarrying(cloudIndex) && isTired(stamina);
		if (sinking && tiredFor === 0) {
			restLeft = TIRED_REST_TIME;
		}
		restLeft = Math.max(0, restLeft - dt);
		if (controlled === cloudIndex) {
			// Worn out, it can't rise until it's rested
			const keys = sinking || restLeft > 0 ? { ...cloudHeld, up: false } : cloudHeld;
			next = controlCloud(next, keys, dt, sky);
		} else if (chat && hover && seat !== -1) {
			next = approach(next, hover, chat.spots[1 - seat], dt, sky);
		} else if (isCarrying(cloudIndex)) {
			// Hold still while someone's riding it, so they can hop off
			next = approach(next, here, next.facing === 'left' ? next.x - 1 : next.x + 1, dt, sky);
		} else if (!reducedMotion) {
			next = stepCloud(next, dt, sky);
			// Now and then it rains on its own, but only on a letter or a friend
			if (wantsToRain(next, dt)) {
				const { length, letter, friend } = aim(next);
				if (letter || friend !== null) {
					next = startRain(next, length);
					showersLeft = Math.max(0, showersLeft - 1);
				}
			}
		}
		tiredFor = sinking ? tiredFor + dt : 0;
		if (tiredFor >= TIRED_HOLD_TIME) {
			dropFromCloud();
		} else if (sinking) {
			// Worn out, it sinks slowly under the weight of whoever it's carrying
			next = sink(next, dt, sky);
		}
		cloud = isShowering(next) ? water(next) : next;
		moveHanging();
	}

	/** The cloud can't hold on any longer: whoever it's carrying drops off */
	function dropFromCloud() {
		if (hanging === null) {
			return;
		}
		achievements.record({
			what: 'droppedByCloud',
			character: nameOf(hanging),
			byPlayer: controlled === cloudIndex || controlled === hanging
		});
		letGoOfHanging();
	}

	function startChats(dt: number) {
		if (conversation || cooldown > 0 || reducedMotion) {
			return;
		}
		const free = actors.map((_, index) => index !== controlled && !isLifting(index));
		// Chatting on the ground means walking over to each other, which Moog can't
		const walkers = free.map((ok, index) => ok && !characters[index].grapple);
		const between = findChatPartners(actors, walkers, dt);
		if (between) {
			const [a, b] = between;
			const bounds = chatBounds(actors[a], ledges, maxX);
			conversation = startConversation(between, chatSpots(actors[a], actors[b], bounds));
			return;
		}
		// The cloud drops by to chat with someone when it's floating about on its
		// own, once it's had its few showers since the last visit
		const busy = controlled === cloudIndex || isLifting(cloudIndex);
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
		const previous = actors;
		tickCharacters(dt);
		checkBonks();
		tickPops(dt);
		tickCloud(dt);
		catchAstronaut();
		knockLetters();
		// Riders move with whatever they're riding. Picking someone up is E's job.
		actors = carry(actors, before, measurePlatforms(), maxX);
		platforms = measurePlatforms();
		if (loose.length > 0) {
			const was = loose;
			// With reduced motion, dropped letters land straight away
			loose = moveLetters(loose, headOf, reducedMotion ? 1 : dt);
			updateLetterLedges();
			if (loose.some((piece, i) => hasLanded(was[i], piece))) {
				checkSpelling();
			}
		}
		noticeStacks();
		noticeUpTop();
		noticeNaps(dt);
		noticeSleepwalking(previous);
		noticeRides();
		updateReach();
		startChats(dt);
		fader?.tick(dt);
		recolorTilts();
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
				style:rotate="{pop.tilt}deg"
				style:animation-duration="{POP_TIME}s"
			>
				{pop.text}
			</span>
		{/each}
		{#each tilts as tilt (tilt.key)}
			<!-- Out of sight while it pops: the pop's drawn leaning too -->
			{#if !pops.some((pop) => sameLetterAs(pop.letter, tilt.letter))}
				<span
					class="tilted"
					aria-hidden="true"
					data-testid="tilted-letter"
					style:left="{tilt.left}px"
					style:top="{tilt.top}px"
					style:height="{tilt.height}px"
					style:line-height="{tilt.height}px"
					style:font-family={tilt.font.family}
					style:font-size={tilt.font.size}
					style:font-weight={tilt.font.weight}
					style:color={tilt.color}
					style:rotate="{tilt.angle}deg"
				>
					{tilt.text}
				</span>
			{/if}
		{/each}
		{#if cloud}
			{@const fallen = rainHeight(cloud)}
			{@const pressed = controlled === cloudIndex}
			{@const bubble = bubbleFor(cloudIndex)}
			<button
				bind:this={cloudButton}
				type="button"
				class="character cloud"
				class:tired={cloudTired}
				data-testid="cloud"
				data-mode={cloud.mode}
				aria-pressed={pressed}
				aria-label={CLOUD_NAME}
				aria-describedby="{hintID}-cloud"
				title={pressed
					? undefined
					: 'Click to control the cloud: arrow keys or WASD to float, hold Shift or Space to rain, E to pick up someone right below'}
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
					style:background-position="{-cloudFrame(cloud, cloudTired) * CLOUD_WIDTH}px 0"
					style:transform={cloud.facing === 'left' ? 'scaleX(-1)' : undefined}
				>
					{#if cloudTired}
						<span class="sweat" data-testid="cloud-sweat"></span>
					{/if}
				</span>
				{#if bubble}
					{@render speechBubble(bubble, (CLOUD_WIDTH - SIZE) / 2)}
				{/if}
			</button>
			<span id="{hintID}-cloud" class="sr-only">
				Press to control the cloud. Then use the arrow keys or W, A, S and D to float around, and
				hold Shift or Space to rain. When it shows an E bubble, press E to pick up whoever's right
				below. Press Escape to let go.
			</span>
		{/if}
	</div>
{/if}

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
			style:rotate="{piece.holder === null && piece.y > piece.floor ? (look.tilt ?? 0) : 0}deg"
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
		{@const earTip = grapples[index] && earsTo(grapples[index], current, bodyOf(index))}
		{#if character.grapple && earTip}
			<!-- Moog's ears, shot out to catch hold of something: a stalk each, ending in its curly tip -->
			{#each stretchedEars(character, current, earTip) as ear (ear.side)}
				<span
					class="ear-stalk"
					aria-hidden="true"
					style:left="{ear.base.x - STALK_WIDTH / 2}px"
					style:width="{STALK_WIDTH}px"
					style:bottom="{ear.base.y}px"
					style:height="{ear.length}px"
					style:rotate="{ear.angle}rad"
				>
					<span
						class="ear ear-tip"
						style:background-image="url('{character.grapple.ears}')"
						style:background-size="{EAR_WIDTH * 8}px {EAR_HEIGHT}px"
						style:background-position="{-ear.side * EAR_WIDTH}px 0"
						style:width="{EAR_WIDTH}px"
						style:height="{EAR_HEIGHT}px"
						style:left="{STALK_WIDTH / 2 - EAR_FEET[ear.side]}px"
					></span>
				</span>
			{/each}
		{/if}
		{@const baseFrame = frameFor(current, character, carrierOf(index) !== null)}
		{@const grapple = grapples[index]}
		{@const frame = { ...baseFrame, column: grappleColumn(grapple) ?? baseFrame.column }}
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
			title={pressed ? undefined : controlsHint(character)}
			onclick={() => takeControl(index)}
			style:width="{sizeOf(character)}px"
			style:height="{sizeOf(character)}px"
			style:transform="translate({snap(current.x) - overhangOf(character)}px, {-snap(current.y)}px)"
		>
			{#if character.grapple && !(grapple && earsTo(grapple, current, bodyOf(index)))}
				<!-- Its ears on top of its head, curling up as it gets ready to shoot them out -->
				{@const stage =
					grapple?.phase === 'curl' ? Math.min(3, Math.floor(curled(grapple) * 4)) : 0}
				{@const lean = controlled === index ? earLean * EAR_LEAN : 0}
				{#each [0, 1] as side (side)}
					<span
						class="ear head-ear"
						style:rotate="{lean}deg"
						style:transform-origin="{EAR_FEET[side]}px {EAR_HEIGHT}px"
						style:background-image="url('{character.grapple.ears}')"
						style:background-size="{EAR_WIDTH * 8}px {EAR_HEIGHT}px"
						style:background-position="{-(stage * 2 + side) * EAR_WIDTH}px 0"
						style:width="{EAR_WIDTH}px"
						style:height="{EAR_HEIGHT}px"
						style:left="{EAR_BASES[side] - EAR_FEET[side]}px"
						style:top="{EAR_TOP - EAR_HEIGHT + HEAD_DROP[frame.column]}px"
					></span>
				{/each}
			{/if}
			<span
				class="sprite"
				style:background-image="url('{character.src}')"
				style:background-size="{character.columns * sizeOf(character)}px {character.rows *
					sizeOf(character)}px"
				style:background-position="{-frame.column * sizeOf(character)}px {-frame.row *
					sizeOf(character)}px"
				style:transform="scale({frame.mirror ? -shape.x : shape.x}, {shape.y})"
			></span>
			{#if bubble}
				{@render speechBubble(bubble, overhangOf(character))}
			{/if}
		</button>
		<span id="{hintID}-{index}" class="sr-only">
			Press to control {character.name}. {controlsDescription(character)} When an E bubble shows over
			them, press E to pick up whoever's close by, or the letter they're standing on. Press Escape to
			let go.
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
		/* Positioned, so it's drawn over Moog's ears, whose feet tuck behind its head */
		position: relative;
		display: block;
		width: 100%;
		height: 100%;
		background-repeat: no-repeat;
		image-rendering: pixelated;
		/* Squash down into the grass, not toward the middle */
		transform-origin: bottom center;
	}

	/* Moog's ears, from their own sheet */
	.ear {
		position: absolute;
		background-repeat: no-repeat;
		image-rendering: pixelated;
	}

	/* An ear shot out: a stalk, outlined, white with a pink stripe down it, from
	   the top of Moog's head, tipped with its curly end */
	/* Leaning over toward where the player's aiming */
	.head-ear {
		transition: rotate 0.12s ease-out;
	}

	@media (prefers-reduced-motion: reduce) {
		.head-ear {
			transition: none;
		}
	}

	.ear-stalk {
		position: absolute;
		background: linear-gradient(
			to right,
			#222034 0 1px,
			#fff 1px 2px,
			#ffdada 2px 3px,
			#fff 3px 4px,
			#222034 4px
		);
		transform-origin: bottom center;
		pointer-events: none;
	}

	.ear-tip {
		bottom: 100%;
	}

	/* A bonked letter hopping up and settling back, over the hidden original */
	/* A letter lifted out of the text, centred on whoever's carrying it */
	.loose-letter {
		position: absolute;
		white-space: pre;
		transform: translateX(-50%);
		/* Falling still leaning, it rights itself once it lands */
		transform-origin: 50% 80%;
		transition: rotate 0.3s ease-out;
	}

	@media (prefers-reduced-motion: reduce) {
		.loose-letter {
			transition: none;
		}
	}

	/* A bonked letter leaning, coming loose, over the hidden original. It tips
	   from near its foot, like it's working its way out. */
	.tilted,
	.popped {
		transform-origin: 50% 80%;
	}

	.tilted {
		position: absolute;
		white-space: pre;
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

	/* Worn out from carrying someone: a bead of sweat by its face, which turns with it */
	.sweat {
		position: absolute;
		left: 20px;
		top: 16px;
		width: 8px;
		height: 7px;
		background-image: url('/cloud-sweat.png');
		image-rendering: pixelated;
		animation: sweat 1.2s steps(1, end) infinite;
	}

	/* Slides down a pixel at a time, then starts again */
	@keyframes sweat {
		0% {
			transform: translateY(0);
		}
		33% {
			transform: translateY(1px);
		}
		66% {
			transform: translateY(2px);
		}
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

	@media (prefers-reduced-motion: reduce) {
		.bubble,
		.sweat,
		.achievement-toast {
			animation: none;
		}
	}
</style>
