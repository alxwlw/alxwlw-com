import { describe, expect, it } from 'vitest';

import ProductRoute, {
	dynamicParams,
	generateMetadata,
	generateStaticParams,
} from '@/app/(site)/projects/[slug]/page';
import { metadata as projectsMetadata } from '@/app/(site)/projects/page';
import { getProduct, PRODUCTS } from '@/lib/products';

const params = (slug: string) => ({ params: Promise.resolve({ slug }) });

describe('product route', () => {
	it('builds one page per product and no other', () => {
		expect(dynamicParams).toBe(false);
		expect(generateStaticParams()).toEqual(PRODUCTS.map((p) => ({ slug: p.slug })));
	});

	it('takes the title and the description from the product', async () => {
		const wf = getProduct('wf-sync')!;
		expect(await generateMetadata(params('wf-sync'))).toEqual({
			title: 'wf-sync',
			description: wf.tagline,
		});
	});

	it('renders the page of the product that the address names', async () => {
		const page = await ProductRoute(params('keepcanon'));
		expect(page.props.product).toBe(getProduct('keepcanon'));
	});

	it('gives the not-found page for an address no product has', async () => {
		await expect(ProductRoute(params('ghost'))).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
		await expect(generateMetadata(params('ghost'))).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
	});
});

describe('catalogue route', () => {
	it('is titled projects', () => {
		expect(projectsMetadata).toEqual({ title: 'projects' });
	});
});
