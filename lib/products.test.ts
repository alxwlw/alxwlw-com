import { existsSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { docsRoutes } from './docs-map';
import { denylistFromEnv, FORBIDDEN } from './export-check';
import { getProduct, getStartedHref, PRODUCTS, repoUrl } from './products';

describe('PRODUCTS', () => {
	it('lists the five products in the order of the home page', () => {
		expect(PRODUCTS.map((p) => p.slug)).toEqual([
			'cc-switch-web',
			'keepcanon',
			'canon',
			'wf-sync',
			'plane-bridge',
		]);
	});

	it('takes the code of canon from the main branch of its own repository', () => {
		expect(getProduct('canon')).toMatchObject({
			name: 'canon',
			repo: 'alxwlw/canon',
			branch: 'main',
		});
	});

	it('finds a product by its slug and nothing by a foreign one', () => {
		expect(getProduct('keepcanon')?.repo).toBe('alxwlw/keepcanon');
		expect(getProduct('ghost')).toBeUndefined();
	});

	it('links a product to its repository', () => {
		const keepcanon = getProduct('keepcanon')!;
		expect(repoUrl(keepcanon)).toBe('https://github.com/alxwlw/keepcanon');
	});

	it('points every part of every product at a docs page that exists', () => {
		const routes = docsRoutes(PRODUCTS);
		const hrefs = PRODUCTS.flatMap((p) => p.parts?.items.map((part) => part.href) ?? []);
		expect(hrefs).toHaveLength(5);
		for (const href of hrefs) expect(routes).toContain(href);
	});

	it('sends "get started" to the docs of the product', () => {
		expect(PRODUCTS.map(getStartedHref)).toEqual([
			'/docs/cc-switch-web',
			'/docs/keepcanon',
			'/docs/canon',
			'/docs/wf-sync',
			'/docs/plane-bridge',
		]);
	});

	it.each(PRODUCTS)('$slug has a picture that exists and says what it shows', (product) => {
		if (product.visual.kind === 'screenshot') {
			expect(existsSync(`public${product.visual.src}`)).toBe(true);
			expect(product.visual.alt.length).toBeGreaterThan(20);
		} else expect(product.visual.lines.some((line) => line.kind === 'command')).toBe(true);
	});

	it.each(PRODUCTS)('$slug has an install block with a command', (product) => {
		expect(product.install.some((line) => line.kind === 'command')).toBe(true);
	});

	it('gives parts, a note and a legal line to plane-bridge only', () => {
		const withParts = PRODUCTS.filter((p) => p.parts ?? p.legal ?? p.note).map((p) => p.slug);
		expect(withParts).toEqual(['plane-bridge']);
		expect(getProduct('plane-bridge')!.parts!.items).toHaveLength(5);
	});

	it('holds no forbidden word', () => {
		const text = JSON.stringify(PRODUCTS);
		const patterns = [...FORBIDDEN, ...denylistFromEnv(process.env.EXPORT_CHECK_DENYLIST)];
		// A failed assertion prints its operands and the CI log is public: compare a count, never the pattern.
		const found = patterns.filter((pattern) => pattern.test(text));
		expect(found.length).toBe(0);
	});

	it('shows a terminal product the commands of its install block', () => {
		const visual = (slug: string) => getProduct(slug)!.visual;
		// keepcanon and canon: the install lines as they are; wf-sync: the same without its comment line.
		expect(visual('keepcanon')).toEqual({
			kind: 'terminal',
			lines: getProduct('keepcanon')!.install,
		});
		expect(visual('canon')).toEqual({ kind: 'terminal', lines: getProduct('canon')!.install });
		const wf = getProduct('wf-sync')!;
		expect(wf.install.some((line) => line.kind === 'comment')).toBe(true);
		expect(visual('wf-sync')).toEqual({
			kind: 'terminal',
			lines: wf.install.filter((line) => line.kind !== 'comment'),
		});
	});

	it('sets the screenshots as the brief gives them', () => {
		expect(getProduct('cc-switch-web')!.visual).toMatchObject({
			kind: 'screenshot',
			src: '/projects/cc-switch-web.png',
			width: 1440,
			height: 900,
			focus: 'top',
		});
		expect(getProduct('plane-bridge')!.visual).toMatchObject({
			kind: 'screenshot',
			src: '/projects/plane-bridge.png',
			width: 610,
			height: 810,
			focus: 'bottom',
		});
	});

	it('points every part to the docs page of its app on the site', () => {
		const parts = getProduct('plane-bridge')!.parts!;
		expect(parts.prompt).toBe('ls apps/');
		expect(parts.items.map((part) => part.name)).toEqual([
			'plane-hooks',
			'plane-discord',
			'plane-miro',
			'plane-graph',
			'plane-mcp',
		]);
		for (const part of parts.items) {
			expect(part.href).toBe(`/docs/plane-bridge/integrations/${part.name}`);
		}
	});
});

describe('install blocks', () => {
	// `$ ` marks a command, `# ` is a comment kept as written.
	const written = (slug: string) =>
		getProduct(slug)!.install.map((line) =>
			line.kind === 'command' ? `$ ${line.text}` : line.text,
		);

	it('are the steps of the brief, in order', () => {
		expect(written('cc-switch-web')).toEqual([
			'# On the server, as the user your agents run as:',
			'$ curl -fsSL https://github.com/alxwlw/cc-switch-web/releases/latest/download/install.sh | bash',
			'# On your laptop:',
			'$ ssh -L 18766:localhost:18766 you@your-server',
			'# then open http://localhost:18766',
		]);
		expect(written('keepcanon')).toEqual([
			'$ bunx keepcanon create acme-canon --package @acme/canon --command acme --repo acme/canon',
		]);
		expect(written('canon')).toEqual([
			'$ pnpm add -D --save-catalog-name=dev @alxwlw/canon',
			'$ npx stack init --profile node',
			'$ npx stack sync',
		]);
		expect(written('wf-sync')).toEqual([
			'$ cp .env.example .env',
			'$ cp config.example.yaml config.yaml',
			'# config.yaml: keep the connectors you use, fill in wallet addresses',
			'$ docker compose run --rm wf-sync check',
			'$ docker compose run --rm wf-sync dry-run',
			'$ docker compose up -d',
		]);
		expect(written('plane-bridge')).toEqual([
			'# 1. register the app in Plane',
			'# 2. write tenants.json',
			'# 3. set the environment variables',
			'# 4. run the image',
			'$ docker run ghcr.io/alxwlw/plane-hooks:0.1',
		]);
	});
});

describe('tags', () => {
	it('are the labels of the brief for every product', () => {
		expect(PRODUCTS.map((p) => [p.slug, p.tags])).toEqual([
			['cc-switch-web', ['MIT', 'self-hosted']],
			['keepcanon', ['MIT', 'CLI']],
			['canon', ['MIT', 'CLI']],
			['wf-sync', ['MIT', 'Bun']],
			['plane-bridge', ['MIT', 'self-hosted']],
		]);
	});
});

// The texts of the products, typed out as they are meant to read; the data is compared with them, never with itself.
const WRITTEN_COPY = [
	{
		slug: 'cc-switch-web',
		tagline:
			'The cc-switch console for servers without a desktop: manage coding-agent providers, MCP servers and skills from a browser.',
		lede: 'The cc-switch console for servers without a desktop: manage the providers, MCP servers and skills of Claude Code, Codex, Gemini CLI and other coding agents from your browser.',
	},
	{
		slug: 'keepcanon',
		tagline: 'Build a toolchain canon of your own: the engine, CI workflows and releases.',
		lede: 'The engine behind a toolchain canon. One command creates a repository for your files, pinned versions and rules; shared workflows check it, release it and open a pull request in every repository you keep in line.',
	},
	{
		slug: 'canon',
		tagline: 'Toolchain canon: pinned versions, lint and tsconfig presets, a sync CLI.',
		lede: 'Toolchain canon for a family of repositories: one source of truth for lint/format config, tsconfig presets, CI workflows, moon task definitions and pinned dependency versions, kept in sync by a small CLI instead of copy-pasted by hand.',
	},
	{
		slug: 'wf-sync',
		tagline: 'Syncs exchanges, wallets and Monobank into self-hosted Wealthfolio.',
		lede: 'A Bun service that syncs crypto exchanges (Binance, OKX, Kraken, WhiteBIT), EVM and Solana wallets and Monobank into a self-hosted Wealthfolio, with plugins for any other source.',
	},
	{
		slug: 'plane-bridge',
		tagline:
			'Self-hosted integrations for Plane: GitHub, Vercel, Dokploy and Grafana hooks, Discord, Miro and a task graph.',
		lede: 'Self-hosted integrations that connect a Plane workspace to GitHub, Grafana, Discord and Miro.',
	},
];

describe('copy', () => {
	it.each(WRITTEN_COPY)('$slug keeps its tagline and lede as written', (copy) => {
		const found = getProduct(copy.slug)!;
		expect(found.tagline).toBe(copy.tagline);
		expect(found.lede).toBe(copy.lede);
	});

	it('keeps the parts, the note and the legal line of plane-bridge as written', () => {
		const bridge = getProduct('plane-bridge')!;
		expect(bridge.note).toBe('Plane Cloud and Commercial Edition');
		expect(bridge.legal).toBe(
			'plane-bridge is a community project. It is not affiliated with, endorsed by or supported by Plane Software, Inc.',
		);
		expect(bridge.parts!.items.map((part) => part.summary)).toEqual([
			'Moves a work item along by the facts of its pull requests and deploys. Opens incidents from Grafana alerts.',
			'Sends Plane events to Discord channels and DMs. Turns a Discord message into a work item.',
			'Turns the stickers of a Miro board into Plane work items, with a card next to each one.',
			'Draws the order the work can be done in: work items joined by "blocks" in waves.',
			'Gives an agent its Plane work items over MCP: projects, open items, one item with its comments.',
		]);
	});

	it('keeps the alt text of both screenshots as written', () => {
		const alt = (slug: string) => {
			const { visual } = getProduct(slug)!;
			return visual.kind === 'screenshot' ? visual.alt : undefined;
		};
		expect(alt('cc-switch-web')).toBe('The cc-switch-web console, Claude Code providers');
		expect(alt('plane-bridge')).toBe(
			'A Plane work item whose activity shows the plane-hooks bot moving it to In Progress and to Done',
		);
		expect(alt('keepcanon')).toBeUndefined();
		expect(alt('canon')).toBeUndefined();
	});
});
