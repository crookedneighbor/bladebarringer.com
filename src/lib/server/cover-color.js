import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * Finding the color a song's pages are made from in its cover. Only for the
 * import script: it reads the picture with sips, which comes with macOS.
 */

/** @typedef {[number, number, number]} RGB */

/** Covers are shrunk to this many pixels square first */
const SIZE = 64;
/** How many groups of similar colors a cover is sorted into */
const GROUPS = 10;
/** The least colorful a color can be (0 to 255) before the cover counts as black and white */
const LEAST_CHROMA = 51;

/** @param {RGB} color */
function chroma(color) {
	return Math.max(...color) - Math.min(...color);
}

/**
 * @param {RGB} a
 * @param {RGB} b
 */
function distance(a, b) {
	return (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
}

/**
 * Sorts pixels into groups of similar colors (k-means), starting from colors
 * as unlike each other as possible, so the same cover always gives the same groups
 * @param {RGB[]} pixels
 */
function groupColors(pixels) {
	/** @type {RGB[]} */
	let centers = [pixels[0]];
	while (centers.length < GROUPS) {
		let farthest = pixels[0];
		let most = 0;
		for (const pixel of pixels) {
			const nearest = Math.min(...centers.map((center) => distance(pixel, center)));
			if (nearest > most) {
				most = nearest;
				farthest = pixel;
			}
		}
		if (most === 0) break;
		centers.push(farthest);
	}

	/** @type {number[]} */
	let counts = [];
	for (let round = 0; round < 12; round++) {
		const sums = centers.map(() => [0, 0, 0]);
		counts = centers.map(() => 0);
		for (const pixel of pixels) {
			let group = 0;
			for (let i = 1; i < centers.length; i++) {
				if (distance(pixel, centers[i]) < distance(pixel, centers[group])) group = i;
			}
			counts[group]++;
			pixel.forEach((channel, i) => (sums[group][i] += channel));
		}
		centers = centers.map((center, i) =>
			counts[i] ? /** @type {RGB} */ (sums[i].map((sum) => sum / counts[i])) : center
		);
	}
	return centers.map((color, i) => ({ color, count: counts[i] }));
}

/**
 * The color that stands out most: colorful, and enough of the cover to notice.
 * Nothing for a cover that's black and white, or close to it.
 * @param {RGB[]} pixels
 * @returns {string | undefined} like "#d12626"
 */
export function standoutColor(pixels) {
	if (pixels.length === 0) return undefined;
	const score = (/** @type {{ color: RGB, count: number }} */ { color, count }) =>
		(count / pixels.length) ** 0.45 * chroma(color);
	const [best] = groupColors(pixels).sort((a, b) => score(b) - score(a));
	if (chroma(best.color) < LEAST_CHROMA) return undefined;
	return `#${best.color.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The pixels of an uncompressed 24 or 32-bit BMP, which is what sips writes
 * @param {Buffer} bmp
 */
export function bmpPixels(bmp) {
	const start = bmp.readUInt32LE(10);
	const width = bmp.readInt32LE(18);
	const height = Math.abs(bmp.readInt32LE(22));
	const bytes = bmp.readUInt16LE(28) / 8;
	// each row is padded out to a multiple of four bytes
	const stride = Math.ceil((width * bytes) / 4) * 4;
	/** @type {RGB[]} */
	const pixels = [];
	for (let y = 0; y < height; y++) {
		for (let x = 0; x < width; x++) {
			const at = start + y * stride + x * bytes;
			pixels.push([bmp[at + 2], bmp[at + 1], bmp[at]]);
		}
	}
	return pixels;
}

/**
 * The color to make a song's pages from, out of its cover
 * @param {string} path
 */
export function coverColor(path) {
	const folder = mkdtempSync(join(tmpdir(), 'cover-color-'));
	try {
		const small = join(folder, 'cover.bmp');
		execFileSync(
			'sips',
			['-s', 'format', 'bmp', '-z', String(SIZE), String(SIZE), path, '--out', small],
			{ stdio: 'ignore' }
		);
		return standoutColor(bmpPixels(readFileSync(small)));
	} finally {
		rmSync(folder, { recursive: true, force: true });
	}
}
