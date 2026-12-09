import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { MDXComponents } from 'mdx/types';

import { DocsLink } from '@/components/docs-link';

/** The components a docs page body is rendered with: the Fumadocs set, its link replaced by `DocsLink`. */
export const docsComponents: MDXComponents = { ...defaultMdxComponents, a: DocsLink };
