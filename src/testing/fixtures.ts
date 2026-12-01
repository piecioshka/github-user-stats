/* eslint-disable camelcase -- raw GitHub API payloads are snake_case */
import { HttpError, type GetResult, type HttpClient } from '../api/http.js';

export type FakeClient = HttpClient & {
  calls: string[];
  postBodies: unknown[];
};

function resolveRoute(
  routes: Record<string, unknown>,
  key: string,
): Promise<GetResult> {
  if (!(key in routes)) {
    return Promise.reject(new HttpError(404, key, ''));
  }
  const body = routes[key];
  if (body instanceof Error) {
    return Promise.reject(body);
  }
  return Promise.resolve({ status: 200, body, headers: new Headers() });
}

/**
 * Test client resolving exact URLs from `routes`; a POST is routed by
 * `POST <url>` and its body is recorded in `postBodies`. A route value that
 * is an `Error` is thrown; an unknown route fails with a 404 `HttpError`.
 */
export function fakeClient(routes: Record<string, unknown>): FakeClient {
  const calls: string[] = [];
  const postBodies: unknown[] = [];
  return {
    calls,
    postBodies,
    get(url: string): Promise<GetResult> {
      calls.push(url);
      return resolveRoute(routes, url);
    },
    post(url: string, body: unknown): Promise<GetResult> {
      const key = `POST ${url}`;
      calls.push(key);
      postBodies.push(body);
      return resolveRoute(routes, key);
    },
  };
}

export function rawUser(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    login: 'octocat',
    type: 'User',
    name: 'The Octocat',
    bio: 'Mascot',
    company: '@github',
    location: 'San Francisco',
    blog: 'https://github.blog',
    html_url: 'https://github.com/octocat',
    created_at: '2011-01-25T18:44:36Z',
    followers: 100,
    following: 9,
    public_repos: 8,
    public_gists: 8,
    ...overrides,
  };
}

export function rawRepo(
  overrides: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    name: 'hello-world',
    fork: false,
    archived: false,
    stargazers_count: 10,
    forks_count: 2,
    language: 'TypeScript',
    ...overrides,
  };
}
