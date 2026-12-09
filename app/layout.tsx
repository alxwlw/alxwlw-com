import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './global.css';

import { RootProvider } from 'fumadocs-ui/provider/next';
import type { ReactNode } from 'react';

import { ROOT_METADATA } from '@/lib/root-metadata';

export const metadata = ROOT_METADATA;

export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="en" className="dark" suppressHydrationWarning>
			<body className="flex flex-col min-h-screen">
				<RootProvider
					theme={{ defaultTheme: 'dark', enableSystem: false }}
					search={{ enabled: false }}
				>
					{children}
				</RootProvider>
			</body>
		</html>
	);
}
