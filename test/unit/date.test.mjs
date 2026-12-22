import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  diffDays,
  getNextBirthday,
  getWeekDates,
  groupEventsByDay,
  parseDateKey,
  startOfWeek,
  toDateKey,
} from '../../src/js/lib/date.js';

describe('date helpers', () => {
  it('starts weeks on Monday across a year boundary', () => {
    // Thursday 2026-12-31 belongs to the week starting Monday 2026-12-28.
    const thu = parseDateKey('2026-12-31');
    const week = getWeekDates(thu).map(toDateKey);
    assert.deepEqual(week, [
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);
  });

  it('starts weeks on Monday when given a Sunday', () => {
    const sun = parseDateKey('2026-12-27');
    assert.equal(toDateKey(startOfWeek(sun)), '2026-12-21');
  });

  it('computes calendar day differences cleanly across DST', () => {
    // Europe/Brussels spring-forward occurs on 2026-03-29.
    assert.equal(diffDays(parseDateKey('2026-03-28'), parseDateKey('2026-03-30')), 2);
    // Europe/Brussels fall-back occurs on 2026-10-25.
    assert.equal(diffDays(parseDateKey('2026-10-24'), parseDateKey('2026-10-26')), 2);
  });

  it('handles February 29 birthdays in leap and non-leap years', () => {
    const inNonLeap = getNextBirthday('2020-02-29', parseDateKey('2026-01-15'));
    assert.equal(inNonLeap.dateKey, '2026-02-28');
    assert.equal(inNonLeap.turningAge, 6);

    const afterInNonLeap = getNextBirthday('2020-02-29', parseDateKey('2027-03-01'));
    assert.equal(afterInNonLeap.dateKey, '2028-02-29');
    assert.equal(afterInNonLeap.turningAge, 8);
  });

  it('wraps passed birthdays into the next year', () => {
    const info = getNextBirthday('2017-01-02', parseDateKey('2026-12-22'));
    assert.equal(info.dateKey, '2027-01-02');
    assert.equal(info.daysUntil, 11);
    assert.equal(info.turningAge, 10);
  });

  it('expands multi-day all-day events with exclusive end dates', () => {
    const events = [
      { id: 'e1', allDay: true, start: '2026-12-24', end: '2026-12-26', summary: 'Kerst' },
    ];
    const grouped = groupEventsByDay(events, ['2026-12-24', '2026-12-25', '2026-12-26']);
    assert.equal(grouped.get('2026-12-24').length, 1);
    assert.equal(grouped.get('2026-12-25').length, 1);
    assert.equal(grouped.get('2026-12-26').length, 0);
  });
});
