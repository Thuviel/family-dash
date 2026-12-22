import { apiFetch } from './http.js';

const CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3';

export const listCalendars = async (clientId) => {
  const data = await apiFetch(clientId, `${CALENDAR_BASE}/users/me/calendarList`);
  const items = Array.isArray(data?.items) ? data.items : [];
  return items.map((cal) => ({
    id: String(cal.id || ''),
    summary: String(cal.summaryOverride || cal.summary || ''),
    color: String(cal.backgroundColor || '#3d6889'),
    primary: Boolean(cal.primary),
  }));
};

const normalizeEvent = (item, calendarId) => {
  const allDay = Boolean(item.start?.date && !item.start?.dateTime);
  const start = allDay ? item.start.date : item.start?.dateTime || '';
  const end = allDay ? item.end?.date || start : item.end?.dateTime || start;
  return {
    id: String(item.id || ''),
    calendarId,
    summary: String(item.summary || '(Geen titel)'),
    start,
    end,
    allDay,
    location: String(item.location || ''),
  };
};

export const listEvents = async (clientId, calendarIds, timeMin, timeMax) => {
  if (!calendarIds.length) return [];

  const requests = calendarIds.map(async (calendarId) => {
    const params = new URLSearchParams({
      singleEvents: 'true',
      orderBy: 'startTime',
      timeMin,
      timeMax,
      maxResults: '250',
    });
    const encodedId = encodeURIComponent(calendarId);
    const data = await apiFetch(
      clientId,
      `${CALENDAR_BASE}/calendars/${encodedId}/events?${params.toString()}`,
    );
    const items = Array.isArray(data?.items) ? data.items : [];
    const normalized = [];
    for (const item of items) {
      if (item.status === 'cancelled') continue;
      normalized.push(normalizeEvent(item, calendarId));
    }
    return normalized;
  });

  const groups = await Promise.all(requests);
  const merged = [];
  for (const group of groups) {
    for (const event of group) {
      merged.push(event);
    }
  }

  merged.sort((a, b) => a.start.localeCompare(b.start));
  return merged;
};

export const createEvent = async (clientId, calendarId, { summary, start, end, allDay }) => {
  const encodedId = encodeURIComponent(calendarId);
  const payload = allDay
    ? { summary, start: { date: start }, end: { date: end } }
    : { summary, start: { dateTime: start }, end: { dateTime: end } };

  const created = await apiFetch(clientId, `${CALENDAR_BASE}/calendars/${encodedId}/events`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return normalizeEvent(created, calendarId);
};
