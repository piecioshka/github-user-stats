import type { ProfileSnapshot } from '../snapshot/collect.js';
import type { ActivityBreakdown } from '../snapshot/recent-activity.js';
import { renderCalendar } from './calendar.js';

export interface RenderOptions {
  color: boolean;
}

const BOLD = '\x1b[1m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';
const LABEL_WIDTH = 11;

interface Style {
  title: (text: string) => string;
  label: (text: string) => string;
}

function createStyle(color: boolean): Style {
  if (!color) {
    return { title: (text) => text, label: (text) => text };
  }
  return {
    title: (text) => `${BOLD}${text}${RESET}`,
    label: (text) => `${DIM}${text}${RESET}`,
  };
}

function field(style: Style, label: string, value: string): string {
  return `${style.label(label.padEnd(LABEL_WIDTH))}${value}`;
}

type Pair = [string, number | string];

// Whitespace runs and C0/DEL control characters (including ESC) collapse to
// one space so profile text cannot break the layout or inject terminal codes.
const UNSAFE_TEXT = /[\s\p{Cc}]+/gu;

function sanitize(value: string): string {
  return value.replace(UNSAFE_TEXT, ' ').trim();
}

function columnWidth(rows: Pair[][], column: number, index: 0 | 1): number {
  return Math.max(
    ...rows.map((row) => String(row[column]?.[index] ?? '').length),
  );
}

/** Renders rows of label/value pairs with the same column widths per row. */
function pairRows(style: Style, rows: Pair[][]): string[] {
  const columns = Math.max(...rows.map((row) => row.length));
  const labelWidths = Array.from({ length: columns }, (_, column) =>
    columnWidth(rows, column, 0),
  );
  const valueWidths = Array.from({ length: columns }, (_, column) =>
    columnWidth(rows, column, 1),
  );
  return rows.map((row) =>
    row
      .map(
        ([label, value], column) =>
          `${style.label(label.padEnd(labelWidths[column] ?? 0))}  ${String(value).padEnd(valueWidths[column] ?? 0)}`,
      )
      .join('   ')
      .trimEnd(),
  );
}

function renderHeader(snapshot: ProfileSnapshot, style: Style): string[] {
  const { profile } = snapshot;
  const name = profile.name ? ` (${sanitize(profile.name)})` : '';
  const optional: Array<[string, string | null]> = [
    ['Bio', profile.bio],
    ['Company', profile.company],
    ['Location', profile.location],
    ['Blog', profile.blog],
  ];
  const lines = [style.title(`${profile.login}${name}`), profile.htmlUrl, ''];
  for (const [label, value] of optional) {
    if (value) {
      lines.push(field(style, label, sanitize(value)));
    }
  }
  const joined = `${profile.createdAt.slice(0, 10)} (${snapshot.accountAge})`;
  lines.push(field(style, 'Joined', joined));
  return lines;
}

function renderProfileCounts(
  snapshot: ProfileSnapshot,
  style: Style,
): string[] {
  const { profile } = snapshot;
  return pairRows(style, [
    [
      ['Followers', profile.followers],
      ['Following', profile.following],
    ],
    [
      ['Repos', profile.publicRepos],
      ['Gists', profile.publicGists],
    ],
  ]);
}

function renderRepositories(snapshot: ProfileSnapshot, style: Style): string[] {
  const totals = snapshot.repositories;
  return [
    style.title('Repositories'),
    ...pairRows(style, [
      [
        ['Owned', totals.owned],
        ['Stars', totals.stars],
        ['Forks', totals.forks],
      ],
      [
        ['Archived', totals.archived],
        ['Forked', totals.forkedRepositories],
      ],
    ]),
  ];
}

const NAME_GAP = 2;

function maxLength(values: string[]): number {
  return Math.max(0, ...values.map((value) => value.length));
}

