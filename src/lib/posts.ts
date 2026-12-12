import type { Component } from 'svelte';

export type PostMetadata = {
	title: string;
	slug: string;
	date: string;
	description: string;
	draft?: boolean;
};

export type PostModule = {
	default: Component;
	metadata: PostMetadata;
};

const modules = import.meta.glob<PostModule>('./posts/*.svx', { eager: true });

// Drafts show up while running the dev server, but are left out of the built site.
const includeDrafts = import.meta.env.DEV;

export function sortAndFilterPosts(postModules: PostModule[], withDrafts: boolean) {
	return postModules
		.filter((post) => withDrafts || !post.metadata.draft)
		.sort((a, b) => b.metadata.date.localeCompare(a.metadata.date));
}

const posts = sortAndFilterPosts(Object.values(modules), includeDrafts);

export function getPosts(): PostMetadata[] {
	return posts.map((post) => post.metadata);
}

export function getPost(slug: string): PostModule | undefined {
	return posts.find((post) => post.metadata.slug === slug);
}

export function formatPostDate(date: string) {
	// Dates are written as YYYY-MM-DD; parse as UTC so the day never shifts.
	return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
		month: 'short',
		day: 'numeric',
		year: 'numeric',
		timeZone: 'UTC'
	});
}
