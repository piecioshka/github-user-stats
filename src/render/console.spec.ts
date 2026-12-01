import { describe, expect, it } from 'vitest';

import type { ProfileSnapshot } from '../snapshot/collect.js';
import type {
  RecentActivity,
  RecentActivityResult,
} from '../snapshot/recent-activity.js';
import { renderReport, SEARCH_NOTE } from './console.js';

const ACTIVITY: RecentActivity = {
  since: '2026-11-01',
  source: 'contributions',
  pullRequests: 3,
  issues: 1,
  commits: 42,
  reviews: 5,
  breakdown: {
    repositories: [
      { name: 'octocat/Hello-World', contributions: 40 },
      { name: 'octocat/linguist', contributions: 11 },
    ],
    calendar: [
      { date: '2026-11-30', count: 0 },
      { date: '2026-12-01', count: 4 },
    ],
    streak: { current: 1, longest: 1 },
  },
};

// Recent activity is a union of two shapes, so it is passed whole rather
// than mixed into a partial override.
function makeSnapshot(
  overrides: Partial<Omit<ProfileSnapshot, keyof RecentActivityResult>> = {},
  activity: RecentActivityResult = {
    recentActivity: ACTIVITY,
    recentActivityError: null,
  },
): ProfileSnapshot {
  return {
    profile: {
      login: 'octocat',
      name: 'The Octocat',
      bio: 'Mascot',
      company: '@github',
      location: 'San Francisco',
      blog: 'https://github.blog',
      htmlUrl: 'https://github.com/octocat',
      createdAt: '2011-01-25T18:44:36Z',
      followers: 1234,
      following: 9,
      publicRepos: 8,
      publicGists: 8,
    },
    accountAge: '15 years',
    repositories: {
      owned: 8,
      stars: 20000,
      forks: 15000,
      archived: 1,
      forkedRepositories: 2,
    },
    languages: [{ language: 'Ruby', repositories: 3, percent: 38 }],
    topRepositories: [{ name: 'Spoon-Knife', stars: 13000, language: 'HTML' }],
    ...overrides,
    ...activity,
  };
}

describe('renderReport', () => {
  it('renders the full snapshot', () => {
    const output = renderReport(makeSnapshot(), { color: false });
    expect(output).toContain('octocat (The Octocat)');
    expect(output).toContain('Joined     2011-01-25 (15 years)');
    expect(output).toContain('Pull requests  3');
    expect(output).toContain('Recent activity (since 2026-11-01)');
    expect(output).toContain('Spoon-Knife');
  });

  it('explains search-based commit counts only for anonymous runs', () => {
    const fromGraph = renderReport(makeSnapshot(), { color: false });
    expect(fromGraph).not.toContain(SEARCH_NOTE);

    const fromSearch = renderReport(
      makeSnapshot(
        {},
        {
          recentActivity: { ...ACTIVITY, source: 'search', breakdown: null },
          recentActivityError: null,
        },
      ),
      { color: false },
    );
    expect(fromSearch).toContain(`Reviews  5\n${SEARCH_NOTE}\n`);
  });

  it('renders the streak, active repositories and calendar', () => {
    const output = renderReport(makeSnapshot(), { color: false });
    expect(output).toContain('Streak     1 day now, 1 day longest');
    expect(output).toContain(
      'Active repositories\noctocat/Hello-World  40\noctocat/linguist     11\n',
    );
    expect(output).toContain('Contribution calendar\nMo ·\nTu █\n');
  });

  it('leaves the breakdown out for search-based activity', () => {
    const output = renderReport(
      makeSnapshot(
        {},
        {
          recentActivity: { ...ACTIVITY, source: 'search', breakdown: null },
          recentActivityError: null,
        },
      ),
      { color: false },
    );
    expect(output).not.toContain('Streak');
    expect(output).not.toContain('Active repositories');
    expect(output).not.toContain('Contribution calendar');
  });

  it('separates the profile URL from the profile fields with a blank line', () => {
    const output = renderReport(makeSnapshot(), { color: false });
    expect(output).toContain(
      'https://github.com/octocat\n\nBio        Mascot\n',
    );
  });

  it('omits null profile fields', () => {
    const base = makeSnapshot();
    const output = renderReport(
      makeSnapshot({
        profile: {
          ...base.profile,
          name: null,
          bio: null,
          company: null,
          location: null,
          blog: null,
        },
      }),
      { color: false },
    );
    expect(output).not.toContain('null');
    expect(output).not.toContain('Bio');
    expect(output.split('\n')[0]).toBe('octocat');
  });

  it('prints none for empty languages and top repositories', () => {
    const output = renderReport(
      makeSnapshot({ languages: [], topRepositories: [] }),
      { color: false },
    );
    expect(output).toContain('Languages\nnone');
    expect(output).toContain('Top repositories\nnone');
  });

  it('explains unavailable recent activity', () => {
    const output = renderReport(
      makeSnapshot(
        {},
        { recentActivity: null, recentActivityError: 'rate limited' },
      ),
      { color: false },
    );
    expect(output).toContain('Recent activity: unavailable - rate limited');
  });

  it('keeps a gap between long names and numbers', () => {
    const longRepo = 'a-very-long-repository-name-here-1234';
    const output = renderReport(
      makeSnapshot({
        languages: [
          { language: 'Jupyter Notebook', repositories: 3, percent: 100 },
          { language: 'Go', repositories: 1, percent: 8 },
        ],
        topRepositories: [
          { name: longRepo, stars: 12345, language: null },
          { name: 'short', stars: 7, language: 'Go' },
        ],
      }),
      { color: false },
    );
    expect(longRepo).toHaveLength(37);
    expect(output).toMatch(/Jupyter Notebook {2,}3 {2}100%/);
    expect(output).toMatch(/Go {2,}1 {2} {2}8%/);
    expect(output).toContain(`${longRepo}  12345  -`);
    expect(output).toMatch(/short {2,}7 {2}Go/);
  });

  it('aligns label and value pairs in columns', () => {
    const lines = renderReport(makeSnapshot(), { color: false }).split('\n');
    const followers = lines.find((line) => line.startsWith('Followers'));
    const repos = lines.find((line) => line.startsWith('Repos'));
    expect(followers?.indexOf('Following')).toBe(repos?.indexOf('Gists'));
    const owned = lines.find((line) => line.startsWith('Owned'));
    const archived = lines.find((line) => line.startsWith('Archived'));
    expect(owned?.indexOf('Stars')).toBe(archived?.indexOf('Forked'));
  });

  it('collapses whitespace and control characters in profile text', () => {
    const base = makeSnapshot();
    const output = renderReport(
      makeSnapshot({
        profile: {
          ...base.profile,
          bio: 'line one\r\nline two',
          company: '\x1b[31mred\x07',
        },
      }),
      { color: false },
    );
    expect(output).toContain('Bio        line one line two\n');
    expect(output).not.toContain('\x1b');
    expect(output).toContain('Company    [31mred\n');
  });

  it('styles output only when color is on', () => {
    expect(renderReport(makeSnapshot(), { color: true })).toContain('\x1b[1m');
    expect(renderReport(makeSnapshot(), { color: false })).not.toContain(
      '\x1b',
    );
  });
});
