import { h, svgIcon } from '../lib/dom.js';
import { renderPanelSticker } from '../lib/theme-art.js';
import { toDateKey } from '../lib/date.js';
import {
  WEEKDAY_OPTIONS,
  buildWeeklyRepeatRule,
  formatRepeatLabel,
  isChoreDone,
  isChoreDoneThisWeek,
} from '../lib/recurrence.js';
import { sanitizeColor } from '../data/schema.js';

const ICON_PLUS = ['M12 5v14', 'M5 12h14'];
const ICON_CHECK = ['M20 6 9 17l-5-5'];

export const renderChores = (state, actions) => {
  const today = new Date();
  const todayKey = toDateKey(today);

  const memberMap = new Map();
  for (const member of state.members) {
    memberMap.set(member.name, member);
  }

  // Group chores by assignee and tally weekly points.
  const groups = new Map();
  const weeklyPoints = new Map();
  for (const chore of state.chores) {
    const owner = chore.assignee || 'Iedereen';
    if (!groups.has(owner)) groups.set(owner, []);
    groups.get(owner).push(chore);
    if (isChoreDoneThisWeek(chore, today)) {
      weeklyPoints.set(owner, (weeklyPoints.get(owner) || 0) + Number(chore.points || 0));
    }
  }

  const groupNames = Array.from(groups.keys());
  const visibleGroups =
    state.choreFilter === 'all' ? groupNames : groupNames.filter((name) => name === state.choreFilter);

  const filterBar =
    groupNames.length > 1
      ? h(
          'div',
          { className: 'chip-row', role: 'group', 'aria-label': 'Filter op gezinslid' },
          h(
            'button',
            {
              type: 'button',
              className: state.choreFilter === 'all' ? 'chip is-active' : 'chip',
              onClick: () => actions.setChoreFilter('all'),
            },
            'Iedereen',
          ),
          groupNames.map((name) => {
            const member = memberMap.get(name);
            return h(
              'button',
              {
                type: 'button',
                className: state.choreFilter === name ? 'chip is-active' : 'chip',
                onClick: () => actions.setChoreFilter(name),
              },
              member?.emoji ? `${member.emoji} ${name}` : name,
            );
          }),
        )
      : null;

  const groupNodes = visibleGroups.map((owner) => {
    const member = memberMap.get(owner);
    const items = [...(groups.get(owner) || [])];
    items.sort((a, b) => Number(isChoreDone(a, today)) - Number(isChoreDone(b, today)));
    const points = weeklyPoints.get(owner) || 0;

    return h(
      'div',
      { className: 'chore-group' },
      h(
        'div',
        { className: 'chore-group-header' },
        h(
          'span',
          { className: 'chore-owner' },
          h('span', {
            className: 'color-dot',
            style: { '--dot-color': sanitizeColor(member?.color) },
            'aria-hidden': 'true',
          }),
          member?.emoji ? `${member.emoji} ${owner}` : owner,
        ),
        points > 0 ? h('span', { className: 'points-badge' }, `${points} pt deze week`) : null,
      ),
      h(
        'ul',
        { className: 'check-list' },
        items.map((chore) => {
          const done = isChoreDone(chore, today);
          return h(
            'li',
            null,
            h(
              'button',
              {
                type: 'button',
                className: done ? 'check-row is-done' : 'check-row',
                dataset: { choreId: chore.id },
                'aria-pressed': String(done),
                onClick: () =>
                  actions.updateRow('Chores', chore.id, {
                    lastDone: done ? '' : todayKey,
                  }),
              },
              h('span', { className: 'check-box', 'aria-hidden': 'true' }, done ? svgIcon(ICON_CHECK, { size: 15 }) : null),
              h(
                'span',
                { className: 'check-label' },
                h('span', { className: 'check-title' }, chore.title),
                h('span', { className: 'check-meta' }, formatRepeatLabel(chore.repeat)),
              ),
              Number(chore.points) > 0
                ? h('span', { className: 'check-points' }, `+${chore.points}`)
                : null,
            ),
          );
        }),
      ),
    );
  });

  return h(
    'section',
    { id: 'panel-chores', className: 'panel panel-chores', 'aria-labelledby': 'heading-chores' },
    h(
      'div',
      { className: 'panel-header' },
      h(
        'h2',
        { id: 'heading-chores', className: 'panel-title' },
        renderPanelSticker(state.styleTheme, 'chores'),
        h('span', null, 'Taakjes'),
      ),
      h(
        'button',
        {
          id: 'btn-add-chore',
          className: 'ghost-btn',
          type: 'button',
          onClick: () => actions.openModal({ type: 'chore' }),
        },
        svgIcon(ICON_PLUS, { size: 18 }),
        h('span', null, 'Taakje'),
      ),
    ),
    filterBar,
    groupNodes.length > 0
      ? h('div', { className: 'chore-groups' }, groupNodes)
      : h('p', { className: 'empty-state' }, 'Geen taakjes ingesteld.'),
  );
};

