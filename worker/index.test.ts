import { afterEach, expect, it, vi } from 'vitest';

import worker, { ingestRequest, ingestTarget } from './index';

afterEach(() => {
	vi.restoreAllMocks();
});

const at = (path: string) => ingestTarget(new URL(`https://alxwlw.com${path}`))?.href ?? null;

it.each([
	['/ingest/e/?ip=0&_=1', 'https://eu.i.posthog.com/e/?ip=0&_=1'],
	['/ingest/i/v0/e/', 'https://eu.i.posthog.com/i/v0/e/'],
	['/ingest/', 'https://eu.i.posthog.com/'],
	['/ingest/static/array.js?v=1', 'https://eu-assets.i.posthog.com/static/array.js?v=1'],
	['/ingest/array/phc_test/config', 'https://eu-assets.i.posthog.com/array/phc_test/config'],
	['/ingest/statics/x', 'https://eu.i.posthog.com/statics/x'],
])('sends %s to %s', (path, target) => expect(at(path)).toBe(target));

it.each(['/ingest', '/ingestion/e/', '/', '/about', '/static/array.js'])(
	'leaves %s to the site',
	(path) => expect(at(path)).toBeNull(),
);

it.each([
	'/ingest//example.test/x',
	'/ingest/https://example.test/x',
	'/ingest/%2F%2Fexample.test/x',
	'/ingest/\\example.test/x',
	'/ingest/@example.test/x',
])('keeps PostHog as the host for %s', (path) =>
	expect(new URL(at(path)!).hostname).toBe('eu.i.posthog.com'),
);

it('drops the cookie and the authorization, takes the address of the visitor from the edge and keeps the rest', async () => {
	const incoming = new Request('https://alxwlw.com/ingest/e/?ip=0', {
		method: 'POST',
		headers: {
			cookie: 'ph_phc_test_posthog=1; other=2',
			authorization: 'Bearer not-for-posthog',
			'content-type': 'text/plain',
			'user-agent': 'test-agent',
			'cf-connecting-ip': '203.0.113.7',
			'x-forwarded-for': '198.51.100.9',
		},
		body: 'payload',
	});
	const out = ingestRequest(incoming, new URL('https://eu.i.posthog.com/e/?ip=0'));
	expect(out.url).toBe('https://eu.i.posthog.com/e/?ip=0');
	expect(out.method).toBe('POST');
	expect(out.headers.get('cookie')).toBeNull();
	expect(out.headers.get('authorization')).toBeNull();
	expect(out.headers.get('x-forwarded-for')).toBe('203.0.113.7');
	expect(out.headers.get('content-type')).toBe('text/plain');
	expect(out.headers.get('user-agent')).toBe('test-agent');
	expect(await out.text()).toBe('payload');
});

it('sends no address of its own making when the edge gave none', () => {
	const incoming = new Request('https://alxwlw.com/ingest/e/', {
		headers: { 'x-forwarded-for': '198.51.100.9' },
	});
	expect(
		ingestRequest(incoming, new URL('https://eu.i.posthog.com/e/')).headers.get('x-forwarded-for'),
	).toBeNull();
});

it('proxies an /ingest/ request and returns the answer of PostHog', async () => {
	const upstream = vi
		.spyOn(globalThis, 'fetch')
		.mockResolvedValue(new Response('{"status":1}', { status: 200 }));
	const env = { ASSETS: { fetch: vi.fn() } };
	const response = await worker.fetch(
		new Request('https://alxwlw.com/ingest/e/', { method: 'POST', body: 'x' }),
		env,
	);
	expect((upstream.mock.calls[0]![0] as Request).url).toBe('https://eu.i.posthog.com/e/');
	expect(env.ASSETS.fetch).not.toHaveBeenCalled();
	expect(await response.text()).toBe('{"status":1}');
});

it('hands every other path to the static files, the 404 page included', async () => {
	const upstream = vi.spyOn(globalThis, 'fetch');
	const env = {
		ASSETS: { fetch: vi.fn(async () => new Response('the 404 page', { status: 404 })) },
	};
	const request = new Request('https://alxwlw.com/no-such-page');
	const response = await worker.fetch(request, env);
	expect(env.ASSETS.fetch).toHaveBeenCalledWith(request);
	expect(upstream).not.toHaveBeenCalled();
	expect(response.status).toBe(404);
	expect(await response.text()).toBe('the 404 page');
});

it('does not pass the HSTS policy or a cookie of PostHog on to the browser', async () => {
	vi.spyOn(globalThis, 'fetch').mockResolvedValue(
		new Response('{"status":1}', {
			status: 200,
			headers: {
				'strict-transport-security': 'max-age=31536000; includeSubDomains',
				'set-cookie': 'probe=1',
				'content-type': 'application/json',
			},
		}),
	);
	const response = await worker.fetch(
		new Request('https://alxwlw.com/ingest/e/', { method: 'POST', body: 'x' }),
		{ ASSETS: { fetch: vi.fn() } },
	);
	expect(response.headers.get('strict-transport-security')).toBeNull();
	expect(response.headers.get('set-cookie')).toBeNull();
	expect(response.headers.get('content-type')).toBe('application/json');
	expect(response.status).toBe(200);
	expect(await response.text()).toBe('{"status":1}');
});
