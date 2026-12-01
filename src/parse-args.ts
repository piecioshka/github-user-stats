import { parseArgs } from 'node:util';

import { errorMessage } from './errors.js';

export class UsageError extends Error {}

export interface CliOptions {
  login: string;
  json: boolean;
  color: boolean;
  cache: boolean;
}

const LOGIN_PATTERN = /^[A-Za-z0-9](?:[A-Za-z0-9_-]{0,38})$/;

function stripUrl(argument: string): string {
  const hasScheme = argument.includes('://');
  if (!hasScheme && !argument.startsWith('github.com/')) {
    return argument;
  }
  let url: URL;
  try {
    url = new URL(hasScheme ? argument : `https://${argument}`);
  } catch {
    throw new UsageError(`Invalid login: ${argument}`);
  }
  if (url.hostname !== 'github.com') {
    throw new UsageError(`Unsupported host: ${url.hostname}`);
  }
  return url.pathname.replace(/^\/+|\/+$/g, '');
}

function parseLogin(argument: string): string {
  const login = stripUrl(argument).replace(/^@/, '');
  if (!LOGIN_PATTERN.test(login)) {
    throw new UsageError(`Invalid login: ${argument}`);
  }
  return login;
}

export function parseCliArgs(argv: string[]): CliOptions {
  let parsed;
  try {
    parsed = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        json: { type: 'boolean', default: false },
        'no-color': { type: 'boolean', default: false },
        'no-cache': { type: 'boolean', default: false },
      },
    });
  } catch (error) {
    throw new UsageError(errorMessage(error));
  }

  const [loginArgument] = parsed.positionals;
  if (!loginArgument) {
    throw new UsageError('Missing login argument');
  }

  return {
    login: parseLogin(loginArgument),
    json: parsed.values.json === true,
    color: parsed.values['no-color'] !== true,
    cache: parsed.values['no-cache'] !== true,
  };
}
