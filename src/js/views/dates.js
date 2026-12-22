import { h, svgIcon } from '../lib/dom.js';
import { renderPanelSticker } from '../lib/theme-art.js';
import { formatDayMonth, formatRelativeDays, getCountdown, getNextBirthday, toDateKey } from '../lib/date.js';

const ICON_PLUS = ['M12 5v14', 'M5 12h14'];

const capitalize = (text) => (text ? text[0].toUpperCase() + text.slice(1) : '');

export const renderDates = (state, actions) => {
  const today = new Date();
  const upcoming = [];

  for (const entry of state.dates) {
    if (entry.type === 'birthday') {
      const info = getNextBirthday(entry.date, today);
      if (!info) continue;
      upcoming.push({ ...entry, ...info });
    } else {
      const info = getCountdown(entry.date, today);
      if (!info || info.daysUntil < 0) continue;
      upcoming.push({ ...entry, ...info });
    }
  }

  upcoming.sort((a, b) => a.daysUntil - b.daysUntil);

  return h(
    'section',
    { id: 'panel-dates', className: 'panel panel-dates', 'aria-labelledby': 'heading-dates' },
    h(
      'div',
      { className: 'panel-header' },
      h(
        'h2',
        { id: 'heading-dates', className: 'panel-title' },
        renderPanelSticker(state.styleTheme, 'dates'),
        h('span', null, 'Verjaardagen & aftellen'),
      ),
      h(
        'button',
        {
          id: 'btn-add-date',
          className: 'ghost-btn',
          type: 'button',
          onClick: () => actions.openModal({ type: 'date' }),
        },
        svgIcon(ICON_PLUS, { size: 18 }),
        h('span', null, 'Datum'),
      ),
    ),
    upcoming.length > 0
      ? h(
          'ul',
          { className: 'dates-list' },
          upcoming.slice(0, 6).map((item) => {
            const isBirthday = item.type === 'birthday';
            const badge = isBirthday ? '🎂' : '🗓️';
            const ageText = isBirthday && item.turningAge != null ? ` · wordt ${item.turningAge}` : '';
            const countText = capitalize(formatRelativeDays(item.daysUntil));
            return h(
              'li',
              { className: item.daysUntil === 0 ? 'date-row is-today' : 'date-row' },
              h('span', { className: 'date-emoji', 'aria-hidden': 'true' }, badge),
              h(
                'div',
                { className: 'date-body' },
                h('span', { className: 'date-title' }, item.title),
                h('span', { className: 'date-meta' }, `${formatDayMonth(item.nextDate)}${ageText}`),
              ),
              h('span', { className: 'date-countdown' }, countText),
            );
          }),
        )
      : h('p', { className: 'empty-state' }, 'Geen komende datums.'),
  );
};

export const renderDateModal = (_state, actions) => {
  const typeSelect = h(
    'select',
    { id: 'date-type' },
    h('option', { value: 'birthday' }, 'Verjaardag'),
    h('option', { value: 'countdown' }, 'Aftellen'),
  );
  const titleInput = h('input', {
    id: 'date-title',
    type: 'text',
    required: true,
    maxlength: '100',
    placeholder: 'Bv. Zomervakantie of Noor',
  });
  const dateInput = h('input', {
    id: 'date-value',
    type: 'date',
    required: true,
    value: toDateKey(new Date()),
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    if (!title || !dateInput.value) return;
    actions.closeModal();
    await actions.addRow('Dates', {
      type: typeSelect.value,
      title,
      date: dateInput.value,
      member: '',
    });
  };

  return h(
    'form',
    { className: 'modal-form', onSubmit: handleSubmit },
    h('h2', { className: 'modal-title' }, 'Datum toevoegen'),
    h('label', { className: 'field' }, h('span', null, 'Type'), typeSelect),
    h('label', { className: 'field' }, h('span', null, 'Naam'), titleInput),
    h('label', { className: 'field' }, h('span', null, 'Datum (geboortedatum voor verjaardag)'), dateInput),
    h(
      'div',
      { className: 'modal-actions' },
      h('button', { type: 'button', className: 'ghost-btn', onClick: () => actions.closeModal() }, 'Annuleren'),
      h('button', { type: 'submit', className: 'primary-btn' }, 'Toevoegen'),
    ),
  );
};
