import type { TerminalLine } from '../components/terminal-block';
import { docsRoot } from './docs-map';

export type ProductVisual =
	| {
			kind: 'screenshot';
			src: string;
			width: number;
			height: number;
			alt: string;
			focus: 'top' | 'bottom';
	  }
	| { kind: 'terminal'; lines: readonly TerminalLine[] };

export interface ProductPart {
	name: string;
	summary: string;
	/** The docs page of the part on the site. */
	href: string;
}

export interface DocsPageEntry {
	/** Path of the source file in the product repository. */
	file: string;
	/** Last segment of the page address; '' is the first page of the product. */
	slug: string;
	/** Name in the side menu; the page title when absent. */
	label?: string;
}

export interface DocsSection {
	slug: string;
	title: string;
	pages: readonly DocsPageEntry[];
}

export interface DocsMap {
	pages: readonly DocsPageEntry[];
	sections?: readonly DocsSection[];
}

export interface Product {
	slug: string;
	name: string;
	/** `owner/name` on GitHub. */
	repo: string;
	branch: string;
	/** The line on the card. */
	tagline: string;
	/** The lead paragraph of the product page. */
	lede: string;
	tags: readonly string[];
	/** Added after the tags on the product page. */
	note?: string;
	visual: ProductVisual;
	parts?: { prompt: string; items: readonly ProductPart[] };
	install: readonly TerminalLine[];
	legal?: string;
	/** The files of the product repository that become its pages under `/docs/<slug>`. */
	docs: DocsMap;
}

const command = (text: string): TerminalLine => ({ kind: 'command', text });
const comment = (text: string): TerminalLine => ({ kind: 'comment', text });

const KEEPCANON_INSTALL = [
	command(
		'bunx keepcanon create acme-canon --package @acme/canon --command acme --repo acme/canon',
	),
] as const;

const CANON_INSTALL = [
	command('pnpm add -D --save-catalog-name=dev @alxwlw/canon'),
	command('npx stack init --profile node'),
	command('npx stack sync'),
] as const;

const WF_SYNC_INSTALL = [
	command('cp .env.example .env'),
	command('cp config.example.yaml config.yaml'),
	comment('# config.yaml: keep the connectors you use, fill in wallet addresses'),
	command('docker compose run --rm wf-sync check'),
	command('docker compose run --rm wf-sync dry-run'),
	command('docker compose up -d'),
] as const;

/** A part of plane-bridge: its `href` is the docs page of the part on this site. */
function bridgePart(name: string, summary: string): ProductPart {
	return {
		name,
		summary,
		href: `/docs/plane-bridge/integrations/${name}`,
	};
}

