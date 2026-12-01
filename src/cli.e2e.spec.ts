/* eslint-disable camelcase -- raw GitHub API payloads are snake_case */
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import {
  createServer,
  type IncomingMessage,
  type Server,
  type ServerResponse,
} from 'node:http';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { rawRepo, rawUser } from './testing/fixtures.js';

const run = promisify(execFile);
const ROOT = process.cwd();
const BUILD_TIMEOUT_MS = 60_000;
const RUN_TIMEOUT_MS = 30_000;

let server: Server;
let baseUrl = '';
let cacheDir = '';
const userAgents: Array<string | undefined> = [];

function route(pathname: string): unknown {
  if (pathname === '/users/octocat') {
    return rawUser();
  }
  if (pathname === '/users/octocat/repos') {
    return [
      rawRepo({ name: 'hello-world', stargazers_count: 42 }),
      rawRepo({ name: 'spoon-knife', language: 'JavaScript' }),
    ];
  }
  if (pathname === '/search/issues' || pathname === '/search/commits') {
    return { total_count: 3 };
  }
  return undefined;
}

function handle(request: IncomingMessage, response: ServerResponse): void {
  userAgents.push(request.headers['user-agent']);
  const { pathname } = new URL(request.url ?? '/', 'http://127.0.0.1');
  const body = route(pathname);
  response.writeHead(body === undefined ? 404 : 200, {
    'content-type': 'application/json',
  });
  response.end(JSON.stringify(body ?? { message: 'Not Found' }));
}

async function runCli(...args: string[]): Promise<string> {
  const { stdout } = await run(
    'node',
    ['bin/cli.js', 'octocat', '--no-cache', ...args],
    {
      cwd: ROOT,
      timeout: RUN_TIMEOUT_MS,
      env: {
        ...process.env,
        GITHUB_API_URL: baseUrl,
        GITHUB_TOKEN: '',
        GH_TOKEN: '',
        XDG_CACHE_HOME: cacheDir,
      },
    },
  );
  return stdout;
}

describe('github-user-stats CLI', () => {
  beforeAll(async () => {
    await run('npm', ['run', 'build'], { cwd: ROOT });
    server = createServer(handle);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', resolve);
    });
    const address = server.address();
    if (address === null || typeof address === 'string') {
      throw new Error('Test server has no TCP address');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
    mkdirSync(join(ROOT, 'tmp'), { recursive: true });
    cacheDir = mkdtempSync(join(ROOT, 'tmp', 'e2e-cache-'));
  }, BUILD_TIMEOUT_MS);

  afterAll(async () => {
    await new Promise((resolve) => {
      if (server) {
        server.close(resolve);
      } else {
        resolve(undefined);
      }
    });
    rmSync(cacheDir, { recursive: true, force: true });
  });

  it(
    'prints the version from package.json',
    async () => {
      const { stdout } = await run('node', ['bin/cli.js', '--version'], {
        cwd: ROOT,
        timeout: RUN_TIMEOUT_MS,
      });
      const manifest: { version: string } = JSON.parse(
        readFileSync(join(ROOT, 'package.json'), 'utf8'),
      );
      expect(stdout.trim()).toBe(manifest.version);
    },
    RUN_TIMEOUT_MS,
  );

  it(
    'prints the terminal report',
    async () => {
      const stdout = await runCli('--no-color');
      expect(stdout).toContain('octocat');
      expect(stdout).toContain('Recent activity (since ');
      expect(userAgents.length).toBeGreaterThan(0);
      expect(new Set(userAgents)).toEqual(new Set(['github-user-stats']));
    },
    RUN_TIMEOUT_MS,
  );

  it(
    'prints the snapshot as JSON with --json',
    async () => {
      const parsed: {
        schemaVersion: number;
        profile: { login: string };
        recentActivity: {
          pullRequests: number;
          issues: number;
          commits: number;
          reviews: number;
        };
      } = JSON.parse(await runCli('--json'));
      expect(parsed.schemaVersion).toBe(1);
      expect(parsed.profile.login).toBe('octocat');
      expect(parsed.recentActivity).toMatchObject({
        pullRequests: 3,
        issues: 3,
        commits: 3,
        reviews: 3,
      });
    },
    RUN_TIMEOUT_MS,
  );
});
