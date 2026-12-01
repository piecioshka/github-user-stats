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

// Each list stops at 100 repositories; a month of activity spread over more
// than that is rare enough to accept the undercount.
const BY_REPOSITORY =
  '(maxRepositories: 100) { repository { isPrivate } contributions { totalCount } }';

export const CONTRIBUTIONS_QUERY = `query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    contributionsCollection(from: $from, to: $to) {
      commitContributionsByRepository${BY_REPOSITORY}
      pullRequestContributionsByRepository${BY_REPOSITORY}
      issueContributionsByRepository${BY_REPOSITORY}
      pullRequestReviewContributionsByRepository${BY_REPOSITORY}
    }
  }
}`;

export interface ContributionCounts {
  commits: number;
  pullRequests: number;
  issues: number;
  reviews: number;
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

/** Sums contributions in public repositories, the same scope as the REST data. */
function sumPublic(collection: Record<string, unknown>, key: string): number {
  const list = collection[key];
  if (!Array.isArray(list)) {
    throw unexpected(graphqlUrl());
  }
  let total = 0;
  for (const item of list) {
    if (
      isRecord(item) &&
      isRecord(item.repository) &&
      item.repository.isPrivate === false &&
      isRecord(item.contributions) &&
      typeof item.contributions.totalCount === 'number'
    ) {
      total += item.contributions.totalCount;
    }
  }
  return total;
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
): Promise<ContributionCounts> {
  const { body } = await client.post(graphqlUrl(), {
    query: CONTRIBUTIONS_QUERY,
    variables: { login, from: from.toISOString(), to: to.toISOString() },
  });
  const collection = readCollection(body);
  return {
    commits: sumPublic(collection, 'commitContributionsByRepository'),
    pullRequests: sumPublic(collection, 'pullRequestContributionsByRepository'),
    issues: sumPublic(collection, 'issueContributionsByRepository'),
    reviews: sumPublic(
      collection,
      'pullRequestReviewContributionsByRepository',
    ),
  };
}
