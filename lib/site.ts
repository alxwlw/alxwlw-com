export const SITE: {
	name: 'alxwlw';
	url: 'https://alxwlw.com';
	description: string;
	github: 'https://github.com/alxwlw';
	bluesky?: string;
} = {
	name: 'alxwlw',
	url: 'https://alxwlw.com',
	description: 'Small open-source tools for people who run their own infrastructure.',
	github: 'https://github.com/alxwlw',
	bluesky: 'https://bsky.app/profile/alxwlw.bsky.social',
};

export function absoluteUrl(path: string): string {
	if (!path.startsWith('/')) {
		throw new Error(`absoluteUrl expects a path starting with "/", got "${path}"`);
	}
	return `${SITE.url}${path}`;
}
