import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseDateKey } from '../../src/js/lib/date.js';
import {
  WEEKDAY_OPTIONS,
  buildWeeklyRepeatRule,
  formatRepeatLabel,
  isChoreDone,
  isChoreDoneThisWeek,
} from '../../src/js/lib/recurrence.js';

describe('recurrence', () => {
  it('treats non-repeating chores as done once lastDone is set', () => {
    const today = parseDateKey('2026-12-22');
    assert.equal(isChoreDone({ repeat: 'none', lastDone: '' }, today), false);
    assert.equal(isChoreDone({ repeat: 'none', lastDone: '2026-11-01' }, today), true);
  });

  it('resets daily chores each day', () => {
    const today = parseDateKey('2026-12-22');
    assert.equal(isChoreDone({ repeat: 'daily', lastDone: '2026-12-22' }, today), true);
    assert.equal(isChoreDone({ repeat: 'daily', lastDone: '2026-12-21' }, today), false);
  });

  it('resets weekly:MO,TH chores on Thursday after being done on Monday', () => {
    const mon = parseDateKey('2026-12-21');
    const wed = parseDateKey('2026-12-23');
    const thu = parseDateKey('2026-12-24');
    const chore = { repeat: 'weekly:MO,TH', lastDone: '2026-12-21' };
    assert.equal(isChoreDone(chore, mon), true);
    assert.equal(isChoreDone(chore, wed), true);
    assert.equal(isChoreDone(chore, thu), false);
  });

  it('builds normalized weekly repeat rules in Monday-to-Sunday order', () => {
    assert.equal(WEEKDAY_OPTIONS.length, 7);
    assert.equal(buildWeeklyRepeatRule([]), '');
    assert.equal(buildWeeklyRepeatRule(['invalid']), '');
    assert.equal(buildWeeklyRepeatRule(['SU', 'MO', 'TU', 'WE', 'TH']), 'weekly:MO,TU,WE,TH,SU');
    assert.equal(buildWeeklyRepeatRule(['su', 'mo', 'MO']), 'weekly:MO,SU');
    assert.equal(
      buildWeeklyRepeatRule(['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']),
      'daily',
    );
  });

  it('resets weekly:MO,TU,WE,TH,SU chores on Sunday but stays done on Friday and Saturday', () => {
    const thu = parseDateKey('2026-12-24');
    const fri = parseDateKey('2026-12-25');
    const sat = parseDateKey('2026-12-26');
    const sun = parseDateKey('2026-12-27');
    const chore = { repeat: 'weekly:MO,TU,WE,TH,SU', lastDone: '2026-12-24' };
    assert.equal(isChoreDone(chore, thu), true);
    assert.equal(isChoreDone(chore, fri), true);
    assert.equal(isChoreDone(chore, sat), true);
    assert.equal(isChoreDone(chore, sun), false);
  });

  it('handles monthly:15 chores across month boundaries', () => {
    const chore = { repeat: 'monthly:15', lastDone: '2026-11-16' };
    assert.equal(isChoreDone(chore, parseDateKey('2026-12-14')), true);
    assert.equal(isChoreDone(chore, parseDateKey('2026-12-15')), false);
  });

  it('tracks completions within the current Monday-to-Sunday week', () => {
    const tue = parseDateKey('2026-12-22');
    assert.equal(isChoreDoneThisWeek({ lastDone: '2026-12-21' }, tue), true);
    assert.equal(isChoreDoneThisWeek({ lastDone: '2026-12-20' }, tue), false);
  });

  it('formats nl-BE labels for repeat rules', () => {
    assert.equal(formatRepeatLabel('daily'), 'Dagelijks');
    assert.equal(formatRepeatLabel('weekly:MO,TH'), 'Elke ma, do');
    assert.equal(formatRepeatLabel('weekly:MO,TU,WE,TH,SU'), 'Elke ma, di, wo, do, zo');
    assert.equal(formatRepeatLabel('monthly:15'), 'Elke 15e');
  });
});
