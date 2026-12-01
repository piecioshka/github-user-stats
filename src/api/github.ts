import { HttpError, type HttpClient } from './http.js';

const DEFAULT_API_URL = 'https://api.github.com';
const PAGE_SIZE = 100;

/**
 * Base URL of the GitHub REST API. Overridable with the GITHUB_API_URL
 * environment variable for GitHub Enterprise, e.g.
 * `https://github.mycompany.com/api/v3`.
 */
export function apiUrl(): string {
  const override = process.env.GITHUB_API_URL;
  if (!override) {
    return DEFAULT_API_URL;
  }
  assertSecureApiUrl(override);
  return override.replace(/\/+$/, '');
}

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * The token travels in the Authorization header, so plain http is allowed
 * only for loopback addresses (local test servers, tunnels).
 */
function assertSecureApiUrl(value: string): void {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`GITHUB_API_URL is not a valid URL: ${value}`);
  }
  if (parsed.protocol === 'https:') {
    return;
  }
  if (parsed.protocol === 'http:' && LOOPBACK_HOSTS.has(parsed.hostname)) {
    return;
  }
  throw new Error(
    `GITHUB_API_URL must use https:// (plain http is allowed only for localhost): ${value}`,
  );
}

export interface UserProfile {
  login: string;
  name: string | null;
  bio: string | null;
  company: string | null;
  location: string | null;
  blog: string | null;
  htmlUrl: string;
  createdAt: string;
  followers: number;
  following: number;
  publicRepos: number;
  publicGists: number;
}

export interface RepositoryListing {
  name: string;
  fork: boolean;
  archived: boolean;
  stars: number;
  forks: number;
  language: string | null;
}

export class NotAUserError extends Error {
  constructor(login: string) {
    super(
      `${login} is an organization, not a user. github-user-stats reports on personal accounts only.`,
    );
  }
}

export class UserNotFoundError extends Error {
  constructor(login: string) {
    super(`User ${login} does not exist.`);
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function unexpected(url: string): Error {
  return new Error(`Unexpected GitHub API response for ${url}`);
}

function str(raw: Record<string, unknown>, key: string, url: string): string {
  const value = raw[key];
  if (typeof value !== 'string') {
    throw unexpected(url);
  }
  return value;
}

function num(raw: Record<string, unknown>, key: string, url: string): number {
  const value = raw[key];
  if (typeof value !== 'number') {
    throw unexpected(url);
  }
  return value;
}

/** Optional text field: absent, null and empty string all become null. */
function optStr(raw: Record<string, unknown>, key: string): string | null {
  const value = raw[key];
  return typeof value === 'string' && value !== '' ? value : null;
}

function toUserProfile(raw: Record<string, unknown>, url: string): UserProfile {
  return {
    login: str(raw, 'login', url),
    name: optStr(raw, 'name'),
    bio: optStr(raw, 'bio'),
    company: optStr(raw, 'company'),
    location: optStr(raw, 'location'),
    blog: optStr(raw, 'blog'),
    htmlUrl: str(raw, 'html_url', url),
    createdAt: str(raw, 'created_at', url),
    followers: num(raw, 'followers', url),
    following: num(raw, 'following', url),
    publicRepos: num(raw, 'public_repos', url),
    publicGists: num(raw, 'public_gists', url),
  };
}

function toRepositoryListing(raw: unknown, url: string): RepositoryListing {
  if (!isRecord(raw)) {
    throw unexpected(url);
  }
  return {
    name: str(raw, 'name', url),
    fork: raw.fork === true,
    archived: raw.archived === true,
    stars: num(raw, 'stargazers_count', url),
    forks: num(raw, 'forks_count', url),
    language: optStr(raw, 'language'),
  };
}

async function fetchUserBody(
  client: HttpClient,
  url: string,
  login: string,
): Promise<unknown> {
  try {
    return (await client.get(url)).body;
  } catch (error) {
    if (error instanceof HttpError && error.status === 404) {
      throw new UserNotFoundError(login);
    }
    throw error;
  }
}

export async function getUser(
  client: HttpClient,
  login: string,
): Promise<UserProfile> {
  const url = `${apiUrl()}/users/${login}`;
  const body = await fetchUserBody(client, url, login);
  if (!isRecord(body)) {
    throw unexpected(url);
  }
  if (body.type === 'Organization') {
    throw new NotAUserError(login);
  }
  return toUserProfile(body, url);
}

export async function getRepositories(
  client: HttpClient,
  login: string,
): Promise<RepositoryListing[]> {
  const repositories: RepositoryListing[] = [];
  for (let page = 1; ; page++) {
    const url = `${apiUrl()}/users/${login}/repos?type=owner&per_page=${PAGE_SIZE}&page=${page}`;
    const { body } = await client.get(url);
    if (!Array.isArray(body)) {
      throw unexpected(url);
    }
    for (const item of body) {
      repositories.push(toRepositoryListing(item, url));
    }
    if (body.length < PAGE_SIZE) {
      return repositories;
    }
  }
}

export async function searchCount(
  client: HttpClient,
  kind: 'issues' | 'commits',
  query: string,
): Promise<number> {
  const url = `${apiUrl()}/search/${kind}?q=${encodeURIComponent(query)}&per_page=1`;
  const { body } = await client.get(url);
  if (!isRecord(body)) {
    throw unexpected(url);
  }
  return num(body, 'total_count', url);
}
