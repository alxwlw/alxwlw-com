import Link from 'next/link';
import type { ReactNode } from 'react';

/**
 * A link set as a button. An external link goes to another site and carries an arrow.
 * `small` is the compact size used in the header.
 */
export function ButtonLink({
	href,
	variant,
	external = false,
	small = false,
	children,
}: {
	href: string;
	variant: 'primary' | 'ghost';
	external?: boolean;
	small?: boolean;
	children: ReactNode;
}) {
	const className = `site-btn site-btn-${variant}${small ? ' site-btn-small' : ''}`;
	if (external) {
		return (
			<a href={href} className={className}>
				{children}
				<span aria-hidden="true">↗</span>
			</a>
		);
	}
	return (
		<Link href={href} className={className}>
			{children}
		</Link>
	);
}
