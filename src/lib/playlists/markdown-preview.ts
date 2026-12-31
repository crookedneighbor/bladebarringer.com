/**
 * Markdown as HTML, to preview blurbs and intros as they're typed in the editor. The pages
 * themselves are rendered by mdsvex when they're saved; this comes close (smart quotes and
 * dashes included), and only loads while editing.
 */
import MarkdownIt from 'markdown-it';

const md = new MarkdownIt({ html: true, typographer: true });

export function markdownPreview(text: string): string {
	return md.render(text);
}
