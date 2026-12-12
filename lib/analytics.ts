// The only module that imports posthog-js. The site counts page views and page leaves, nothing else.
//
// Two modes. Before a visitor answers the banner, and after a decline, PostHog tells visits apart by a daily hash
// that it computes on its own side, and the browser stores nothing but the answer itself (a decline). After an
// accept, PostHog keeps a random identifier in a cookie and in `localStorage`, so visits on different days count
// as one visitor.
import posthog, { type PostHogConfig } from 'posthog-js';

export const POSTHOG_OPTIONS = {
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
} satisfies Partial<PostHogConfig>;

// The whole name stands in the code: Next replaces it with the value at build time.
export const ANALYTICS_KEY: string = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? '';

export type Consent = 'granted' | 'denied' | 'pending';

/** Turns analytics on, once. `false` when there is no key: the site then runs without it. */
export function startAnalytics(key: string = ANALYTICS_KEY): boolean {
	if (key === '') return false;
	if (!posthog.__loaded) posthog.init(key, POSTHOG_OPTIONS);
	return true;
}

/** The visitor's answer; `null` while analytics is off. */
export function consent(): Consent | null {
	if (!posthog.__loaded) return null;
	return posthog.get_explicit_consent_status();
}

/** Starts analytics and says whether the banner has to ask: only when it runs and the visitor has not answered. */
export function shouldAskConsent(key: string = ANALYTICS_KEY): boolean {
	return startAnalytics(key) && consent() === 'pending';
}

export function acceptCookies(): void {
	posthog.opt_in_capturing({ captureEventName: false });
}

export function declineCookies(): void {
	posthog.opt_out_capturing();
}
