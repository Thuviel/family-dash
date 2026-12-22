import { h, svgIcon } from '../lib/dom.js';
import { sanitizeColor } from '../data/schema.js';
import { STYLE_THEMES, resolveColorMode } from '../lib/themes.js';
import { renderDefaultThemePreview } from '../lib/theme-art.js';

const ICON_CLOSE = ['M18 6 6 18', 'M6 6l12 12'];
const ICON_EDIT = [
  'M12 20h9',
  'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z',
];
const ICON_CHECK = ['M20 6 9 17l-5-5'];
const ICON_TRASH = [
  'M3 6h18',
  'M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6',
  'M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2',
];

const PALETTE = [
  { hex: '#c2593f', label: 'Terracotta' },
  { hex: '#3d6889', label: 'Blauw' },
  { hex: '#4d7c6f', label: 'Groen' },
  { hex: '#c48a28', label: 'Oker' },
  { hex: '#7d5678', label: 'Pruim' },
  { hex: '#5c6b73', label: 'Leigrijs' },
];

const pickNextPaletteColor = (members) => {
  const used = new Set(members.map((m) => sanitizeColor(m.color)));
  const unused = PALETTE.find((item) => !used.has(item.hex));
  return unused ? unused.hex : PALETTE[members.length % PALETTE.length].hex;
};

const createColorPicker = ({ idPrefix, initialColor }) => {
  const initial = sanitizeColor(initialColor);
  const swatchButtons = [];

  const colorInput = h('input', {
    id: `${idPrefix}-color`,
    name: 'color',
    type: 'color',
    value: initial,
    list: 'member-color-palette',
    className: 'color-native',
  });

  const customLabel = h(
    'label',
    {
      className: PALETTE.some((item) => item.hex === initial)
        ? 'color-custom'
        : 'color-custom is-custom',
      for: `${idPrefix}-color`,
    },
    colorInput,
    h('span', null, 'Andere'),
  );

  const syncSelection = (hex) => {
    const normalized = sanitizeColor(hex);
    colorInput.value = normalized;
    let matchedPalette = false;
    for (const btn of swatchButtons) {
      const isMatch = btn.dataset.color === normalized;
      if (isMatch) matchedPalette = true;
      btn.setAttribute('aria-pressed', String(isMatch));
    }
    customLabel.classList.toggle('is-custom', !matchedPalette);
  };

  for (const item of PALETTE) {
    const btn = h(
      'button',
      {
        type: 'button',
        className: 'color-swatch',
        dataset: { color: item.hex },
        style: { '--swatch-color': item.hex },
        'aria-label': `Kleur ${item.label}`,
        'aria-pressed': String(initial === item.hex),
        title: item.label,
        onClick: () => syncSelection(item.hex),
      },
      svgIcon(ICON_CHECK, { size: 16 }),
    );
    swatchButtons.push(btn);
  }

  colorInput.addEventListener('input', () => syncSelection(colorInput.value));
  colorInput.addEventListener('change', () => syncSelection(colorInput.value));

  const fieldset = h(
    'fieldset',
    { className: 'color-fieldset' },
    h('legend', { className: 'field-label' }, 'Kleur'),
    h('div', { className: 'color-picker-row' }, swatchButtons, customLabel),
  );

  return {
    element: fieldset,
    getValue: () => sanitizeColor(colorInput.value),
    setValue: syncSelection,
  };
};

const renderMemberEditItem = (member, actions) => {
  const emojiInput = h('input', {
    id: 'edit-member-emoji',
    name: 'emoji',
    type: 'text',
    className: 'member-emoji-input',
    maxlength: '16',
    placeholder: '🌟',
    value: member.emoji || '',
    autocomplete: 'off',
  });
  const nameInput = h('input', {
    id: 'edit-member-name',
    name: 'name',
    type: 'text',
    required: true,
    maxlength: '40',
    value: member.name,
    autocomplete: 'given-name',
  });
  const colorPicker = createColorPicker({
    idPrefix: 'edit-member',
    initialColor: member.color,
  });

  const handleSave = async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      return;
    }
    const emoji = emojiInput.value.trim();
    const color = colorPicker.getValue();
    actions.setEditingMember(null);
    await actions.updateRow('Members', member.id, { name, emoji, color });
  };

  return h(
    'li',
    { className: 'member-edit-item', dataset: { editingMemberId: member.id } },
    h(
      'form',
      {
        className: 'member-edit-form',
        'aria-label': `${member.name} bewerken`,
        onSubmit: handleSave,
      },
      h(
        'div',
        { className: 'member-fields' },
        h(
          'label',
          { className: 'field member-emoji-field', for: 'edit-member-emoji' },
          h('span', null, 'Emoji'),
          emojiInput,
        ),
        h(
          'label',
          { className: 'field', for: 'edit-member-name' },
          h('span', null, 'Naam'),
          nameInput,
        ),
      ),
      colorPicker.element,
      h(
        'div',
        { className: 'member-edit-actions' },
        h(
          'button',
          {
            type: 'button',
            className: 'ghost-btn',
            onClick: () => actions.setEditingMember(null),
          },
          'Annuleren',
        ),
        h('button', { type: 'submit', className: 'primary-btn' }, 'Opslaan'),
      ),
    ),
  );
};

