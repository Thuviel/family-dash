import { h, svgIcon } from '../lib/dom.js';
import { formatClock, formatFullDate, formatTime } from '../lib/date.js';
import { getStyleTheme, getThemeBanner, resolveColorMode } from '../lib/themes.js';

const ICON_REFRESH = [
  'M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8',
  'M3 3v5h5',
  'M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16',
  'M21 21v-5h-5',
];

const ICON_SETTINGS = [
  'M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z',
  'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
];

const ICON_MOON = ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z'];

const capitalize = (text) => (text ? text[0].toUpperCase() + text.slice(1) : '');

const getSyncLabel = (state) => {
  if (state.mode === 'demo') return 'Demo';
  if (state.syncStatus === 'syncing') return 'Bezig met synchroniseren…';
  if (state.syncStatus === 'offline') return 'Offline — opgeslagen gegevens';
  if (state.syncStatus === 'error') return 'Synchronisatie mislukt';
  if (state.lastSyncedAt) return `Bijgewerkt om ${formatTime(state.lastSyncedAt)}`;
  return 'Niet aangemeld';
};

export const renderHeader = (state, actions, { onToggleTheme }) => {
  const now = new Date();
  const statusClass =
    state.syncStatus === 'offline' || state.syncStatus === 'error'
      ? 'sync-pill is-warn'
      : state.mode === 'demo'
        ? 'sync-pill is-demo'
        : 'sync-pill';

  const activeStyle = getStyleTheme(state.styleTheme);
  const showBrandEmblem = activeStyle.id !== 'default';
  const resolvedMode = resolveColorMode(state.theme, now);
  const bannerSrc = getThemeBanner(activeStyle.id, resolvedMode);

  return h(
    'header',
    { className: bannerSrc ? 'app-header has-scene' : 'app-header' },
    bannerSrc
      ? h(
          'div',
          { className: 'header-scene-wrap', 'aria-hidden': 'true' },
          h('img', {
            className: 'header-scene',
            src: bannerSrc,
            alt: '',
            width: '1280',
            height: '720',
            decoding: 'async',
          }),
        )
      : null,
    h(
      'div',
      { className: 'header-content' },
      activeStyle.id === 'pokemon'
        ? h(
            'span',
            { className: 'pokedex-lights', 'aria-hidden': 'true' },
            h('span', { className: 'pokedex-lens' }),
            h('span', { className: 'pokedex-dot is-red' }),
            h('span', { className: 'pokedex-dot is-yellow' }),
            h('span', { className: 'pokedex-dot is-green' }),
          )
        : null,
      h(
        'div',
        { className: 'header-clock-group' },
        h('time', { id: 'live-clock', className: 'live-clock', dateTime: now.toISOString() }, formatClock(now)),
        h(
          'div',
          { className: 'header-date-group' },
          h('h1', { id: 'live-date', className: 'live-date' }, capitalize(formatFullDate(now))),
          h(
            'span',
            { className: 'brand-subtitle-row' },
            showBrandEmblem
              ? h('span', { className: 'brand-emblem', 'aria-hidden': 'true' }, svgIcon(activeStyle.icon, { size: 15 }))
              : null,
            h('span', { className: 'brand-subtitle' }, 'Gezinsplanner'),
          ),
        ),
      ),
      h(
        'div',
        { className: 'header-actions' },
        h('span', { className: statusClass, id: 'sync-status', role: 'status' }, getSyncLabel(state)),
        h(
          'button',
          {
            id: 'btn-theme',
            className: 'icon-btn',
            type: 'button',
            'aria-label': 'Thema wisselen',
            title: 'Thema wisselen',
            onClick: onToggleTheme,
          },
          svgIcon(ICON_MOON),
        ),
        h(
          'button',
          {
            id: 'btn-refresh',
            className: state.loading ? 'icon-btn is-spinning' : 'icon-btn',
            type: 'button',
            'aria-label': 'Nu vernieuwen',
            title: 'Nu vernieuwen',
            disabled: state.loading,
            onClick: () => actions.refresh(),
          },
          svgIcon(ICON_REFRESH),
        ),
        h(
          'button',
          {
            id: 'btn-settings',
            className: 'icon-btn',
            type: 'button',
            'aria-label': 'Instellingen',
            title: 'Instellingen',
            onClick: () => actions.openSettings(),
          },
          svgIcon(ICON_SETTINGS),
        ),
      ),
    ),
  );
};

export const updateLiveClock = () => {
  const clockEl = document.getElementById('live-clock');
  const dateEl = document.getElementById('live-date');
  const now = new Date();
  if (clockEl) {
    clockEl.textContent = formatClock(now);
    clockEl.setAttribute('dateTime', now.toISOString());
  }
  if (dateEl) {
    dateEl.textContent = capitalize(formatFullDate(now));
  }
};
