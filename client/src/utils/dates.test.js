import { daysUntil, followUpInfo, formatDate, toInputDate, todayInput } from './dates';

// A fixed "now" so results don't depend on when the tests run.
const NOW = new Date(2026, 2, 10, 15, 30); // 10 Mar 2026, 15:30 local time

describe('date helpers', () => {
  it('formats stored UTC dates without shifting the day', () => {
    expect(formatDate('2026-03-04T00:00:00.000Z')).toMatch(/4/);
    expect(formatDate('2026-03-04T00:00:00.000Z')).toMatch(/2026/);
    expect(formatDate(null)).toBe('');
  });

  it('converts between API dates and <input type="date"> values', () => {
    expect(toInputDate('2026-03-04T00:00:00.000Z')).toBe('2026-03-04');
    expect(toInputDate(null)).toBe('');
    expect(todayInput(NOW)).toBe('2026-03-10');
  });

  it('counts whole days until a date', () => {
    expect(daysUntil('2026-03-10T00:00:00.000Z', NOW)).toBe(0);
    expect(daysUntil('2026-03-13T00:00:00.000Z', NOW)).toBe(3);
    expect(daysUntil('2026-03-08T00:00:00.000Z', NOW)).toBe(-2);
    expect(daysUntil(null, NOW)).toBeNull();
  });

  it.each([
    ['2026-03-08', 'overdue', 'Follow-up overdue by 2 days'],
    ['2026-03-09', 'overdue', 'Follow-up overdue by 1 day'],
    ['2026-03-10', 'today', 'Follow up today'],
    ['2026-03-11', 'soon', 'Follow up tomorrow'],
    ['2026-03-15', 'soon', 'Follow up in 5 days'],
  ])('describes a follow-up on %s as %s', (date, tone, label) => {
    expect(followUpInfo(`${date}T00:00:00.000Z`, NOW)).toEqual({ tone, label });
  });

  it('describes far-away follow-ups with the date and ignores missing ones', () => {
    expect(followUpInfo('2026-04-30T00:00:00.000Z', NOW).tone).toBe('later');
    expect(followUpInfo(null, NOW)).toBeNull();
  });
});
