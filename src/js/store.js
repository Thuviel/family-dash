import { createId } from './lib/id.js';
import { DEFAULT_STYLE_THEME, sanitizeColorMode, sanitizeStyleTheme } from './lib/themes.js';

const CACHE_KEY = 'family-dash:snapshot:v1';
export const PREFS_KEY = 'family-dash:prefs:v1';

const TAB_TO_KEY = {
  Members: 'members',
  Chores: 'chores',
  Shopping: 'shopping',
  Meals: 'meals',
  Notes: 'notes',
  Dates: 'dates',
};

const readJsonStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeJsonStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted browsing modes.
  }
};

export const createStore = (backend, { pollMinutes = 5 } = {}) => {
  const isDemo = backend.mode === 'demo';
  const prefs = readJsonStorage(PREFS_KEY, {
    enabledCalendars: [],
    theme: 'auto',
    styleTheme: DEFAULT_STYLE_THEME,
  });
  const cached = isDemo ? null : readJsonStorage(CACHE_KEY, null);

  let state = {
    mode: backend.mode,
    loading: false,
    syncStatus: isDemo ? 'demo' : cached ? 'cached' : 'idle',
    lastSyncedAt: cached?.lastSyncedAt || null,
    authNeeded: false,
    error: '',
    spreadsheetUrl: cached?.spreadsheetUrl || '',
    calendars: cached?.calendars || [],
    events: cached?.events || [],
    members: cached?.members || [],
    chores: cached?.chores || [],
    shopping: cached?.shopping || [],
    meals: cached?.meals || [],
    notes: cached?.notes || [],
    dates: cached?.dates || [],
    enabledCalendars: Array.isArray(prefs.enabledCalendars) ? prefs.enabledCalendars : [],
    theme: sanitizeColorMode(prefs.theme),
    styleTheme: sanitizeStyleTheme(prefs.styleTheme),
    activeTab: 'calendar',
    settingsOpen: false,
    editingMemberId: null,
    activeModal: null,
    choreFilter: 'all',
  };

  const listeners = new Set();
  let pollTimer = null;
  let errorTimer = null;

  const notify = () => {
    for (const listener of listeners) {
      listener(state);
    }
  };

  const setState = (patch) => {
    state = { ...state, ...patch };
    notify();
  };

  const persistSnapshot = () => {
    if (isDemo) return;
    writeJsonStorage(CACHE_KEY, {
      lastSyncedAt: state.lastSyncedAt,
      spreadsheetUrl: state.spreadsheetUrl,
      calendars: state.calendars,
      events: state.events,
      members: state.members,
      chores: state.chores,
      shopping: state.shopping,
      meals: state.meals,
      notes: state.notes,
      dates: state.dates,
    });
  };

  const persistPrefs = () => {
    writeJsonStorage(PREFS_KEY, {
      enabledCalendars: state.enabledCalendars,
      theme: state.theme,
      styleTheme: state.styleTheme,
    });
  };

  const showError = (message) => {
    clearTimeout(errorTimer);
    setState({ error: message });
    errorTimer = setTimeout(() => {
      setState({ error: '' });
    }, 6000);
  };

  const refresh = async () => {
    setState({ loading: true, syncStatus: isDemo ? 'demo' : 'syncing' });
    try {
      const enabled = state.enabledCalendars.length > 0 ? state.enabledCalendars : null;
      const snapshot = await backend.load(enabled);
      setState({
        ...snapshot,
        loading: false,
        authNeeded: false,
        syncStatus: isDemo ? 'demo' : 'ok',
        lastSyncedAt: new Date().toISOString(),
        error: '',
      });
      persistSnapshot();
    } catch {
      setState({
        loading: false,
        syncStatus: state.lastSyncedAt ? 'offline' : 'error',
      });
      if (!state.authNeeded) {
        showError('Kon gegevens niet ophalen. Controleer je verbinding.');
      }
    }
  };

  const optimisticMutate = async (tab, updater, remoteCall, errorMessage) => {
    const key = TAB_TO_KEY[tab];
    const previous = state[key];
    setState({ [key]: updater(previous) });
    try {
      await remoteCall();
      if (!isDemo) {
        await refresh();
      }
    } catch {
      setState({ [key]: previous });
      showError(errorMessage);
    }
  };

  const actions = {
    refresh,

    setAuthNeeded(needed) {
      setState({ authNeeded: Boolean(needed) });
    },

    setActiveTab(tab) {
      setState({ activeTab: tab });
    },

    setChoreFilter(memberName) {
      setState({ choreFilter: memberName });
    },

    openSettings() {
      setState({ settingsOpen: true });
    },

    closeSettings() {
      setState({ settingsOpen: false, editingMemberId: null });
    },

    setEditingMember(memberId) {
      setState({ editingMemberId: memberId || null });
    },

    openModal(modal) {
      setState({ activeModal: modal });
    },

    closeModal() {
      setState({ activeModal: null });
    },

    setTheme(theme) {
      setState({ theme: sanitizeColorMode(theme) });
      persistPrefs();
    },

    setStyleTheme(styleTheme) {
      setState({ styleTheme: sanitizeStyleTheme(styleTheme) });
      persistPrefs();
    },

    async toggleCalendar(calendarId) {
      const allIds = state.calendars.map((c) => c.id);
      const current = state.enabledCalendars.length > 0 ? [...state.enabledCalendars] : allIds;
      const exists = current.includes(calendarId);
      const next = exists ? current.filter((id) => id !== calendarId) : [...current, calendarId];
      if (next.length === 0) return;
      const normalized = next.length === allIds.length ? [] : next;
      setState({ enabledCalendars: normalized });
      persistPrefs();
      await refresh();
    },

    async addRow(tab, fields) {
      const item = { id: createId(), ...fields };
      await optimisticMutate(
        tab,
        (list) => [...list, item],
        () => backend.addRow(tab, item),
        'Kon item niet opslaan.',
      );
      return item;
    },

    async updateRow(tab, id, patch) {
      if (tab === 'Members' && patch.name) {
        const previousMember = state.members.find((item) => item.id === id);
        if (previousMember && state.choreFilter === previousMember.name && patch.name !== previousMember.name) {
          setState({ choreFilter: patch.name });
        }
      }
      await optimisticMutate(
        tab,
        (list) => list.map((item) => (item.id === id ? { ...item, ...patch, id } : item)),
        () => backend.updateRow(tab, id, patch),
        'Kon wijziging niet opslaan.',
      );
    },

    async deleteRow(tab, id) {
      if (tab === 'Members' && state.editingMemberId === id) {
        setState({ editingMemberId: null });
      }
      await optimisticMutate(
        tab,
        (list) => list.filter((item) => item.id !== id),
        () => backend.deleteRow(tab, id),
        'Kon item niet verwijderen.',
      );
    },

    async clearDoneShopping() {
      const doneItems = state.shopping.filter((item) => item.done);
      if (doneItems.length === 0) return;
      const previous = state.shopping;
      setState({ shopping: previous.filter((item) => !item.done) });
      try {
        for (const item of doneItems) {
          await backend.deleteRow('Shopping', item.id);
        }
        if (!isDemo) {
          await refresh();
        }
      } catch {
        setState({ shopping: previous });
        showError('Kon afgevinkte artikelen niet wissen.');
      }
    },

    async addEvent(calendarId, payload) {
      const tempId = `temp-${createId()}`;
      const previous = state.events;
      const optimistic = { id: tempId, calendarId, ...payload };
      setState({
        events: [...previous, optimistic].sort((a, b) => a.start.localeCompare(b.start)),
      });
      try {
        const created = await backend.addEvent(calendarId, payload);
        setState({
          events: state.events
            .map((ev) => (ev.id === tempId ? created : ev))
            .sort((a, b) => a.start.localeCompare(b.start)),
        });
        persistSnapshot();
      } catch {
        setState({ events: previous });
        showError('Kon afspraak niet toevoegen.');
      }
    },

    clearCache() {
      try {
        localStorage.removeItem(CACHE_KEY);
      } catch {
        // Ignore storage errors.
      }
    },
  };

  const startPolling = () => {
    if (isDemo || pollTimer) return;
    const intervalMs = Math.max(1, Number(pollMinutes || 5)) * 60_000;
    pollTimer = setInterval(() => {
      if (document.visibilityState === 'visible' && !state.authNeeded) {
        refresh();
      }
    }, intervalMs);
  };

  const stopPolling = () => {
    clearInterval(pollTimer);
    pollTimer = null;
  };

  return {
    getState: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    actions,
    startPolling,
    stopPolling,
  };
};
