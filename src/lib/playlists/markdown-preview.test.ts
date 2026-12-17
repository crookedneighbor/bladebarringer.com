import { describe, expect, it } from 'vitest';
import { pullQuote } from './playlist.js';
import { markdownPreview } from './markdown-preview.js';

describe('markdownPreview', () => {
	it('renders paragraphs and links, with smart punctuation like the pages', () => {
		expect(markdownPreview('It\'s "great" -- [really](https://example.com)\n\nAgain')).toBe(
			'<p>It’s “great” – <a href="https://example.com">really</a></p>\n<p>Again</p>\n'
		);
	});

	it('renders a pull quote as a quote', () => {
		const quote = pullQuote({ quote: 'So good', source: 'Pitchfork', link: 'https://p.com' });
		expect(markdownPreview(quote)).toContain('<blockquote>');
	});
});
