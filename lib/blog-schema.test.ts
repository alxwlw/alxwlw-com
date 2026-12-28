import { describe, expect, it } from 'vitest';

import { blogSchema } from './blog-schema';

const valid = { title: 'T', description: 'D', date: '2026-12-02' };
const schema = blogSchema as unknown as { parse: (value: unknown) => Record<string, unknown> };

describe('the schema of a blog post', () => {
	it('gives a post a date and no draft flag by default', () => {
		const post = schema.parse(valid);
		expect(post.date).toBeInstanceOf(Date);
		expect((post.date as Date).toISOString()).toBe('2026-12-02T00:00:00.000Z');
		expect(post.draft).toBe(false);
		expect(post.title).toBe('T');
		expect(post.description).toBe('D');
	});

	it.each(['title', 'description', 'date'])('refuses a post without %s', (field) => {
		const { [field]: _left, ...rest } = valid as Record<string, string>;
		expect(() => schema.parse(rest)).toThrow();
	});

	it('keeps a draft flag, and refuses one that is not a boolean', () => {
		expect(schema.parse({ ...valid, draft: true }).draft).toBe(true);
		expect(() => schema.parse({ ...valid, draft: 'yes' })).toThrow();
	});

	it('takes the date as a day or as a full timestamp, and refuses a date that is none', () => {
		expect(
			(schema.parse({ ...valid, date: '2026-12-02T10:00:00Z' }).date as Date).toISOString(),
		).toBe('2026-12-02T10:00:00.000Z');
		expect(() => schema.parse({ ...valid, date: 'not a date' })).toThrow();
	});
});
