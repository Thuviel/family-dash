import { addDays, diffDays, parseDateKey, startOfWeek, toDateKey } from './date.js';

const WEEKDAY_CODES = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

// Ordered Monday to Sunday for European week pickers and repeat labels.
export const WEEKDAY_OPTIONS = [
  { code: 'MO', short: 'Ma', full: 'Maandag' },
  { code: 'TU', short: 'Di', full: 'Dinsdag' },
  { code: 'WE', short: 'Wo', full: 'Woensdag' },
  { code: 'TH', short: 'Do', full: 'Donderdag' },
  { code: 'FR', short: 'Vr', full: 'Vrijdag' },
  { code: 'SA', short: 'Za', full: 'Zaterdag' },
  { code: 'SU', short: 'Zo', full: 'Zondag' },
];

// Build a normalized Monday-to-Sunday weekly repeat rule from selected weekday codes.
export const buildWeeklyRepeatRule = (codes) => {
  const selected = new Set();
  for (const raw of codes || []) {
    const code = String(raw || '').trim().toUpperCase();
    if (WEEKDAY_OPTIONS.some((item) => item.code === code)) {
      selected.add(code);
    }
  }
  if (selected.size === 0) return '';
  if (selected.size === WEEKDAY_OPTIONS.length) return 'daily';
  const ordered = WEEKDAY_OPTIONS.filter((item) => selected.has(item.code)).map((item) => item.code);
  return `weekly:${ordered.join(',')}`;
};

const parseWeeklyCodes = (rule) => {
  const parts = rule.slice('weekly:'.length).split(',');
  const set = new Set();
  for (const part of parts) {
    const code = part.trim().toUpperCase();
    const index = WEEKDAY_CODES.indexOf(code);
    if (index !== -1) set.add(index);
  }
  return set;
};

const getLatestMonthlyDue = (today, targetDay) => {
  const clamp = (year, month) => {
    const lastDay = new Date(year, month + 1, 0).getDate();
    return Math.min(Math.max(1, targetDay), lastDay);
  };
  const thisMonth = new Date(
    today.getFullYear(),
    today.getMonth(),
    clamp(today.getFullYear(), today.getMonth()),
    12,
    0,
    0,
    0,
  );
  if (diffDays(today, thisMonth) <= 0) {
    return thisMonth;
  }
  const prevYear = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();
  const prevMonth = today.getMonth() === 0 ? 11 : today.getMonth() - 1;
  return new Date(prevYear, prevMonth, clamp(prevYear, prevMonth), 12, 0, 0, 0);
};

// Return the most recent due date key on or before today for a repeating chore.
export const getCurrentPeriodStart = (chore, today = new Date()) => {
  const rule = String(chore.repeat || 'none').trim().toLowerCase();
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0, 0);

  if (rule === 'none' || rule === '') {
    return null;
  }

  if (rule === 'daily') {
    return toDateKey(todayMid);
  }

  if (rule === 'weekly') {
    return toDateKey(startOfWeek(todayMid));
  }

  if (rule.startsWith('weekly:')) {
    const days = parseWeeklyCodes(rule);
    if (days.size === 0) return toDateKey(startOfWeek(todayMid));
    for (let back = 0; back < 7; back += 1) {
      const candidate = addDays(todayMid, -back);
      if (days.has(candidate.getDay())) {
        return toDateKey(candidate);
      }
    }
    return toDateKey(startOfWeek(todayMid));
  }

  if (rule === 'monthly') {
    return toDateKey(getLatestMonthlyDue(todayMid, 1));
  }

  if (rule.startsWith('monthly:')) {
    const targetDay = Number(rule.slice('monthly:'.length));
    return toDateKey(getLatestMonthlyDue(todayMid, Number.isFinite(targetDay) ? targetDay : 1));
  }

  return null;
};

// Determine whether a chore is completed for its current period.
export const isChoreDone = (chore, today = new Date()) => {
  const lastDone = parseDateKey(chore.lastDone);
  if (!lastDone) return false;

  const periodStartKey = getCurrentPeriodStart(chore, today);
  if (!periodStartKey) {
    // Non-repeating chores stay done once lastDone is recorded.
    return true;
  }
  const periodStart = parseDateKey(periodStartKey);
  if (!periodStart) return false;
  return diffDays(periodStart, lastDone) >= 0;
};

// Determine whether a chore was completed within the current Monday-to-Sunday week.
export const isChoreDoneThisWeek = (chore, today = new Date()) => {
  const lastDone = parseDateKey(chore.lastDone);
  if (!lastDone) return false;
  const monday = startOfWeek(today);
  return diffDays(monday, lastDone) >= 0 && diffDays(today, lastDone) <= 0;
};

export const formatRepeatLabel = (repeat) => {
  const rule = String(repeat || 'none').trim().toLowerCase();
  if (rule === 'none' || rule === '') return 'Eenmalig';
  if (rule === 'daily') return 'Dagelijks';
  if (rule === 'weekly') return 'Wekelijks';
  if (rule.startsWith('weekly:')) {
    const map = { MO: 'ma', TU: 'di', WE: 'wo', TH: 'do', FR: 'vr', SA: 'za', SU: 'zo' };
    const labels = rule
      .slice('weekly:'.length)
      .split(',')
      .map((code) => map[code.trim().toUpperCase()])
      .filter(Boolean);
    return labels.length ? `Elke ${labels.join(', ')}` : 'Wekelijks';
  }
  if (rule === 'monthly') return 'Maandelijks';
  if (rule.startsWith('monthly:')) {
    const day = Number(rule.slice('monthly:'.length));
    return Number.isFinite(day) && day > 0 ? `Elke ${day}e` : 'Maandelijks';
  }
  return 'Eenmalig';
};
