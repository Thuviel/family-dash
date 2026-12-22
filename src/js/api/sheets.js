import { apiFetch } from './http.js';
import { TABS, objectToRow, parseTabValues } from '../data/schema.js';

const DRIVE_BASE = 'https://www.googleapis.com/drive/v3';
const SHEETS_BASE = 'https://sheets.googleapis.com/v4';
const SHEET_ID_KEY = 'family-dash:spreadsheetId';
const SHEET_ID_RE = /^[a-zA-Z0-9_-]{10,120}$/;

const sheetIdsByTab = new Map();

const assertTab = (tab) => {
  if (!Object.hasOwn(TABS, tab)) {
    throw new Error(`Unknown sheet tab: ${tab}`);
  }
};

export const getSpreadsheetUrl = (spreadsheetId) => {
  if (!SHEET_ID_RE.test(spreadsheetId || '')) return '';
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
};

const escapeDriveQuery = (value) => value.replaceAll('\\', '\\\\').replaceAll("'", "\\'");

const loadSheetMetadata = async (clientId, spreadsheetId) => {
  const meta = await apiFetch(
    clientId,
    `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=sheets.properties(sheetId,title)`,
  );
  sheetIdsByTab.clear();
  for (const sheet of meta?.sheets || []) {
    const title = sheet.properties?.title;
    const sheetId = sheet.properties?.sheetId;
    if (title && typeof sheetId === 'number') {
      sheetIdsByTab.set(title, sheetId);
    }
  }
};

const createSpreadsheet = async (clientId, sheetName) => {
  const sheets = Object.entries(TABS).map(([title, columns], index) => ({
    properties: {
      sheetId: index + 1,
      title,
      gridProperties: {
        frozenRowCount: 1,
        columnCount: columns.length,
      },
    },
    data: [
      {
        startRow: 0,
        startColumn: 0,
        rowData: [
          {
            values: columns.map((col) => ({
              userEnteredValue: { stringValue: col },
              userEnteredFormat: { textFormat: { bold: true } },
            })),
          },
        ],
      },
    ],
  }));

  const created = await apiFetch(clientId, `${SHEETS_BASE}/spreadsheets`, {
    method: 'POST',
    body: JSON.stringify({
      // Google Sheets API rejects nl_BE; use nl_NL as the supported Dutch locale.
      properties: { title: sheetName, locale: 'nl_NL' },
      sheets,
    }),
  });

  const spreadsheetId = String(created.spreadsheetId || '');
  localStorage.setItem(SHEET_ID_KEY, spreadsheetId);
  await loadSheetMetadata(clientId, spreadsheetId);
  return spreadsheetId;
};

export const findOrCreateSpreadsheet = async (clientId, sheetName) => {
  const cached = localStorage.getItem(SHEET_ID_KEY) || '';
  if (SHEET_ID_RE.test(cached)) {
    try {
      await loadSheetMetadata(clientId, cached);
      return cached;
    } catch {
      localStorage.removeItem(SHEET_ID_KEY);
    }
  }

  const query = `name='${escapeDriveQuery(sheetName)}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
  const params = new URLSearchParams({
    q: query,
    fields: 'files(id,name)',
    pageSize: '1',
    spaces: 'drive',
  });
  const list = await apiFetch(clientId, `${DRIVE_BASE}/files?${params.toString()}`);
  const existingId = list?.files?.[0]?.id;

  if (existingId && SHEET_ID_RE.test(existingId)) {
    localStorage.setItem(SHEET_ID_KEY, existingId);
    await loadSheetMetadata(clientId, existingId);
    return existingId;
  }

  return createSpreadsheet(clientId, sheetName);
};

export const readAll = async (clientId, spreadsheetId) => {
  const params = new URLSearchParams({ valueRenderOption: 'FORMATTED_VALUE' });
  const tabNames = Object.keys(TABS);
  for (const tab of tabNames) {
    params.append('ranges', `${tab}!A:Z`);
  }
  const data = await apiFetch(
    clientId,
    `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchGet?${params.toString()}`,
  );

  const result = {};
  const ranges = Array.isArray(data?.valueRanges) ? data.valueRanges : [];
  for (let i = 0; i < tabNames.length; i += 1) {
    const tab = tabNames[i];
    result[tab] = parseTabValues(tab, ranges[i]?.values || []);
  }
  return result;
};

export const appendRow = async (clientId, spreadsheetId, tab, obj) => {
  assertTab(tab);
  const row = objectToRow(tab, obj);
  const params = new URLSearchParams({
    valueInputOption: 'RAW',
    insertDataOption: 'INSERT_ROWS',
  });
  await apiFetch(
    clientId,
    `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${tab}!A1`)}:append?${params.toString()}`,
    {
      method: 'POST',
      body: JSON.stringify({ values: [row] }),
    },
  );
};

const findRowIndexById = async (clientId, spreadsheetId, tab, id) => {
  const data = await apiFetch(
    clientId,
    `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${tab}!A:Z`)}?valueRenderOption=FORMATTED_VALUE`,
  );
  const values = Array.isArray(data?.values) ? data.values : [];
  for (let i = 1; i < values.length; i += 1) {
    if (String(values[i]?.[0] ?? '').trim() === id) {
      return { rowNumber: i + 1, rawRow: values[i] };
    }
  }
  return null;
};

export const updateRow = async (clientId, spreadsheetId, tab, id, patch) => {
  assertTab(tab);
  const found = await findRowIndexById(clientId, spreadsheetId, tab, id);
  if (!found) {
    throw new Error(`Row ${id} not found in ${tab}.`);
  }
  const existing = parseTabValues(tab, [TABS[tab], found.rawRow])[0] || { id };
  const updated = { ...existing, ...patch, id };
  const row = objectToRow(tab, updated);
  const endCol = String.fromCharCode(64 + TABS[tab].length);
  const range = `${tab}!A${found.rowNumber}:${endCol}${found.rowNumber}`;

  await apiFetch(
    clientId,
    `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
    {
      method: 'PUT',
      body: JSON.stringify({ values: [row] }),
    },
  );
  return updated;
};

export const deleteRow = async (clientId, spreadsheetId, tab, id) => {
  assertTab(tab);
  if (!sheetIdsByTab.has(tab)) {
    await loadSheetMetadata(clientId, spreadsheetId);
  }
  const sheetId = sheetIdsByTab.get(tab);
  if (typeof sheetId !== 'number') {
    throw new Error(`Sheet ID missing for tab ${tab}.`);
  }
  const found = await findRowIndexById(clientId, spreadsheetId, tab, id);
  if (!found) return;

  await apiFetch(
    clientId,
    `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: found.rowNumber - 1,
                endIndex: found.rowNumber,
              },
            },
          },
        ],
      }),
    },
  );
};
