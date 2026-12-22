import { getToken } from '../auth.js';

const MAX_RETRIES = 3;

export class ApiError extends Error {
  constructor(message, status, code = '') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const assertHttpsUrl = (url) => {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:') {
    throw new ApiError('API requests must use HTTPS.', 0, 'insecure_url');
  }
};

export const apiFetch = async (clientId, url, options = {}) => {
  assertHttpsUrl(url);
  let forceRefresh = false;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    const token = await getToken(clientId, { forceRefresh });
    forceRefresh = false;

    const headers = new Headers(options.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(url, {
      ...options,
      headers,
      cache: 'no-store',
    });

    if (response.status === 401 && attempt === 0) {
      forceRefresh = true;
      continue;
    }

    if ((response.status === 429 || response.status >= 500) && attempt < MAX_RETRIES) {
      await wait(400 * 2 ** attempt);
      continue;
    }

    if (!response.ok) {
      throw new ApiError(`API request failed with status ${response.status}.`, response.status);
    }

    if (response.status === 204) return null;
    return response.json();
  }

  throw new ApiError('API request failed after retries.', 0);
};
