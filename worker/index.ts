// The site is static files; this script runs only for `/ingest/*` (see `run_worker_first` in
// wrangler.json), and for a request that found no file. It passes `/ingest/*` on to PostHog,
// so that the browser talks to this domain alone, and leaves everything else to the static files.

export interface Env {
	ASSETS: { fetch(request: Request): Promise<Response> };
}

const PREFIX = '/ingest/';
const API_ORIGIN = 'https://eu.i.posthog.com';
const ASSETS_ORIGIN = 'https://eu-assets.i.posthog.com';
const ASSET_PATHS = ['/static/', '/array/'];

/** The PostHog address of a path under `/ingest/`; `null` for any other path. */
export function ingestTarget(url: URL): URL | null {
	if (!url.pathname.startsWith(PREFIX)) return null;
	// Keeps the slash that closes `/ingest`, so the rest of the path is never a host.
	const rest = url.pathname.slice(PREFIX.length - 1);
	const target = new URL(
		ASSET_PATHS.some((path) => rest.startsWith(path)) ? ASSETS_ORIGIN : API_ORIGIN,
	);
	target.pathname = rest;
	target.search = url.search;
	return target;
}

/** The request PostHog receives: no cookie of the site, and the address of the visitor from the edge. */
export function ingestRequest(request: Request, target: URL): Request {
	const out = new Request(target, request);
	out.headers.delete('cookie');
	out.headers.delete('authorization');
	const address = request.headers.get('cf-connecting-ip');
	if (address === null) out.headers.delete('x-forwarded-for');
	else out.headers.set('x-forwarded-for', address);
	return out;
}

/**
 * The answer the browser receives: PostHog's own, without the headers that would act on this domain. An HSTS policy
 * would cover every subdomain of the zone for a year, and a cookie would be set before the visitor has answered.
 */
export function ingestResponse(upstream: Response): Response {
	const out = new Response(upstream.body, upstream);
	out.headers.delete('strict-transport-security');
	out.headers.delete('set-cookie');
	return out;
}

export default {
	async fetch(request: Request, env: Env): Promise<Response> {
		const target = ingestTarget(new URL(request.url));
		if (target === null) return env.ASSETS.fetch(request);
		return ingestResponse(await fetch(ingestRequest(request, target)));
	},
};
