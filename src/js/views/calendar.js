import { h, svgIcon } from '../lib/dom.js';
import { renderPanelSticker } from '../lib/theme-art.js';
import {
  addDays,
  formatDayMonth,
  formatTime,
  formatWeekdayShort,
  getNextDays,
  groupEventsByDay,
  parseDateKey,
  toDateKey,
} from '../lib/date.js';
import { sanitizeColor } from '../data/schema.js';

const ICON_PLUS = ['M12 5v14', 'M5 12h14'];

const buildColorLookup = (calendars, members) => {
  const map = new Map();
  for (const cal of calendars) {
    map.set(cal.id, sanitizeColor(cal.color));
  }
  // Only apply a member’s color to a calendar when that member owns it exclusively.
  const counts = new Map();
  for (const member of members) {
    if (!member.calendarId) continue;
    counts.set(member.calendarId, (counts.get(member.calendarId) || 0) + 1);
  }
  for (const member of members) {
    if (member.calendarId && counts.get(member.calendarId) === 1) {
      map.set(member.calendarId, sanitizeColor(member.color));
    }
  }
  return map;
};

const renderEventRow = (event, colorMap, { compact = false } = {}) => {
  const dotColor = colorMap.get(event.calendarId) || '#4d7c6f';
  const timeText = event.allDay
    ? 'Hele dag'
    : `${formatTime(event.start)}–${formatTime(event.end)}`;

  return h(
    'li',
    { className: compact ? 'event-row is-compact' : 'event-row' },
    h('span', { className: 'color-dot', style: { '--dot-color': dotColor }, 'aria-hidden': 'true' }),
    h('span', { className: 'event-time' }, timeText),
    h(
      'div',
      { className: 'event-body' },
      h('span', { className: 'event-title' }, event.summary),
      event.location ? h('span', { className: 'event-location' }, event.location) : null,
    ),
  );
};

export const renderCalendar = (state, actions) => {
  const today = new Date();
  const days = getNextDays(today, 7);
  const dayKeys = days.map(toDateKey);
  const todayKey = dayKeys[0];
  const grouped = groupEventsByDay(state.events, dayKeys);
  const colorMap = buildColorLookup(state.calendars, state.members);
  const todayEvents = grouped.get(todayKey) || [];

  const upcomingNodes = [];
  for (let i = 1; i < dayKeys.length; i += 1) {
    const key = dayKeys[i];
    const list = grouped.get(key) || [];
    const date = parseDateKey(key);
    upcomingNodes.push(
      h(
        'div',
        { className: list.length === 0 ? 'agenda-day is-empty' : 'agenda-day' },
        h(
          'div',
          { className: 'agenda-day-label' },
          h(
            'span',
            { className: 'agenda-day-name' },
            i === 1 ? 'Morgen' : date ? formatWeekdayShort(date) : key,
          ),
          date ? h('span', { className: 'agenda-day-sub' }, formatDayMonth(date)) : null,
        ),
        list.length > 0
          ? h('ul', { className: 'event-list' }, list.map((ev) => renderEventRow(ev, colorMap, { compact: true })))
          : h('p', { className: 'empty-inline' }, 'Vrij'),
      ),
    );
  }

  return h(
    'section',
    { id: 'panel-calendar', className: 'panel panel-calendar', 'aria-labelledby': 'heading-calendar' },
    h(
      'div',
      { className: 'panel-header' },
      h(
        'h2',
        { id: 'heading-calendar', className: 'panel-title' },
        renderPanelSticker(state.styleTheme, 'calendar'),
        h('span', null, 'Agenda'),
      ),
      h(
        'button',
        {
          id: 'btn-add-event',
          className: 'ghost-btn',
          type: 'button',
          onClick: () => actions.openModal({ type: 'event' }),
        },
        svgIcon(ICON_PLUS, { size: 18 }),
        h('span', null, 'Afspraak'),
      ),
    ),
    h(
      'div',
      { className: 'calendar-today-box' },
      h('h3', { className: 'subheading' }, 'Vandaag'),
      todayEvents.length > 0
        ? h('ul', { className: 'event-list' }, todayEvents.map((ev) => renderEventRow(ev, colorMap)))
        : h('p', { className: 'empty-state' }, 'Geen afspraken vandaag.'),
    ),
    h(
      'div',
      { className: 'calendar-upcoming' },
      h('h3', { className: 'subheading' }, 'Komende dagen'),
      h('div', { className: 'agenda-days' }, upcomingNodes),
    ),
  );
};

export const renderEventModal = (state, actions) => {
  const today = new Date();
  const defaultDate = toDateKey(today);
  const calendars = state.calendars.length
    ? state.calendars
    : [{ id: 'primary', summary: 'Hoofdagenda', color: '#4d7c6f' }];

  const titleInput = h('input', {
    id: 'event-title',
    type: 'text',
    required: true,
    maxlength: '120',
    placeholder: 'Bv. Tandarts',
  });
  const dateInput = h('input', { id: 'event-date', type: 'date', required: true, value: defaultDate });
  const allDayInput = h('input', { id: 'event-allday', type: 'checkbox' });
  const startInput = h('input', { id: 'event-start', type: 'time', value: '15:00' });
  const endInput = h('input', { id: 'event-end', type: 'time', value: '16:00' });
  const timeRow = h(
    'div',
    { className: 'form-row' },
    h('label', { className: 'field' }, h('span', null, 'Start'), startInput),
    h('label', { className: 'field' }, h('span', null, 'Einde'), endInput),
  );
  const calSelect = h(
    'select',
    { id: 'event-calendar' },
    calendars.map((cal) => h('option', { value: cal.id }, cal.summary)),
  );

  allDayInput.addEventListener('change', () => {
    timeRow.hidden = allDayInput.checked;
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const summary = titleInput.value.trim();
    if (!summary || !dateInput.value) return;

    const allDay = allDayInput.checked;
    let payload;
    if (allDay) {
      const startKey = dateInput.value;
      const startDate = parseDateKey(startKey);
      const endKey = startDate ? toDateKey(addDays(startDate, 1)) : startKey;
      payload = { summary, start: startKey, end: endKey, allDay: true };
    } else {
      const start = new Date(`${dateInput.value}T${startInput.value || '09:00'}:00`);
      const end = new Date(`${dateInput.value}T${endInput.value || '10:00'}:00`);
      payload = {
        summary,
        start: start.toISOString(),
        end: (end > start ? end : new Date(start.getTime() + 3_600_000)).toISOString(),
        allDay: false,
      };
    }

    actions.closeModal();
    await actions.addEvent(calSelect.value, payload);
  };

  return h(
    'form',
    { className: 'modal-form', onSubmit: handleSubmit },
    h('h2', { className: 'modal-title' }, 'Afspraak toevoegen'),
    h('label', { className: 'field' }, h('span', null, 'Titel'), titleInput),
    h('label', { className: 'field' }, h('span', null, 'Datum'), dateInput),
    h('label', { className: 'check-field' }, allDayInput, h('span', null, 'Hele dag')),
    timeRow,
    h('label', { className: 'field' }, h('span', null, 'Agenda'), calSelect),
    h(
      'div',
      { className: 'modal-actions' },
      h('button', { type: 'button', className: 'ghost-btn', onClick: () => actions.closeModal() }, 'Annuleren'),
      h('button', { type: 'submit', className: 'primary-btn' }, 'Toevoegen'),
    ),
  );
};
