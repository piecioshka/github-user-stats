import { describe, expect, it } from 'vitest';

import {
  buildCalendar,
  computeStreak,
  type ContributionDay,
} from './calendar.js';

function series(counts: number[]): ContributionDay[] {
  return counts.map((count, index) => ({
    date: `2026-11-${String(index + 1).padStart(2, '0')}`,
    count,
  }));
}

describe('buildCalendar', () => {
  it('lists every day of the window, zero-filled', () => {
    expect(
      buildCalendar('2026-11-29', '2026-12-01', new Map([['2026-11-30', 2]])),
    ).toEqual([
      { date: '2026-11-29', count: 0 },
      { date: '2026-11-30', count: 2 },
      { date: '2026-12-01', count: 0 },
    ]);
  });
});

describe('computeStreak', () => {
  it('counts the run ending today and the longest run', () => {
    expect(computeStreak(series([1, 1, 1, 0, 2, 3]))).toEqual({
      current: 2,
      longest: 3,
    });
  });

  it('does not break the current streak on a quiet today', () => {
    expect(computeStreak(series([0, 1, 1, 0]))).toEqual({
      current: 2,
      longest: 2,
    });
  });

  it('reports zero when yesterday was quiet too', () => {
    expect(computeStreak(series([1, 0, 0]))).toEqual({
      current: 0,
      longest: 1,
    });
  });

  it('handles an empty window', () => {
    expect(computeStreak([])).toEqual({ current: 0, longest: 0 });
  });
});
