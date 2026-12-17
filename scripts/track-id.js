/**
 * The slug a song's page lives at, from its name: "Lord, Make Me A Scorpion" is
 * lord-make-me-a-scorpion. Featured artists are left out, so "Theme (feat. Jarrett
 * Gilgore, Kafari & Bobbie Johnston)" is just theme.
 */
export function trackID(name) {
	return name
		.replace(/\s*[([]feat\.[^)\]]*[)\]]/gi, '')
		.toLowerCase()
		.replace(/[^a-z0-9\s/-]/g, '')
		.trim()
		.replace(/[\s/-]+/g, '-');
}
