<script lang="ts">
	import { untrack } from 'svelte';
	import Achievements, { type Owner } from './Achievements.svelte';
	import AchievementToasts from './AchievementToasts.svelte';
	import { ACHIEVEMENTS, PLAYER } from './achievements';
	import { AchievementTracker } from './achievementTracker.svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { MediaQuery } from 'svelte/reactivity';
	import TouchControls from './TouchControls.svelte';
	import {
		GLANCE_BUBBLES,
		GLANCE_TIME,
		facePointer,
		glanceWait,
		pickGlancer,
		startGlance
	} from './hints';
	import { touch, type TouchControl } from './touch';
	import { debug, substeps } from '#lib/components/Debug/debug.svelte.js';
	import { pause } from '#lib/components/Pause/pause.svelte.js';
	import {
		FRAME_SIZE,
		WALK_SPEED,
		control,
		controlKeyFor,
		doze,
		createCharacter,
		bonk,
		dropThrough,
		frameFor,
		isOver,
		isRising,
		perkUp,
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
		CLOUD_SCALE,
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
		canChat,
		placeFromChat,
		type Bubble,
		type Conversation,
		type Placed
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
	import { measureBlocks, measureLedges, measureWalls, type Block } from './ledges';
	import { climbUp, joinWalls, wallAhead, type Wall } from './climb';
	import {
		LIFT_TIME,
		PICK_UP_REACH,
		STUCK_TIME,
		isThere,
		keysToward,
		nextLedgeUp,
		startLift,
		type Lift
	} from './lift';
	import {
		FADE_STEPS,
		LetterFader,
		letterAt,
		lettersBelow,
		letterKey,
		letterKeys,
		pickMarkOf,
		lettersIn,
		replaceLetter,
		wordReads,
		firstTwitchWait,
		twitchesDue,
		twitchWait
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
	/** Where a mouse or pen is on the screen, while it's over the page, so the characters can look at it */
	let pointerAt: { x: number; y: number } | null = null;
	/** When each character last perked up at the pointer, by the frames' clock, so they don't keep hopping */
	let perkedAt: Record<number, number> = {};
	/** Who's glancing up just now, with what over their head, to hint they can be played */
	let glancer = $state<{ index: number; bubble: Bubble } | null>(null);
	/** How much longer the glance lasts, and how long till the next, in seconds */
	let glanceLeft = 0;
	let nextGlance = glanceWait(Math.random(), false);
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
	const held: HeldKeys = { left: false, right: false, sleep: false, jump: false, jumpHeld: false };
	/** Which physical jump keys are down (up, W and Space all jump), so letting go of one doesn't cut a jump another's holding */
	let jumpKeysDown: Record<string, true> = {};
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
	// The letters the rain is landing on, and whether they've been coloured yet
	let rainTargets: Range[] = [];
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
		/** A bonk, or just a little twitch from a letter the rain's found can be bonked */
		kind: 'bonk' | 'twitch';
	};
	let pops = $state<Pop[]>([]);
	let popCount = 0;
	/**
	 * Letters the player has bonked but not yet knocked out, leaning a little
	 * further each time: drawn as a copy over the hidden original, like a pop
	 */
	type Tilt = Omit<Pop, 'id' | 'age' | 'tilt' | 'kind'> & { key: string; angle: number };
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
	// For the debug menu: what's still to find, and who by
	$effect(() =>
		debug.list('Missing achievements', () =>
			ACHIEVEMENTS.filter((achievement) => !achievements.earned.includes(achievement.id)).map(
				(achievement) => ({
					title: achievement.title,
					detail: [
						achievement.character ?? 'Anyone',
						achievement.description,
						achievement.secret ? 'secret' : ''
					]
						.filter(Boolean)
						.join(' · ')
				})
			)
		)
	);

	/** Whether the achievements book is open */
	let achievementsOpen = $state(false);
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
							// At the art's own size, to fit its ribbon
							src: '/cloud.png',
							width: CLOUD_WIDTH / CLOUD_SCALE,
							height: CLOUD_HEIGHT / CLOUD_SCALE,
							size: `${(CLOUD_FRAMES * CLOUD_WIDTH) / CLOUD_SCALE}px ${CLOUD_HEIGHT / CLOUD_SCALE}px`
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
	/** A phone or tablet, with no keyboard or mouse: steering's done with buttons on the screen */
	const touchOnly = new MediaQuery('(hover: none) and (pointer: coarse)');
	let touchControls = $state<HTMLElement>();
	let pauseButton = $state<HTMLButtonElement>();
	/** What E would pick up, said to screen readers as it changes, since the E bubble can't be heard */
	let grabHint = $state('');

	// Hold everything still while the page isn't in front of the player, and
	// mark the page paused, so CSS animations hold still too (in app.css)
	$effect(() => pause.watch(window));
	$effect(() => {
		document.documentElement.classList.toggle('paused', pause.paused);
		return () => document.documentElement.classList.remove('paused');
	});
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
		textWalls =
			heading && track
				? joinWalls(untrack(() => measureWalls(heading, track!, SIZE, isLoose)))
				: [];
		replaceTilts();
		firstLine = heading ? measureFirstLine(heading, track) : Infinity;
		const ground = track.parentElement;
		if (heading && ground) {
			// Up to the top of the page, or at least a little above the text
			const pageTop = -window.scrollY;
			const top = Math.min(heading.getBoundingClientRect().top - HEADROOM, pageTop);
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

	/** How long a found letter's twitch takes, in seconds */
	const TWITCH_TIME = 0.4;

	/**
	 * Pop a letter up: hide it and draw a copy over it that hops up and settles
	 * back. A twitch is the same, only smaller, and gives way to a real bonk.
	 */
	function popLetter(letter: Range, kind: Pop['kind'] = 'bonk') {
		const already = pops.find((pop) => sameLetterAs(pop.letter, letter));
		const outdone = already && (already.kind === 'bonk' || kind === 'twitch');
		if (!bonked || !skyElement || reducedMotion || outdone) {
			return;
		}
		if (already) {
			pops = pops.filter((pop) => pop !== already);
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
			age: 0,
			kind
		});
		bonked.add(letter);
	}

	function tickPops(dt: number) {
		if (pops.length === 0) {
			return;
		}
		for (const pop of pops) {
			pop.age += dt;
			if (pop.age >= popTime(pop) && !tiltOf(pop.letter)) {
				unhighlight(bonked, pop.letter);
			}
		}
		pops = pops.filter((pop) => pop.age < popTime(pop));
	}

	function popTime(pop: Pop) {
		return pop.kind === 'twitch' ? TWITCH_TIME : POP_TIME;
	}

	/**
	 * Words with letters that can be bonked the rain's found: now and then the
	 * found ones twitch, one after another along the word, so it's easier to
	 * see which to jump up into, climb and stack. Not letters lifted out of
	 * the text, leaving a gap. `wave` is how far into a twitch it is, if it is.
	 */
	let twitching: { mark: HTMLElement; letters: Range[]; wait: number; wave: number | null }[] = [];

	/** Start twitching a letter the rain's found, along with the rest found in its word */
	function twitchLater(letter: Range, mark: HTMLElement) {
		const first = firstTwitchWait(Math.random());
		const word = twitching.find((each) => each.mark === mark);
		if (!word) {
			twitching.push({ mark, letters: [letter], wait: first, wave: null });
			return;
		}
		word.letters = [...word.letters, letter].sort((a, b) =>
			a.compareBoundaryPoints(Range.START_TO_START, b)
		);
		// Soon, so the letter just found is noticed
		word.wait = Math.min(word.wait, first);
	}

	function tickTwitches(dt: number) {
		for (const word of twitching) {
			if (word.wave === null) {
				word.wait -= dt;
				if (word.wait > 0) {
					continue;
				}
				word.wait = twitchWait(Math.random());
				word.wave = 0;
			}
			const from = word.wave;
			word.wave += dt;
			for (const index of twitchesDue(from, word.wave, word.letters.length)) {
				const letter = word.letters[index];
				if (!isLoose(letter)) {
					popLetter(letter, 'twitch');
				}
			}
			if (twitchesDue(word.wave, Infinity, word.letters.length).length === 0) {
				word.wave = null;
			}
		}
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
	 * Where the rain would land now: on the letters on the first line below,
	 * as many as it's wide enough to cover, or someone's head, whichever's
	 * higher, or else the grass
	 */
	function aim(state: CloudState): { length: number; letters: Range[]; friend: number | null } {
		const area = skyElement?.getBoundingClientRect();
		if (!area) {
			return { length: 0, letters: [], friend: null };
		}
		const top = area.top + state.y + bobOffset(state);
		const left = area.left + state.x + RAIN_LEFT + RAIN_INSET;
		const right = area.left + state.x + RAIN_LEFT + RAIN_WIDTH - RAIN_INSET;
		const letters = text
			? seeThrough(() => lettersBelow(text, left, right, top + CLOUD_HEIGHT, area.bottom))
			: [];
		// Splash a little way into a letter, not on the empty space above it
		const rect = letters[0]?.getBoundingClientRect();
		const landing = rect ? rect.top + rect.height * 0.35 : area.bottom;
		const friend = friendBelow(state, top + CLOUD_HEIGHT - area.top, landing - area.top);
		if (friend) {
			return {
				length: Math.round(area.top + friend.head - (top + RAIN_TOP)),
				letters: [],
				friend: friend.index
			};
		}
		return { length: Math.round(landing - (top + RAIN_TOP)), letters, friend: null };
	}

	/** How far in from each side of the rain sheet its outermost drops fall, in pixels */
	const RAIN_INSET = 6;

	/** Whether the rain's landing on the same letters as before */
	function sameLetters(a: Range[], b: Range[]) {
		return (
			a.length === b.length && a.every((letter) => b.some((other) => sameLetter(letter, other)))
		);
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
			const head = feetInSky(other) - SIZE + HEAD;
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
	let rainedOn: Record<string, true> = {};

	/**
	 * Keep track of how much of the text the cloud has covered, for its
	 * achievements: half the letters, and every letter, with the player
	 * steering it or not. Letters lifted out of the text can't be rained on,
	 * so they don't need to be.
	 */
	function countRain(letter: Range) {
		if (!text) {
			return;
		}
		const key = letterKey(text, letter);
		if (key === null) {
			return;
		}
		rainedOn[key] = true;
		const byPlayer = controlled === cloudIndex;
		const root = text;
		const keys = letterKeys(root);
		if (Object.keys(rainedOn).length * 2 >= keys.length) {
			achievements.record({ what: 'rainHalf', character: CLOUD_NAME, byPlayer });
		}
		const liftedOut = loose.map((piece) => letterKey(root, piece.letter));
		if (keys.every((each) => rainedOn[each] || liftedOut.includes(each))) {
			achievements.record({ what: 'rainAll', character: CLOUD_NAME, byPlayer });
		}
	}

	function sameLetter(a: Range | null, b: Range | null) {
		return !!a && !!b && a.startContainer === b.startContainer && a.startOffset === b.startOffset;
	}

	/** Keep the rain pointed at whatever's below, and colour letters it soaks */
	function water(state: CloudState): CloudState {
		const { length, letters, friend } = aim(state);
		const changed =
			friend !== rainFriend || (friend === null && !sameLetters(letters, rainTargets));
		if (changed) {
			rainTargets = letters;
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
		if (isSoaked(next) && rainTargets.length > 0 && !rainTargetSoaked) {
			rainTargetSoaked = true;
			// Each letter it soaks counts
			for (const letter of rainTargets) {
				const mark = pickMarkOf(letter);
				if (fader?.add(letter) && mark) {
					twitchLater(letter, mark);
				}
				achievements.record({
					what: 'rain',
					character: CLOUD_NAME,
					byPlayer: controlled === cloudIndex
				});
				countRain(letter);
			}
		}
		return next;
	}

	function releaseKeys() {
		held.left = false;
		held.right = false;
		held.sleep = false;
		held.jump = false;
		held.jumpHeld = false;
		jumpKeysDown = {};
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
		listener = undefined;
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
		return state ? { x: snap(state.x) + SIZE / 2, y: snap(state.y) + HEAD_HEIGHT } : null;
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
	/** Set from the debug menu: the cloud catches the astronaut straight away, wherever it is */
	let catchNow = false;

	$effect(() =>
		debug.on('Make Grum catch grandma', () => {
			if (!astronaut) {
				return;
			}
			if (!astronaut.flight) {
				astronaut.launch();
			}
			catchNow = !!astronaut.flight;
		})
	);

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
		if (catchNow) {
			catchNow = false;
			if (astronaut.canBeCaught) {
				astronaut.catch(HITCH_TIME, underside);
			}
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
			liftClearOf(picked);
			const underside = cloudUnderside();
			if (underside) {
				hanging = picked;
				actors[picked] = hangFrom(actors[picked], underside);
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

	/**
	 * Sunk down low over someone to grab them, the cloud's underside can be
	 * below the top of their head. Hanging from it there, they'd be at or
	 * under what they're standing on, and be set straight back down, so it
	 * rises just enough to hold them up off it.
	 */
	function liftClearOf(picked: number) {
		const underside = cloudUnderside();
		const state = actors[picked];
		if (!cloud || !underside || !state) {
			return;
		}
		const short = state.y + 1 - hangFrom(state, underside).y;
		if (short > 0) {
			const y = Math.max(0, cloud.y - short);
			cloud = { ...cloud, y, targetY: Math.min(cloud.targetY, y) };
		}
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
		glancer = null;
		// Picking someone to steer is wanting to play
		pause.byPlayer = false;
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
		grabHint = '';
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
		if (glancer?.index === index) {
			return glancer.bubble;
		}
		if (index !== controlled) {
			return undefined;
		}
		return (letterToPick() ?? personToPick()) === undefined ? undefined : 'talk';
	}

	/** Say what E would pick up, if anything, for screen readers */
	function updateGrabHint() {
		const letter = letterToPick();
		const person = letter ? undefined : personToPick();
		let hint = '';
		if (letter) {
			const text = (letter.dropped?.text ?? letter.block?.letter.toString() ?? '').trim();
			hint = text ? `Press E to pick up the letter ${text}` : 'Press E to pick up the letter';
		} else if (person !== undefined) {
			hint = `Press E to pick up ${nameOf(person)}`;
		}
		if (hint !== grabHint) {
			grabHint = hint;
		}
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
			// Keep the keyboard where it was, on whoever they were steering
			const button = buttonFor(controlled);
			letGo();
			button?.focus();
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
			if (key === 'jump') {
				jumpKeysDown[event.code] = true;
				held.jumpHeld = true;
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
		// A jump is cleared once it's used, so a quick tap still counts. Letting
		// go cuts it short, though.
		if (key === 'jump') {
			delete jumpKeysDown[event.code];
			held.jumpHeld = Object.keys(jumpKeysDown).length > 0;
		} else if (key) {
			held[key] = false;
		}
	}

	/** A button on the screen touched or let go of, for whoever's being steered */
	function onTouch(control: TouchControl, down: boolean) {
		if (controlled !== null) {
			touch(control, down, controlled === cloudIndex, held, cloudHeld);
		}
	}

	function onpointerdown(event: PointerEvent) {
		// Clicking a character or the cloud takes control of them (in their click
		// handler); clicking anything else lets go
		const target = event.target;
		const ours = [...buttons, cloudButton, touchControls, pauseButton];
		if (target instanceof Node && ours.some((button) => button?.contains(target))) {
			return;
		}
		letGo();
	}

	/** Whether everyone in the chat has reached their spot */
	/**
	 * Who the player's had listening in on the chat since the talking began,
	 * close by but not butting in: undefined until it begins, and null once
	 * they've wandered off, stepped in, or weren't there to start with
	 */
	let listener: number | null | undefined = undefined;

	/** Where someone in a chat, or near one, is */
	function placed(index: number): Placed {
		if (index === cloudIndex) {
			return { center: (cloud?.x ?? 0) + CLOUD_WIDTH / 2 };
		}
		const state = actors[index];
		return { center: state.x + SIZE / 2, y: state.y };
	}

	/**
	 * The player's character and a chat they're not in: walking into the middle
	 * of it breaks it up; staying close by the whole time is listening in
	 */
	function noticeChatNearby(chat: Conversation) {
		const player = controlled;
		if (!chat.gathered || player === null || player === cloudIndex) {
			return;
		}
		const where = placeFromChat(placed(player), chat.between.map(placed), SIZE);
		if (where === 'between') {
			achievements.record({ what: 'interrupt', character: nameOf(player), byPlayer: true });
			stopChatting();
			return;
		}
		if (listener === undefined) {
			listener = where === 'near' ? player : null;
		} else if (listener !== player || where !== 'near') {
			listener = null;
		}
	}

	/** A chat's run all the way through: who heard it, and who had it up off the grass */
	function noticeChatFinished(chat: Conversation) {
		if (typeof listener === 'number' && listener === controlled) {
			achievements.record({ what: 'eavesdrop', character: nameOf(listener), byPlayer: true });
		}
		for (const index of chat.between) {
			if (index !== cloudIndex && actors[index].y > 0) {
				// Chats only start on their own, and the player stepping in stops them
				achievements.record({ what: 'chatUpHigh', character: nameOf(index), byPlayer: false });
			}
		}
	}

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
		const hung = hangFrom(actors[hanging], underside);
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
		return [...footingFor(index), ...riding];
	}

	/**
	 * What someone can stand on that isn't anyone: the underlines and letters
	 * to stand on, and for anyone who climbs, the tops of the letters too
	 */
	function footingFor(index: number): Ledge[] {
		const perches = characters[index]?.climb ? wallsToClimb() : [];
		return [...ledges, ...letterLedges, ...perches];
	}

	/** The letters in the text, in runs along each line, and those lying on the floor, to climb */
	let textWalls: Wall[] = [];

	function wallsToClimb(): Wall[] {
		const fallen = letterLedges.map((ledge) => ({
			...ledge,
			bottom: loose.find((piece) => piece.id === ledge.id)?.floor ?? 0
		}));
		return [...textWalls, ...fallen];
	}

	/** What the debug menu's hit boxes draw: a copy of what's measured, taken each frame while shown */
	type HitBoxes = { ledges: Ledge[]; walls: Wall[]; heads: Platform[] };
	let hitBoxes = $state.raw<HitBoxes | null>(null);

	function measureHitBoxes() {
		hitBoxes = debug.boxes
			? { ledges: [...ledges, ...letterLedges], walls: wallsToClimb(), heads: platforms }
			: null;
	}

	// Drawn straight away when switched on, even if nothing's moving
	$effect(() => {
		if (debug.boxes) {
			untrack(measureHitBoxes);
		} else {
			hitBoxes = null;
		}
	});

	/** Who's climbing up a letter, and which, by index */
	let climbs: Record<number, Wall> = {};
	/** How likely someone who climbs is to start up a letter in front of them on their own, per second */
	const CLIMB_RATE = 0.6;

	/**
	 * Someone who climbs, oozing up a letter: the player pressing up in front
	 * of one, or now and then on their own. Gives back where they are now, or
	 * null to move them the usual way.
	 */
	function moveByClimbing(
		index: number,
		state: CharacterState,
		character: CharacterSprite,
		dt: number
	): CharacterState | null {
		const speed = character.climb?.speed ?? 0;
		const wall = climbs[index];
		const mine = index === controlled;
		if (wall) {
			if (carrierOf(index) !== null || (mine && held.sleep)) {
				// Picked up, or the player letting go: drop off it
				delete climbs[index];
				return { ...state, vy: 0, grounded: false };
			}
			const next = climbUp(state, wall, speed, dt);
			if (next.grounded) {
				delete climbs[index];
			}
			return next;
		}
		const awake = state.mode === 'idle' || state.mode === 'walk';
		const wants = mine
			? held.jump
			: !reducedMotion &&
				awake &&
				carrierOf(index) === null &&
				!isCarrying(index) &&
				Math.random() < CLIMB_RATE * dt;
		const ahead = wants ? wallAhead(state, wallsToClimb()) : null;
		if (!ahead) {
			return null;
		}
		climbs[index] = ahead;
		return climbUp(state, ahead, speed, dt);
	}

	/** A lift one character's giving another who's stuck on the grass, if any */
	let lift: Lift | null = null;
	/** How long each character who can't jump high has been stuck down on the grass, in seconds */
	let stuckFor: Record<number, number> = {};
	/** Jumps lower than this leave someone stuck on the grass */
	const SHORT_JUMP = 48;

	/** Whether someone's in the middle of giving or getting a lift */
	function isInLift(index: number) {
		return !!lift && (lift.lifter === index || lift.rider === index);
	}

	/**
	 * Keep an eye on who's stuck on the grass, and have someone who gives lifts
	 * go and give them one; and carry on with a lift that's under way
	 */
	function tickLift(dt: number) {
		if (!lift) {
			noticeStuck(dt);
			return;
		}
		const current: Lift = { ...lift, time: lift.time + dt };
		const { lifter, rider } = current;
		const carrier = actors[lifter];
		const passenger = actors[rider];
		const interrupted =
			!carrier ||
			!passenger ||
			controlled === lifter ||
			hanging === lifter ||
			hanging === rider ||
			!!conversation?.between.some((index) => index === lifter || index === rider) ||
			current.time > LIFT_TIME;
		if (interrupted) {
			lift = null;
			return;
		}
		if (current.phase === 'fetch') {
			// Not stuck after all: they've got up, been picked up, or nodded off
			if (passenger.y > 0 || carrierOf(rider) !== null || isSleeping(passenger)) {
				lift = null;
				return;
			}
			const level = carrier.grounded && Math.abs(carrier.y - passenger.y) < 1;
			if (level && isThere(carrier, passenger.x, PICK_UP_REACH)) {
				actors = grab(actors, lifter, rider, rideHeightOf(lifter));
				platforms = measurePlatforms();
				lift = { ...current, phase: 'climb', height: carrier.y };
				return;
			}
		} else if (current.phase === 'climb') {
			// They hopped off
			if (carrierOf(rider) !== lifter && passenger.grounded) {
				lift = null;
				return;
			}
			if (carrier.grounded && carrier.y > current.height + 1) {
				const hops = current.hops + 1;
				lift = {
					...current,
					hops,
					height: carrier.y,
					phase: hops >= current.goal ? 'setDown' : 'climb'
				};
				return;
			}
			const stuck =
				carrier.grounded && !nextLedgeUp(carrier, [...ledges, ...letterLedges], jumpOf(lifter));
			if (stuck) {
				lift = { ...current, phase: 'setDown' };
				return;
			}
		} else if (carrier.grounded) {
			// Set them down on whatever it's standing on
			if (carrierOf(rider) === lifter) {
				actors[rider] = dropThrough(passenger);
				if (carrier.y > 0) {
					achievements.record({
						what: 'lift',
						character: nameOf(lifter),
						byPlayer: rider === controlled,
						target: nameOf(rider)
					});
				}
			}
			lift = null;
			return;
		}
		lift = current;
	}

	function jumpOf(index: number) {
		return characters[index]?.jump.height ?? 0;
	}

	// From the debug menu: whoever gives lifts gives one to whoever can't jump high, right away.
	// Anyone up off the grass is set down on it first, as they'd be stuck there.
	$effect(() =>
		debug.on('Pikuniku gives Uno a lift', () => {
			const lifter = characters.findIndex((character) => character.givesLifts);
			const rider = characters.findIndex((character) => character.jump.height < SHORT_JUMP);
			if (lifter === -1 || rider === -1 || !actors[lifter] || !actors[rider]) {
				return;
			}
			if (controlled === lifter) {
				letGo();
			}
			if (hanging === rider || hanging === lifter) {
				letGoOfHanging();
			}
			stopChatting();
			delete climbs[rider];
			const grass = { y: 0, vy: 0, grounded: true };
			actors[rider] = { ...actors[rider], ...grass, mode: 'idle' };
			lift = startLift(lifter, rider, Math.random);
		})
	);

	/** Count how long anyone who can't jump high has been stuck on the grass, and send help */
	function noticeStuck(dt: number) {
		actors.forEach((state, index) => {
			const stuck =
				jumpOf(index) < SHORT_JUMP &&
				state.grounded &&
				state.y === 0 &&
				!(index in climbs) &&
				carrierOf(index) === null &&
				index !== hanging &&
				!isSleeping(state) &&
				!conversation?.between.includes(index);
			stuckFor[index] = stuck ? (stuckFor[index] ?? 0) + dt : 0;
		});
		if (reducedMotion) {
			return;
		}
		const lifter = characters.findIndex((character) => character.givesLifts);
		const helper = actors[lifter];
		const rider = actors.findIndex((_, index) => (stuckFor[index] ?? 0) >= STUCK_TIME);
		const free =
			!!helper &&
			lifter !== controlled &&
			lifter !== rider &&
			helper.grounded &&
			!isLifting(lifter) &&
			!(lifter in climbs) &&
			lifter !== hanging &&
			!conversation?.between.includes(lifter);
		if (free && rider !== -1) {
			lift = startLift(lifter, rider, Math.random);
			stuckFor[rider] = 0;
		}
	}

	/** The keys the one giving a lift is pressing: over to their friend, then up the ledges */
	function liftKeys(): HeldKeys {
		const carrier = lift && actors[lift.lifter];
		const passenger = lift && actors[lift.rider];
		if (!lift || !carrier || !passenger) {
			return NO_KEYS;
		}
		if (lift.phase === 'fetch') {
			// Up on something: drop down to them first
			if (carrier.grounded && carrier.y > passenger.y + 1) {
				return { ...NO_KEYS, sleep: true };
			}
			return keysToward(carrier, passenger.x);
		}
		if (lift.phase === 'climb') {
			const next = nextLedgeUp(carrier, [...ledges, ...letterLedges], jumpOf(lift.lifter));
			return next ? keysToward(carrier, next.x, true) : NO_KEYS;
		}
		return NO_KEYS;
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
		return carrierOf(index) !== null || isCarrying(index) || isInLift(index);
	}

	/**
	 * Someone getting a lift, sitting tight: they might nod off, and sleep
	 * through the ride, but otherwise stay put on whoever's carrying them
	 */
	function sitTight(index: number, state: CharacterState, character: CharacterSprite, dt: number) {
		const dozed = reducedMotion ? state : doze(state, character, dt);
		return dozed === state ? control(state, character, NO_KEYS, dt, maxX, ledgesFor(index)) : dozed;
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
				// Carried along under the cloud, which moves them. They might nod off.
				delete climbs[index];
				return reducedMotion ? state : doze(state, character, dt);
			}
			if (character.climb) {
				const climbed = moveByClimbing(index, state, character, dt);
				if (climbed) {
					return climbed;
				}
			}
			if (lift?.lifter === index) {
				// Giving a friend a lift
				return control(state, character, liftKeys(), dt, maxX, ledgesFor(index));
			}
			if (lift?.rider === index && lift.phase !== 'fetch' && index !== controlled) {
				// Getting one: sit tight
				return sitTight(index, state, character, dt);
			}
			if (index === controlled) {
				return control(state, character, held, dt, maxX, ledgesFor(index), true);
			}
			if (reducedMotion) {
				return state;
			}
			if (controlled !== null && carrierOf(index) === controlled) {
				// Getting a lift from the player: sit tight and enjoy the ride
				return sitTight(index, state, character, dt);
			}
			if (isCarrying(index)) {
				// Stand still while someone's riding, so they can hop off
				return control(state, character, NO_KEYS, dt, maxX, ledgesFor(index));
			}
			// On their own they only hop up onto underlines, not onto anyone
			const footing = carrierOf(index) === null ? footingFor(index) : ledgesFor(index);
			const next = step(state, character, dt, maxX, Math.random, footing);
			noticeOnTheirOwn(character.name, state, next);
			return next;
		});
		held.jump = false;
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
	 * How long each character has held someone up on their head while not
	 * being steered, in seconds in all this visit
	 */
	let holding: number[] = [];

	/** Count how long anyone carries someone on their own, a second at a time */
	function noticeHolding(dt: number) {
		holding = actors.map((_, index) => {
			const before = holding[index] ?? 0;
			if (index === controlled || !isCarrying(index)) {
				return before;
			}
			const total = before + dt;
			if (Math.floor(total) > Math.floor(before)) {
				achievements.record({
					what: 'holdTime',
					character: nameOf(index),
					byPlayer: false,
					size: Math.floor(total)
				});
			}
			return total;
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
				const { length, letters, friend } = aim(next);
				if (letters.length > 0 || friend !== null) {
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

	// From the debug menu: the cloud drops by to chat with whoever's first and
	// free right away, without waiting for its showers or the last chat to rest
	$effect(() =>
		debug.on('Grum drops by for a chat', () => {
			const partner = actors.findIndex(
				(state, index) => index !== controlled && !isLifting(index) && canChat(state)
			);
			if (!cloud || partner === -1 || controlled === cloudIndex) {
				return;
			}
			stopChatting();
			const them = actors[partner];
			hover = chatHover(cloud, them.x, SIZE, feetInSky(them), sky);
			conversation = startConversation([partner, cloudIndex], [them.x, hover.x]);
		})
	);

	function startChats(dt: number) {
		if (conversation || cooldown > 0 || reducedMotion) {
			return;
		}
		const free = actors.map((_, index) => index !== controlled && !isLifting(index));
		const between = findChatPartners(actors, free, dt);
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

	/**
	 * Whether someone's free to let on they can be played: not the player's,
	 * nor chatting, climbing, hanging from the cloud, or giving or getting a lift
	 */
	function canHint(index: number) {
		return (
			index !== controlled &&
			index !== hanging &&
			!climbs[index] &&
			!isLifting(index) &&
			!conversation?.between.includes(index)
		);
	}

	/** How far the pointer is from the middle of someone, across and down, in pixels */
	function pointerFrom(index: number) {
		const button = buttons[index];
		if (!pointerAt || !button) {
			return null;
		}
		const rect = button.getBoundingClientRect();
		return {
			dx: pointerAt.x - (rect.left + rect.width / 2),
			dy: pointerAt.y - (rect.top + rect.height / 2)
		};
	}

	/** Anyone standing about with the pointer near turns to look at it */
	function lookAtPointer() {
		if (!pointerAt) {
			return;
		}
		actors = actors.map((state, index) => {
			const away = canHint(index) ? pointerFrom(index) : null;
			return away ? facePointer(state, away.dx, away.dy) : state;
		});
	}

	/** The pointer coming onto someone, they perk up: a little hop, now and then */
	function noticePointer(index: number, event: PointerEvent) {
		const now = performance.now();
		const recently = now - (perkedAt[index] ?? -Infinity) < 1000;
		if (event.pointerType === 'touch' || !animate || pause.paused || recently) {
			return;
		}
		const state = actors[index];
		if (!state || !canHint(index)) {
			return;
		}
		const perked = perkUp(state, characters[index].jump);
		if (perked !== state) {
			perkedAt[index] = now;
			actors[index] = perked;
		}
	}

	/**
	 * While nobody's being played, now and then someone stops, perks up, and
	 * looks about with a question or an exclamation over their head, as if to
	 * ask whether anyone wants to play
	 */
	function tickGlance(dt: number) {
		if (glancer) {
			glanceLeft -= dt;
			if (glanceLeft <= 0 || !canHint(glancer.index)) {
				glancer = null;
			}
			return;
		}
		if (controlled !== null || reducedMotion) {
			return;
		}
		nextGlance -= dt;
		if (nextGlance > 0) {
			return;
		}
		nextGlance = glanceWait(Math.random(), achievements.earned.includes('control'));
		const index = pickGlancer(
			actors,
			actors.map((_, index) => canHint(index))
		);
		if (index === null) {
			return;
		}
		const character = characters[index];
		actors[index] = perkUp(startGlance(actors[index]), character.jump);
		glanceLeft = GLANCE_TIME;
		glancer = {
			index,
			bubble: GLANCE_BUBBLES[Math.floor(Math.random() * GLANCE_BUBBLES.length)]
		};
	}

	function tick(dt: number) {
		cooldown = Math.max(0, cooldown - dt);

		if (conversation) {
			conversation = advanceConversation(conversation, hasGathered(conversation), dt);
			noticeChatNearby(conversation);
			if (conversation && isFinished(conversation)) {
				noticeChatFinished(conversation);
				stopChatting();
			}
		}

		const before = measurePlatforms();
		platforms = before;
		const previous = actors;
		tickLift(dt);
		tickCharacters(dt);
		checkBonks();
		tickPops(dt);
		tickTwitches(dt);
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
		noticeHolding(dt);
		updateReach();
		startChats(dt);
		tickGlance(dt);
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
			listener = undefined;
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
			// Paused, everything holds still where it is
			if (!pause.paused) {
				for (const step of substeps(dt, debug.speed)) {
					tick(step);
				}
				lookAtPointer();
				updateGrabHint();
			}
			if (debug.boxes) {
				measureHitBoxes();
			}
			id = requestAnimationFrame(frame);
		});

		return () => cancelAnimationFrame(id);
	});
</script>

<svelte:window
	{onkeydown}
	{onkeyup}
	{onpointerdown}
	onpointermove={(event) => {
		// A finger on a touch screen isn't somewhere to look at once it's lifted
		pointerAt = event.pointerType === 'touch' ? null : { x: event.clientX, y: event.clientY };
	}}
	onpointerout={(event) => {
		// Out of the window altogether, not just from one thing to another
		if (!event.relatedTarget) {
			pointerAt = null;
		}
	}}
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

<!-- A ledge or wall spans where a sprite's left edge can be while over it, so its
     surface runs half a sprite further right -->
{#snippet hitBox(kind: string, box: Ledge, bottom: number)}
	<span
		class="hit-box {kind}"
		style:left="{box.left + SIZE / 2}px"
		style:width="{Math.max(1, box.right - box.left)}px"
		style:bottom="{bottom}px"
		style:height="{Math.max(0, box.height - bottom)}px"
	></span>
{/snippet}

{#if text}
	<!-- The cloud's sky: from a little above the top of the text down to the grass. Drawn first,
	     so the characters stand in front of the cloud. -->
	<div class="sky" style:height="{skyHeight}px" bind:this={skyElement} data-testid="cloud-sky">
		<!-- Achievements just earned, in the top right -->
		<AchievementToasts tracker={achievements} />
		{#each pops as pop (pop.id)}
			<span
				class="popped"
				class:twitch={pop.kind === 'twitch'}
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
				style:animation-duration="{popTime(pop)}s"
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

<!-- Everything here keeps moving on its own, so there's a way to hold it still (WCAG 2.2.2) -->
<button
	bind:this={pauseButton}
	class="pause-button"
	type="button"
	aria-pressed={pause.byPlayer}
	data-testid="pause-button"
	onclick={() => {
		letGo();
		pause.toggle();
	}}
>
	<!-- Drawn rather than typed, so the bars sit clearly apart whatever the font -->
	<svg class="pause-icon" viewBox="0 0 10 10" aria-hidden="true">
		{#if pause.byPlayer}
			<path d="M2 1 L9 5 L2 9 Z" />
		{:else}
			<rect x="1.5" y="1" width="2.5" height="8" />
			<rect x="6" y="1" width="2.5" height="8" />
		{/if}
	</svg>
	{pause.byPlayer ? 'Play' : 'Pause'}
</button>

<div class="sr-only" aria-live="polite" data-testid="grab-hint">{grabHint}</div>

{#if touchOnly.current && controlled !== null && !achievementsOpen}
	<TouchControls
		bind:element={touchControls}
		cloud={controlled === cloudIndex}
		name={nameOf(controlled)}
		canGrab={(letterToPick() ?? personToPick()) !== undefined}
		onhold={onTouch}
		ongrab={interact}
		onletgo={() => letGo()}
	/>
{/if}

<!-- Sits one sprite pixel low so the characters' bottom outline overlaps the top of the grass -->
<div
	class="track"
	style:height="{SIZE}px"
	style:bottom="calc(100% - {SCALE}px)"
	bind:clientWidth={width}
	bind:this={track}
	data-testid="character-track"
>
	{#if hitBoxes}
		<div class="hit-boxes" aria-hidden="true" data-testid="hit-boxes">
			{#each hitBoxes.walls as wall, i (i)}
				{@render hitBox('wall', wall, wall.bottom)}
			{/each}
			{#each hitBoxes.ledges as ledge, i (i)}
				{@render hitBox('ledge', ledge, ledge.height)}
			{/each}
			{#each hitBoxes.heads as head, i (i)}
				{@render hitBox('head', head, head.height)}
			{/each}
		</div>
	{/if}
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
		{@const frame = frameFor(current, character, carrierOf(index) !== null)}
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
				: `Click to control ${character.name}: ← → or A D to walk, ↑, W or Space to jump${character.climb ? ' or climb a letter in front' : ''}${downHint(character)}, E to pick up someone close by`}
			onclick={() => takeControl(index)}
			onpointerenter={(event) => noticePointer(index, event)}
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
			the up arrow, W or Space to jump{character.climb
				? ', or to climb the letter in front of them'
				: ''}{downDescription(character)}. When an E bubble shows over them, press E to pick up
			whoever's close by, or the letter they're standing on. Press Escape to let go.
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

	/* At the left end of the grass, like the achievements counter at the right */
	.pause-button {
		position: absolute;
		top: 50%;
		left: 6px;
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-height: 28px;
		padding: 2px 10px;
		border: 2px solid var(--color-dream-cream);
		background: var(--color-dream-navy);
		color: var(--color-dream-cream);
		font-size: 12px;
		line-height: 1.4;
		cursor: pointer;
		transform: translateY(-50%);
	}

	.pause-button:hover,
	.pause-button:focus-visible {
		background: var(--color-dream-teal);
	}

	.pause-icon {
		width: 10px;
		height: 10px;
		fill: currentColor;
	}

	/* The debug menu's hit boxes: walls to climb, ledges to stand on, heads to ride */
	.hit-box {
		position: absolute;
		box-sizing: border-box;
		min-height: 2px;
	}

	.hit-box.wall {
		border: 1px solid rgb(240 140 30 / 0.8);
		background: rgb(240 140 30 / 0.12);
	}

	.hit-box.ledge {
		border-top: 2px solid rgb(28 156 91);
	}

	.hit-box.head {
		border-top: 2px solid rgb(40 110 230);
	}

	:global(.debug-boxes) .character {
		outline: 1px dashed rgb(200 40 40 / 0.8);
		outline-offset: -1px;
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

	/* A found letter's twitch: the same hop, barely off the line */
	.popped.twitch {
		animation-name: letter-twitch;
		animation-timing-function: ease-in-out;
	}

	@keyframes letter-twitch {
		0%,
		100% {
			transform: translateY(0);
		}
		40% {
			transform: translateY(-2px);
		}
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
		image-rendering: pixelated;
	}

	/* Worn out from carrying someone: a bead of sweat by its face, which turns with it */
	.sweat {
		position: absolute;
		left: 40px;
		top: 32px;
		width: 16px;
		height: 14px;
		background: url('/cloud-sweat.png') 0 0 / 16px 14px;
		image-rendering: pixelated;
		animation: sweat 1.2s steps(1, end) infinite;
	}

	/* Slides down a pixel of the art at a time, then starts again */
	@keyframes sweat {
		0% {
			transform: translateY(0);
		}
		33% {
			transform: translateY(2px);
		}
		66% {
			transform: translateY(4px);
		}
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

	@media (prefers-reduced-motion: reduce) {
		.bubble,
		.sweat {
			animation: none;
		}
	}
</style>
