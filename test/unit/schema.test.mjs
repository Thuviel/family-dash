import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COLOR,
  TABS,
  objectToRow,
  parseTabValues,
  rowToObject,
  sanitizeColor,
} from '../../src/js/data/schema.js';

describe('schema', () => {
  it('round-trips every tab cleanly', () => {
    const samples = {
      Members: { id: 'm-1', name: 'Sofie', color: '#C2593F', emoji: '🌿', calendarId: 'cal-1' },
      Chores: { id: 'c-1', title: 'Tafel dekken', assignee: 'Milo', repeat: 'daily', due: '2026-12-22', lastDone: '2026-12-21', points: 10 },
      Shopping: { id: 's-1', item: 'Melk', qty: '2 L', category: 'Zuivel', addedBy: 'Bram', done: true },
      Meals: { id: 'ml-1', date: '2026-12-22', slot: 'dinner', meal: 'Stoemp', cook: 'Sofie', notes: 'Extra wortel' },
      Notes: { id: 'n-1', text: 'Zwemzak inpakken', author: 'Sofie', pinned: false, created: '2026-12-22', expires: '' },
      Dates: { id: 'd-1', type: 'birthday', title: 'Noor', date: '2017-01-02', member: 'Noor' },
    };

    for (const tab of Object.keys(TABS)) {
      const row = objectToRow(tab, samples[tab]);
      const parsed = rowToObject(tab, row);
      const expected = { ...samples[tab] };
      if (tab === 'Members') expected.color = '#c2593f';
      assert.deepEqual(parsed, expected);
    }
  });

  it('sanitizes invalid colors to the default hex color', () => {
    assert.equal(sanitizeColor('#4D7C6F'), '#4d7c6f');
    assert.equal(sanitizeColor('red; background:url(x)'), DEFAULT_COLOR);
    assert.equal(sanitizeColor(''), DEFAULT_COLOR);
  });

  it('skips header row, blank rows, and rows without an id', () => {
    const values = [
      TABS.Shopping,
      ['s-1', 'Brood', '1', 'Bakkerij', 'Bram', 'ja'],
      ['', '   ', ''],
      ['', 'Missing id', '1', 'Overig', '', 'FALSE'],
      ['s-2', 'Kaas', '200 g', 'Zuivel', 'Sofie', 'FALSE'],
    ];
    const items = parseTabValues('Shopping', values);
    assert.equal(items.length, 2);
    assert.equal(items[0].done, true);
    assert.equal(items[1].done, false);
  });
});
