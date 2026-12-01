import { readFileSync } from 'node:fs';

import { isCacheDisabledByEnv, withCache } from './api/cache.js';
import { createHttpClient } from './api/http.js';
import { loadDotEnv } from './env.js';
import { describeFailure, errorMessage } from './errors.js';
import {
  DEFAULT_DAYS,
  MAX_DAYS,
  parseCliArgs,
  UsageError,
  type CliOptions,
} from './parse-args.js';
import { renderReport } from './render/console.js';
import { buildJsonPayload } from './render/json.js';
import { collectSnapshot } from './snapshot/collect.js';

const USAGE = `Usage: github-user-stats <login> [--json] [--no-color] [--no-cache]
                         [--days <n>]
       github-user-stats --help | --version

--days <n> sets the recent activity window (default ${DEFAULT_DAYS}, at most ${MAX_DAYS}).

Reads the optional GITHUB_TOKEN (or GH_TOKEN) environment variable to raise
rate limits and to count recent activity like the profile contribution graph;
without it commits are matched by author email. Set GITHUB_API_URL to point
at a GitHub Enterprise API, for example https://github.mycompany.com/api/v3.

API responses are cached in $XDG_CACHE_HOME/github-user-stats (falling back
to ~/.cache/github-user-stats) for 12 hours; set CACHE_TTL_HOURS to change
that window (0 keeps entries forever), pass --no-cache to skip the cache
for a single run or set NO_CACHE=true to skip it always.`;

async function printSnapshot(
  options: CliOptions,
  token: string | undefined,
): Promise<void> {
  const client = withCache(createHttpClient({ token }), {
    enabled: options.cache && !isCacheDisabledByEnv(),
  });
  const snapshot = await collectSnapshot(client, options.login, {
    now: new Date(),
    authenticated: Boolean(token),
    days: options.days,
  });
  if (options.json) {
    console.log(JSON.stringify(buildJsonPayload(snapshot), null, 2));
    return;
  }
  const color = options.color && process.stdout.isTTY === true;
  console.log(renderReport(snapshot, { color }));
}

/** Version from package.json, which sits one level above `dist/`. */
function readVersion(): string {
  const manifest: unknown = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  );
  if (
    manifest !== null &&
    typeof manifest === 'object' &&
    'version' in manifest &&
    typeof manifest.version === 'string'
  ) {
    return manifest.version;
  }
  throw new Error('package.json has no version');
}

/** Parses the arguments; prints the usage and resolves to a code on exit. */
function parseOrExit(argv: string[]): CliOptions | number {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(USAGE);
    return 0;
  }
  if (argv.includes('--version') || argv.includes('-v')) {
    console.log(readVersion());
    return 0;
  }
  try {
    return parseCliArgs(argv);
  } catch (error) {
    if (error instanceof UsageError) {
      console.error(`${error.message}\n\n${USAGE}`);
      return 1;
    }
    throw error;
  }
}

export async function run(argv: string[]): Promise<number> {
  const options = parseOrExit(argv);
  if (typeof options === 'number') {
    return options;
  }

  // The .env file may hold GITHUB_TOKEN and GITHUB_API_URL; skip reading it
  // entirely when the arguments are invalid anyway.
  try {
    loadDotEnv();
  } catch (error) {
    console.error(`Cannot read .env: ${errorMessage(error)}`);
    return 1;
  }
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || undefined;

  try {
    await printSnapshot(options, token);
    return 0;
  } catch (error) {
    console.error(describeFailure(error, Boolean(token)));
    return 1;
  }
}
