import type { Metadata } from 'next';

import { About } from '@/components/about';

export const metadata: Metadata = { title: 'about' };

export default function Page() {
	return <About />;
}
