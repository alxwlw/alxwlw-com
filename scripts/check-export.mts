import { docsRoutes } from '../lib/docs-map';
import { checkExport, denylistFromEnv, listPages } from '../lib/export-check';
import { PRODUCTS } from '../lib/products';
import { expectedRoutes } from '../lib/routes';

const denylist = denylistFromEnv(process.env.EXPORT_CHECK_DENYLIST);
if (denylist.length === 0) console.log('denylist: built-in patterns only');

const problems = await checkExport('out', expectedRoutes(), denylist, {
	file: 'search.json',
	routes: docsRoutes(PRODUCTS),
});
for (const problem of problems) console.log(`${problem.kind} ${problem.where}: ${problem.detail}`);

if (problems.length > 0) process.exit(1);
console.log(`export ok: ${(await listPages('out')).length} pages`);
