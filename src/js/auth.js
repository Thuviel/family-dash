// Google Identity Services token client for a static client-side app.
// TODO(security): Access tokens are kept only in memory because this is a static app with no backend to set HttpOnly cookies. Do not persist tokens in localStorage or sessionStorage.
const GIS_URL = 'https://accounts.google.com/gsi/client';
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/drive.file',
].join(' ');

const REFRESH_BUFFER_MS = 5 * 60 * 1000;

let gisLoadPromise = null;
let tokenClient = null;
let currentToken = '';
let tokenExpiresAt = 0;
let pendingTokenPromise = null;
let pendingResolve = null;
let pendingReject = null;
let onAuthNeeded = null;

export const setAuthNeededHandler = (handler) => {
  onAuthNeeded = handler;
};

export const hasValidToken = () => {
  return Boolean(currentToken) && Date.now() < tokenExpiresAt - REFRESH_BUFFER_MS;
};

export const loadGis = () => {
  if (globalThis.google?.accounts?.oauth2) {
    return Promise.resolve();
  }
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = GIS_URL;
    script.async = true;
    script.defer = true;
    script.addEventListener('load', () => resolve(), { once: true });
    script.addEventListener(
      'error',
      () => {
        gisLoadPromise = null;
        reject(new Error('Could not load Google Identity Services.'));
      },
      { once: true },
    );
    document.head.appendChild(script);
  });

  return gisLoadPromise;
};

const ensureClient = async (clientId) => {
  if (!clientId) {
    throw new Error('Missing OAuth client ID.');
  }
  await loadGis();
  if (tokenClient) return tokenClient;

  tokenClient = globalThis.google.accounts.oauth2.initTokenClient({
    client_id: clientId,
    scope: SCOPES,
    callback: (response) => {
      if (response.error) {
        currentToken = '';
        tokenExpiresAt = 0;
        const err = new Error(response.error);
        if (pendingReject) pendingReject(err);
      } else {
        currentToken = response.access_token || '';
        const expiresInSec = Number(response.expires_in || 3600);
        tokenExpiresAt = Date.now() + expiresInSec * 1000;
        if (pendingResolve) pendingResolve(currentToken);
      }
      pendingResolve = null;
      pendingReject = null;
    },
    error_callback: (err) => {
      const error = new Error(err?.type || 'auth_popup_error');
      if (pendingReject) pendingReject(error);
      pendingResolve = null;
      pendingReject = null;
    },
  });

  return tokenClient;
};

const requestToken = (clientId, prompt) => {
  if (pendingTokenPromise) return pendingTokenPromise;
  // Deduplicate concurrent token requests so parallel API calls share one popup.
  pendingTokenPromise = (async () => {
    try {
      const client = await ensureClient(clientId);
      return await new Promise((resolve, reject) => {
        pendingResolve = resolve;
        pendingReject = reject;
        client.requestAccessToken({ prompt });
      });
    } finally {
      pendingTokenPromise = null;
    }
  })();
  return pendingTokenPromise;
};

export const signIn = async (clientId) => {
  return requestToken(clientId, 'consent');
};

export const getToken = async (clientId, { forceRefresh = false } = {}) => {
  if (!forceRefresh && hasValidToken()) {
    return currentToken;
  }
  try {
    return await requestToken(clientId, '');
  } catch (err) {
    currentToken = '';
    tokenExpiresAt = 0;
    if (onAuthNeeded) onAuthNeeded();
    throw err;
  }
};

export const clearToken = () => {
  currentToken = '';
  tokenExpiresAt = 0;
};

export const signOut = async () => {
  const tokenToRevoke = currentToken;
  clearToken();
  if (!tokenToRevoke || !globalThis.google?.accounts?.oauth2?.revoke) {
    return;
  }
  await new Promise((resolve) => {
    globalThis.google.accounts.oauth2.revoke(tokenToRevoke, () => resolve());
  });
};
