import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import './global.css';

import { RootProvider } from 'fumadocs-ui/provider/next';
import type { ReactNode } from 'react';

import { Analytics } from '@/components/analytics';
import StaticSearchDialog from '@/components/search-dialog';
import { ROOT_METADATA } from '@/lib/root-metadata';
import { SEARCH_INDEX_PATH } from '@/lib/routes';

export const metadata = ROOT_METADATA;

export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="en" className="dark" suppressHydrationWarning>
			<body className="flex flex-col min-h-screen">
				<RootProvider
					theme={{ defaultTheme: 'dark', enableSystem: false, hotKey: false }}
					search={{ SearchDialog: StaticSearchDialog, options: { api: SEARCH_INDEX_PATH } }}
				>
					{children}
				</RootProvider>
				<Analytics />
			</body>
		</html>
	);
}
