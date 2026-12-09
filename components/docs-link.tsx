import Link from 'next/link';
import type { ComponentProps } from 'react';

/**
 * A link of a docs page. A site address goes through `next/link`; a fragment and an outside address are a plain
 * `<a>` in the same tab, without `rel` (the Fumadocs `a` opens an outside address in a new tab).
 */
export function DocsLink({ href, children, ...props }: ComponentProps<'a'>) {
	if (href?.startsWith('/'))
		return (
			<Link href={href} {...props}>
				{children}
			</Link>
		);
	return (
		<a href={href} {...props}>
			{children}
		</a>
	);
}
