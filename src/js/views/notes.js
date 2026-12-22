import { h, svgIcon } from '../lib/dom.js';
import { renderPanelSticker } from '../lib/theme-art.js';
import { diffDays, parseDateKey, toDateKey } from '../lib/date.js';

const ICON_PIN = [
  'M12 17v5',
  'M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z',
];
const ICON_TRASH = [
  'M3 6h18',
  'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6',
  'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2',
];
const ICON_PLUS = ['M12 5v14', 'M5 12h14'];

const isExpired = (note, today) => {
  if (!note.expires) return false;
  const expiry = parseDateKey(note.expires);
  if (!expiry) return false;
  return diffDays(today, expiry) < 0;
};

export const renderNotes = (state, actions) => {
  const today = new Date();
  const visible = state.notes.filter((note) => !isExpired(note, today));
  visible.sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    return String(b.created || '').localeCompare(String(a.created || ''));
  });

  const input = h('input', {
    id: 'note-input',
    type: 'text',
    className: 'inline-input',
    placeholder: 'Notitie toevoegen…',
    'aria-label': 'Notitie toevoegen',
    maxlength: '280',
  });

  const handleAdd = async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await actions.addRow('Notes', {
      text,
      author: '',
      pinned: false,
      created: toDateKey(today),
      expires: '',
    });
  };

  return h(
    'section',
    { id: 'panel-notes', className: 'panel panel-notes', 'aria-labelledby': 'heading-notes' },
    h(
      'div',
      { className: 'panel-header' },
      h(
        'h2',
        { id: 'heading-notes', className: 'panel-title' },
        renderPanelSticker(state.styleTheme, 'notes'),
        h('span', null, 'Prikbord'),
      ),
    ),
    h(
      'form',
      { className: 'note-form', onSubmit: handleAdd },
      input,
      h(
        'button',
        { id: 'btn-add-note', type: 'submit', className: 'primary-btn is-icon', 'aria-label': 'Notitie opslaan' },
        svgIcon(ICON_PLUS, { size: 18 }),
      ),
    ),
    visible.length > 0
      ? h(
          'ul',
          { className: 'notes-grid' },
          visible.map((note) =>
            h(
              'li',
              { className: note.pinned ? 'note-card is-pinned' : 'note-card' },
              h('p', { className: 'note-text' }, note.text),
              h(
                'div',
                { className: 'note-footer' },
                h('span', { className: 'note-author' }, note.author || 'Gezin'),
                h(
                  'div',
                  { className: 'note-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: note.pinned ? 'mini-btn is-active' : 'mini-btn',
                      'aria-label': note.pinned ? 'Losmaken' : 'Vastpinnen',
                      'aria-pressed': String(Boolean(note.pinned)),
                      onClick: () =>
                        actions.updateRow('Notes', note.id, { pinned: !note.pinned }),
                    },
                    svgIcon(ICON_PIN, { size: 16 }),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'mini-btn',
                      'aria-label': 'Verwijderen',
                      onClick: () => actions.deleteRow('Notes', note.id),
                    },
                    svgIcon(ICON_TRASH, { size: 16 }),
                  ),
                ),
              ),
            ),
          ),
        )
      : h('p', { className: 'empty-state' }, 'Geen notities op het prikbord.'),
  );
};
