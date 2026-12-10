import Link from 'next/link';

import { ButtonLink } from '@/components/button-link';
import { ProductVisual } from '@/components/product-visual';
import { Prompt } from '@/components/prompt';
import { TerminalBlock } from '@/components/terminal-block';
import { getStartedHref, type Product, repoUrl } from '@/lib/products';

/** The page of one product. A block of the data (parts, legal line) is drawn only when the product has it. */
export function ProductPage({ product }: { product: Product }) {
	const { parts, legal } = product;
	// A product whose picture is a terminal shows its install lines once: the block beside the text is the picture.
	const install = <TerminalBlock lines={product.install} label={`${product.name} install`} />;
	const terminalProduct = product.visual.kind === 'terminal';
	const meta = [...product.tags, ...(product.note ? [product.note] : [])].join(' · ');
	return (
		<>
			<section className="site-split">
				<div>
					<p className="site-crumbs">~/projects/{product.slug}</p>
					<h1>{product.name}</h1>
					<p className="site-sub">{product.lede}</p>
					<div className="site-cta">
						<ButtonLink href={getStartedHref(product)} variant="primary">
							get started
						</ButtonLink>
						<ButtonLink href={repoUrl(product)} variant="ghost" external>
							github
						</ButtonLink>
					</div>
					<p className="site-meta">{meta}</p>
				</div>
				{terminalProduct ? install : <ProductVisual product={product} placement="page" />}
			</section>
			{parts ? (
				<section data-section="parts">
					<Prompt command={parts.prompt} />
					<div className="site-grid site-parts">
						{parts.items.map((part) => (
							<article key={part.name} className="site-card site-part">
								<div className="site-card-body">
									<h3>
										<Link href={part.href} className="site-card-link">
											{part.name}
										</Link>
									</h3>
									<p>{part.summary}</p>
									<div className="site-tags">
										<span className="site-more">docs →</span>
									</div>
								</div>
							</article>
						))}
					</div>
				</section>
			) : null}
			{terminalProduct ? null : install}
			{legal ? (
				<p className="site-legal" data-section="legal">
					{legal}
				</p>
			) : null}
		</>
	);
}