export const PRODUCTS: readonly Product[] = [
	{
		slug: 'cc-switch-web',
		name: 'cc-switch-web',
		repo: 'alxwlw/cc-switch-web',
		branch: 'main',
		tagline:
			'The cc-switch console for servers without a desktop: manage coding-agent providers, MCP servers and skills from a browser.',
		lede: 'The cc-switch console for servers without a desktop: manage the providers, MCP servers and skills of Claude Code, Codex, Gemini CLI and other coding agents from your browser.',
		tags: ['MIT', 'self-hosted'],
		visual: {
			kind: 'screenshot',
			src: '/projects/cc-switch-web.png',
			width: 1440,
			height: 900,
			alt: 'The cc-switch-web console, Claude Code providers',
			focus: 'top',
		},
		install: [
			comment('# On the server, as the user your agents run as:'),
			command(
				'curl -fsSL https://github.com/alxwlw/cc-switch-web/releases/latest/download/install.sh | bash',
			),
			comment('# On your laptop:'),
			command('ssh -L 18766:localhost:18766 you@your-server'),
			comment('# then open http://localhost:18766'),
		],
		docs: {
			pages: [
				{ file: 'README.md', slug: '', label: 'Overview' },
				{ file: 'docs/deploy.md', slug: 'deploy' },
			],
		},
	},
	{
		slug: 'keepcanon',
		name: 'keepcanon',
		repo: 'alxwlw/keepcanon',
		branch: 'main',
		tagline: 'Build a toolchain canon of your own: the engine, CI workflows and releases.',
		lede: 'The engine behind a toolchain canon. One command creates a repository for your files, pinned versions and rules; shared workflows check it, release it and open a pull request in every repository you keep in line.',
		tags: ['MIT', 'CLI'],
		visual: { kind: 'terminal', lines: KEEPCANON_INSTALL },
		install: KEEPCANON_INSTALL,
		docs: {
			pages: [
				{ file: 'README.md', slug: '', label: 'Overview' },
				{ file: 'docs/cli.md', slug: 'cli', label: 'Commands' },
				{ file: 'docs/rules.md', slug: 'rules', label: 'Rule groups' },
				{ file: 'docs/workflows.md', slug: 'workflows', label: 'Workflows' },
				{ file: 'docs/canon-author.md', slug: 'canon-author', label: 'Your own canon' },
				{ file: 'GLOSSARY.md', slug: 'glossary', label: 'Glossary' },
				{ file: 'docs/release.md', slug: 'release' },
			],
			sections: [
				{
					slug: 'packages',
					title: 'Packages',
					pages: [
						{ file: 'packages/repo-rules/README.md', slug: 'repo-rules', label: 'repo-rules' },
					],
				},
			],
		},
	},
	{
		slug: 'canon',
		name: 'canon',
		repo: 'alxwlw/canon',
		branch: 'main',
		tagline: 'Toolchain canon: pinned versions, lint and tsconfig presets, a sync CLI.',
		lede: 'Toolchain canon for a family of repositories: one source of truth for lint/format config, tsconfig presets, CI workflows, moon task definitions and pinned dependency versions, kept in sync by a small CLI instead of copy-pasted by hand.',
		tags: ['MIT', 'CLI'],
		visual: { kind: 'terminal', lines: CANON_INSTALL },
		install: CANON_INSTALL,
		docs: {
			pages: [
				{ file: 'README.md', slug: '', label: 'Overview' },
				{ file: 'docs/release.md', slug: 'release' },
			],
			sections: [
				{
					slug: 'packages',
					title: 'Packages',
					pages: [
						{
							file: 'packages/oxlint-config/README.md',
							slug: 'oxlint-config',
							label: 'oxlint-config',
						},
						{ file: 'packages/tsconfig/README.md', slug: 'tsconfig', label: 'tsconfig' },
					],
				},
			],
		},
	},
	{
		slug: 'wf-sync',
		name: 'wf-sync',
		repo: 'alxwlw/wf-sync',
		branch: 'main',
		tagline: 'Syncs exchanges, wallets and Monobank into self-hosted Wealthfolio.',
		lede: 'A Bun service that syncs crypto exchanges (Binance, OKX, Kraken, WhiteBIT), EVM and Solana wallets and Monobank into a self-hosted Wealthfolio, with plugins for any other source.',
		tags: ['MIT', 'Bun'],
		visual: { kind: 'terminal', lines: WF_SYNC_INSTALL.filter((line) => line.kind !== 'comment') },
		install: WF_SYNC_INSTALL,
		docs: {
			pages: [{ file: 'apps/wf-sync/README.md', slug: '', label: 'Overview' }],
		},
	},
	{
		slug: 'plane-bridge',
		name: 'plane-bridge',
		repo: 'alxwlw/plane-bridge',
		branch: 'main',
		tagline:
			'Self-hosted integrations for Plane: GitHub, Vercel, Dokploy and Grafana hooks, Discord, Miro and a task graph.',
		lede: 'Self-hosted integrations that connect a Plane workspace to GitHub, Grafana, Discord and Miro.',
		tags: ['MIT', 'self-hosted'],
		note: 'Plane Cloud and Commercial Edition',
		visual: {
			kind: 'screenshot',
			src: '/projects/plane-bridge.png',
			width: 610,
			height: 810,
			alt: 'A Plane work item whose activity shows the plane-hooks bot moving it to In Progress and to Done',
			focus: 'bottom',
		},
		parts: {
			prompt: 'ls apps/',
			items: [
				bridgePart(
					'plane-hooks',
					'Moves a work item along by the facts of its pull requests and deploys. Opens incidents from Grafana alerts.',
				),
				bridgePart(
					'plane-discord',
					'Sends Plane events to Discord channels and DMs. Turns a Discord message into a work item.',
				),
				bridgePart(
					'plane-miro',
					'Turns the stickers of a Miro board into Plane work items, with a card next to each one.',
				),
				bridgePart(
					'plane-graph',
					'Draws the order the work can be done in: work items joined by "blocks" in waves.',
				),
				bridgePart(
					'plane-mcp',
					'Gives an agent its Plane work items over MCP: projects, open items, one item with its comments.',
				),
			],
		},
		install: [
			comment('# 1. register the app in Plane'),
			comment('# 2. write tenants.json'),
			comment('# 3. set the environment variables'),
			comment('# 4. run the image'),
			command('docker run ghcr.io/alxwlw/plane-hooks:0.1'),
		],
		legal:
			'plane-bridge is a community project. It is not affiliated with, endorsed by or supported by Plane Software, Inc.',
		docs: {
			pages: [{ file: 'README.md', slug: '', label: 'Overview' }],
			sections: [
				{
					slug: 'integrations',
					title: 'Integrations',
					pages: [
						{ file: 'apps/plane-hooks/README.md', slug: 'plane-hooks' },
						{ file: 'apps/plane-discord/README.md', slug: 'plane-discord' },
						{ file: 'apps/plane-miro/README.md', slug: 'plane-miro' },
						{ file: 'apps/plane-graph/README.md', slug: 'plane-graph' },
						{ file: 'apps/plane-mcp/README.md', slug: 'plane-mcp' },
					],
				},
				{
					slug: 'packages',
					title: 'Packages',
					pages: [
						{ file: 'packages/plane-app/README.md', slug: 'plane-app', label: 'plane-app' },
						{ file: 'packages/plane-kit/README.md', slug: 'plane-kit', label: 'plane-kit' },
					],
				},
			],
		},
	},
];

export function getProduct(slug: string): Product | undefined {
	return PRODUCTS.find((product) => product.slug === slug);
}

export function repoUrl(product: Product): string {
	return `https://github.com/${product.repo}`;
}

/** The "get started" target of a product: the first page of its docs. */
export function getStartedHref(product: Product): string {
	return docsRoot(product);
}
