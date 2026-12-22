import crypto from 'node:crypto';
import http from 'node:http';

const PORT = Number(process.env.OAUTH_CALLBACK_PORT || 8089);
const REDIRECT_URI = `http://localhost:${PORT}/auth/callback`;
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/drive.file',
].join(' ');

const clientId = process.env.GOOGLE_CLIENT_ID || '';
const clientSecret = process.env.GOOGLE_CLIENT_SECRET || '';

if (!clientId || !clientSecret) {
  console.error('Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables first.');
  process.exit(1);
}

const stateNonce = crypto.randomBytes(24).toString('hex');

const authParams = new URLSearchParams({
  client_id: clientId,
  redirect_uri: REDIRECT_URI,
  response_type: 'code',
  scope: SCOPES,
  access_type: 'offline',
  prompt: 'consent',
  include_granted_scopes: 'true',
  state: stateNonce,
});

const authUrl = `${AUTH_URL}?${authParams.toString()}`;

const sendHtml = (res, status, title, message) => {
  const html = `<!doctype html><meta charset="utf-8"><title>${title}</title><h1>${title}</h1><p>${message}</p>`;
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
};

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://localhost:${PORT}`);
  if (url.pathname !== '/auth/callback') {
    sendHtml(res, 404, 'Not found', 'Return to your terminal.');
    return;
  }

  const error = url.searchParams.get('error');
  if (error) {
    sendHtml(res, 400, 'Authorization failed', `Google returned an error: ${error}`);
    console.error(`OAuth error: ${error}`);
    server.close(() => process.exit(1));
    return;
  }

  const returnedState = url.searchParams.get('state') || '';
  if (returnedState !== stateNonce) {
    sendHtml(res, 400, 'Invalid state', 'CSRF state check failed.');
    console.error('OAuth state mismatch.');
    server.close(() => process.exit(1));
    return;
  }

  const code = url.searchParams.get('code') || '';
  if (!code) {
    sendHtml(res, 400, 'Missing code', 'No authorization code received.');
    return;
  }

  try {
    const tokenResponse = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: REDIRECT_URI,
        grant_type: 'authorization_code',
      }).toString(),
    });
    const payload = await tokenResponse.json();
    if (!tokenResponse.ok || !payload.refresh_token) {
      sendHtml(
        res,
        500,
        'Token exchange failed',
        'No refresh token was returned. Ensure the app is Internal and prompt=consent was granted.',
      );
      console.error('Token exchange failed:', JSON.stringify(payload));
      server.close(() => process.exit(1));
      return;
    }

    sendHtml(
      res,
      200,
      'Refresh token captured',
      'You can close this tab and return to your terminal.',
    );
    console.log(`GOOGLE_REFRESH_TOKEN=${payload.refresh_token}`);
    server.close(() => process.exit(0));
  } catch (err) {
    sendHtml(res, 500, 'Token exchange error', 'Check your terminal output.');
    console.error(err);
    server.close(() => process.exit(1));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Listening on ${REDIRECT_URI}`);
  console.log(`AUTH_URL=${authUrl}`);
});
