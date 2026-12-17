import typography from '@tailwindcss/typography';

/** @type {import('tailwindcss').Config} */
export default {
	content: ['./src/**/*.{html,js,svelte,ts}'],
	theme: {
		extend: {
			typography: {
				// Blue Dream 4 colors (defined in app.css) for posts on the dark navy background
				dream: {
					css: {
						'--tw-prose-body': 'var(--color-dream-cream)',
						'--tw-prose-headings': 'var(--color-dream-cream)',
						'--tw-prose-lead': 'var(--color-dream-mint)',
						'--tw-prose-links': 'var(--color-dream-cream)',
						'--tw-prose-bold': 'var(--color-dream-cream)',
						'--tw-prose-counters': 'var(--color-dream-mint)',
						'--tw-prose-bullets': 'var(--color-dream-teal)',
						'--tw-prose-hr': 'var(--color-dream-teal)',
						'--tw-prose-quotes': 'var(--color-dream-mint)',
						'--tw-prose-quote-borders': 'var(--color-dream-teal)',
						'--tw-prose-captions': 'var(--color-dream-mint)',
						'--tw-prose-code': 'var(--color-dream-cream)',
						'--tw-prose-th-borders': 'var(--color-dream-teal)',
						'--tw-prose-td-borders': 'var(--color-dream-teal)'
					}
				},
				quoteless: {
					css: {
						'blockquote p': { margin: 0 },
						'blockquote p::before': { content: 'none' },
						'blockquote p::after': { content: 'none' }
					}
				}
			}
		}
	},
	plugins: [typography]
};
