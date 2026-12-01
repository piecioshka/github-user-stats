import { describe, expect, it } from 'vitest';

import { renderCalendar } from './calendar.js';

const plain = (text: string): string => text;

describe('renderCalendar', () => {
  it('puts weeks in columns and weekdays in rows, Monday first', () => {
    // 2026-11-28 is a Saturday, 2026-12-01 a Tuesday.
    const lines = renderCalendar(
      [
        { date: '2026-11-28', count: 1 },
        { date: '2026-11-29', count: 0 },
        { date: '2026-11-30', count: 4 },
        { date: '2026-12-01', count: 2 },
      ],
      plain,
    );
    expect(lines).toEqual([
      'Mo  █',
      'Tu  ▒',
      'We',
      'Th',
      'Fr',
      'Sa ░',
      'Su ·',
      '   Less · ░ ▒ ▓ █ More',
    ]);
  });

  it('styles empty days with the given function', () => {
    const [monday] = renderCalendar(
      [{ date: '2026-11-30', count: 0 }],
      (t) => `<${t}>`,
    );
    expect(monday).toBe('<Mo> <·>');
  });
});
