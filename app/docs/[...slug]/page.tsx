import { DocsBody, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DocsEdit } from '@/components/docs-edit';
import { docsComponents } from '@/components/docs-mdx';
import { Footer } from '@/components/footer';
import { docsPage, docsParams } from '@/lib/docs-collection';

export const dynamicParams = false;

type Params = Promise<{ slug: string[] }>;

export function generateStaticParams() {
	return docsParams();
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
	const page = docsPage((await params).slug);
	if (!page) notFound();
	return { title: page.title };
}

export default async function Page({ params }: { params: Params }) {
	const page = docsPage((await params).slug);
	if (!page) notFound();
	return (
		// The site footer goes in as the children of the page footer: Fumadocs renders them after the previous/next
		// navigation, still inside the article column.
		<DocsPage toc={page.toc} footer={{ children: <Footer /> }}>
			<DocsTitle>{page.title}</DocsTitle>
			<DocsBody>{page.body(docsComponents)}</DocsBody>
			<DocsEdit product={page.product} file={page.file} />
		</DocsPage>
	);
}
