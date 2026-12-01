import {
  getContributions,
  type RepositoryContributions,
} from '../api/contributions.js';
import { searchCount } from '../api/github.js';
import type { HttpClient } from '../api/http.js';
import { describeFailure } from '../errors.js';
import {
  buildCalendar,
  computeStreak,
  type ContributionDay,
  type Streak,
} from './calendar.js';

/** How many Active Repositories the snapshot keeps. */
export const ACTIVE_REPOSITORIES_LIMIT = 5;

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

/** Per-repository and per-day detail, only the contribution graph has it. */
export interface ActivityBreakdown {
  repositories: RepositoryContributions[];
  calendar: ContributionDay[];
  streak: Streak;
}

export interface RecentActivity {
  since: string;
  source: ActivitySource;
  pullRequests: number;
  issues: number;
  commits: number;
  reviews: number;
  /** `null` for the `search` source. */
  breakdown: ActivityBreakdown | null;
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
  return {
    since,
    source: 'search',
    pullRequests,
    issues,
    commits,
    reviews,
    breakdown: null,
  };
}

async function contributionActivity(
  client: HttpClient,
  login: string,
  since: string,
  now: Date,
): Promise<RecentActivity> {
  const data = await getContributions(
    client,
    login,
    new Date(`${since}T00:00:00Z`),
    contributionWindowEnd(now),
  );
  const calendar = buildCalendar(
    since,
    now.toISOString().slice(0, 10),
    data.daily,
  );
  return {
    since,
    source: 'contributions',
    ...data.counts,
    breakdown: {
      repositories: data.repositories.slice(0, ACTIVE_REPOSITORIES_LIMIT),
      calendar,
      streak: computeStreak(calendar),
    },
  };
}

export async function getRecentActivity(
  client: HttpClient,
  login: string,
  now: Date,
  authenticated: boolean,
  days: number,
): Promise<RecentActivityResult> {
  const since = new Date(now.getTime() - days * MS_PER_DAY)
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
