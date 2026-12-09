import Image from 'next/image';

import { TerminalBlock } from '@/components/terminal-block';
import type { Product } from '@/lib/products';

/**
 * The picture of a product: a screenshot or a terminal. `card` is the picture area of a catalogue card,
 * `page` the picture beside the text of a product page.
 */
export function ProductVisual({
	product,
	placement,
}: {
	product: Product;
	placement: 'card' | 'page';
}) {
	const { visual } = product;
	if (visual.kind === 'terminal') {
		const label = `${product.name} commands`;
		if (placement === 'page') return <TerminalBlock lines={visual.lines} label={label} />;
		return (
			<div className="site-shot site-shot-code">
				<TerminalBlock lines={visual.lines} label={label} variant="card" />
			</div>
		);
	}
	const image = (
		// A static export has no image service (`unoptimized`): the file is served as it is.
		<Image
			src={visual.src}
			width={visual.width}
			height={visual.height}
			alt={visual.alt}
			loading="lazy"
			unoptimized
		/>
	);
	if (placement === 'page') {
		return (
			<div className="site-window">
				<div className="site-window-chrome" aria-hidden="true">
					<span />
					<span />
					<span />
				</div>
				<div className="site-window-view" data-focus={visual.focus}>
					{image}
				</div>
			</div>
		);
	}
	return (
		<div className="site-shot" data-focus={visual.focus}>
			<div className="site-shot-win">{image}</div>
		</div>
	);
}
