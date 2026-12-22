import { listCalendars, listEvents, createEvent } from './calendar.js';
import {
  appendRow,
  deleteRow,
  findOrCreateSpreadsheet,
  getSpreadsheetUrl,
  readAll,
  updateRow,
} from './sheets.js';
import { addDays } from '../lib/date.js';

export const createGoogleBackend = ({ clientId, sheetName }) => {
  let spreadsheetId = '';

  const ensureSpreadsheet = async () => {
    if (!spreadsheetId) {
      spreadsheetId = await findOrCreateSpreadsheet(clientId, sheetName);
    }
    return spreadsheetId;
  };

  return {
    mode: 'google',

    async load(enabledCalendarIds = null) {
      const [id, calendars] = await Promise.all([
        ensureSpreadsheet(),
        listCalendars(clientId),
      ]);

      const now = new Date();
      const timeMin = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0).toISOString();
      const timeMax = addDays(now, 14).toISOString();

      const activeIds =
        enabledCalendarIds && enabledCalendarIds.length > 0
          ? calendars.filter((c) => enabledCalendarIds.includes(c.id)).map((c) => c.id)
          : calendars.map((c) => c.id);

      const [tabs, events] = await Promise.all([
        readAll(clientId, id),
        listEvents(clientId, activeIds, timeMin, timeMax),
      ]);

      return {
        spreadsheetId: id,
        spreadsheetUrl: getSpreadsheetUrl(id),
        calendars,
        events,
        members: tabs.Members || [],
        chores: tabs.Chores || [],
        shopping: tabs.Shopping || [],
        meals: tabs.Meals || [],
        notes: tabs.Notes || [],
        dates: tabs.Dates || [],
      };
    },

    async addRow(tab, obj) {
      const id = await ensureSpreadsheet();
      await appendRow(clientId, id, tab, obj);
      return obj;
    },

    async updateRow(tab, rowId, patch) {
      const id = await ensureSpreadsheet();
      return updateRow(clientId, id, tab, rowId, patch);
    },

    async deleteRow(tab, rowId) {
      const id = await ensureSpreadsheet();
      await deleteRow(clientId, id, tab, rowId);
    },

    async addEvent(calendarId, payload) {
      return createEvent(clientId, calendarId, payload);
    },
  };
};
