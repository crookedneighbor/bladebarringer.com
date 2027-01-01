import { describe, expect, it } from 'vitest';
import { homeHeading, homeIntro } from './home-markdown.js';

describe('the home page’s Markdown', () => {
	it('marks words that can be picked up', () => {
		expect(homeHeading('Hi, my name is ==Blade==.')).toBe(
			'Hi, my name is <span data-pick="">Blade</span>.'
		);
	});

	it('leaves alone an = or == that marks nothing', () => {
		expect(homeHeading('1 = 1')).toBe('1 = 1');
		expect(homeHeading('1 == 1')).toBe('1 == 1');
		expect(homeHeading('====')).toBe('====');
	});

	it('makes links ledges, with other sites in a new tab', () => {
		expect(homeHeading('[Splice](https://splice.com)')).toBe(
			'<a href="https://splice.com" target="_blank" rel="noreferrer" data-ledge="">Splice</a>'
		);
		expect(homeHeading('[Timeline](/timeline)')).toBe(
			'<a href="/timeline" data-ledge="">Timeline</a>'
		);
	});

	it('takes a word to pick up inside a link', () => {
		expect(homeHeading('[==Scryfall==](/a) and more')).toBe(
			'<a href="/a" data-ledge=""><span data-pick="">Scryfall</span></a> and more'
		);
	});

	it('keeps line breaks, and doesn’t let HTML through', () => {
		expect(homeIntro('One\nTwo <b>')).toBe('<p>One<br>\nTwo &lt;b&gt;</p>');
	});
});
