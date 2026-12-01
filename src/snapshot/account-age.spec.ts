import { describe, expect, it } from 'vitest';
import { describeAccountAge } from './account-age.js';

const now = new Date('2026-12-01');

describe('describeAccountAge', () => {
  it('reports full years', () => {
    expect(describeAccountAge('2011-03-14T10:00:00Z', now)).toBe('15 years');
  });

  it('uses the singular for one year', () => {
    expect(describeAccountAge('2025-12-01T00:00:00Z', now)).toBe('1 year');
  });

  it('reports full months under a year', () => {
    expect(describeAccountAge('2026-08-15T00:00:00Z', now)).toBe('3 months');
  });

  it('uses the singular for one month', () => {
    expect(describeAccountAge('2026-11-01T00:00:00Z', now)).toBe('1 month');
  });

  it('reports less than a month', () => {
    expect(describeAccountAge('2026-11-20T00:00:00Z', now)).toBe(
      'less than a month',
    );
  });
});
