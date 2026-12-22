import { h, svgIcon } from '../lib/dom.js';
import { renderPanelSticker } from '../lib/theme-art.js';

const ICON_CHECK = ['M20 6 9 17l-5-5'];
const ICON_PLUS = ['M12 5v14', 'M5 12h14'];

const CATEGORIES = [
  'Groenten & fruit',
  'Bakkerij',
  'Zuivel',
  'Kruidenierswaren',
  'Huishouden',
  'Overig',
];

export const renderShopping = (state, actions) => {
  const itemInput = h('input', {
    id: 'shopping-input',
    type: 'text',
    className: 'inline-input',
    placeholder: 'Artikel toevoegen…',
    'aria-label': 'Artikel toevoegen',
    maxlength: '100',
  });
  const qtyInput = h('input', {
    id: 'shopping-qty',
    type: 'text',
    className: 'inline-input is-qty',
    placeholder: 'Aantal',
    'aria-label': 'Aantal',
    maxlength: '30',
  });
  const categorySelect = h(
    'select',
    { id: 'shopping-category', className: 'inline-select', 'aria-label': 'Categorie' },
    CATEGORIES.map((cat) => h('option', { value: cat }, cat)),
  );

  const handleAdd = async (e) => {
    e.preventDefault();
    const item = itemInput.value.trim();
    if (!item) return;
    const qty = qtyInput.value.trim();
    const category = categorySelect.value;
    itemInput.value = '';
    qtyInput.value = '';
    await actions.addRow('Shopping', {
      item,
      qty,
      category,
      addedBy: '',
      done: false,
    });
    const nextInput = document.getElementById('shopping-input');
    if (nextInput) nextInput.focus();
  };

  const groups = new Map();
  let doneCount = 0;
  for (const entry of state.shopping) {
    if (entry.done) doneCount += 1;
    const cat = entry.category || 'Overig';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(entry);
  }

  const orderedCategories = Array.from(groups.keys()).sort((a, b) => {
    const idxA = CATEGORIES.indexOf(a);
    const idxB = CATEGORIES.indexOf(b);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });

  const groupNodes = orderedCategories.map((category) => {
    const items = [...groups.get(category)];
    items.sort((a, b) => Number(a.done) - Number(b.done));

    return h(
      'div',
      { className: 'shopping-group' },
      h('h3', { className: 'subheading' }, category),
      h(
        'ul',
        { className: 'check-list' },
        items.map((entry) =>
          h(
            'li',
            null,
            h(
              'button',
              {
                type: 'button',
                className: entry.done ? 'check-row is-done' : 'check-row',
                dataset: { shoppingId: entry.id },
                'aria-pressed': String(Boolean(entry.done)),
                onClick: () =>
                  actions.updateRow('Shopping', entry.id, { done: !entry.done }),
              },
              h('span', { className: 'check-box', 'aria-hidden': 'true' }, entry.done ? svgIcon(ICON_CHECK, { size: 15 }) : null),
              h('span', { className: 'check-title' }, entry.item),
              entry.qty ? h('span', { className: 'check-qty' }, entry.qty) : null,
            ),
          ),
        ),
      ),
    );
  });

  return h(
    'section',
    { id: 'panel-shopping', className: 'panel panel-shopping', 'aria-labelledby': 'heading-shopping' },
    h(
      'div',
      { className: 'panel-header' },
      h(
        'h2',
        { id: 'heading-shopping', className: 'panel-title' },
        renderPanelSticker(state.styleTheme, 'shopping'),
        h('span', null, 'Boodschappen'),
      ),
      doneCount > 0
        ? h(
            'button',
            {
              id: 'btn-clear-shopping',
              className: 'ghost-btn',
              type: 'button',
              onClick: () => actions.clearDoneShopping(),
            },
            `Afgevinkte wissen (${doneCount})`,
          )
        : null,
    ),
    h(
      'form',
      { className: 'shopping-form', onSubmit: handleAdd },
      itemInput,
      qtyInput,
      categorySelect,
      h(
        'button',
        {
          id: 'btn-add-shopping',
          type: 'submit',
          className: 'primary-btn is-icon',
          'aria-label': 'Toevoegen',
        },
        svgIcon(ICON_PLUS, { size: 18 }),
      ),
    ),
    groupNodes.length > 0
      ? h('div', { className: 'shopping-groups' }, groupNodes)
      : h('p', { className: 'empty-state' }, 'Alles in huis.'),
  );
};
