import type { ContributionDay } from '../snapshot/calendar.js';

const DAY_LABELS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
const EMPTY = '·';
const LEVELS = ['░', '▒', '▓', '█'];
const DAYS_PER_WEEK = 7;
const SUNDAY = 0;

/** Monday-first weekday index: 0 for Monday, 6 for Sunday. */
function weekday(date: string): number {
  const day = new Date(`${date}T00:00:00Z`).getUTCDay();
  return day === SUNDAY ? DAYS_PER_WEEK - 1 : day - 1;
}

/** Shade 1-4 relative to the busiest day, so one busy day sets the scale. */
function cell(count: number, max: number): string {
  if (count === 0) {
    return EMPTY;
  }
  const level = Math.ceil((count / max) * LEVELS.length) - 1;
  return LEVELS[Math.min(level, LEVELS.length - 1)] ?? EMPTY;
}

/** Splits the days into Monday-first weeks; `null` pads the edges. */
function toWeeks(
  days: ContributionDay[],
): Array<Array<ContributionDay | null>> {
  const first = days[0];
  const padded: Array<ContributionDay | null> = [
    ...Array.from<null>({ length: first ? weekday(first.date) : 0 }).fill(null),
    ...days,
  ];
  const weeks: Array<Array<ContributionDay | null>> = [];
  for (let index = 0; index < padded.length; index += DAYS_PER_WEEK) {
    weeks.push(padded.slice(index, index + DAYS_PER_WEEK));
  }
  return weeks;
}

/**
 * Renders the window as a grid like the profile graph: one column per week,
 * one row per weekday. `dim` styles the empty-day dots and the legend.
 */
export function renderCalendar(
  days: ContributionDay[],
  dim: (text: string) => string,
): string[] {
  const max = Math.max(1, ...days.map((day) => day.count));
  const weeks = toWeeks(days);
  const rows = DAY_LABELS.map((label, row) => {
    const cells = weeks.map((week) => {
      const day = week[row];
      if (!day) {
        return ' ';
      }
      const text = cell(day.count, max);
      return text === EMPTY ? dim(text) : text;
    });
    return `${dim(label)} ${cells.join('')}`.trimEnd();
  });
  const legend = `Less ${[EMPTY, ...LEVELS].join(' ')} More`;
  return [...rows, dim(`${' '.repeat(3)}${legend}`)];
}
