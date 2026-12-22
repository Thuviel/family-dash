// Schema definitions for each tab in the Google Sheet.
export const TABS = {
  Members: ['id', 'name', 'color', 'emoji', 'calendarId'],
  Chores: ['id', 'title', 'assignee', 'repeat', 'due', 'lastDone', 'points'],
  Shopping: ['id', 'item', 'qty', 'category', 'addedBy', 'done'],
  Meals: ['id', 'date', 'slot', 'meal', 'cook', 'notes'],
  Notes: ['id', 'text', 'author', 'pinned', 'created', 'expires'],
  Dates: ['id', 'type', 'title', 'date', 'member'],
};

const BOOLEAN_FIELDS = new Set(['done', 'pinned']);
const NUMBER_FIELDS = new Set(['points']);

export const VALID_SLOTS = new Set(['breakfast', 'lunch', 'dinner']);
export const VALID_DATE_TYPES = new Set(['birthday', 'countdown']);
export const DEFAULT_COLOR = '#c2593f';

export const sanitizeColor = (value) => {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim().toLowerCase();
  }
  return DEFAULT_COLOR;
};

const parseBoolean = (value) => {
  if (typeof value === 'boolean') return value;
  const normalized = String(value ?? '').trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'ja' || normalized === 'yes';
};

const parseNumber = (value) => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const rowToObject = (tab, row) => {
  const columns = TABS[tab];
  if (!columns) {
    throw new Error(`Unknown tab: ${tab}`);
  }
  const obj = {};
  for (let i = 0; i < columns.length; i += 1) {
    const key = columns[i];
    const raw = row[i] ?? '';
    if (BOOLEAN_FIELDS.has(key)) {
      obj[key] = parseBoolean(raw);
    } else if (NUMBER_FIELDS.has(key)) {
      obj[key] = parseNumber(raw);
    } else if (key === 'color') {
      obj[key] = sanitizeColor(raw);
    } else {
      obj[key] = String(raw).trim();
    }
  }
  return obj;
};

export const objectToRow = (tab, obj) => {
  const columns = TABS[tab];
  if (!columns) {
    throw new Error(`Unknown tab: ${tab}`);
  }
  const row = [];
  for (const key of columns) {
    const value = obj[key];
    if (BOOLEAN_FIELDS.has(key)) {
      row.push(value ? 'TRUE' : 'FALSE');
    } else if (NUMBER_FIELDS.has(key)) {
      row.push(String(parseNumber(value)));
    } else if (key === 'color') {
      row.push(sanitizeColor(value));
    } else {
      row.push(value == null ? '' : String(value));
    }
  }
  return row;
};

export const parseTabValues = (tab, values = []) => {
  if (!Array.isArray(values) || values.length <= 1) return [];
  const items = [];
  // Skip the header row at index 0.
  for (let i = 1; i < values.length; i += 1) {
    const row = values[i];
    if (!Array.isArray(row)) continue;
    const hasContent = row.some((cell) => String(cell ?? '').trim() !== '');
    if (!hasContent) continue;
    const obj = rowToObject(tab, row);
    if (!obj.id) continue;
    items.push(obj);
  }
  return items;
};
