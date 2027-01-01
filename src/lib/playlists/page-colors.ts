// The colors a song's pages are made from: one out of its cover, and text that reads on it
import type { Track } from './playlist.js';

const INK = '#141a42';
const CREAM = '#ecf2cb';
/** For covers in black and white: the site's navy, mint and teal, taking turns */
const SITE_COLORS = ['#1f285d', '#98d8b1', '#4b849a'];
/** The least contrast for small text (4.5:1), and a little over */
const LEAST_CONTRAST = 4.6;

function channels(hex: string) {
	return [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
}

function luminance(hex: string) {
	const [r, g, b] = channels(hex).map((channel) => {
		const value = channel / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How much two colors contrast, from 1 to 21 */
export function contrast(a: string, b: string) {
	const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
	return (light + 0.05) / (dark + 0.05);
}

/** The color, this much of the way (0 to 1) to white or black */
function toward(hex: string, end: 0 | 255, amount: number) {
	const mixed = channels(hex).map((channel) => Math.round(channel + (end - channel) * amount));
	return `#${mixed.map((channel) => channel.toString(16).padStart(2, '0')).join('')}`;
}

type ColoredTrack = Pick<Track, 'color' | 'colorOverride' | 'number'>;

/** Whether it's a color as the files have them, like "#d12626" */
export function isHexColor(color: string) {
	return /^#[0-9a-f]{6}$/i.test(color);
}

/** The color a song's pages start from: picked by hand, out of its cover, or one of the site's */
export function baseColor(track: ColoredTrack) {
	return track.colorOverride || track.color || SITE_COLORS[track.number % SITE_COLORS.length];
}

/**
 * The background and text colors for a song. Middling colors that neither dark
 * nor light text reads on get lighter or darker, just until it does.
 */
export function pageColors(track: ColoredTrack) {
	const color = baseColor(track);
	const ink = contrast(color, INK) >= contrast(color, CREAM) ? INK : CREAM;
	const end = ink === INK ? 255 : 0;

	let background = color;
	for (
		let amount = 0.02;
		contrast(background, ink) < LEAST_CONTRAST && amount <= 1;
		amount += 0.02
	) {
		background = toward(color, end, amount);
	}
	return { background, ink };
}

/** As CSS variables, for an element's style */
export function pageColorStyle(track: ColoredTrack) {
	const { background, ink } = pageColors(track);
	return `--cover: ${background}; --ink: ${ink}`;
}
