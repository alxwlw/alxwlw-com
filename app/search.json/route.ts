import { createFromSource } from 'fumadocs-core/search/server';

import { docsSource } from '@/lib/docs-collection';

export const dynamic = 'force-static';

export const { staticGET: GET } = createFromSource(docsSource);
