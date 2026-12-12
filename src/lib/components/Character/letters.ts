// Finding the letter under a point on the page, so the cloud can rain on it

type CaretDocument = Document & {
	caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
	caretRangeFromPoint?: (x: number, y: number) => Range | null;
};

/** The text position nearest a point, in whichever way this browser offers */
function caretAt(x: number, y: number): { node: Node; offset: number } | null {
	const doc = document as CaretDocument;
	if (doc.caretPositionFromPoint) {
		const position = doc.caretPositionFromPoint(x, y);
		return position && { node: position.offsetNode, offset: position.offset };
	}
	const range = doc.caretRangeFromPoint?.(x, y);
	return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

function contains(rect: DOMRect, x: number, y: number) {
	return x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom;
}

/**
 * The letter (not a space) right at a point inside `root`, if there is one.
 * The nearest caret can sit on either side of the letter, or near a letter
 * that isn't actually under the point, so check the letter really is there.
 */
export function letterAt(root: Element, x: number, y: number): Range | null {
	const caret = caretAt(x, y);
	if (!caret || caret.node.nodeType !== Node.TEXT_NODE || !root.contains(caret.node)) {
		return null;
	}
	const text = caret.node.textContent ?? '';
	for (const offset of [caret.offset, caret.offset - 1]) {
		if (offset < 0 || offset >= text.length || !/\S/.test(text[offset])) {
			continue;
		}
		const range = document.createRange();
		range.setStart(caret.node, offset);
		range.setEnd(caret.node, offset + 1);
		if (contains(range.getBoundingClientRect(), x, y)) {
			return range;
		}
	}
	return null;
}

/**
 * The first letter straight down from `top` to `bottom` at `x` that's wholly
 * below `top`, if any. Letters the line at `top` cuts through are skipped.
 */
export function letterBelow(
	root: Element,
	x: number,
	top: number,
	bottom: number,
	stride = 4
): Range | null {
	for (let y = top; y <= bottom; y += stride) {
		const letter = letterAt(root, x, y);
		if (letter && letter.getBoundingClientRect().top >= top) {
			return letter;
		}
	}
	return null;
}
