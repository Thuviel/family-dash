import { config } from './config.js';
import { setAuthNeededHandler, signIn, signOut } from './auth.js';
import { createGoogleBackend } from './api/google.js';
import { createProxyBackend, logoutProxy, probeProxyConfig, unlockProxy } from './api/proxy.js';
import { createDemoBackend } from './data/demo.js';
import { PREFS_KEY, createStore } from './store.js';
import { h, svgIcon } from './lib/dom.js';
import { getThemeBanner, getThemeColor, resolveColorMode, sanitizeStyleTheme } from './lib/themes.js';
import { renderHeader, updateLiveClock } from './views/header.js';
import { renderCalendar, renderEventModal } from './views/calendar.js';
import { renderChores, renderChoreModal } from './views/chores.js';
import { renderShopping } from './views/shopping.js';
import { renderMeals, renderMealModal } from './views/meals.js';
import { renderNotes } from './views/notes.js';
import { renderDates, renderDateModal } from './views/dates.js';
import { renderSettings } from './views/settings.js';

const applyAppearance = (styleTheme, colorMode) => {
  const styleId = sanitizeStyleTheme(styleTheme);
  const resolved = resolveColorMode(colorMode);
  document.documentElement.dataset.style = styleId;
  document.documentElement.dataset.theme = resolved;
  const metaThemeColor = document.querySelector('meta[name="theme-color"]');
  if (metaThemeColor) {
    metaThemeColor.setAttribute('content', getThemeColor(styleId, resolved));
  }
  const sceneImg = document.querySelector('.header-scene');
  const nextBanner = getThemeBanner(styleId, resolved);
  if (sceneImg && nextBanner && sceneImg.getAttribute('src') !== nextBanner) {
    sceneImg.setAttribute('src', nextBanner);
  }
};

// Apply saved theme attributes synchronously before async boot to avoid unstyled flashes.
const applyInitialAppearanceFromStorage = () => {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    const prefs = raw ? JSON.parse(raw) : {};
    applyAppearance(prefs?.styleTheme, prefs?.theme);
  } catch {
    applyAppearance('default', 'auto');
  }
};

const TAB_ITEMS = [
  { id: 'calendar', label: 'Agenda', icon: ['M8 2v4', 'M16 2v4', 'M3 10h18', 'M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z'] },
  { id: 'chores', label: 'Taakjes', icon: ['M9 11l3 3L22 4', 'M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11'] },
  { id: 'shopping', label: 'Winkel', icon: ['M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'] },
  { id: 'meals', label: 'Menu', icon: ['M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2', 'M7 2v20', 'M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3zm0 0v7'] },
  { id: 'more', label: 'Meer', icon: ['M12 12h.01', 'M19 12h.01', 'M5 12h.01'] },
];

