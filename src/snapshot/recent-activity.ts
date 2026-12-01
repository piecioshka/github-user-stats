import { getContributions } from '../api/contributions.js';
import { searchCount } from '../api/github.js';
import type { HttpClient } from '../api/http.js';
import { describeFailure } from '../errors.js';

export const RECENT_ACTIVITY_DAYS = 30;

const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;

/**
 * The end of the GraphQL window, floored to the full hour. The query body is
 * the cache key, so a millisecond timestamp would make every run a miss and
 * leave a new cache file behind.
 */
export function contributionWindowEnd(now: Date): Date {
  return new Date(Math.floor(now.getTime() / MS_PER_HOUR) * MS_PER_HOUR);
}

/**
 * `contributions` - the GraphQL contribution graph (needs a token);
 * `search` - the Search API, whose commit count matches commits by author
 * email and so can include other people's work.
 */
export type ActivitySource = 'contributions' | 'search';

export interface RecentActivity {
  since: string;
  source: ActivitySource;
  pullRequests: number;
  issues: number;
  commits: number;
  reviews: number;
}

export type RecentActivityResult =
  | { recentActivity: RecentActivity; recentActivityError: null }
  | { recentActivity: null; recentActivityError: string };

async function searchActivity(
  client: HttpClient,
  login: string,
  since: string,
): Promise<RecentActivity> {
  const pullRequests = await searchCount(
    client,
    'issues',
    `author:${login} is:public type:pr created:>=${since}`,
  );
  const issues = await searchCount(
    client,
    'issues',
    `author:${login} is:public type:issue created:>=${since}`,
  );
  const commits = await searchCount(
    client,
    'commits',
    `author:${login} is:public author-date:>=${since}`,
  );
  const reviews = await searchCount(
    client,
    'issues',
    `reviewed-by:${login} is:public type:pr updated:>=${since}`,
  );
  return { since, source: 'search', pullRequests, issues, commits, reviews };
}

async function contributionActivity(
  client: HttpClient,
  login: string,
  since: string,
  now: Date,
): Promise<RecentActivity> {
  const counts = await getContributions(
    client,
    login,
    new Date(`${since}T00:00:00Z`),
    contributionWindowEnd(now),
  );
  return { since, source: 'contributions', ...counts };
}

export async function getRecentActivity(
  client: HttpClient,
  login: string,
  now: Date,
  authenticated: boolean,
): Promise<RecentActivityResult> {
  const since = new Date(now.getTime() - RECENT_ACTIVITY_DAYS * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
  try {
    const recentActivity = authenticated
      ? await contributionActivity(client, login, since, now)
      : await searchActivity(client, login, since);
    return { recentActivity, recentActivityError: null };
  } catch (error) {
    return {
      recentActivity: null,
      recentActivityError: describeFailure(error, authenticated),
    };
  }
}
