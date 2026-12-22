import { h } from '../lib/dom.js';
import { renderPanelSticker } from '../lib/theme-art.js';
import { formatDayMonth, formatShortDay, formatWeekdayShort, getWeekDates, parseDateKey, toDateKey } from '../lib/date.js';

const SLOTS = [
  { id: 'breakfast', label: 'Ontbijt' },
  { id: 'lunch', label: 'Middagmaal' },
  { id: 'dinner', label: 'Avondmaal' },
];

export const renderMeals = (state, actions) => {
  const today = new Date();
  const todayKey = toDateKey(today);
  const week = getWeekDates(today);

  const mealMap = new Map();
  for (const meal of state.meals) {
    mealMap.set(`${meal.date}|${meal.slot}`, meal);
  }

  const headerCells = [h('div', { className: 'meal-corner' }, '')];
  for (const date of week) {
    const key = toDateKey(date);
    headerCells.push(
      h(
        'div',
        { className: key === todayKey ? 'meal-day-head is-today' : 'meal-day-head' },
        h('span', { className: 'meal-day-name' }, formatWeekdayShort(date)),
        h('span', { className: 'meal-day-date' }, formatDayMonth(date)),
      ),
    );
  }

  const bodyCells = [];
  for (const slot of SLOTS) {
    bodyCells.push(h('div', { className: 'meal-slot-label' }, slot.label));
    for (const date of week) {
      const key = toDateKey(date);
      const entry = mealMap.get(`${key}|${slot.id}`);
      const isToday = key === todayKey;
      bodyCells.push(
        h(
          'button',
          {
            type: 'button',
            className: [
              'meal-cell',
              isToday ? 'is-today' : '',
              entry?.meal ? '' : 'is-empty',
            ]
              .filter(Boolean)
              .join(' '),
            dataset: { mealDate: key, mealSlot: slot.id },
            onClick: () =>
              actions.openModal({
                type: 'meal',
                date: key,
                slot: slot.id,
                slotLabel: slot.label,
                entry: entry || null,
              }),
          },
          entry?.meal
            ? [
                h('span', { className: 'meal-name' }, entry.meal),
                entry.cook ? h('span', { className: 'meal-cook' }, entry.cook) : null,
              ]
            : h('span', { className: 'meal-placeholder' }, '+'),
        ),
      );
    }
  }

  return h(
    'section',
    { id: 'panel-meals', className: 'panel panel-meals', 'aria-labelledby': 'heading-meals' },
    h(
      'div',
      { className: 'panel-header' },
      h(
        'h2',
        { id: 'heading-meals', className: 'panel-title' },
        renderPanelSticker(state.styleTheme, 'meals'),
        h('span', null, 'Weekmenu'),
      ),
      h('span', { className: 'panel-hint' }, 'Tik op een vakje om te bewerken'),
    ),
    h(
      'div',
      { className: 'meal-grid-wrap' },
      h('div', { className: 'meal-grid' }, headerCells, bodyCells),
    ),
  );
};

export const renderMealModal = (state, actions, modal) => {
  const { date, slot, slotLabel, entry } = modal;
  const parsed = parseDateKey(date);
  const subtitle = parsed ? `${slotLabel} · ${formatShortDay(parsed)}` : slotLabel;

  const mealInput = h('input', {
    id: 'meal-name-input',
    type: 'text',
    maxlength: '120',
    value: entry?.meal || '',
    placeholder: 'Bv. Spaghetti bolognese',
  });
  const cookSelect = h(
    'select',
    { id: 'meal-cook-select' },
    h('option', { value: '' }, 'Niemand gekozen'),
    state.members.map((m) =>
      h('option', { value: m.name, selected: entry?.cook === m.name }, m.name),
    ),
  );
  const notesInput = h('input', {
    id: 'meal-notes-input',
    type: 'text',
    maxlength: '160',
    value: entry?.notes || '',
    placeholder: 'Optionele notitie',
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const mealText = mealInput.value.trim();
    actions.closeModal();
    if (!mealText && entry) {
      await actions.deleteRow('Meals', entry.id);
      return;
    }
    if (!mealText) return;
    if (entry) {
      await actions.updateRow('Meals', entry.id, {
        meal: mealText,
        cook: cookSelect.value,
        notes: notesInput.value.trim(),
      });
    } else {
      await actions.addRow('Meals', {
        date,
        slot,
        meal: mealText,
        cook: cookSelect.value,
        notes: notesInput.value.trim(),
      });
    }
  };

  return h(
    'form',
    { className: 'modal-form', onSubmit: handleSubmit },
    h('h2', { className: 'modal-title' }, 'Maaltijd bewerken'),
    h('p', { className: 'modal-subtitle' }, subtitle),
    h('label', { className: 'field' }, h('span', null, 'Gerecht'), mealInput),
    h('label', { className: 'field' }, h('span', null, 'Wie kookt?'), cookSelect),
    h('label', { className: 'field' }, h('span', null, 'Notitie'), notesInput),
    h(
      'div',
      { className: 'modal-actions' },
      entry
        ? h(
            'button',
            {
              type: 'button',
              className: 'danger-btn',
              onClick: async () => {
                actions.closeModal();
                await actions.deleteRow('Meals', entry.id);
              },
            },
            'Wissen',
          )
        : null,
      h('span', { className: 'spacer' }),
      h('button', { type: 'button', className: 'ghost-btn', onClick: () => actions.closeModal() }, 'Annuleren'),
      h('button', { type: 'submit', className: 'primary-btn' }, 'Opslaan'),
    ),
  );
};
