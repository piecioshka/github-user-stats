import { afterEach, describe, expect, it, vi } from 'vitest';

import { getContributions, graphqlUrl } from './contributions.js';
import { fakeClient } from '../testing/fixtures.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('graphqlUrl', () => {
  it('uses api.github.com/graphql by default', () => {
    vi.stubEnv('GITHUB_API_URL', '');
    expect(graphqlUrl()).toBe('https://api.github.com/graphql');
  });

  it('maps a GitHub Enterprise REST base to its GraphQL endpoint', () => {
    vi.stubEnv('GITHUB_API_URL', 'https://ghe.example.com/api/v3');
    expect(graphqlUrl()).toBe('https://ghe.example.com/api/graphql');
  });
});

describe('getContributions', () => {
  const from = new Date('2026-11-01T00:00:00Z');
  const to = new Date('2026-12-01T00:00:00Z');

  it('sums public repositories into totals, a ranking and days', async () => {
    vi.stubEnv('GITHUB_API_URL', '');
    const repo = (name: string, isPrivate = false) => ({
      isPrivate,
      nameWithOwner: name,
    });
    const client = fakeClient({
      [`POST ${graphqlUrl()}`]: {
        data: {
          user: {
            contributionsCollection: {
              commitContributionsByRepository: [
                {
                  repository: repo('a/one'),
                  contributions: {
                    totalCount: 5,
                    nodes: [
                      { occurredAt: '2026-11-02T08:00:00Z', commitCount: 3 },
                      { occurredAt: '2026-11-03T08:00:00Z', commitCount: 2 },
                    ],
                  },
                },
                {
                  repository: repo('a/secret', true),
                  contributions: {
                    totalCount: 99,
                    nodes: [
                      { occurredAt: '2026-11-02T08:00:00Z', commitCount: 99 },
                    ],
                  },
                },
              ],
              pullRequestContributionsByRepository: [
                {
                  repository: repo('b/two'),
                  contributions: {
                    totalCount: 6,
                    nodes: [{ occurredAt: '2026-11-03T22:10:00Z' }],
                  },
                },
              ],
              issueContributionsByRepository: [],
              pullRequestReviewContributionsByRepository: [],
            },
          },
        },
      },
    });
    const data = await getContributions(client, 'octocat', from, to);
    expect(data.counts).toEqual({
      commits: 5,
      pullRequests: 6,
      issues: 0,
      reviews: 0,
    });
    expect(data.repositories).toEqual([
      { name: 'b/two', contributions: 6 },
      { name: 'a/one', contributions: 5 },
    ]);
    expect([...data.daily]).toEqual([
      ['2026-11-02', 3],
      ['2026-11-03', 3],
    ]);
  });

  it('rejects a response without the contributions collection', async () => {
    vi.stubEnv('GITHUB_API_URL', '');
    const client = fakeClient({
      [`POST ${graphqlUrl()}`]: { data: { user: null } },
    });
    await expect(getContributions(client, 'ghost', from, to)).rejects.toThrow(
      'Unexpected GitHub API response for https://api.github.com/graphql',
    );
  });
});
