/**
 * Markdown for the timeline's summaries. Rendered when the site's built, so none of it goes to
 * the browser. Links to other sites open in a new tab, like every other link on the timeline.
 */
import MarkdownIt from 'markdown-it';
import linkAttributes from 'markdown-it-link-attributes';

const md = new MarkdownIt({ typographer: true }).use(linkAttributes, {
	matcher: (href: string) => /^https?:\/\//.test(href),
	attrs: { target: '_blank', rel: 'noreferrer' }
});

/** Paragraphs, lists and all, as HTML */
export function markdown(text: string): string {
	return md.render(text).trim();
}

/** Just what goes inside a line, like links and emphasis, as HTML */
export function inlineMarkdown(text: string): string {
	return md.renderInline(text);
}

/** What the Markdown says, without any of its formatting, as for a screen reader inside a link */
export function plainMarkdown(text: string): string {
	const tokens = md.parseInline(text, {})[0]?.children ?? [];
	return tokens
		.filter((token) => token.type === 'text' || token.type === 'code_inline')
		.map((token) => token.content)
		.join('');
}
