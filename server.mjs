import crypto from 'node:crypto';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { TABS, objectToRow, parseTabValues } from './src/js/data/schema.js';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const DRIVE_BASE = 'https://www.googleapis.com/drive/v3';
const SHEETS_BASE = 'https://sheets.googleapis.com/v4';
const CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3';
const SHEET_ID_RE = /^[a-zA-Z0-9_-]{10,120}$/;
const HASHED_ASSET_RE = /-[A-Za-z0-9_-]{8,}\.(?:js|css|svg|png|webp|webmanifest)$/;

const REFRESH_BUFFER_MS = 5 * 60 * 1000;
const MAX_RETRIES = 3;
const MAX_BODY_BYTES = 64 * 1024;
const SESSION_COOKIE_NAME = 'fd_session';
const SESSION_MAX_AGE_SECONDS = 365 * 24 * 60 * 60;
const UNLOCK_WINDOW_MS = 15 * 60 * 1000;
const UNLOCK_MAX_FAILURES = 10;

const MIME_TYPES = new Map([
  ['.html', 'text/html; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'],
  ['.mjs', 'text/javascript; charset=utf-8'],
  ['.css', 'text/css; charset=utf-8'],
  ['.svg', 'image/svg+xml'],
  ['.png', 'image/png'],
  ['.webp', 'image/webp'],
  ['.webmanifest', 'application/manifest+json; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
  ['.ico', 'image/x-icon'],
]);

const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/client",
  "connect-src 'self' https://*.googleapis.com",
  "frame-src https://accounts.google.com",
  "style-src 'self' https://accounts.google.com/gsi/style",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
].join('; ');

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const sha256 = (value) => crypto.createHash('sha256').update(String(value)).digest();

const constantTimeEqual = (a, b) => {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
};

const escapeDriveQuery = (value) => value.replaceAll('\\', '\\\\').replaceAll("'", "\\'");

