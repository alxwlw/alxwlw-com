# alxwlw-com

Source of [alxwlw.com](https://alxwlw.com): the pages of alxwlw's open-source tools, and a blog.

A static site: Next.js with [Fumadocs](https://fumadocs.dev), exported to plain files.

## Layout of the repository

- `app/` holds the routes: `(site)/` for the pages inside the shared header and footer (the home page, `/about`, `/projects`, `/blog`), `not-found.tsx` for the 404 page, `rss.xml/` for the feed.
- `components/` holds what the pages render; a route file only calls a component.
- `lib/` holds the data and the logic behind the pages (`products.ts`, the blog and feed code, the checks of the export) with their tests.
- `content/blog/` holds the blog posts.
- `scripts/check-export.mts` checks the built site.

## Develop

```sh
pnpm install
pnpm dev
pnpm test
pnpm build
```

`pnpm build` writes the site to `out/` and then checks it: every expected page is there, links and fragments resolve, ids are unique, and no forbidden string is in an html, xml, txt, json, svg, js, css or webmanifest file of the export outside `_next/`. The check reads an optional list of extra forbidden words (separated by commas or new lines) from `EXPORT_CHECK_DENYLIST`; without it only the built-in patterns run.

## Add a product

A product is one entry of the list in `lib/products.ts`. Required: `slug`, `name`, `repo` (`owner/name` on GitHub), `branch`, `tagline` (the line on the card), `lede` (the lead paragraph of the product page), `tags`, `visual` (a screenshot or a terminal block), `install` (the lines of the install block) and `docs` (which files of the product repository become which pages `/docs/<slug>/…`, in the order of the list: `pages` is the list, its first page has the slug `''`, `label` is the name in the side menu, and `sections` are the groups of the menu). Optional: `note` (added after the tags), `parts` (cards for the parts of a product) and `legal` (a line under the install block). The catalogue, the home page and the page `/projects/<slug>` are built from the list, and the export check expects that page.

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

## License

The code is [MIT](LICENSE). The texts of the pages and the posts under `content/` are © alxwlw.
