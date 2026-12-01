/* eslint-disable camelcase -- raw GitHub API payloads are snake_case */
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  NotAUserError,
  UserNotFoundError,
  apiUrl,
  getRepositories,
  getUser,
  searchCount,
} from './github.js';
import { fakeClient, rawRepo, rawUser } from '../testing/fixtures.js';

const API = 'https://api.github.com';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('apiUrl', () => {
  it('defaults to api.github.com', () => {
    vi.stubEnv('GITHUB_API_URL', '');
    expect(apiUrl()).toBe(API);
  });

  it('strips trailing slashes from GITHUB_API_URL', () => {
    vi.stubEnv('GITHUB_API_URL', 'https://ghe.example.com/api/v3//');
    expect(apiUrl()).toBe('https://ghe.example.com/api/v3');
  });

  it('allows plain http for loopback addresses', () => {
    vi.stubEnv('GITHUB_API_URL', 'http://127.0.0.1:8080');
    expect(apiUrl()).toBe('http://127.0.0.1:8080');
    vi.stubEnv('GITHUB_API_URL', 'http://localhost:8080/api/v3');
    expect(apiUrl()).toBe('http://localhost:8080/api/v3');
  });

  it('rejects plain http for remote hosts', () => {
    vi.stubEnv('GITHUB_API_URL', 'http://ghe.example.com/api/v3');
    expect(() => apiUrl()).toThrow(/must use https:\/\//);
  });

  it('rejects a value that is not a URL', () => {
    vi.stubEnv('GITHUB_API_URL', 'ghe.example.com');
    expect(() => apiUrl()).toThrow('GITHUB_API_URL is not a valid URL');
  });
});

describe('getUser', () => {
  it('maps the API payload to a UserProfile', async () => {
    const client = fakeClient({
      [`${API}/users/octocat`]: rawUser({
        login: 'octocat',
        public_repos: 8,
        blog: '',
      }),
    });
    const profile = await getUser(client, 'octocat');
    expect(profile).toMatchObject({
      login: 'octocat',
      publicRepos: 8,
      blog: null,
    });
  });

  it('rejects organizations with NotAUserError', async () => {
    const client = fakeClient({
      [`${API}/users/acme`]: rawUser({ login: 'acme', type: 'Organization' }),
    });
    await expect(getUser(client, 'acme')).rejects.toBeInstanceOf(NotAUserError);
  });

  it('maps a 404 to UserNotFoundError', async () => {
    const client = fakeClient({});
    await expect(getUser(client, 'ghost')).rejects.toBeInstanceOf(
      UserNotFoundError,
    );
  });
});

describe('getRepositories', () => {
  const page = (n: number) =>
    `${API}/users/octocat/repos?type=owner&per_page=100&page=${n}`;

  it('requests further pages while pages are full', async () => {
    const client = fakeClient({
      [page(1)]: Array.from({ length: 100 }, () => rawRepo()),
      [page(2)]: Array.from({ length: 3 }, () => rawRepo()),
    });
    const repos = await getRepositories(client, 'octocat');
    expect(repos).toHaveLength(103);
    expect(client.calls).toEqual([page(1), page(2)]);
  });

  it('stops after an empty first page', async () => {
    const client = fakeClient({ [page(1)]: [] });
    expect(await getRepositories(client, 'octocat')).toEqual([]);
    expect(client.calls).toEqual([page(1)]);
  });
});

describe('searchCount', () => {
  it('returns total_count for the encoded query', async () => {
    const url = `${API}/search/commits?q=author%3Aoctocat%20author-date%3A%3E%3D2026-11-01&per_page=1`;
    const client = fakeClient({ [url]: { total_count: 42 } });
    const count = await searchCount(
      client,
      'commits',
      'author:octocat author-date:>=2026-11-01',
    );
    expect(count).toBe(42);
    expect(client.calls).toEqual([url]);
  });
});
