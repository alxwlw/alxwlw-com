import Link from 'next/link';
import { type ComponentProps, createElement, type FunctionComponent } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { DocsEdit } from '@/components/docs-edit';
import { DocsIndex } from '@/components/docs-index';
import { DocsLink } from '@/components/docs-link';
import { docsComponents } from '@/components/docs-mdx';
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

describe('DocsLink, which element it makes', () => {
	const typeOf = (href: string) => (DocsLink({ href, children: 'x' }) as { type: unknown }).type;

	it('makes a next/link of a site address and a plain anchor of a fragment and an outside address', () => {
		expect(typeOf('/docs/acme/guide')).toBe(Link);
		expect(typeOf('#setup')).toBe('a');
		expect(typeOf('https://example.test/x')).toBe('a');
	});
});

describe('docsComponents', () => {
	it('replaces the link of the Fumadocs set by DocsLink', () => {
		expect(docsComponents.a).toBe(DocsLink);
	});

	it('renders an outside address in the same tab and without rel', () => {
		const A = docsComponents.a as FunctionComponent<ComponentProps<'a'>>;
		expect(renderToStaticMarkup(createElement(A, { href: 'https://example.test/x' }, 'x'))).toBe(
			'<a href="https://example.test/x">x</a>',
		);
	});
});

describe('DocsIndex', () => {
	it('lists every product on the docs entry page, in the order of the list, each linked to its docs', () => {
		const html = render(DocsIndex, { products: PRODUCTS });
		const links = [...html.matchAll(/href="(\/docs\/[^"]+)"/g)].map((match) => match[1]);
		expect(links).toEqual([
			'/docs/cc-switch-web',
			'/docs/keepcanon',
			'/docs/canon',
			'/docs/wf-sync',
			'/docs/plane-bridge',
		]);
		expect(html).toContain('ls docs/');
	});

	it('has one heading, after the prompt line', () => {
		const html = render(DocsIndex, { products: PRODUCTS });
		expect(html).toContain('<h1>docs</h1>');
		expect(html.split('<h1').length - 1).toBe(1);
		expect(html.indexOf('ls docs/')).toBeLessThan(html.indexOf('<h1>docs</h1>'));
	});
});
