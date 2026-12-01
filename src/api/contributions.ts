import { apiUrl, isRecord, unexpected } from './github.js';
import type { HttpClient } from './http.js';

/**
 * GraphQL endpoint next to the REST base: `https://api.github.com/graphql`
 * on github.com, `https://<host>/api/graphql` on GitHub Enterprise Server.
 */
export function graphqlUrl(): string {
  const rest = apiUrl();
  return rest.endsWith('/api/v3')
    ? `${rest.slice(0, -'/v3'.length)}/graphql`
    : `${rest}/graphql`;
}

// Each list stops at 100 repositories and 100 contributions per repository.
// Totals come from `totalCount` and stay exact; only the per-day breakdown
// can miss the oldest days of a repository active on more than 100 of them.
function byRepository(nodeFields: string): string {
  return `(maxRepositories: 100) { repository { isPrivate nameWithOwner } contributions(first: 100) { totalCount nodes { ${nodeFields} } } }`;
}

export const CONTRIBUTIONS_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository${byRepository('occurredAt commitCount')}
      pullRequestContributionsByRepository${byRepository('occurredAt')}
      issueContributionsByRepository${byRepository('occurredAt')}
      pullRequestReviewContributionsByRepository${byRepository('occurredAt')}
    }
  }
}`;

export interface ContributionCounts {
  commits: number;
  pullRequests: number;
  issues: number;
  reviews: number;
}

export interface RepositoryContributions {
  /** `owner/name` */
  name: string;
  contributions: number;
}

export interface ContributionData {
  counts: ContributionCounts;
  /** Public repositories with any contribution, most contributions first. */
  repositories: RepositoryContributions[];
  /** Contributions per UTC day (`YYYY-MM-DD`); days without any are absent. */
  daily: Map<string, number>;
}

const LISTS: Array<[keyof ContributionCounts, string]> = [
  ['commits', 'commitContributionsByRepository'],
  ['pullRequests', 'pullRequestContributionsByRepository'],
  ['issues', 'issueContributionsByRepository'],
  ['reviews', 'pullRequestReviewContributionsByRepository'],
];

interface PublicEntry {
  name: string;
  total: number;
  nodes: unknown[];
}

function graphqlError(body: Record<string, unknown>): string | null {
  const { errors } = body;
  if (!Array.isArray(errors) || errors.length === 0) {
    return null;
  }
  const [first] = errors;
  return isRecord(first) && typeof first.message === 'string'
    ? first.message
    : 'unknown error';
}

/** Reads one list, keeping public repositories only, like the REST data. */
function publicEntries(
  collection: Record<string, unknown>,
  key: string,
): PublicEntry[] {
  const list = collection[key];
  if (!Array.isArray(list)) {
    throw unexpected(graphqlUrl());
  }
  return list.flatMap((item): PublicEntry[] => {
    if (
      !isRecord(item) ||
      !isRecord(item.repository) ||
      item.repository.isPrivate !== false ||
      !isRecord(item.contributions) ||
      typeof item.contributions.totalCount !== 'number'
    ) {
      return [];
    }
    const { nameWithOwner } = item.repository;
    const { nodes, totalCount } = item.contributions;
    return [
      {
        name: typeof nameWithOwner === 'string' ? nameWithOwner : '?',
        total: totalCount,
        nodes: Array.isArray(nodes) ? nodes : [],
      },
    ];
  });
}

/** A commit node stands for a day of commits; other nodes for one item. */
function nodeDay(node: unknown): [string, number] | null {
  if (!isRecord(node) || typeof node.occurredAt !== 'string') {
    return null;
  }
  const weight = typeof node.commitCount === 'number' ? node.commitCount : 1;
  return [node.occurredAt.slice(0, 10), weight];
}

function addTo(map: Map<string, number>, key: string, value: number): void {
  map.set(key, (map.get(key) ?? 0) + value);
}

function rankRepositories(
  perRepository: Map<string, number>,
): RepositoryContributions[] {
  return [...perRepository]
    .map(([name, contributions]) => ({ name, contributions }))
    .sort(
      (a, b) =>
        b.contributions - a.contributions || a.name.localeCompare(b.name),
    );
}

function summarize(collection: Record<string, unknown>): ContributionData {
  const counts: ContributionCounts = {
    commits: 0,
    pullRequests: 0,
    issues: 0,
    reviews: 0,
  };
  const perRepository = new Map<string, number>();
  const daily = new Map<string, number>();
  for (const [kind, key] of LISTS) {
    for (const entry of publicEntries(collection, key)) {
      counts[kind] += entry.total;
      addTo(perRepository, entry.name, entry.total);
      for (const day of entry.nodes.map(nodeDay)) {
        if (day) {
          addTo(daily, ...day);
        }
      }
    }
  }
  return { counts, repositories: rankRepositories(perRepository), daily };
}

function readCollection(body: unknown): Record<string, unknown> {
  const url = graphqlUrl();
  if (!isRecord(body)) {
    throw unexpected(url);
  }
  const error = graphqlError(body);
  if (error) {
    throw new Error(`GitHub GraphQL API error: ${error}`);
  }
  const { data } = body;
  if (!isRecord(data) || !isRecord(data.user)) {
    throw unexpected(url);
  }
  const collection = data.user.contributionsCollection;
  if (!isRecord(collection)) {
    throw unexpected(url);
  }
  return collection;
}

/**
 * Counts what the user's contribution graph counts: commits are attributed
 * to repositories the user is tied to, not matched by author email as in
 * the commit search. The GraphQL API requires a token.
 */
export async function getContributions(
  client: HttpClient,
  login: string,
  from: Date,
  to: Date,
): Promise<ContributionData> {
  const { body } = await client.post(graphqlUrl(), {
    query: CONTRIBUTIONS_QUERY,
    variables: { login, from: from.toISOString(), to: to.toISOString() },
  });
  return summarize(readCollection(body));
}
