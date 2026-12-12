import { error } from '@sveltejs/kit';
import { getPost, getPosts } from '#lib/posts.js';

export function entries() {
	return getPosts().map((post) => ({ slug: post.slug }));
}

export async function load({ params, parent }) {
	const post = getPost(params.slug);
	if (!post) {
		error(404, 'Not Found');
	}

	const { og } = await parent();

	return {
		og: {
			...og,
			title: post.metadata.title,
			description: post.metadata.description,
			type: 'article'
		},
		post: post.metadata,
		content: post.default
	};
}