export const renderSettings = (state, actions, { onSignIn, onSignOut }) => {
  const defaultColor = pickNextPaletteColor(state.members);
  const emojiInput = h('input', {
    id: 'member-emoji',
    name: 'emoji',
    type: 'text',
    className: 'member-emoji-input',
    maxlength: '16',
    placeholder: '🌿',
    value: '🌟',
    autocomplete: 'off',
  });
  const nameInput = h('input', {
    id: 'member-name',
    name: 'name',
    type: 'text',
    required: true,
    maxlength: '40',
    placeholder: 'Naam',
    autocomplete: 'given-name',
  });
  const colorPicker = createColorPicker({
    idPrefix: 'member',
    initialColor: defaultColor,
  });

  const handleAddMember = async (e) => {
    e.preventDefault();
    const name = nameInput.value.trim();
    if (!name) {
      nameInput.focus();
      return;
    }
    await actions.addRow('Members', {
      name,
      emoji: emojiInput.value.trim() || '🌟',
      color: colorPicker.getValue(),
      calendarId: '',
    });
    nameInput.value = '';
  };

  const paletteDatalist = h(
    'datalist',
    { id: 'member-color-palette' },
    PALETTE.map((item) => h('option', { value: item.hex }, item.label)),
  );

  const allCalIds = state.calendars.map((c) => c.id);
  const activeCalIds = state.enabledCalendars.length > 0 ? state.enabledCalendars : allCalIds;

  return h(
    'div',
    { className: 'modal-backdrop', onClick: (e) => { if (e.target === e.currentTarget) actions.closeSettings(); } },
    h(
      'div',
      { id: 'settings-drawer', className: 'settings-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'settings-title' },
      h(
        'div',
        { className: 'settings-header' },
        h('h2', { id: 'settings-title', className: 'modal-title' }, 'Instellingen'),
        h(
          'button',
          { type: 'button', className: 'icon-btn', 'aria-label': 'Sluiten', onClick: () => actions.closeSettings() },
          svgIcon(ICON_CLOSE),
        ),
      ),
      h(
        'div',
        { className: 'settings-body' },
        h(
          'section',
          { className: 'settings-section' },
          h('h3', { className: 'subheading' }, 'Google-account'),
          state.mode === 'demo'
            ? h('p', { className: 'settings-note' }, 'Demomodus actief. Vul een OAuth client-ID in src/js/config.js in om met Google te verbinden.')
            : state.mode === 'proxy'
              ? h(
                  'div',
                  { className: 'settings-section' },
                  h('p', { className: 'settings-note' }, 'Automatisch verbonden met Google via de server. Dit toestel blijft aangemeld.'),
                  h(
                    'div',
                    { className: 'settings-actions' },
                    h('button', { type: 'button', className: 'ghost-btn', onClick: onSignOut }, 'Toestel vergrendelen'),
                  ),
                )
              : h(
                  'div',
                  { className: 'settings-actions' },
                  h('button', { type: 'button', className: 'primary-btn', onClick: onSignIn }, 'Aanmelden met Google'),
                  h('button', { type: 'button', className: 'ghost-btn', onClick: onSignOut }, 'Afmelden'),
                ),
          state.spreadsheetUrl
            ? h(
                'a',
                {
                  className: 'sheet-link',
                  href: state.spreadsheetUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                },
                'Open Google Spreadsheet',
              )
            : null,
        ),
        h(
          'section',
          { className: 'settings-section' },
          h('h3', { className: 'subheading' }, 'Thema'),
          h(
            'fieldset',
            { className: 'theme-fieldset' },
            h('legend', { className: 'field-label' }, 'Stijl'),
            h(
              'div',
              { className: 'theme-grid' },
              STYLE_THEMES.map((item) => {
                const selected = state.styleTheme === item.id;
                const resolvedMode = resolveColorMode(state.theme);
                const previewSrc = item.banner
                  ? resolvedMode === 'dark'
                    ? item.banner.dark
                    : item.banner.light
                  : '';
                return h(
                  'button',
                  {
                    type: 'button',
                    className: 'theme-card',
                    dataset: { styleTheme: item.id },
                    'aria-pressed': String(selected),
                    onClick: () => actions.setStyleTheme(item.id),
                  },
                  h(
                    'span',
                    { className: 'theme-card-art', 'aria-hidden': 'true' },
                    previewSrc
                      ? h('img', {
                          className: 'theme-card-img',
                          src: previewSrc,
                          alt: '',
                          width: '320',
                          height: '180',
                          decoding: 'async',
                        })
                      : renderDefaultThemePreview(resolvedMode),
                  ),
                  h(
                    'span',
                    { className: 'theme-card-body' },
                    h(
                      'span',
                      { className: 'theme-card-head' },
                      h('span', { className: 'theme-card-icon', 'aria-hidden': 'true' }, svgIcon(item.icon, { size: 16 })),
                      h('span', { className: 'theme-card-title' }, item.label),
                      h('span', { className: 'theme-card-check', 'aria-hidden': 'true' }, svgIcon(ICON_CHECK, { size: 12 })),
                    ),
                    h('span', { className: 'theme-card-desc' }, item.description),
                    h(
                      'span',
                      { className: 'theme-swatches', 'aria-hidden': 'true' },
                      item.swatches.map((hex) =>
                        h('span', { className: 'theme-swatch-seg', style: { '--seg-color': hex } }),
                      ),
                    ),
                  ),
                );
              }),
            ),
          ),
          h(
            'fieldset',
            { className: 'theme-fieldset' },
            h('legend', { className: 'field-label' }, 'Kleurmodus'),
            h(
              'div',
              { className: 'chip-row' },
              [
                { id: 'auto', label: 'Automatisch (22:00–06:00)' },
                { id: 'light', label: 'Licht' },
                { id: 'dark', label: 'Donker' },
              ].map((opt) =>
                h(
                  'button',
                  {
                    type: 'button',
                    className: state.theme === opt.id ? 'chip is-active' : 'chip',
                    'aria-pressed': String(state.theme === opt.id),
                    onClick: () => actions.setTheme(opt.id),
                  },
                  opt.label,
                ),
              ),
            ),
          ),
        ),
        h(
          'section',
          { className: 'settings-section' },
          h('h3', { className: 'subheading' }, 'Agenda’s'),
          state.calendars.length > 0
            ? h(
                'ul',
                { className: 'settings-list' },
                state.calendars.map((cal) =>
                  h(
                    'li',
                    null,
                    h(
                      'label',
                      { className: 'check-field' },
                      h('input', {
                        type: 'checkbox',
                        checked: activeCalIds.includes(cal.id),
                        onChange: () => actions.toggleCalendar(cal.id),
                      }),
                      h('span', {
                        className: 'color-dot',
                        style: { '--dot-color': sanitizeColor(cal.color) },
                        'aria-hidden': 'true',
                      }),
                      h('span', null, cal.summary),
                    ),
                  ),
                ),
              )
            : h('p', { className: 'empty-inline' }, 'Geen agenda’s geladen.'),
        ),
        h(
          'section',
          { className: 'settings-section' },
          h('h3', { id: 'heading-members', className: 'subheading' }, 'Gezinsleden'),
          paletteDatalist,
          h(
            'ul',
            { className: 'settings-list' },
            state.members.map((member) => {
              if (state.editingMemberId === member.id) {
                return renderMemberEditItem(member, actions);
              }
              return h(
                'li',
                { className: 'member-row', dataset: { memberId: member.id } },
                h('span', {
                  className: 'color-dot',
                  style: { '--dot-color': sanitizeColor(member.color) },
                  'aria-hidden': 'true',
                }),
                h('span', { className: 'member-name' }, `${member.emoji || ''} ${member.name}`.trim()),
                h(
                  'div',
                  { className: 'member-row-actions' },
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'mini-btn',
                      dataset: { editMemberId: member.id },
                      'aria-label': `${member.name} bewerken`,
                      title: 'Bewerken',
                      onClick: () => actions.setEditingMember(member.id),
                    },
                    svgIcon(ICON_EDIT, { size: 16 }),
                  ),
                  h(
                    'button',
                    {
                      type: 'button',
                      className: 'mini-btn',
                      dataset: { deleteMemberId: member.id },
                      'aria-label': `${member.name} verwijderen`,
                      title: 'Verwijderen',
                      onClick: () => actions.deleteRow('Members', member.id),
                    },
                    svgIcon(ICON_TRASH, { size: 16 }),
                  ),
                ),
              );
            }),
          ),
          h(
            'form',
            {
              className: 'member-form',
              'aria-label': 'Gezinslid toevoegen',
              onSubmit: handleAddMember,
            },
            h(
              'div',
              { className: 'member-fields' },
              h(
                'label',
                { className: 'field member-emoji-field', for: 'member-emoji' },
                h('span', null, 'Emoji'),
                emojiInput,
              ),
              h(
                'label',
                { className: 'field', for: 'member-name' },
                h('span', null, 'Naam'),
                nameInput,
              ),
            ),
            colorPicker.element,
            h(
              'div',
              { className: 'member-edit-actions' },
              h('button', { type: 'submit', className: 'primary-btn' }, 'Toevoegen'),
            ),
          ),
        ),
      ),
    ),
  );
};
