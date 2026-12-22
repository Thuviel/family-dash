// Backend adapter for the Cloud Run server that refreshes Google OAuth tokens server-side.
export const probeProxyConfig = async () => {
  try {
    const response = await fetch('/api/config', {
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!response.ok) return null;
    const data = await response.json();
    if (data?.mode !== 'proxy') return null;
    return data;
  } catch {
    return null;
  }
};

export const unlockProxy = async (passcode) => {
  const response = await fetch('/api/unlock', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ passcode }),
  });
  if (response.ok) {
    return { ok: true, error: '' };
  }
  if (response.status === 429) {
    return { ok: false, error: 'Te veel pogingen. Wacht even en probeer opnieuw.' };
  }
  return { ok: false, error: 'Onjuiste code. Probeer opnieuw.' };
};

export const logoutProxy = async () => {
  await fetch('/api/logout', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
};

export const createProxyBackend = ({ onAuthNeeded, onVersion } = {}) => {
  const requestJson = async (url, options = {}) => {
    const headers = new Headers(options.headers || {});
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'same-origin',
      cache: 'no-store',
    });
    if (response.status === 401) {
      if (onAuthNeeded) onAuthNeeded();
      throw new Error('Authentication required.');
    }
    if (!response.ok) {
      throw new Error(`Server request failed with status ${response.status}.`);
    }
    return response.json();
  };

  return {
    mode: 'proxy',

    async load(enabledCalendarIds = null) {
      const params = new URLSearchParams();
      if (Array.isArray(enabledCalendarIds) && enabledCalendarIds.length > 0) {
        params.set('calendars', enabledCalendarIds.join(','));
      }
      const query = params.toString();
      const data = await requestJson(query ? `/api/load?${query}` : '/api/load');
      if (data?.buildVersion && onVersion) {
        onVersion(data.buildVersion);
      }
      return data;
    },

    async addRow(tab, item) {
      return requestJson('/api/rows', {
        method: 'POST',
        body: JSON.stringify({ tab, item }),
      });
    },

    async updateRow(tab, id, patch) {
      return requestJson('/api/rows', {
        method: 'PUT',
        body: JSON.stringify({ tab, id, patch }),
      });
    },

    async deleteRow(tab, id) {
      await requestJson('/api/rows', {
        method: 'DELETE',
        body: JSON.stringify({ tab, id }),
      });
    },

    async addEvent(calendarId, payload) {
      return requestJson('/api/events', {
        method: 'POST',
        body: JSON.stringify({ calendarId, payload }),
      });
    },
  };
};
