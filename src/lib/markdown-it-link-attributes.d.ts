declare module 'markdown-it-link-attributes' {
	import type { PluginWithOptions } from 'markdown-it';

	const linkAttributes: PluginWithOptions<{
		matcher?: (href: string, config: unknown) => boolean;
		attrs: Record<string, string>;
	}>;
	export default linkAttributes;
}
