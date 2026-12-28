import { applyMdxPreset } from 'fumadocs-mdx/config';

/**
 * How the docs pages compile. The default preset stays; only its image plugin changes: an image is a path under
 * `public/` whose size is read from the file, never an import, so that no file of a product is ever evaluated as a
 * module.
 */
export const docsMdxOptions = applyMdxPreset({ remarkImageOptions: { useImport: false } });