export const renderChoreModal = (state, actions) => {
  const titleInput = h('input', {
    id: 'chore-title',
    name: 'title',
    type: 'text',
    required: true,
    maxlength: '120',
    placeholder: 'Bv. Tafel afruimen',
  });
  const assigneeSelect = h(
    'select',
    { id: 'chore-assignee', name: 'assignee' },
    state.members.map((m) => h('option', { value: m.name }, m.name)),
    h('option', { value: 'Iedereen' }, 'Iedereen'),
  );
  const repeatSelect = h(
    'select',
    { id: 'chore-repeat', name: 'repeat' },
    h('option', { value: 'daily' }, 'Dagelijks'),
    h('option', { value: 'weekly' }, 'Wekelijks'),
    h('option', { value: 'weekly:custom' }, 'Op bepaalde dagen…'),
    h('option', { value: 'monthly:1' }, 'Maandelijks (1e)'),
    h('option', { value: 'none' }, 'Eenmalig'),
  );
  const pointsInput = h('input', {
    id: 'chore-points',
    name: 'points',
    type: 'number',
    min: '0',
    max: '100',
    value: '5',
  });

  const weekdayHint = h('p', { id: 'chore-weekdays-hint', className: 'weekday-hint' }, 'Kies een of meer dagen.');
  const weekdayError = h(
    'p',
    { id: 'chore-weekdays-error', className: 'field-error', role: 'alert', hidden: true },
    'Kies minstens één dag.',
  );

  const weekdayInputs = [];
  const getSelectedCodes = () => weekdayInputs.filter((cb) => cb.checked).map((cb) => cb.value);

  const clearWeekdayError = () => {
    weekdayError.hidden = true;
    for (const cb of weekdayInputs) {
      cb.removeAttribute('aria-invalid');
      cb.setAttribute('aria-describedby', 'chore-weekdays-hint');
    }
  };

  const syncWeekdayPreview = () => {
    const rule = buildWeeklyRepeatRule(getSelectedCodes());
    weekdayHint.textContent = rule ? `Herhaling: ${formatRepeatLabel(rule)}` : 'Kies een of meer dagen.';
    if (rule) clearWeekdayError();
  };

  const weekdayNodes = WEEKDAY_OPTIONS.map((day) => {
    const id = `chore-day-${day.code}`;
    const checkbox = h('input', {
      id,
      name: 'weekday',
      type: 'checkbox',
      value: day.code,
      className: 'visually-hidden',
      'aria-describedby': 'chore-weekdays-hint',
      onChange: syncWeekdayPreview,
    });
    weekdayInputs.push(checkbox);
    return h(
      'div',
      { className: 'weekday-option' },
      checkbox,
      h(
        'label',
        { className: 'weekday-pill', for: id, title: day.full },
        h('span', { 'aria-hidden': 'true' }, day.short),
        h('span', { className: 'visually-hidden' }, day.full),
      ),
    );
  });

  const weekdayFieldset = h(
    'fieldset',
    { id: 'chore-weekdays-fieldset', className: 'weekday-fieldset', hidden: true },
    h('legend', { className: 'field-label' }, 'Dagen van de week'),
    h('div', { className: 'weekday-grid' }, weekdayNodes),
    weekdayHint,
    weekdayError,
  );

  repeatSelect.addEventListener('change', () => {
    const isCustom = repeatSelect.value === 'weekly:custom';
    weekdayFieldset.hidden = !isCustom;
    if (!isCustom) {
      clearWeekdayError();
    } else {
      syncWeekdayPreview();
    }
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    if (!title) {
      titleInput.focus();
      return;
    }
    let repeat = repeatSelect.value;
    if (repeat === 'weekly:custom') {
      repeat = buildWeeklyRepeatRule(getSelectedCodes());
      if (!repeat) {
        weekdayError.hidden = false;
        for (const cb of weekdayInputs) {
          cb.setAttribute('aria-invalid', 'true');
          cb.setAttribute('aria-describedby', 'chore-weekdays-error');
        }
        weekdayInputs[0]?.focus();
        return;
      }
    }
    actions.closeModal();
    await actions.addRow('Chores', {
      title,
      assignee: assigneeSelect.value,
      repeat,
      due: '',
      lastDone: '',
      points: Number(pointsInput.value || 0),
    });
  };

  return h(
    'form',
    { className: 'modal-form', 'aria-labelledby': 'chore-modal-title', onSubmit: handleSubmit },
    h('h2', { id: 'chore-modal-title', className: 'modal-title' }, 'Taakje toevoegen'),
    h('label', { className: 'field', for: 'chore-title' }, h('span', null, 'Taakje'), titleInput),
    h(
      'div',
      { className: 'form-row' },
      h('label', { className: 'field', for: 'chore-assignee' }, h('span', null, 'Voor wie'), assigneeSelect),
      h('label', { className: 'field', for: 'chore-points' }, h('span', null, 'Punten'), pointsInput),
    ),
    h('label', { className: 'field', for: 'chore-repeat' }, h('span', null, 'Herhalen'), repeatSelect),
    weekdayFieldset,
    h(
      'div',
      { className: 'modal-actions' },
      h('button', { type: 'button', className: 'ghost-btn', onClick: () => actions.closeModal() }, 'Annuleren'),
      h('button', { type: 'submit', className: 'primary-btn' }, 'Toevoegen'),
    ),
  );
};
