import { type ComponentProps, createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DocsEdit } from '@/components/docs-edit';
import { DocsIndex } from '@/components/docs-index';
import { DocsLink } from '@/components/docs-link';
import { PRODUCTS } from '@/lib/products';

function render<P extends object>(
	component: FunctionComponent<P>,
	props: P,
	children?: string,
): string {
	return renderToStaticMarkup(
		createElement(component, props as ComponentProps<typeof component>, children),
	);
}

describe('DocsEdit', () => {
	it('links the edit line to the source file on the branch, in the same tab', () => {
		const html = render(DocsEdit, {
			product: { repo: 'acme/widgets', branch: 'main' },
			file: 'docs/a.md',
		});
		expect(html).toContain(
			'<a href="https://github.com/acme/widgets/blob/main/docs/a.md">edit on github: acme/widgets</a>',
		);
		expect(html).toContain('<span>updated from main</span>');
		expect(html).not.toContain('target=');
		expect(html).not.toContain('rel=');
	});
});

describe('DocsLink', () => {
	it('renders an outside link of a docs page in the same tab and without rel', () => {
		expect(render(DocsLink, { href: 'https://example.test/x' }, 'x')).toBe(
			'<a href="https://example.test/x">x</a>',
		);
		expect(render(DocsLink, { href: '#setup' }, 'x')).toBe('<a href="#setup">x</a>');
	});

	it('keeps a site link of a docs page on the site', () => {
		const html = render(DocsLink, { href: '/docs/acme/guide#setup' }, 'x');
		expect(html).toContain('href="/docs/acme/guide#setup"');
		expect(html).not.toContain('target=');
	});
});

describe('DocsIndex', () => {
	it('lists every product on the docs entry page, in the order of the list, each linked to its docs', () => {
		const html = render(DocsIndex, { products: PRODUCTS });
		const links = [...html.matchAll(/href="(\/docs\/[^"]+)"/g)].map((match) => match[1]);
		expect(links).toEqual([
			'/docs/cc-switch-web',
			'/docs/stack',
			'/docs/wf-sync',
			'/docs/plane-bridge',
		]);
		expect(html).toContain('ls docs/');
	});
});
