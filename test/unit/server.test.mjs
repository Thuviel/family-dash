import assert from 'node:assert/strict';
import http from 'node:http';
import { describe, it } from 'node:test';
import { createServerHandler } from '../../server.mjs';

const startTestServer = async (options) => {
  const server = http.createServer(createServerHandler(options));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
};

describe('Cloud Run proxy server', () => {
  it('enforces passcode cookie auth, refreshes tokens once, and proxies Sheets and Calendar', async () => {
    let tokenCalls = 0;
    const mockFetch = async (url, options = {}) => {
      const target = String(url);
      if (target === 'https://oauth2.googleapis.com/token') {
        tokenCalls += 1;
        assert.equal(options.method, 'POST');
        assert.match(String(options.body), /grant_type=refresh_token/);
        return new Response(JSON.stringify({ access_token: 'mock-access-token', expires_in: 3600 }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      if (target.includes('/spreadsheets/sheet1234567890?fields=')) {
        return new Response(
          JSON.stringify({
            sheets: [
              { properties: { sheetId: 1, title: 'Members' } },
              { properties: { sheetId: 2, title: 'Chores' } },
            ],
          }),
          { status: 200 },
        );
      }
      if (target.includes('/spreadsheets/sheet1234567890/values:batchGet')) {
        return new Response(
          JSON.stringify({
            valueRanges: [
              { values: [['id', 'name', 'color', 'emoji', 'calendarId'], ['m-1', 'Sofie', '#c2593f', '🌿', '']] },
              { values: [['id', 'title', 'assignee', 'repeat', 'due', 'lastDone', 'points']] },
              { values: [['id', 'item', 'qty', 'category', 'addedBy', 'done']] },
              { values: [['id', 'date', 'slot', 'meal', 'cook', 'notes']] },
              { values: [['id', 'text', 'author', 'pinned', 'created', 'expires']] },
              { values: [['id', 'type', 'title', 'date', 'member']] },
            ],
          }),
          { status: 200 },
        );
      }
      if (target.includes('/calendar/v3/users/me/calendarList')) {
        return new Response(
          JSON.stringify({
            items: [{ id: 'cal-1', summary: 'Gezin', backgroundColor: '#4d7c6f', primary: true }],
          }),
          { status: 200 },
        );
      }
      if (target.includes('/calendar/v3/calendars/cal-1/events')) {
        return new Response(
          JSON.stringify({
            items: [
              {
                id: 'ev-1',
                status: 'confirmed',
                summary: 'Zwemles',
                start: { date: '2026-12-26' },
                end: { date: '2026-12-27' },
              },
            ],
          }),
          { status: 200 },
        );
      }
      if (target.includes(':append')) {
        return new Response(JSON.stringify({ updates: { updatedRows: 1 } }), { status: 200 });
      }
      throw new Error(`Unexpected fetch URL: ${target}`);
    };

    const srv = await startTestServer({
      clientId: 'client-id',
      clientSecret: 'client-secret',
      refreshToken: 'refresh-token',
      spreadsheetId: 'sheet1234567890',
      passcode: 'geheim-2026',
      fetchImpl: mockFetch,
    });

    try {
      const health = await fetch(`${srv.baseUrl}/healthz`);
      assert.equal(health.status, 200);

      const configBefore = await (await fetch(`${srv.baseUrl}/api/config`)).json();
      assert.equal(configBefore.mode, 'proxy');
      assert.equal(configBefore.authenticated, false);
      assert.equal(typeof configBefore.buildVersion, 'string');
      assert.ok(configBefore.buildVersion.length > 0);

      const unauthLoad = await fetch(`${srv.baseUrl}/api/load`);
      assert.equal(unauthLoad.status, 401);

      const badUnlock = await fetch(`${srv.baseUrl}/api/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: 'wrong' }),
      });
      assert.equal(badUnlock.status, 401);

      const goodUnlock = await fetch(`${srv.baseUrl}/api/unlock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Forwarded-Proto': 'https',
        },
        body: JSON.stringify({ passcode: 'geheim-2026' }),
      });
      assert.equal(goodUnlock.status, 200);
      const setCookie = goodUnlock.headers.get('set-cookie') || '';
      assert.match(setCookie, /fd_session=v1\./);
      assert.match(setCookie, /HttpOnly/);
      assert.match(setCookie, /Secure/);
      assert.match(setCookie, /Max-Age=31536000/);

      const cookiePair = setCookie.split(';')[0];

      const configAfter = await (
        await fetch(`${srv.baseUrl}/api/config`, { headers: { Cookie: cookiePair } })
      ).json();
      assert.equal(configAfter.authenticated, true);

      const load1 = await (
        await fetch(`${srv.baseUrl}/api/load`, { headers: { Cookie: cookiePair } })
      ).json();
      assert.equal(load1.buildVersion, configBefore.buildVersion);
      assert.equal(load1.spreadsheetId, 'sheet1234567890');
      assert.equal(load1.members.length, 1);
      assert.equal(load1.members[0].name, 'Sofie');
      assert.equal(load1.events.length, 1);
      assert.equal(load1.events[0].summary, 'Zwemles');
      assert.equal(tokenCalls, 1);

      // Second load should reuse the cached access token without calling OAuth again.
      const load2 = await fetch(`${srv.baseUrl}/api/load`, { headers: { Cookie: cookiePair } });
      assert.equal(load2.status, 200);
      assert.equal(tokenCalls, 1);

      const addRowRes = await fetch(`${srv.baseUrl}/api/rows`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: cookiePair,
        },
        body: JSON.stringify({
          tab: 'Members',
          item: { id: 'm-2', name: 'Bram', color: '#3d6889', emoji: '🚴', calendarId: '' },
        }),
      });
      assert.equal(addRowRes.status, 200);

      const logoutRes = await fetch(`${srv.baseUrl}/api/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookiePair },
        body: '{}',
      });
      assert.equal(logoutRes.status, 200);
      assert.match(logoutRes.headers.get('set-cookie') || '', /Max-Age=0/);
    } finally {
      await srv.close();
    }
  });

  it('rate limits repeated failed unlock attempts and rejects cross-origin writes', async () => {
    const srv = await startTestServer({
      clientId: 'client-id',
      clientSecret: 'client-secret',
      refreshToken: 'refresh-token',
      passcode: 'correct-code',
    });

    try {
      const crossOrigin = await fetch(`${srv.baseUrl}/api/unlock`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://evil.example',
        },
        body: JSON.stringify({ passcode: 'correct-code' }),
      });
      assert.equal(crossOrigin.status, 403);

      for (let i = 0; i < 10; i += 1) {
        const res = await fetch(`${srv.baseUrl}/api/unlock`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: 'nope' }),
        });
        assert.equal(res.status, 401);
      }

      const limited = await fetch(`${srv.baseUrl}/api/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: 'correct-code' }),
      });
      assert.equal(limited.status, 429);
    } finally {
      await srv.close();
    }
  });
});