const renderUnlockModal = (onUnlocked) => {
  const input = h('input', {
    id: 'unlock-passcode',
    name: 'passcode',
    type: 'password',
    required: true,
    autocomplete: 'current-password',
    placeholder: 'Vul de gezinscode in',
  });
  const errorBox = h('p', { className: 'unlock-error', role: 'alert', hidden: true });
  const submitBtn = h('button', { type: 'submit', className: 'primary-btn' }, 'Ontgrendelen');

  input.addEventListener('input', () => {
    errorBox.hidden = true;
    errorBox.textContent = '';
    input.removeAttribute('aria-invalid');
  });

  const handleSubmit = async (e) => {
    e.preventDefault();
    const code = input.value;
    if (!code) {
      input.focus();
      return;
    }
    submitBtn.disabled = true;
    try {
      const result = await unlockProxy(code);
      if (result.ok) {
        onUnlocked();
        return;
      }
      errorBox.textContent = result.error;
      errorBox.hidden = false;
      input.setAttribute('aria-invalid', 'true');
      input.select();
      input.focus();
    } catch {
      errorBox.textContent = 'Kon geen verbinding maken met de server.';
      errorBox.hidden = false;
    } finally {
      submitBtn.disabled = false;
    }
  };

  return h(
    'div',
    { className: 'modal-backdrop' },
    h(
      'div',
      { className: 'modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'unlock-title' },
      h(
        'form',
        { className: 'modal-form', onSubmit: handleSubmit },
        h('h2', { id: 'unlock-title', className: 'modal-title' }, 'Gezinsplanner ontgrendelen'),
        h('p', { className: 'modal-subtitle' }, 'Voer de gezinscode eenmalig in op dit toestel.'),
        h('label', { className: 'field', for: 'unlock-passcode' }, h('span', null, 'Gezinscode'), input),
        errorBox,
        h('div', { className: 'modal-actions' }, submitBtn),
      ),
    ),
  );
};

const boot = async () => {
  const params = new URLSearchParams(location.search);
  const forcedDemo = params.has('demo');
  const proxyConfig = forcedDemo ? null : await probeProxyConfig();

  let store = null;
  let pendingReload = false;
  const initialBuildVersion = proxyConfig?.buildVersion || '';

  const isUserBusy = () => {
    const state = store ? store.getState() : null;
    if (state?.activeModal || state?.settingsOpen) return true;
    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
      return true;
    }
    const inlineInputs = document.querySelectorAll('#shopping-input, #shopping-qty, #note-input');
    for (const el of inlineInputs) {
      if (el.value && el.value.trim() !== '') return true;
    }
    return false;
  };

  const reloadIfIdle = () => {
    if (!pendingReload) return;
    if (!isUserBusy()) {
      location.reload();
    }
  };

  const handleServerVersion = (version) => {
    if (!initialBuildVersion || !version || version === initialBuildVersion) return;
    pendingReload = true;
    reloadIfIdle();
  };

  const triggerAuthNeeded = () => {
    if (store) store.actions.setAuthNeeded(true);
  };

  let backend;
  let pollMinutes = config.pollMinutes;

  if (proxyConfig) {
    backend = createProxyBackend({
      onAuthNeeded: triggerAuthNeeded,
      onVersion: handleServerVersion,
    });
    pollMinutes = proxyConfig.pollMinutes || config.pollMinutes;
  } else if (forcedDemo || !config.clientId) {
    backend = createDemoBackend();
  } else {
    backend = createGoogleBackend({ clientId: config.clientId, sheetName: config.sheetName });
  }

  store = createStore(backend, { pollMinutes });
  const { actions } = store;

  setAuthNeededHandler(triggerAuthNeeded);

  const handleSignIn = async () => {
    try {
      await signIn(config.clientId);
      actions.setAuthNeeded(false);
      await actions.refresh();
    } catch {
      actions.setAuthNeeded(true);
    }
  };

  const handleSignOut = async () => {
    store.stopPolling();
    actions.clearCache();
    if (backend.mode === 'proxy') {
      await logoutProxy();
    } else {
      await signOut();
    }
    location.reload();
  };

  const handleToggleTheme = () => {
    const current = document.documentElement.dataset.theme || 'light';
    actions.setTheme(current === 'dark' ? 'light' : 'dark');
  };

  const renderBottomNav = (state) => {
    return h(
      'nav',
      { className: 'bottom-nav', 'aria-label': 'Hoofdnavigatie' },
      TAB_ITEMS.map((tab) =>
        h(
          'button',
          {
            id: `tab-${tab.id}`,
            type: 'button',
            className: state.activeTab === tab.id ? 'nav-tab is-active' : 'nav-tab',
            'aria-current': state.activeTab === tab.id ? 'page' : null,
            onClick: () => actions.setActiveTab(tab.id),
          },
          svgIcon(tab.icon, { size: 22 }),
          h('span', null, tab.label),
        ),
      ),
    );
  };

  const renderActiveModal = (state) => {
    const modal = state.activeModal;
    if (!modal) return null;
    let content = null;
    if (modal.type === 'event') content = renderEventModal(state, actions);
    if (modal.type === 'chore') content = renderChoreModal(state, actions);
    if (modal.type === 'meal') content = renderMealModal(state, actions, modal);
    if (modal.type === 'date') content = renderDateModal(state, actions);
    if (!content) return null;

    return h(
      'div',
      {
        className: 'modal-backdrop',
        onClick: (e) => {
          if (e.target === e.currentTarget) actions.closeModal();
        },
      },
      h('div', { className: 'modal-card', role: 'dialog', 'aria-modal': 'true' }, content),
    );
  };

  const handleProxyUnlocked = async () => {
    actions.setAuthNeeded(false);
    await actions.refresh();
    store.startPolling();
  };

  const root = document.getElementById('app');
  let lastEditingMemberId = null;
  let lastUnlockVisible = false;

  const render = (state) => {
    applyAppearance(state.styleTheme, state.theme);

    const banners = [];
    if (state.authNeeded && state.mode === 'google') {
      banners.push(
        h(
          'button',
          { id: 'banner-reconnect', type: 'button', className: 'banner is-auth', onClick: handleSignIn },
          'Sessie verlopen — tik om opnieuw te verbinden met Google.',
        ),
      );
    }
    if (state.error) {
      banners.push(h('div', { className: 'banner is-error', role: 'alert' }, state.error));
    }

    const main = h(
      'main',
      { className: 'dashboard', dataset: { activeTab: state.activeTab } },
      renderCalendar(state, actions),
      renderChores(state, actions),
      renderShopping(state, actions),
      renderMeals(state, actions),
      renderNotes(state, actions),
      renderDates(state, actions),
    );

    const showUnlock = state.mode === 'proxy' && state.authNeeded;
    const nodes = [
      renderHeader(state, actions, { onToggleTheme: handleToggleTheme }),
      banners.length > 0 ? h('div', { className: 'banners' }, banners) : null,
      main,
      renderBottomNav(state),
      state.settingsOpen
        ? renderSettings(state, actions, { onSignIn: handleSignIn, onSignOut: handleSignOut })
        : null,
      renderActiveModal(state),
      showUnlock ? renderUnlockModal(handleProxyUnlocked) : null,
    ].filter(Boolean);

    const previousDrawer = root.querySelector('#settings-drawer');
    const drawerScrollTop = previousDrawer ? previousDrawer.scrollTop : 0;

    root.replaceChildren(...nodes);

    const nextDrawer = root.querySelector('#settings-drawer');
    if (nextDrawer && drawerScrollTop > 0) {
      nextDrawer.scrollTop = drawerScrollTop;
    }

    if (showUnlock && !lastUnlockVisible) {
      const unlockInput = root.querySelector('#unlock-passcode');
      if (unlockInput) unlockInput.focus();
    } else if (state.activeModal) {
      const firstInput = root.querySelector('.modal-card input, .modal-card select');
      if (firstInput) firstInput.focus();
    } else if (state.editingMemberId && state.editingMemberId !== lastEditingMemberId) {
      const editForm = root.querySelector('.member-edit-form');
      const editInput = root.querySelector('#edit-member-emoji');
      if (editInput) editInput.focus();
      if (editForm) editForm.scrollIntoView({ block: 'nearest' });
    }
    lastEditingMemberId = state.editingMemberId;
    lastUnlockVisible = showUnlock;
    if (pendingReload) {
      setTimeout(reloadIfIdle, 0);
    }
  };

  // Keep the screen awake on wall-mounted tablets when supported.
  let wakeLock = null;
  const requestWakeLock = async () => {
    if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch {
      // Ignore denied wake lock requests.
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      updateLiveClock();
      const current = store.getState();
      applyAppearance(current.styleTheme, current.theme);
      requestWakeLock();
      if (backend.mode !== 'demo' && !current.authNeeded) {
        actions.refresh();
      }
    } else if (wakeLock) {
      wakeLock.release().catch(() => {});
      wakeLock = null;
    }
  });

  document.addEventListener('focusout', () => {
    if (pendingReload) {
      setTimeout(reloadIfIdle, 100);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const current = store.getState();
      if (current.activeModal) {
        actions.closeModal();
      } else if (current.editingMemberId) {
        actions.setEditingMember(null);
      } else {
        actions.closeSettings();
      }
    }
  });

  store.subscribe(render);
  render(store.getState());
  setInterval(() => {
    updateLiveClock();
    const current = store.getState();
    applyAppearance(current.styleTheme, current.theme);
  }, 15_000);
  requestWakeLock();

  if (backend.mode === 'demo') {
    actions.refresh();
  } else if (proxyConfig && !proxyConfig.authenticated) {
    actions.setAuthNeeded(true);
  } else {
    actions.refresh().catch(() => {});
    store.startPolling();
  }
};

applyInitialAppearanceFromStorage();
boot();
