import { readFileSync } from 'node:fs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { run } from './index.js';

describe('run', () => {
  let errors: string[];

  beforeEach(() => {
    errors = [];
    vi.stubEnv('GITHUB_TOKEN', '');
    vi.stubEnv('GH_TOKEN', '');
    vi.stubEnv('GITHUB_API_URL', '');
    vi.spyOn(console, 'error').mockImplementation((message: unknown) => {
      errors.push(String(message));
    });
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('prints the usage without a login', async () => {
    expect(await run([])).toBe(1);
    expect(errors.join('\n')).toContain('Usage:');
  });

  it.each(['--help', '-h'])(
    'prints the usage to stdout for %s',
    async (flag) => {
      const logs: string[] = [];
      vi.spyOn(console, 'log').mockImplementation((message: unknown) => {
        logs.push(String(message));
      });
      expect(await run([flag])).toBe(0);
      expect(logs.join('\n')).toContain('Usage:');
      expect(errors).toEqual([]);
    },
  );

  it.each(['--version', '-v'])('prints the version for %s', async (flag) => {
    const logs: string[] = [];
    vi.spyOn(console, 'log').mockImplementation((message: unknown) => {
      logs.push(String(message));
    });
    expect(await run([flag])).toBe(0);
    const manifest: { version: string } = JSON.parse(
      readFileSync('package.json', 'utf8'),
    );
    expect(logs).toEqual([manifest.version]);
    expect(errors).toEqual([]);
  });

  it('reports a missing user', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(new Response('{}', { status: 404 }))),
    );
    expect(await run(['octocat', '--json', '--no-cache'])).toBe(1);
    expect(errors).toEqual(['User octocat does not exist.']);
  });
});
