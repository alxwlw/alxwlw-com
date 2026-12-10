import {
	cleanDocs,
	DOCS_OUTPUT,
	openSource,
	sourceEnvName,
	writeDocsIndex,
	writeProductDocs,
} from '../lib/docs-fetch';
import { PRODUCTS } from '../lib/products';

// A variable that names no product is a typo: without this check the docs would come from GitHub and a
// product's own check would verify nothing.
const known = new Set(PRODUCTS.map((product) => sourceEnvName(product.slug)));
const unknown = Object.keys(process.env).filter(
	(name) => name.startsWith('DOCS_SOURCE_') && !known.has(name),
);
if (unknown.length > 0) {
	for (const name of unknown) console.error(`docs error: ${name}: no such product`);
	process.exit(1);
}

cleanDocs(DOCS_OUTPUT);
for (const product of PRODUCTS) {
	try {
		const source = openSource(product, process.env);
		try {
			const { pages, assets } = writeProductDocs(product, source, DOCS_OUTPUT);
			console.log(
				`docs ok: ${product.slug} pages=${pages} images=${assets} ref=${source.ref.slice(0, 7)}${source.local ? ' local' : ''}`,
			);
		} finally {
			source.close();
		}
	} catch (error) {
		// Nothing of a failed run stays for a build to publish.
		cleanDocs(DOCS_OUTPUT);
		console.error(
			`docs error: ${product.slug}: ${error instanceof Error ? error.message : String(error)}`,
		);
		process.exit(1);
	}
}
writeDocsIndex(PRODUCTS, DOCS_OUTPUT);
