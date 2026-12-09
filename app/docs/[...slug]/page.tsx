import { DocsBody, DocsPage, DocsTitle } from 'fumadocs-ui/layouts/docs/page';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { DocsEdit } from '@/components/docs-edit';
import { DocsLink } from '@/components/docs-link';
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
		<DocsPage toc={page.toc}>
			<DocsTitle>{page.title}</DocsTitle>
			<DocsBody>{page.body({ ...defaultMdxComponents, a: DocsLink })}</DocsBody>
			<DocsEdit product={page.product} file={page.file} />
		</DocsPage>
	);
}
