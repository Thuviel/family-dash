import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_STYLE_THEME,
  STYLE_THEMES,
  getStyleTheme,
  getThemeBanner,
  getThemeColor,
  resolveColorMode,
  sanitizeColorMode,
  sanitizeStyleTheme,
} from '../../src/js/lib/themes.js';

const HEX_RE = /^#[0-9a-f]{6}$/;

describe('themes', () => {
  it('defines Standaard, Pokémon, and Mario with valid swatch metadata', () => {
    const ids = STYLE_THEMES.map((t) => t.id);
    assert.deepEqual(ids, ['default', 'pokemon', 'mario']);

    for (const theme of STYLE_THEMES) {
      assert.ok(theme.label.length > 0);
      assert.ok(theme.description.length > 0);
      assert.equal(theme.swatches.length, 4);
      for (const hex of theme.swatches) {
        assert.match(hex, HEX_RE, `Invalid swatch ${hex} in ${theme.id}`);
      }
      assert.match(theme.themeColor.light, HEX_RE);
      assert.match(theme.themeColor.dark, HEX_RE);
      assert.ok(Array.isArray(theme.icon) && theme.icon.length > 0);
    }
  });

  it('sanitizes style theme IDs and falls back to default', () => {
    assert.equal(sanitizeStyleTheme('pokemon'), 'pokemon');
    assert.equal(sanitizeStyleTheme('  MARIO '), 'mario');
    assert.equal(sanitizeStyleTheme('default'), DEFAULT_STYLE_THEME);
    assert.equal(sanitizeStyleTheme('zelda'), DEFAULT_STYLE_THEME);
    assert.equal(sanitizeStyleTheme(''), DEFAULT_STYLE_THEME);
    assert.equal(sanitizeStyleTheme(null), DEFAULT_STYLE_THEME);
  });

  it('sanitizes and resolves light, dark, and scheduled automatic modes', () => {
    assert.equal(sanitizeColorMode('light'), 'light');
    assert.equal(sanitizeColorMode('DARK'), 'dark');
    assert.equal(sanitizeColorMode('unknown'), 'auto');

    assert.equal(resolveColorMode('light', new Date(2026, 11, 22, 23, 0)), 'light');
    assert.equal(resolveColorMode('dark', new Date(2026, 11, 22, 12, 0)), 'dark');
    assert.equal(resolveColorMode('auto', new Date(2026, 11, 22, 21, 59)), 'light');
    assert.equal(resolveColorMode('auto', new Date(2026, 11, 22, 22, 0)), 'dark');
    assert.equal(resolveColorMode('auto', new Date(2026, 11, 22, 5, 59)), 'dark');
    assert.equal(resolveColorMode('auto', new Date(2026, 11, 22, 6, 0)), 'light');
  });

  it('returns matching browser theme-color values per style and mode', () => {
    assert.equal(getStyleTheme('pokemon').label, 'Pokémon');
    assert.equal(getThemeColor('pokemon', 'light'), '#c81e1e');
    assert.equal(getThemeColor('pokemon', 'dark'), '#0c1322');
    assert.equal(getThemeColor('mario', 'light'), '#cf2017');
    assert.equal(getThemeColor('mario', 'dark'), '#11162a');
    assert.equal(getThemeColor('invalid', 'light'), '#c2593f');
  });

  it('returns illustrated banner paths for Pokémon and Mario themes', () => {
    assert.equal(getThemeBanner('default', 'light'), '');
    assert.equal(getThemeBanner('default', 'dark'), '');
    assert.equal(getThemeBanner('pokemon', 'light'), './assets/themes/pokemon-light.webp');
    assert.equal(getThemeBanner('pokemon', 'dark'), './assets/themes/pokemon-dark.webp');
    assert.equal(getThemeBanner('mario', 'light'), './assets/themes/mario-light.webp');
    assert.equal(getThemeBanner('mario', 'dark'), './assets/themes/mario-dark.webp');
    assert.equal(getThemeBanner('unknown', 'light'), '');
  });
});
