import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { ProductPage } from '@/components/product-page';
import { getProduct, PRODUCTS } from '@/lib/products';

export const dynamicParams = false;

type Params = Promise<{ slug: string }>;

export function generateStaticParams() {
	return PRODUCTS.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
	const product = getProduct((await params).slug);
	if (!product) notFound();
	return { title: product.name, description: product.tagline };
}

export default async function Page({ params }: { params: Params }) {
	const product = getProduct((await params).slug);
	if (!product) notFound();
	return <ProductPage product={product} />;
}
