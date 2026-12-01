/* eslint-disable camelcase -- raw GitHub API payloads are snake_case */
import { describe, expect, it } from 'vitest';

import { NotAUserError, apiUrl } from '../api/github.js';
import { fakeClient, rawRepo, rawUser } from '../testing/fixtures.js';
import { collectSnapshot } from './collect.js';

const now = new Date('2026-12-01T00:00:00Z');

function searchRoute(kind: string, query: string): string {
  return `${apiUrl()}/search/${kind}?q=${encodeURIComponent(query)}&per_page=1`;
}

describe('collectSnapshot', () => {
  it('assembles the profile, repositories and recent activity', async () => {
    const since = '2026-11-01';
    const client = fakeClient({
      [`${apiUrl()}/users/octocat`]: rawUser(),
      [`${apiUrl()}/users/octocat/repos?type=owner&per_page=100&page=1`]: [
        rawRepo({ stargazers_count: 5 }),
      ],
      [searchRoute(
        'issues',
        `author:octocat is:public type:pr created:>=${since}`,
      )]: {
        total_count: 1,
      },
      [searchRoute(
        'issues',
        `author:octocat is:public type:issue created:>=${since}`,
      )]: {
        total_count: 2,
      },
      [searchRoute(
        'commits',
        `author:octocat is:public author-date:>=${since}`,
      )]: {
        total_count: 3,
      },
      [searchRoute(
        'issues',
        `reviewed-by:octocat is:public type:pr updated:>=${since}`,
      )]: { total_count: 4 },
    });
    const snapshot = await collectSnapshot(client, 'octocat', {
      now,
      authenticated: false,
      days: 30,
    });
    expect(snapshot.profile.login).toBe('octocat');
    expect(snapshot.accountAge).toMatch(/\d/);
    expect(snapshot.repositories.owned).toBe(1);
    expect(snapshot.repositories.stars).toBe(5);
    expect(snapshot.recentActivity).toEqual({
      since,
      source: 'search',
      pullRequests: 1,
      issues: 2,
      commits: 3,
      reviews: 4,
      breakdown: null,
    });
  });

  it('fails fast for an organization', async () => {
    const client = fakeClient({
      [`${apiUrl()}/users/github`]: rawUser({
        login: 'github',
        type: 'Organization',
      }),
    });
    await expect(
      collectSnapshot(client, 'github', { now, authenticated: true, days: 30 }),
    ).rejects.toBeInstanceOf(NotAUserError);
    expect(client.calls).toHaveLength(1);
  });
});