const getSpreadsheetUrl = (spreadsheetId) => {
  if (!SHEET_ID_RE.test(spreadsheetId || '')) return '';
  return `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;
};

const parseCookies = (cookieHeader = '') => {
  const cookies = new Map();
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies.set(key, val);
  }
  return cookies;
};

const isSecureRequest = (req) => {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return proto === 'https' || Boolean(req.socket?.encrypted);
};

const getClientIp = (req) => {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || req.socket?.remoteAddress || 'unknown';
};

const isSameOrigin = (req) => {
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers.host;
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
};

const readJsonBody = async (req) => {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > MAX_BODY_BYTES) {
      const err = new Error('Request body too large.');
      err.status = 413;
      throw err;
    }
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    const err = new Error('Invalid JSON body.');
    err.status = 400;
    throw err;
  }
};

const sendJson = (res, status, payload, extraHeaders = {}) => {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.byteLength,
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  res.end(body);
};

const sendText = (res, status, message) => {
  const body = Buffer.from(message, 'utf8');
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.byteLength,
  });
  res.end(body);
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

export const createServerHandler = ({
  distDir = path.resolve('dist'),
  clientId = process.env.GOOGLE_CLIENT_ID || '',
  clientSecret = process.env.GOOGLE_CLIENT_SECRET || '',
  refreshToken = process.env.GOOGLE_REFRESH_TOKEN || '',
  sheetName = process.env.SHEET_NAME || 'Family Dash data',
  spreadsheetId: configuredSpreadsheetId = process.env.SPREADSHEET_ID || '',
  passcode = process.env.FAMILY_PASSCODE || '',
  cookieSecret = process.env.COOKIE_SECRET || '',
  pollMinutes = Number(process.env.POLL_MINUTES || 5),
  buildVersion: configuredBuildVersion = process.env.K_REVISION || '',
  fetchImpl = globalThis.fetch,
} = {}) => {
  const rootDir = path.resolve(distDir);
  const signingKey = cookieSecret
    ? sha256(cookieSecret)
    : sha256(`${clientSecret}:${passcode}:family-dash-session`);

  let accessToken = '';
  let tokenExpiresAt = 0;
  let refreshPromise = null;
  let cachedSpreadsheetId = SHEET_ID_RE.test(configuredSpreadsheetId) ? configuredSpreadsheetId : '';
  let cachedBuildVersion = configuredBuildVersion;
  const sheetIdsByTab = new Map();
  const failedUnlocksByIp = new Map();

  const getBuildVersion = async () => {
    if (cachedBuildVersion) return cachedBuildVersion;
    try {
      const indexHtml = await readFile(path.join(rootDir, 'index.html'));
      cachedBuildVersion = crypto.createHash('sha256').update(indexHtml).digest('hex').slice(0, 12);
    } catch {
      cachedBuildVersion = 'dev';
    }
    return cachedBuildVersion;
  };

  const createSessionCookieValue = () => {
    const iat = Math.floor(Date.now() / 1000);
    const payload = `v1.${iat}`;
    const sig = crypto.createHmac('sha256', signingKey).update(payload).digest('hex');
    return `${payload}.${sig}`;
  };

  const verifySessionCookieValue = (value) => {
    const parts = String(value || '').split('.');
    if (parts.length !== 3 || parts[0] !== 'v1') return false;
    const iat = Number(parts[1]);
    if (!Number.isFinite(iat) || iat <= 0) return false;
    const ageSeconds = Math.floor(Date.now() / 1000) - iat;
    if (ageSeconds < -60 || ageSeconds > SESSION_MAX_AGE_SECONDS) return false;
    const payload = `${parts[0]}.${parts[1]}`;
    const expectedSig = crypto.createHmac('sha256', signingKey).update(payload).digest('hex');
    return constantTimeEqual(parts[2], expectedSig);
  };

  const buildSessionSetCookie = (req, { clear = false } = {}) => {
    const attrs = [
      `${SESSION_COOKIE_NAME}=${clear ? '' : createSessionCookieValue()}`,
      'Path=/',
      `Max-Age=${clear ? 0 : SESSION_MAX_AGE_SECONDS}`,
      'HttpOnly',
      'SameSite=Lax',
    ];
    if (isSecureRequest(req)) {
      attrs.push('Secure');
    }
    return attrs.join('; ');
  };

  const isAuthenticated = (req) => {
    if (!passcode) return true;
    const cookies = parseCookies(req.headers.cookie);
    return verifySessionCookieValue(cookies.get(SESSION_COOKIE_NAME));
  };

  const recordUnlockFailure = (ip) => {
    const now = Date.now();
    const recent = (failedUnlocksByIp.get(ip) || []).filter((ts) => now - ts < UNLOCK_WINDOW_MS);
    recent.push(now);
    failedUnlocksByIp.set(ip, recent);
  };

  const isUnlockRateLimited = (ip) => {
    const now = Date.now();
    const recent = (failedUnlocksByIp.get(ip) || []).filter((ts) => now - ts < UNLOCK_WINDOW_MS);
    if (recent.length === 0) {
      failedUnlocksByIp.delete(ip);
      return false;
    }
    failedUnlocksByIp.set(ip, recent);
    return recent.length >= UNLOCK_MAX_FAILURES;
  };

  const getAccessToken = async ({ forceRefresh = false } = {}) => {
    if (!forceRefresh && accessToken && Date.now() < tokenExpiresAt - REFRESH_BUFFER_MS) {
      return accessToken;
    }
    if (refreshPromise) return refreshPromise;

    refreshPromise = (async () => {
      try {
        if (!clientId || !clientSecret || !refreshToken) {
          throw new Error('Missing Google OAuth server credentials.');
        }
        const body = new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: refreshToken,
          grant_type: 'refresh_token',
        });
        const response = await fetchImpl(TOKEN_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: body.toString(),
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.access_token) {
          accessToken = '';
          tokenExpiresAt = 0;
          throw new Error(`OAuth token refresh failed with status ${response.status}.`);
        }
        accessToken = String(data.access_token);
        const expiresInSec = Number(data.expires_in || 3600);
        tokenExpiresAt = Date.now() + expiresInSec * 1000;
        return accessToken;
      } finally {
        refreshPromise = null;
      }
    })();

    return refreshPromise;
  };

  const googleFetch = async (url, options = {}) => {
    let forceRefresh = false;

    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      const token = await getAccessToken({ forceRefresh });
      forceRefresh = false;

      const headers = new Headers(options.headers || {});
      headers.set('Authorization', `Bearer ${token}`);
      if (options.body && !headers.has('Content-Type')) {
        headers.set('Content-Type', 'application/json');
      }

      const response = await fetchImpl(url, {
        ...options,
        headers,
      });

      if (response.status === 401 && attempt === 0) {
        forceRefresh = true;
        continue;
      }

      if ((response.status === 429 || response.status >= 500) && attempt < MAX_RETRIES) {
        await wait(400 * 2 ** attempt);
        continue;
      }

      if (!response.ok) {
        const err = new Error(`Google API request failed with status ${response.status}.`);
        err.status = response.status;
        throw err;
      }

      if (response.status === 204) return null;
      return response.json();
    }

    const err = new Error('Google API request failed after retries.');
    err.status = 502;
    throw err;
  };

  const loadSheetMetadata = async (spreadsheetId) => {
    const meta = await googleFetch(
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

  const createSpreadsheet = async () => {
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

    const created = await googleFetch(`${SHEETS_BASE}/spreadsheets`, {
      method: 'POST',
      body: JSON.stringify({
        // Google Sheets API rejects nl_BE; use nl_NL as the supported Dutch locale.
        properties: { title: sheetName, locale: 'nl_NL' },
        sheets,
      }),
    });

    const id = String(created.spreadsheetId || '');
    cachedSpreadsheetId = id;
    await loadSheetMetadata(id);
    return id;
  };

  const ensureSpreadsheet = async () => {
    if (cachedSpreadsheetId) {
      if (sheetIdsByTab.size === 0) {
        await loadSheetMetadata(cachedSpreadsheetId);
      }
      return cachedSpreadsheetId;
    }

    const query = `name='${escapeDriveQuery(sheetName)}' and mimeType='application/vnd.google-apps.spreadsheet' and trashed=false`;
    const params = new URLSearchParams({
      q: query,
      fields: 'files(id,name)',
      pageSize: '1',
      spaces: 'drive',
    });
    const list = await googleFetch(`${DRIVE_BASE}/files?${params.toString()}`);
    const existingId = list?.files?.[0]?.id;

    if (existingId && SHEET_ID_RE.test(existingId)) {
      cachedSpreadsheetId = existingId;
      await loadSheetMetadata(existingId);
      return existingId;
    }

    return createSpreadsheet();
  };

  const readAllTabs = async (spreadsheetId) => {
    const params = new URLSearchParams({ valueRenderOption: 'FORMATTED_VALUE' });
    const tabNames = Object.keys(TABS);
    for (const tab of tabNames) {
      params.append('ranges', `${tab}!A:Z`);
    }
    const data = await googleFetch(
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

  const findRowIndexById = async (spreadsheetId, tab, id) => {
    const data = await googleFetch(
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

  const listCalendars = async () => {
    const data = await googleFetch(`${CALENDAR_BASE}/users/me/calendarList`);
    const items = Array.isArray(data?.items) ? data.items : [];
    return items.map((cal) => ({
      id: String(cal.id || ''),
      summary: String(cal.summaryOverride || cal.summary || ''),
      color: String(cal.backgroundColor || '#3d6889'),
      primary: Boolean(cal.primary),
    }));
  };

  const listEvents = async (calendarIds, timeMin, timeMax) => {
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
      const data = await googleFetch(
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

  const handleApi = async (req, res, url) => {
    const pathname = url.pathname;
    const method = req.method || 'GET';

    if (pathname === '/api/config' && method === 'GET') {
      const buildVersion = await getBuildVersion();
      sendJson(res, 200, {
        mode: 'proxy',
        sheetName,
        pollMinutes: Math.max(1, Number(pollMinutes || 5)),
        requiresPasscode: Boolean(passcode),
        authenticated: isAuthenticated(req),
        buildVersion,
      });
      return;
    }

    if (method !== 'GET' && method !== 'HEAD') {
      if (!isSameOrigin(req)) {
        sendJson(res, 403, { error: 'invalid_origin' });
        return;
      }
      const contentType = String(req.headers['content-type'] || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        sendJson(res, 415, { error: 'json_required' });
        return;
      }
    }

    if (pathname === '/api/unlock' && method === 'POST') {
      const ip = getClientIp(req);
      if (isUnlockRateLimited(ip)) {
        sendJson(res, 429, { error: 'too_many_attempts' });
        return;
      }
      const body = await readJsonBody(req);
      const provided = String(body?.passcode || '');
      if (passcode && !constantTimeEqual(provided, passcode)) {
        recordUnlockFailure(ip);
        sendJson(res, 401, { error: 'invalid_passcode' });
        return;
      }
      failedUnlocksByIp.delete(ip);
      sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildSessionSetCookie(req) },
      );
      return;
    }

    if (pathname === '/api/logout' && method === 'POST') {
      sendJson(
        res,
        200,
        { ok: true },
        { 'Set-Cookie': buildSessionSetCookie(req, { clear: true }) },
      );
      return;
    }

    if (!isAuthenticated(req)) {
      sendJson(res, 401, { error: 'auth_required' });
      return;
    }

    if (pathname === '/api/load' && method === 'GET') {
      const enabledParam = url.searchParams.get('calendars') || '';
      const enabledCalendarIds = enabledParam
        ? enabledParam.split(',').map((id) => id.trim()).filter(Boolean)
        : null;

      const [id, calendars] = await Promise.all([
        ensureSpreadsheet(),
        listCalendars(),
      ]);

      // Use a wide UTC window so Europe/Brussels local day boundaries never clip events.
      const nowMs = Date.now();
      const timeMin = new Date(nowMs - 24 * 60 * 60 * 1000).toISOString();
      const timeMax = new Date(nowMs + 15 * 24 * 60 * 60 * 1000).toISOString();

      const activeIds =
        enabledCalendarIds && enabledCalendarIds.length > 0
          ? calendars.filter((c) => enabledCalendarIds.includes(c.id)).map((c) => c.id)
          : calendars.map((c) => c.id);

      const [tabs, events] = await Promise.all([
        readAllTabs(id),
        listEvents(activeIds, timeMin, timeMax),
      ]);

      const buildVersion = await getBuildVersion();
      const extraHeaders = passcode ? { 'Set-Cookie': buildSessionSetCookie(req) } : {};
      sendJson(
        res,
        200,
        {
          buildVersion,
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
        },
        extraHeaders,
      );
      return;
    }

    if (pathname === '/api/rows' && method === 'POST') {
      const body = await readJsonBody(req);
      const tab = String(body?.tab || '');
      const item = body?.item;
      if (!Object.hasOwn(TABS, tab) || !item || typeof item !== 'object') {
        sendJson(res, 400, { error: 'invalid_row_payload' });
        return;
      }
      const id = await ensureSpreadsheet();
      const row = objectToRow(tab, item);
      const params = new URLSearchParams({
        valueInputOption: 'RAW',
        insertDataOption: 'INSERT_ROWS',
      });
      await googleFetch(
        `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(`${tab}!A1`)}:append?${params.toString()}`,
        {
          method: 'POST',
          body: JSON.stringify({ values: [row] }),
        },
      );
      sendJson(res, 200, item);
      return;
    }

    if (pathname === '/api/rows' && method === 'PUT') {
      const body = await readJsonBody(req);
      const tab = String(body?.tab || '');
      const rowId = String(body?.id || '').trim();
      const patch = body?.patch;
      if (!Object.hasOwn(TABS, tab) || !rowId || !patch || typeof patch !== 'object') {
        sendJson(res, 400, { error: 'invalid_update_payload' });
        return;
      }
      const spreadsheetId = await ensureSpreadsheet();
      const found = await findRowIndexById(spreadsheetId, tab, rowId);
      if (!found) {
        sendJson(res, 404, { error: 'row_not_found' });
        return;
      }
      const existing = parseTabValues(tab, [TABS[tab], found.rawRow])[0] || { id: rowId };
      const updated = { ...existing, ...patch, id: rowId };
      const row = objectToRow(tab, updated);
      const endCol = String.fromCharCode(64 + TABS[tab].length);
      const range = `${tab}!A${found.rowNumber}:${endCol}${found.rowNumber}`;

      await googleFetch(
        `${SHEETS_BASE}/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
        {
          method: 'PUT',
          body: JSON.stringify({ values: [row] }),
        },
      );
      sendJson(res, 200, updated);
      return;
    }

    if (pathname === '/api/rows' && method === 'DELETE') {
      const body = await readJsonBody(req);
      const tab = String(body?.tab || '');
      const rowId = String(body?.id || '').trim();
      if (!Object.hasOwn(TABS, tab) || !rowId) {
        sendJson(res, 400, { error: 'invalid_delete_payload' });
        return;
      }
      const spreadsheetId = await ensureSpreadsheet();
      if (!sheetIdsByTab.has(tab)) {
        await loadSheetMetadata(spreadsheetId);
      }
      const sheetId = sheetIdsByTab.get(tab);
      if (typeof sheetId !== 'number') {
        sendJson(res, 500, { error: 'missing_sheet_id' });
        return;
      }
      const found = await findRowIndexById(spreadsheetId, tab, rowId);
      if (found) {
        await googleFetch(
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
      }
      sendJson(res, 200, { ok: true });
      return;
    }

    if (pathname === '/api/events' && method === 'POST') {
      const body = await readJsonBody(req);
      const calendarId = String(body?.calendarId || '').trim();
      const payload = body?.payload;
      if (!calendarId || !payload || typeof payload !== 'object' || !payload.summary) {
        sendJson(res, 400, { error: 'invalid_event_payload' });
        return;
      }
      const { summary, start, end, allDay } = payload;
      const eventBody = allDay
        ? { summary, start: { date: start }, end: { date: end } }
        : { summary, start: { dateTime: start }, end: { dateTime: end } };

      const created = await googleFetch(
        `${CALENDAR_BASE}/calendars/${encodeURIComponent(calendarId)}/events`,
        {
          method: 'POST',
          body: JSON.stringify(eventBody),
        },
      );
      sendJson(res, 200, normalizeEvent(created, calendarId));
      return;
    }

    sendJson(res, 404, { error: 'not_found' });
  };

  const isInsideRoot = (candidate) => {
    return candidate === rootDir || candidate.startsWith(rootDir + path.sep);
  };

  const handleStatic = async (req, res, pathname) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method not allowed');
      return;
    }

    if (pathname.includes('\0') || pathname.includes('\\')) {
      sendText(res, 400, 'Bad request');
      return;
    }

    const relativePath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    let filePath = path.resolve(rootDir, relativePath);

    if (!isInsideRoot(filePath)) {
      sendText(res, 403, 'Forbidden');
      return;
    }

    try {
      const info = await stat(filePath);
      if (info.isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
    } catch {
      sendText(res, 404, 'Not found');
      return;
    }

    let data;
    try {
      data = await readFile(filePath);
    } catch {
      sendText(res, 404, 'Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES.get(ext) || 'application/octet-stream';
    const cacheControl = HASHED_ASSET_RE.test(path.basename(filePath))
      ? 'public, max-age=31536000, immutable'
      : 'no-cache';

    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': contentType,
      'Content-Length': data.byteLength,
      'Cache-Control': cacheControl,
      'Content-Security-Policy': CSP,
    });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }
    res.end(data);
  };

  return async (req, res) => {
    let url;
    try {
      url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    } catch {
      sendText(res, 400, 'Bad request');
      return;
    }

    if (url.pathname === '/healthz') {
      sendJson(res, 200, { ok: true });
      return;
    }

    if (url.pathname.startsWith('/api/')) {
      try {
        await handleApi(req, res, url);
      } catch (err) {
        const status = Number(err?.status) >= 400 && Number(err?.status) < 600 ? Number(err.status) : 500;
        console.error(`API error on ${req.method} ${url.pathname}:`, err?.message || err);
        sendJson(res, status, { error: 'api_error' });
      }
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      sendText(res, 400, 'Bad request');
      return;
    }

    await handleStatic(req, res, pathname);
  };
};

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMain) {
  const port = Number(process.env.PORT || 8080);
  const host = process.env.HOST || '0.0.0.0';
  const server = http.createServer(createServerHandler());
  server.listen(port, host, () => {
    console.log(`Family Dash server listening on http://${host}:${port}`);
  });
}
