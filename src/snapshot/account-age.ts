function pluralize(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

/** Full calendar months (UTC) between two dates. */
function fullMonthsBetween(from: Date, to: Date): number {
  const months =
    (to.getUTCFullYear() - from.getUTCFullYear()) * 12 +
    (to.getUTCMonth() - from.getUTCMonth());
  const dayReached =
    to.getUTCDate() > from.getUTCDate() ||
    (to.getUTCDate() === from.getUTCDate() &&
      to.getTime() % 86_400_000 >= from.getTime() % 86_400_000);
  return dayReached ? months : months - 1;
}

export function describeAccountAge(createdAt: string, now: Date): string {
  const months = Math.max(0, fullMonthsBetween(new Date(createdAt), now));
  if (months >= 12) {
    return pluralize(Math.floor(months / 12), 'year');
  }
  if (months >= 1) {
    return pluralize(months, 'month');
  }
  return 'less than a month';
}
