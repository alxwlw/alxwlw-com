import { z } from 'zod';

/** The frontmatter of a blog post. */
export const blogSchema = z.object({
	title: z.string(),
	description: z.string(),
	date: z.coerce.date(),
	draft: z.boolean().default(false),
});
