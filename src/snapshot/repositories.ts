import type { RepositoryListing } from '../api/github.js';

const TOP_LIMIT = 5;

export interface OwnedRepository {
  name: string;
  stars: number;
  language: string | null;
}

export interface RepositoryTotals {
  owned: number;
  stars: number;
  forks: number;
  archived: number;
  forkedRepositories: number;
}

export interface LanguageShare {
  language: string;
  repositories: number;
  percent: number;
}

export interface RepositorySummary {
  totals: RepositoryTotals;
  languages: LanguageShare[];
  topRepositories: OwnedRepository[];
}

function sum(
  listings: RepositoryListing[],
  pick: (listing: RepositoryListing) => number,
): number {
  return listings.reduce((total, listing) => total + pick(listing), 0);
}

function summarizeLanguages(owned: RepositoryListing[]): LanguageShare[] {
  const counts = new Map<string, number>();
  for (const { language } of owned) {
    if (language !== null) {
      counts.set(language, (counts.get(language) ?? 0) + 1);
    }
  }
  const withLanguage = [...counts.values()].reduce(
    (total, count) => total + count,
    0,
  );
  return [...counts.entries()]
    .sort(
      ([nameA, countA], [nameB, countB]) =>
        countB - countA || compareCodePoints(nameA, nameB),
    )
    .slice(0, TOP_LIMIT)
    .map(([language, repositories]) => ({
      language,
      repositories,
      percent: Math.round((repositories * 100) / withLanguage),
    }));
}

/** Deterministic ordering that does not depend on the host locale. */
function compareCodePoints(a: string, b: string): number {
  if (a < b) {
    return -1;
  }
  return a > b ? 1 : 0;
}

function summarizeTop(owned: RepositoryListing[]): OwnedRepository[] {
  return [...owned]
    .sort((a, b) => b.stars - a.stars || compareCodePoints(a.name, b.name))
    .slice(0, TOP_LIMIT)
    .map(({ name, stars, language }) => ({ name, stars, language }));
}

export function summarizeRepositories(
  listings: RepositoryListing[],
): RepositorySummary {
  const owned = listings.filter((listing) => !listing.fork);
  return {
    totals: {
      owned: owned.length,
      stars: sum(owned, (listing) => listing.stars),
      forks: sum(owned, (listing) => listing.forks),
      archived: owned.filter((listing) => listing.archived).length,
      forkedRepositories: listings.length - owned.length,
    },
    languages: summarizeLanguages(owned),
    topRepositories: summarizeTop(owned),
  };
}
