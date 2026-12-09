import { formatLaunchDate } from '../src/utils/format.js';

describe('formatLaunchDate', () => {
  it('formats a day-precision date in UTC', () => {
    expect(formatLaunchDate('2014-09-07T05:00:00Z', 'Day').label).toBe('Sep 07 2014');
  });
  it('does not invent a day for month or year precision', () => {
    expect(formatLaunchDate('2026-12-01T00:00:00Z', 'Month').label).toBe('Dec 2026');
    expect(formatLaunchDate('2026-01-01T00:00:00Z', 'Year').label).toBe('2026');
  });
  it('uses UTC so late-evening launches do not shift day', () => {
    expect(formatLaunchDate('2019-04-01T23:59:00Z', 'Minute').label).toBe('Apr 01 2019');
  });
  it('returns TBD for missing or invalid dates', () => {
    expect(formatLaunchDate(null).label).toBe('TBD');
    expect(formatLaunchDate('not a date').label).toBe('TBD');
  });
});

import { formatCount, launchCount } from '../src/utils/format.js';

describe('counts', () => {
  it('formats numbers and pluralises', () => {
    expect(formatCount(1234)).toBe('1,234');
    expect(launchCount(1)).toBe('1 launch');
    expect(launchCount(0)).toBe('0 launches');
    expect(launchCount(754)).toBe('754 launches');
  });
});
