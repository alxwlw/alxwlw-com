'use client';

import { useEffect, useState } from 'react';

import { acceptCookies, declineCookies, shouldAskConsent } from '@/lib/analytics';

import { CookieBanner } from './cookie-banner';

// Nothing on the server and before the effect: the exported pages carry no banner, so a build without a key
// and a visitor who has answered both see none.
export function Analytics() {
	const [asking, setAsking] = useState(false);

	useEffect(() => {
		if (shouldAskConsent()) setAsking(true);
	}, []);

	if (!asking) return null;
	return (
		<CookieBanner
			onAccept={() => {
				acceptCookies();
				setAsking(false);
			}}
			onDecline={() => {
				declineCookies();
				setAsking(false);
			}}
		/>
	);
}
