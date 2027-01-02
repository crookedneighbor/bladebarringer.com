import { inlineMarkdown, markdown, plainMarkdown } from './markdown.js';

describe('markdown', () => {
	it('renders paragraphs, with links to other sites opening in a new tab', () => {
		expect(markdown('Made [this](https://example.com) and [that](/timeline).\n\nAnd *more*.')).toBe(
			'<p>Made <a href="https://example.com" target="_blank" rel="noreferrer">this</a> and <a href="/timeline">that</a>.</p>\n<p>And <em>more</em>.</p>'
		);
	});

	it('curls quotes', () => {
		expect(markdown(`It's "here"`)).toBe('<p>It’s “here”</p>');
	});
});

describe('inlineMarkdown', () => {
	it('renders a line without wrapping it in a paragraph', () => {
		expect(inlineMarkdown('**Fixed** a `bug`')).toBe('<strong>Fixed</strong> a <code>bug</code>');
	});
});

describe('plainMarkdown', () => {
	it('keeps the words and drops the formatting', () => {
		expect(plainMarkdown('**Fixed** [a bug](https://example.com) in `svelte`')).toBe(
			'Fixed a bug in svelte'
		);
	});
});
