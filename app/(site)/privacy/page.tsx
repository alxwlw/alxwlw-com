import type { Metadata } from 'next';

import { Privacy } from '@/components/privacy';

export const metadata: Metadata = { title: 'privacy' };

export default function Page() {
	return <Privacy />;
}
