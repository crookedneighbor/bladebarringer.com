import { formatPostDate, sortAndFilterPosts, type PostModule } from './posts';

function makePost(slug: string, date: string, draft = false): PostModule {
	return {
		default: (() => {}) as unknown as PostModule['default'],
		metadata: { title: slug, slug, date, description: '', draft }
	};
}

describe('sortAndFilterPosts', () => {
	const posts = [
		makePost('old', '2026-01-01'),
		makePost('draft', '2026-06-01', true),
		makePost('new', '2026-12-01')
	];

	it('sorts posts newest first', () => {
		const slugs = sortAndFilterPosts(posts, true).map((post) => post.metadata.slug);

		expect(slugs).toEqual(['new', 'draft', 'old']);
	});

	it('leaves out drafts when drafts are not included', () => {
		const slugs = sortAndFilterPosts(posts, false).map((post) => post.metadata.slug);

		expect(slugs).toEqual(['new', 'old']);
	});
});

describe('formatPostDate', () => {
	it('formats a YYYY-MM-DD date without shifting the day', () => {
		expect(formatPostDate('2026-12-08')).toBe('Dec 8, 2026');
	});
});
