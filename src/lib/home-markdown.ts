/**
 * Markdown for the home page's heading and intro. Rendered when the site's built, so none of it
 * goes to the browser. It marks what the characters can play with: links are ledges to stand
 * on, and the letters of `==a word==` can be picked up.
 */
import MarkdownIt from 'markdown-it';
import linkAttributes from 'markdown-it-link-attributes';

const md = new MarkdownIt({ typographer: true, breaks: true }).use(linkAttributes, [
	{
		matcher: (href: string) => /^https?:\/\//.test(href),
		attrs: { target: '_blank', rel: 'noreferrer', 'data-ledge': '' }
	},
	{ matcher: () => true, attrs: { 'data-ledge': '' } }
]);

// Before links, so one can be inside a word to pick up, or the other way around
md.inline.ruler.before('link', 'pick', (state, silent) => {
	const { src, pos, posMax } = state;
	if (!src.startsWith('==', pos)) return false;
	const end = src.indexOf('==', pos + 2);
	if (end === -1 || end + 2 > posMax || end === pos + 2) return false;

	if (!silent) {
		state.push('pick_open', 'span', 1).attrSet('data-pick', '');
		state.pos = pos + 2;
		state.posMax = end;
		state.md.inline.tokenize(state);
		state.posMax = posMax;
		state.push('pick_close', 'span', -1);
	}
	state.pos = end + 2;
	return true;
});

export function homeHeading(text: string): string {
	return md.renderInline(text);
}

/** In paragraphs */
export function homeIntro(text: string): string {
	return md.render(text).trim();
}
