import Link from 'next/link';

export function CookieBanner({
	onAccept,
	onDecline,
}: {
	onAccept: () => void;
	onDecline: () => void;
}) {
	return (
		<section className="site-consent" aria-label="Cookie consent">
			<p>
				This site counts page views with PostHog. Accept, and a cookie recognises you between
				visits. Decline, and visits are counted without cookies.{' '}
				<Link href="/privacy">privacy</Link>
			</p>
			<div className="site-consent-actions">
				<button
					type="button"
					className="site-btn site-btn-small site-btn-ghost"
					onClick={onDecline}
				>
					decline
				</button>
				<button
					type="button"
					className="site-btn site-btn-small site-btn-primary"
					onClick={onAccept}
				>
					accept
				</button>
			</div>
		</section>
	);
}