function renderLanguages(snapshot: ProfileSnapshot, style: Style): string[] {
  const { languages } = snapshot;
  const nameWidth =
    maxLength(languages.map((item) => item.language)) + NAME_GAP;
  const countWidth = maxLength(
    languages.map((item) => String(item.repositories)),
  );
  const rows = languages.map(
    (item) =>
      `${item.language.padEnd(nameWidth)}${String(item.repositories).padStart(countWidth)}  ${String(item.percent).padStart(3)}%`,
  );
  return [style.title('Languages'), ...(rows.length > 0 ? rows : ['none'])];
}

function renderTopRepositories(
  snapshot: ProfileSnapshot,
  style: Style,
): string[] {
  const { topRepositories } = snapshot;
  const nameWidth =
    maxLength(topRepositories.map((repo) => repo.name)) + NAME_GAP;
  const starWidth = maxLength(
    topRepositories.map((repo) => String(repo.stars)),
  );
  const rows = topRepositories.map(
    (repo) =>
      `${repo.name.padEnd(nameWidth)}${String(repo.stars).padStart(starWidth)}  ${repo.language ?? '-'}`,
  );
  return [
    style.title('Top repositories'),
    ...(rows.length > 0 ? rows : ['none']),
  ];
}

export const SEARCH_NOTE = [
  "Commits are matched by author email and may include others' work.",
  'Set GITHUB_TOKEN to count them like the profile graph does.',
].join('\n');

function days(count: number): string {
  return `${count} ${count === 1 ? 'day' : 'days'}`;
}

function renderStreak(
  breakdown: ActivityBreakdown | null,
  style: Style,
): string[] {
  if (breakdown === null) {
    return [];
  }
  const { current, longest } = breakdown.streak;
  return [
    field(style, 'Streak', `${days(current)} now, ${days(longest)} longest`),
  ];
}

function renderActiveRepositories(
  breakdown: ActivityBreakdown,
  style: Style,
): string[] {
  const { repositories } = breakdown;
  const nameWidth = maxLength(repositories.map((repo) => repo.name)) + NAME_GAP;
  const countWidth = maxLength(
    repositories.map((repo) => String(repo.contributions)),
  );
  const rows = repositories.map(
    (repo) =>
      `${repo.name.padEnd(nameWidth)}${String(repo.contributions).padStart(countWidth)}`,
  );
  return [
    style.title('Active repositories'),
    ...(rows.length > 0 ? rows : ['none']),
  ];
}

/** Sections only the contribution graph can fill; none for the search. */
function renderBreakdown(snapshot: ProfileSnapshot, style: Style): string[][] {
  const breakdown = snapshot.recentActivity?.breakdown;
  if (!breakdown) {
    return [];
  }
  return [
    renderActiveRepositories(breakdown, style),
    [
      style.title('Contribution calendar'),
      ...renderCalendar(breakdown.calendar, style.label),
    ],
  ];
}

function renderActivity(snapshot: ProfileSnapshot, style: Style): string[] {
  const { recentActivity } = snapshot;
  if (recentActivity === null) {
    return [`Recent activity: unavailable - ${snapshot.recentActivityError}`];
  }
  return [
    style.title(`Recent activity (since ${recentActivity.since})`),
    ...pairRows(style, [
      [
        ['Pull requests', recentActivity.pullRequests],
        ['Issues', recentActivity.issues],
        ['Commits', recentActivity.commits],
        ['Reviews', recentActivity.reviews],
      ],
    ]),
    ...renderStreak(recentActivity.breakdown, style),
    ...(recentActivity.source === 'search' ? [style.label(SEARCH_NOTE)] : []),
  ];
}

export function renderReport(
  snapshot: ProfileSnapshot,
  options: RenderOptions,
): string {
  const style = createStyle(options.color);
  const sections = [
    [
      ...renderHeader(snapshot, style),
      '',
      ...renderProfileCounts(snapshot, style),
    ],
    renderRepositories(snapshot, style),
    renderLanguages(snapshot, style),
    renderTopRepositories(snapshot, style),
    renderActivity(snapshot, style),
    ...renderBreakdown(snapshot, style),
  ];
  return `${sections.map((lines) => lines.join('\n')).join('\n\n')}\n`;
}
