import { expect, it } from 'vitest';

import { matchesPushPaths, pushPaths } from './push-paths';

const WORKFLOW = `name: site docs
on:
  pull_request:
  push:
    branches: [main]
    paths:
      - 'README.md'
      - 'docs/images/**'
jobs: {}
`;
it('reads the push paths of a workflow whose trigger key is on', () => {
	expect(pushPaths(WORKFLOW)).toEqual(['README.md', 'docs/images/**']);
});
it.each([
	['no push trigger', 'on:\n  pull_request:\n'],
	['a push trigger with no value', 'on:\n  push:\n'],
	['push without paths', 'on:\n  push:\n    branches: [main]\n'],
	['paths that are not a list of strings', 'on:\n  push:\n    paths: README.md\n'],
	['a list holding a number', 'on:\n  push:\n    paths: [1]\n'],
	['triggers as a list', 'on: [push]\n'],
	['not YAML', 'on: [\n'],
	['an empty file', ''],
])('gives no push paths for %s', (_name, text) => {
	expect(pushPaths(text)).toBeUndefined();
});
it.each([
	['README.md', ['README.md'], true],
	['READMEXmd', ['README.md'], false],
	['docs/images/a/b.png', ['docs/images/**'], true],
	['a/b.md', ['*.md'], false],
	['b.md', ['*.md'], true],
	['a/b.md', ['**.md'], true],
	['ab.md', ['a?.md'], false],
	['docs/images/private/x.png', ['docs/images/**', '!docs/images/private/**'], false],
	['a.md', ['!a.md', 'a.md'], true],
	['a.md', [], false],
	['a?.md', ['a?.md'], true],
	['a.md', ['a?.md'], false],
	['aa.md', ['a+.md'], false],
	['a.md', ['[ab].md'], false],
	['b', ['a|b'], false],
	['(x', ['(x'], true],
	['docs/README.md', ['docs/**/*.md'], true],
	['README.md', ['**/README.md'], true],
	['docs/hello.md', ['**/docs/**'], true],
])('matches %s against %j: %s', (path, patterns, expected) => {
	expect(matchesPushPaths(path, patterns)).toBe(expected);
});
