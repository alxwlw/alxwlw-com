# alxwlw-com

Source of [alxwlw.com](https://alxwlw.com): the pages of alxwlw's open-source tools, and a blog.

A static site: Next.js with [Fumadocs](https://fumadocs.dev), exported to plain files.

## Layout of the repository

- `app/` holds the routes: `(site)/` for the pages inside the shared header and footer (the home page, `/about`, `/projects`, `/blog`, `/docs`), `docs/` for the docs pages `/docs/<slug>/…` in the Fumadocs layout, each ending with the site footer, `search.json/` for the static search index of the docs, `not-found.tsx` for the 404 page, `rss.xml/` for the feed.
- `components/` holds what the pages render; a route file only calls a component.
- `lib/` holds the data and the logic behind the pages (`products.ts`, the blog and feed code, the docs fetch and transform, the checks of the export) with their tests.
- `content/blog/` holds the blog posts.
- `worker/` holds the script of the Cloudflare Worker (`/ingest/*` goes to PostHog); `wrangler.json` configures the worker and its static files.
- `scripts/check-export.mts` checks the built site; `scripts/fetch-docs.mts` loads the docs of the products before the build.
- `.github/workflows/docs-check.yml` is the reusable workflow with which a product repository builds this site with its own docs.

## Develop

```sh
pnpm install
pnpm docs:fetch
pnpm dev
pnpm test
pnpm build
```

`pnpm docs:fetch` loads the docs of the products for `pnpm dev` (see [Docs of the products](#docs-of-the-products)). `pnpm build` does it first, so it needs the network. It writes the site to `out/` and then checks it: every expected page is there, links and fragments resolve, ids are unique, and no forbidden string is in an html, xml, txt, json, svg, js, css or webmanifest file of the export outside `_next/`. The check reads an optional list of extra forbidden words (separated by commas or new lines) from `EXPORT_CHECK_DENYLIST`; without it only the built-in patterns run.

`moon run :lint :format :typecheck :test` runs the checks of the repository: lint, format, types and tests. The version of moon comes from `.prototools`, and each task calls a script of `package.json`. CI runs the same four tasks in `gates` (the shared workflow of `alxwlw/keepcanon`) on a push to `main` and on a pull request that is not a draft; `ci.yml` builds the site and runs the test of the product data once more, with the secret `EXPORT_CHECK_DENYLIST`.

## Add a product

A product is one entry of the list in `lib/products.ts`. Required: `slug`, `name`, `repo` (`owner/name` on GitHub), `branch`, `tagline` (the line on the card), `lede` (the lead paragraph of the product page), `tags`, `visual` (a screenshot or a terminal block), `install` (the lines of the install block) and `docs` (which files of the product repository become which pages `/docs/<slug>/…`, in the order of the list: `pages` is the list, its first page has the slug `''`, `label` is the name in the side menu, and `sections` are the groups of the menu). Optional: `note` (added after the tags), `parts` (cards for the parts of a product) and `legal` (a line under the install block). The catalogue, the home page and the page `/projects/<slug>` are built from the list, and the export check expects that page. The product repository holds `.github/workflows/site-docs.yml`, whose `on.push.paths` covers every file of `docs` and every image they show; otherwise the build stops.

## Docs of the products

The pages `/docs/<slug>/…` are built from the product repositories, by the `docs` map of the product in `lib/products.ts`. No page text lives in this repository: `content/docs/` and `public/docs-assets/` are written by the build and are not in git.

`pnpm docs:fetch` clones each product (`repo` at `branch`, depth 1, over https, no token) and writes its pages. `pnpm build` runs it first, so a build needs the network. Each product prints `docs ok: <slug> pages=<n> images=<n> ref=<7 characters of the commit>`; a source taken from a directory adds ` local`, and when that directory is not a git checkout the 7 characters are those of the branch name. The build also writes the search index `/search.json`, and the export check fails when the index lacks the address of a docs page.

To build the site with the docs of a product from a local directory, name the directory in `DOCS_SOURCE_<SLUG>`, with the slug in upper case and `-` as `_` (`DOCS_SOURCE_PLANE_BRIDGE` for `plane-bridge`):

```sh
DOCS_SOURCE_KEEPCANON=../keepcanon pnpm build
```

The other products still come from GitHub. A variable `DOCS_SOURCE_…` that names no product, an empty one, or one that names a directory that does not exist stops the build.

What the transform does to each file of the map:

- The first level-1 heading becomes the title of the page and leaves the body.
- A link to a file of the map becomes the page of that file. A link to another file of the repository becomes a link to it on GitHub at the commit; so does a link to a folder, unless the folder has a `README.md` in the map. Links with a scheme (`https:`, `mailto:`) and `#fragments` stay as they are.
- An image of the repository is copied to `public/docs-assets/<slug>/…` and linked from there. Only `png`, `jpg`, `jpeg`, `gif`, `webp` and `avif` files are images (SVG is not), and an image path carries no `?` and no `#`; the build never imports an image as a module.
- Badges (images from `img.shields.io` or ending in `/badge.svg`), a link that holds only badges, and HTML comments are dropped.

What stops the build, with the line `docs error: <slug>: <where>: <kind>: <detail>`, where `<where>` is `<file>:<line>` for `broken-link`, `outside-repo`, `missing-image`, `unsupported-image`, `unsupported-html` and `unsupported-reference`, the file for `missing-title` and `missing-file`, `.github/workflows/site-docs.yml` for `missing-workflow` and `missing-push-path`, `owner/name` for `fetch-failed`, and the variable name for `source-missing`:

- `broken-link`: a link to a path that is not in the repository, or an empty link.
- `outside-repo`: a link that leaves the repository with `..`.
- `missing-image`: an image that is not a file of the repository.
- `unsupported-image`: an image whose path carries a `?` or a `#`, or whose file name is not a name with one of the six extensions above, whether the file exists or not.
- `unsupported-html`: raw HTML, except a comment.
- `unsupported-reference`: an image written as a reference (`![alt][ref]`).
- `missing-title`: no level-1 heading.
- `missing-file`: a file of the map that is not in the repository.
- `missing-workflow`: the product has no `.github/workflows/site-docs.yml`, or it holds no list `on.push.paths`.
- `missing-push-path`: a file of the map, or an image one of them shows, that no pattern of `on.push.paths` covers: a push that changes it would not rebuild the site. The patterns are read as GitHub reads them, limited to `*`, `**` and a leading `!`.
- `fetch-failed` and `source-missing`: the clone failed, or the directory of `DOCS_SOURCE_<SLUG>` is not usable.

A variable `DOCS_SOURCE_…` that names no product stops the build with `docs error: <name>: no such product`. A failing product leaves no pages behind.

A product repository checks its own docs in a pull request with the reusable workflow, which builds this site with the docs of the checkout (the other products come from GitHub). It is called on every pull request, without `paths`:

```yaml
on:
  pull_request:

jobs:
  docs:
    uses: alxwlw/alxwlw-com/.github/workflows/docs-check.yml@main
    with:
      product: keepcanon
```

The inputs are `product` (the slug in `lib/products.ts`, required), `docs-repository` and `docs-ref` (where the docs come from; the calling repository and commit when empty) and `site-ref` (this site, `main` by default). For a pull request of the product itself (no `docs-repository` and no `docs-ref`) the workflow first reads the diff of the pull request against its base and builds the site only if a Markdown file, an image (`png`, `jpg`, `jpeg`, `gif`, `webp`, `avif`) or `.github/workflows/site-docs.yml` changed, or a file was deleted or changed its type (a file that became a link reads as missing to the build); otherwise it prints the notice `the build of the site is skipped` and the check passes. The secret `EXPORT_CHECK_DENYLIST` is optional, so the workflow also runs on a pull request from a fork. The products do not pass it: a denylisted word in the docs of a product passes its pull request and stops the build of this site after the merge, which then keeps its previous deploy. The `docs-check` job of `ci.yml` runs it for `keepcanon`.

## Write a blog post

A post is a flat file `content/blog/<slug>.mdx`. The slug is lowercase letters, digits and hyphens: no dots, because the export check takes a dotted name for a file. The frontmatter has a `title`, a `description` and a `date`, and an optional `draft`:

```mdx
---
title: A title
description: One line for the list and the feed.
date: 2026-01-31
draft: true
---

The text of the post.
```

A post with `draft: true` is left out of the list, the feed and the export. The blog may be empty: the page then says so, and the feed has no items.

## Analytics

The site counts page views and page leaves in PostHog (EU), nothing else: no autocapture, no recordings, no accounts. The browser sends them to `/ingest` on the same domain, and the worker passes them on.

Analytics are off without the build variable `NEXT_PUBLIC_POSTHOG_KEY` (the project key): posthog-js does not start, there is no cookie banner and the site runs as before. Set it for the build, for example `NEXT_PUBLIC_POSTHOG_KEY=phc_... pnpm build`.

Before a visitor answers the cookie banner the browser stores nothing; PostHog tells the visits of one day apart by a hash it computes itself. A decline keeps only the answer in `localStorage`. An accept adds a PostHog cookie and PostHog keys in `localStorage` and `sessionStorage`. The page [`/privacy`](https://alxwlw.com/privacy) says it in full.

## Deploy

The site is a Cloudflare Worker with static files (`wrangler.json`): `out/` is served as files, and the script in `worker/index.ts` runs for `/ingest/*`, which it passes on to PostHog, and for a request that finds no file and is not a browser navigation. Workers Builds deploys on a push to `main`: `pnpm build`, then `wrangler deploy`. To run it locally:

```sh
pnpm build && pnpm exec wrangler dev
```

## License

The code is [MIT](LICENSE). The texts of the pages and the posts under `content/` are © alxwlw.
