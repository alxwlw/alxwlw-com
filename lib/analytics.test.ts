import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// posthog-js is replaced: the suite never reaches a network, and the calls are what it pins.
const posthog = vi.hoisted(() => ({
	__loaded: false,
	init: vi.fn(),
	get_explicit_consent_status: vi.fn(),
	opt_in_capturing: vi.fn(),
	opt_out_capturing: vi.fn(),
	identify: vi.fn(),
	capture: vi.fn(),
}));

vi.mock('posthog-js', () => ({ default: posthog }));

const PHC = 'phc_test';

async function load() {
	vi.resetModules();
	return import('@/lib/analytics');
}

afterEach(() => {
	vi.unstubAllEnvs();
});

beforeEach(() => {
	posthog.__loaded = false;
	for (const value of Object.values(posthog)) {
		if (typeof value === 'function') (value as ReturnType<typeof vi.fn>).mockReset();
	}
	posthog.init.mockImplementation(() => {
		posthog.__loaded = true;
	});
});

describe('analytics', () => {
	it('pins the options of the init', async () => {
		const { POSTHOG_OPTIONS } = await load();
		expect(POSTHOG_OPTIONS).toEqual({
			api_host: '/ingest',
			ui_host: 'https://eu.posthog.com',
			cookieless_mode: 'on_reject',
			opt_out_capturing_by_default: true,
			capture_pageview: 'history_change',
			capture_pageleave: true,
			autocapture: false,
			rageclick: false,
			capture_dead_clicks: false,
			capture_heatmaps: false,
			capture_exceptions: false,
			capture_performance: false,
			disable_session_recording: true,
			disable_surveys: true,
			disable_product_tours: true,
			disable_conversations: true,
			disable_web_experiments: true,
			advanced_disable_flags: true,
			disable_external_dependency_loading: true,
		});
	});

	it('takes the key of the build, empty when there is none', async () => {
		vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', undefined);
		expect((await load()).ANALYTICS_KEY).toBe('');
		vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_build');
		expect((await load()).ANALYTICS_KEY).toBe('phc_build');
	});

	it('stays off without a key', async () => {
		const { startAnalytics, consent } = await load();
		expect(startAnalytics('')).toBe(false);
		expect(posthog.init).not.toHaveBeenCalled();
		expect(consent()).toBeNull();
		expect(posthog.get_explicit_consent_status).not.toHaveBeenCalled();
	});

	it('starts once', async () => {
		const { startAnalytics, POSTHOG_OPTIONS } = await load();
		expect(startAnalytics('phc_test')).toBe(true);
		expect(startAnalytics('phc_test')).toBe(true);
		expect(posthog.init).toHaveBeenCalledTimes(1);
		expect(posthog.init).toHaveBeenCalledWith('phc_test', POSTHOG_OPTIONS);
	});

	it('does not start again when posthog-js is already loaded', async () => {
		const { startAnalytics } = await load();
		posthog.__loaded = true;
		expect(startAnalytics('phc_test')).toBe(true);
		expect(posthog.init).not.toHaveBeenCalled();
	});

	it.each(['granted', 'denied', 'pending'] as const)('reports the answer %s', async (status) => {
		const { startAnalytics, consent } = await load();
		startAnalytics('phc_test');
		posthog.get_explicit_consent_status.mockReturnValue(status);
		expect(consent()).toBe(status);
	});

	it('accepts without an event of its own', async () => {
		const { acceptCookies } = await load();
		acceptCookies();
		expect(posthog.opt_in_capturing).toHaveBeenCalledTimes(1);
		expect(posthog.opt_in_capturing).toHaveBeenCalledWith({ captureEventName: false });
		expect(posthog.opt_out_capturing).not.toHaveBeenCalled();
	});

	it('declines', async () => {
		const { declineCookies } = await load();
		declineCookies();
		expect(posthog.opt_out_capturing).toHaveBeenCalledTimes(1);
		expect(posthog.opt_in_capturing).not.toHaveBeenCalled();
	});

	it('never identifies and never sends an event of its own', async () => {
		const { startAnalytics, acceptCookies, declineCookies } = await load();
		startAnalytics('phc_test');
		acceptCookies();
		declineCookies();
		expect(posthog.identify).not.toHaveBeenCalled();
		expect(posthog.capture).not.toHaveBeenCalled();
	});

	describe('shouldAskConsent', () => {
		it('does not ask without a key', async () => {
			vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', undefined);
			const { shouldAskConsent } = await load();
			// Reaches the key of the build, which is empty here.
			expect(shouldAskConsent()).toBe(false);
			expect(posthog.init).not.toHaveBeenCalled();
		});

		it('asks while the answer is pending', async () => {
			const { shouldAskConsent } = await load();
			posthog.__loaded = true;
			posthog.get_explicit_consent_status.mockReturnValue('pending');
			expect(shouldAskConsent(PHC)).toBe(true);
		});

		it.each(['granted', 'denied'] as const)('does not ask after %s', async (status) => {
			const { shouldAskConsent } = await load();
			posthog.__loaded = true;
			posthog.get_explicit_consent_status.mockReturnValue(status);
			expect(shouldAskConsent(PHC)).toBe(false);
		});

		it('starts analytics on the way, once', async () => {
			const { shouldAskConsent } = await load();
			posthog.get_explicit_consent_status.mockReturnValue('pending');
			expect(shouldAskConsent(PHC)).toBe(true);
			expect(shouldAskConsent(PHC)).toBe(true);
			expect(posthog.init).toHaveBeenCalledTimes(1);
		});

		it('does not ask without a key even when the answer would be pending', async () => {
			const { shouldAskConsent } = await load();
			posthog.get_explicit_consent_status.mockReturnValue('pending');
			expect(shouldAskConsent('')).toBe(false);
		});
	});
});
