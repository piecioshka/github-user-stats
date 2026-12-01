import { describe, expect, it } from 'vitest';

import { parseCliArgs, UsageError } from './parse-args.js';

describe('parseCliArgs', () => {
  it.each([
    'octocat',
    '@octocat',
    'https://github.com/octocat',
    'github.com/octocat/',
  ])('accepts %s', (argument) => {
    expect(parseCliArgs([argument]).login).toBe('octocat');
  });

  it('accepts underscores in managed user logins', () => {
    expect(parseCliArgs(['octo_cat']).login).toBe('octo_cat');
  });

  it.each(['foo/bar', '-bad'])('rejects %s', (argument) => {
    expect(() => parseCliArgs([argument])).toThrow(UsageError);
  });

  it('requires a login', () => {
    expect(() => parseCliArgs([])).toThrow('Missing login argument');
  });

  it('reads the flags', () => {
    expect(
      parseCliArgs(['octocat', '--json', '--no-color', '--no-cache']),
    ).toEqual({
      login: 'octocat',
      json: true,
      color: false,
      cache: false,
    });
  });

  it('turns unknown flags into usage errors', () => {
    expect(() => parseCliArgs(['octocat', '--nope'])).toThrow(UsageError);
  });
});
