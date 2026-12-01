import { describe, expect, it } from 'vitest';
import type { RepositoryListing } from '../api/github.js';
import { summarizeRepositories } from './repositories.js';

function listing(
  overrides: Partial<RepositoryListing> & { name: string },
): RepositoryListing {
  return {
    fork: false,
    archived: false,
    stars: 0,
    forks: 0,
    language: null,
    ...overrides,
  };
}

describe('summarizeRepositories', () => {
  it('totals owned repositories and excludes forks', () => {
    const { totals } = summarizeRepositories([
      listing({ name: 'a', stars: 10, forks: 2 }),
      listing({ name: 'b', stars: 5, forks: 1 }),
      listing({ name: 'c', stars: 1, forks: 0, archived: true }),
      listing({ name: 'f1', fork: true, stars: 100, forks: 50 }),
      listing({ name: 'f2', fork: true, stars: 100, forks: 50 }),
    ]);
    expect(totals).toEqual({
      owned: 3,
      stars: 16,
      forks: 3,
      archived: 1,
      forkedRepositories: 2,
    });
  });

  it('handles an empty list', () => {
    expect(summarizeRepositories([])).toEqual({
      totals: {
        owned: 0,
        stars: 0,
        forks: 0,
        archived: 0,
        forkedRepositories: 0,
      },
      languages: [],
      topRepositories: [],
    });
  });

  it('groups languages and ignores repositories without one', () => {
    const { languages } = summarizeRepositories([
      listing({ name: 'a', language: 'TS' }),
      listing({ name: 'b', language: 'TS' }),
      listing({ name: 'c', language: 'JS' }),
      listing({ name: 'd', language: null }),
    ]);
    expect(languages).toEqual([
      { language: 'TS', repositories: 2, percent: 67 },
      { language: 'JS', repositories: 1, percent: 33 },
    ]);
  });

  it('returns the top five repositories by stars, ties by name', () => {
    const { topRepositories } = summarizeRepositories(
      ['g', 'f', 'e', 'd', 'c', 'b', 'a'].map((name) =>
        listing({ name, stars: 3 }),
      ),
    );
    expect(topRepositories.map((repo) => repo.name)).toEqual([
      'a',
      'b',
      'c',
      'd',
      'e',
    ]);
  });
});
