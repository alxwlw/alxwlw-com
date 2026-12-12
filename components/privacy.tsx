import { Prompt } from '@/components/prompt';

/** The privacy page: what the analytics counts and what the browser keeps. */
export function Privacy() {
	return (
		<section className="site-page-head site-privacy">
			<Prompt command="cat privacy.md" />
			<h1>privacy</h1>
			<p>
				This site counts page views and nothing else. There are no accounts, no forms and no ads.
			</p>
			<h2>What is counted</h2>
			<p>
				Two events, a page view and a page leave, go to PostHog, hosted in the EU. Each carries the
				address of the page, the referrer, the campaign tags of the link you followed and what a
				browser tells any site: its type and version, the operating system, the screen size, the
				language and the time zone. A page leave, or the view of the next page, also says how long
				the page you left was open and how far it was scrolled. PostHog also receives your IP
				address and does not keep it. The requests go through this domain (alxwlw.com/ingest), and
				the cookies of this site are not passed on.
			</p>
			<h2>Before you answer the banner</h2>
			<p>
				Nothing is written to cookies or to the storage of your browser. PostHog tells the visits of
				one day apart by a hash it computes on its servers from your IP address, the user agent, the
				name of this site and a salt that changes daily; the next day the hash is different.
			</p>
			<h2>If you decline</h2>
			<p>
				The same as before you answered. Only the answer itself is kept, in the local storage of
				your browser, so the banner does not ask again.
			</p>
			<h2>If you accept</h2>
			<p>
				PostHog keeps a random identifier in a cookie and in the local and session storage of your
				browser, so visits on different days count as one visitor. It also keeps the approximate
				place your IP address points to: the country, the region, the city, the postal code and the
				coordinates of that place.
			</p>
			<h2>What else is stored</h2>
			<p>The colour theme, once you switch it. It stays in local storage and is sent nowhere.</p>
			<h2>Changing your answer</h2>
			<p>Clear the data of this site in your browser, and the banner asks again.</p>
		</section>
	);
}
