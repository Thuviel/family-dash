// Visual style theme registry and light/dark mode helpers.
export const DEFAULT_STYLE_THEME = 'default';

export const STYLE_THEMES = [
  {
    id: 'default',
    label: 'Standaard',
    description: 'Warm papier en terracotta',
    swatches: ['#f4f0e8', '#c2593f', '#4d7c6f', '#3d6889'],
    themeColor: { light: '#c2593f', dark: '#161513' },
    banner: null,
    icon: [
      'M3 10.5 12 3l9 7.5',
      'M5 9.5V20h14V9.5',
      'M9 20v-6h6v6',
    ],
  },
  {
    id: 'pokemon',
    label: 'Pokémon',
    description: 'Pokédex-rood, kobalt en bliksemgeel',
    swatches: ['#edf2f9', '#c81e1e', '#1d4ed8', '#eab308'],
    themeColor: { light: '#c81e1e', dark: '#0c1322' },
    banner: {
      light: './assets/themes/pokemon-light.webp',
      dark: './assets/themes/pokemon-dark.webp',
    },
    icon: [
      'M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20',
      'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
      'M2 12h7',
      'M15 12h7',
    ],
  },
  {
    id: 'mario',
    label: 'Mario',
    description: 'Paddenstoelenrijk, muntengoud en buisgroen',
    swatches: ['#dff0fc', '#cf2017', '#15803d', '#d99700'],
    themeColor: { light: '#cf2017', dark: '#11162a' },
    banner: {
      light: './assets/themes/mario-light.webp',
      dark: './assets/themes/mario-dark.webp',
    },
    icon: [
      'M12 2.5 14.9 8.4l6.5.9-4.7 4.6 1.1 6.5L12 17.3l-5.8 3.1 1.1-6.5-4.7-4.6 6.5-.9Z',
    ],
  },
];

const THEME_BY_ID = new Map(STYLE_THEMES.map((item) => [item.id, item]));
const VALID_COLOR_MODES = new Set(['auto', 'light', 'dark']);

export const sanitizeStyleTheme = (value) => {
  const key = String(value || '').trim().toLowerCase();
  return THEME_BY_ID.has(key) ? key : DEFAULT_STYLE_THEME;
};

export const sanitizeColorMode = (value) => {
  const key = String(value || '').trim().toLowerCase();
  return VALID_COLOR_MODES.has(key) ? key : 'auto';
};

export const getStyleTheme = (value) => {
  return THEME_BY_ID.get(sanitizeStyleTheme(value)) || STYLE_THEMES[0];
};

export const resolveColorMode = (mode, now = new Date()) => {
  const normalized = sanitizeColorMode(mode);
  if (normalized === 'light' || normalized === 'dark') return normalized;
  const hour = now.getHours();
  return hour >= 22 || hour < 6 ? 'dark' : 'light';
};

export const getThemeColor = (styleId, resolvedMode) => {
  const style = getStyleTheme(styleId);
  return resolvedMode === 'dark' ? style.themeColor.dark : style.themeColor.light;
};

export const getThemeBanner = (styleId, resolvedMode) => {
  const style = getStyleTheme(styleId);
  if (!style.banner) return '';
  return resolvedMode === 'dark' ? style.banner.dark : style.banner.light;
};
