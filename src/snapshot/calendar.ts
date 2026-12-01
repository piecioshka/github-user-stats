export interface ContributionDay {
  /** UTC day, `YYYY-MM-DD` */
  date: string;
  count: number;
}

export interface Streak {
  /** Days in a row with a contribution, ending today or yesterday. */
  current: number;
  /** The longest run of such days inside the window. */
  longest: number;
}

const MS_PER_DAY = 86_400_000;

/** Every UTC day from `since` to `until` inclusive, zero-filled. */
export function buildCalendar(
  since: string,
  until: string,
  daily: ReadonlyMap<string, number>,
): ContributionDay[] {
  const days: ContributionDay[] = [];
  const end = Date.parse(`${until}T00:00:00Z`);
  for (let time = Date.parse(`${since}T00:00:00Z`); time <= end;) {
    const date = new Date(time).toISOString().slice(0, 10);
    days.push({ date, count: daily.get(date) ?? 0 });
    time += MS_PER_DAY;
  }
  return days;
}

function longestRun(days: ContributionDay[]): number {
  let longest = 0;
  let run = 0;
  for (const day of days) {
    run = day.count > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  return longest;
}

/**
 * The last day is today, which is not over yet, so a quiet today does not
 * break the current streak; it then counts back from yesterday.
 */
export function computeStreak(days: ContributionDay[]): Streak {
  const last = days.at(-1);
  const counted = last && last.count === 0 ? days.slice(0, -1) : days;
  let current = 0;
  for (let index = counted.length - 1; index >= 0; index -= 1) {
    if ((counted[index]?.count ?? 0) === 0) {
      break;
    }
    current += 1;
  }
  return { current, longest: longestRun(days) };
}
