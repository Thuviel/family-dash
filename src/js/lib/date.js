export const LOCALE = 'nl-BE';

const pad2 = (n) => String(n).padStart(2, '0');

export const toDateKey = (date) => {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
};

export const parseDateKey = (key) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(key || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day, 12, 0, 0, 0);
  if (date.getFullYear() !== year || date.getMonth() !== month || date.getDate() !== day) {
    return null;
  }
  return date;
};

export const addDays = (date, days) => {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12, 0, 0, 0);
  return copy;
};

// Return the Monday starting the ISO week containing date.
export const startOfWeek = (date) => {
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  return addDays(date, diff);
};

export const getWeekDates = (date) => {
  const monday = startOfWeek(date);
  const days = [];
  for (let i = 0; i < 7; i += 1) {
    days.push(addDays(monday, i));
  }
  return days;
};

export const getNextDays = (date, count) => {
  const days = [];
  for (let i = 0; i < count; i += 1) {
    days.push(addDays(date, i));
  }
  return days;
};

export const diffDays = (fromDate, toDate) => {
  const utcFrom = Date.UTC(fromDate.getFullYear(), fromDate.getMonth(), fromDate.getDate());
  const utcTo = Date.UTC(toDate.getFullYear(), toDate.getMonth(), toDate.getDate());
  return Math.round((utcTo - utcFrom) / 86_400_000);
};

export const isLeapYear = (year) => {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
};

// Compute the next occurrence of a birthday (ISO date) and the age reached.
// For February 29 in non-leap years, celebrate on February 28.
export const getNextBirthday = (birthDateKey, today = new Date()) => {
  const parsed = parseDateKey(birthDateKey);
  if (!parsed) return null;

  const birthYear = parsed.getFullYear();
  const month = parsed.getMonth();
  const day = parsed.getDate();

  const makeOccurrence = (year) => {
    const adjustedDay = month === 1 && day === 29 && !isLeapYear(year) ? 28 : day;
    return new Date(year, month, adjustedDay, 12, 0, 0, 0);
  };

  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0, 0);
  let targetYear = todayMid.getFullYear();
  let nextDate = makeOccurrence(targetYear);
  if (diffDays(todayMid, nextDate) < 0) {
    targetYear += 1;
    nextDate = makeOccurrence(targetYear);
  }

  return {
    nextDate,
    dateKey: toDateKey(nextDate),
    daysUntil: diffDays(todayMid, nextDate),
    turningAge: birthYear > 1900 ? targetYear - birthYear : null,
  };
};

export const getCountdown = (targetDateKey, today = new Date()) => {
  const parsed = parseDateKey(targetDateKey);
  if (!parsed) return null;
  const todayMid = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 12, 0, 0, 0);
  return {
    nextDate: parsed,
    dateKey: toDateKey(parsed),
    daysUntil: diffDays(todayMid, parsed),
  };
};

const clockFormatter = new Intl.DateTimeFormat(LOCALE, {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const fullDateFormatter = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const shortDayFormatter = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

const weekdayShortFormatter = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
});

const dayMonthFormatter = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
});

const relativeFormatter = new Intl.RelativeTimeFormat(LOCALE, {
  numeric: 'auto',
});

export const formatClock = (date) => clockFormatter.format(date);
export const formatFullDate = (date) => fullDateFormatter.format(date);
export const formatShortDay = (date) => shortDayFormatter.format(date);
export const formatWeekdayShort = (date) => weekdayShortFormatter.format(date).replace(/\.$/, '');
export const formatDayMonth = (date) => dayMonthFormatter.format(date);
export const formatTime = (isoString) => {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return clockFormatter.format(date);
};

export const formatRelativeDays = (days) => {
  return relativeFormatter.format(days, 'day');
};

export const formatRelativeDayLabel = (dateKey, today = new Date()) => {
  const date = parseDateKey(dateKey);
  if (!date) return dateKey;
  const delta = diffDays(today, date);
  if (delta === 0) return 'Vandaag';
  if (delta === 1) return 'Morgen';
  return formatShortDay(date);
};

// Expand events (including multi-day all-day events) into a map keyed by YYYY-MM-DD.
export const groupEventsByDay = (events, dayKeys) => {
  const groups = new Map();
  for (const key of dayKeys) {
    groups.set(key, []);
  }
  const keySet = new Set(dayKeys);

  for (const event of events) {
    if (event.allDay) {
      const start = parseDateKey(event.start);
      const endExclusive = parseDateKey(event.end);
      if (!start) continue;
      const span = endExclusive ? Math.max(1, diffDays(start, endExclusive)) : 1;
      for (let i = 0; i < span; i += 1) {
        const key = toDateKey(addDays(start, i));
        if (keySet.has(key)) {
          groups.get(key).push(event);
        }
      }
    } else {
      const startDate = new Date(event.start);
      if (Number.isNaN(startDate.getTime())) continue;
      const key = toDateKey(startDate);
      if (keySet.has(key)) {
        groups.get(key).push(event);
      }
    }
  }

  for (const list of groups.values()) {
    list.sort((a, b) => {
      if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
      return a.start.localeCompare(b.start);
    });
  }

  return groups;
};
