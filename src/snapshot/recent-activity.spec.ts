/* eslint-disable camelcase -- raw GitHub API payloads are snake_case */
import { describe, expect, it } from 'vitest';
import { CONTRIBUTIONS_QUERY, graphqlUrl } from '../api/contributions.js';
import { apiUrl } from '../api/github.js';
import { RateLimitError } from '../api/http.js';
import { fakeClient } from '../testing/fixtures.js';
import { contributionWindowEnd, getRecentActivity } from './recent-activity.js';

const NOW = new Date('2026-12-01T12:00:00Z');

function searchUrl(kind: string, query: string): string {
  return `${apiUrl()}/search/${kind}?q=${encodeURIComponent(query)}&per_page=1`;
}

const PRS = searchUrl(
  'issues',
  'author:octocat is:public type:pr created:>=2026-11-01',
);
const ISSUES = searchUrl(
  'issues',
  'author:octocat is:public type:issue created:>=2026-11-01',
);
const COMMITS = searchUrl(
  'commits',
  'author:octocat is:public author-date:>=2026-11-01',
);
const REVIEWS = searchUrl(
  'issues',
  'reviewed-by:octocat is:public type:pr updated:>=2026-11-01',
);

const GRAPHQL = `POST ${graphqlUrl()}`;

function byRepository(publicCount: number, privateCount = 0): unknown[] {
  return [
    {
      repository: { isPrivate: false, nameWithOwner: 'octocat/Hello-World' },
      contributions: {
        totalCount: publicCount,
        nodes: [{ occurredAt: '2026-11-30T15:00:00Z' }],
      },
    },
    {
      repository: { isPrivate: true, nameWithOwner: 'octocat/secret' },
      contributions: {
        totalCount: privateCount,
        nodes: [{ occurredAt: '2026-11-29T15:00:00Z' }],
      },
    },
  ];
}

function contributionsBody(): unknown {
  return {
    data: {
      user: {
        contributionsCollection: {
          commitContributionsByRepository: byRepository(50, 900),
          pullRequestContributionsByRepository: byRepository(4),
          issueContributionsByRepository: byRepository(3),
          pullRequestReviewContributionsByRepository: byRepository(7, 1),
        },
      },
    },
  };
}

describe('contributionWindowEnd', () => {
  it('floors the time to the full hour', () => {
    expect(
      contributionWindowEnd(new Date('2026-12-01T13:40:04.782Z')).toISOString(),
    ).toBe('2026-12-01T13:00:00.000Z');
  });
});

describe('getRecentActivity', () => {
  it('counts public contributions through GraphQL when authenticated', async () => {
    const client = fakeClient({ [GRAPHQL]: contributionsBody() });
    expect(await getRecentActivity(client, 'octocat', NOW, true, 30)).toEqual({
      recentActivity: {
        since: '2026-11-01',
        source: 'contributions',
        pullRequests: 4,
        issues: 3,
        commits: 50,
        reviews: 7,
        breakdown: {
          repositories: [{ name: 'octocat/Hello-World', contributions: 64 }],
          calendar: expect.any(Array),
          streak: { current: 1, longest: 1 },
        },
      },
      recentActivityError: null,
    });
    expect(client.calls).toEqual([GRAPHQL]);
    expect(client.postBodies).toEqual([
      {
        query: CONTRIBUTIONS_QUERY,
        variables: {
          login: 'octocat',
          from: '2026-11-01T00:00:00.000Z',
          to: NOW.toISOString(),
        },
      },
    ]);
  });

  it('starts the window the given number of days ago', async () => {
    const client = fakeClient({ [GRAPHQL]: contributionsBody() });
    const result = await getRecentActivity(client, 'octocat', NOW, true, 7);
    expect(result.recentActivity?.since).toBe('2026-11-24');
    const calendar = result.recentActivity?.breakdown?.calendar ?? [];
    expect(calendar).toHaveLength(8);
    expect(calendar.at(-1)).toEqual({ date: '2026-12-01', count: 0 });
    expect(calendar.at(-2)).toEqual({ date: '2026-11-30', count: 4 });
  });

  it('sends the same GraphQL body for runs within one hour', async () => {
    const first = fakeClient({ [GRAPHQL]: contributionsBody() });
    const second = fakeClient({ [GRAPHQL]: contributionsBody() });
    await getRecentActivity(
      first,
      'octocat',
      new Date('2026-12-01T12:05:00.123Z'),
      true,
      30,
    );
    await getRecentActivity(
      second,
      'octocat',
      new Date('2026-12-01T12:55:59.999Z'),
      true,
      30,
    );
    expect(first.postBodies).toEqual(second.postBodies);
  });

  it('reports a GraphQL error as unavailable activity', async () => {
    const client = fakeClient({
      [GRAPHQL]: { errors: [{ message: 'Something went wrong' }] },
    });
    expect(await getRecentActivity(client, 'octocat', NOW, true, 30)).toEqual({
      recentActivity: null,
      recentActivityError: 'GitHub GraphQL API error: Something went wrong',
    });
  });

  it('maps the four search counts when anonymous', async () => {
    const client = fakeClient({
      [PRS]: { total_count: 4 },
      [ISSUES]: { total_count: 3 },
      [COMMITS]: { total_count: 50 },
      [REVIEWS]: { total_count: 7 },
    });
    expect(await getRecentActivity(client, 'octocat', NOW, false, 30)).toEqual({
      recentActivity: {
        since: '2026-11-01',
        source: 'search',
        pullRequests: 4,
        issues: 3,
        commits: 50,
        reviews: 7,
        breakdown: null,
      },
      recentActivityError: null,
    });
    expect(client.calls).toEqual([PRS, ISSUES, COMMITS, REVIEWS]);
  });

  it('suggests a token when rate limited without one', async () => {
    const client = fakeClient({
      [PRS]: { total_count: 1 },
      [ISSUES]: { total_count: 1 },
      [COMMITS]: new RateLimitError(null),
    });
    const result = await getRecentActivity(client, 'octocat', NOW, false, 30);
    expect(result.recentActivity).toBeNull();
    expect(result.recentActivityError).toContain('GITHUB_TOKEN');
  });

  it('does not suggest a token when authenticated', async () => {
    const client = fakeClient({ [GRAPHQL]: new RateLimitError(null) });
    const result = await getRecentActivity(client, 'octocat', NOW, true, 30);
    expect(result.recentActivity).toBeNull();
    expect(result.recentActivityError).not.toContain('GITHUB_TOKEN');
  });
});
