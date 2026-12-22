# Family Dash

Static household planner (`nl-BE` UI) for a wall-mounted tablet and phones. All data stays in your shared family Google account: Google Calendar stores events, and a single Google Sheet in Drive stores chores, shopping items, weekly meals, notes, family members, and birthdays or countdowns. There is no server-side code or database.

## Quick start (demo mode)

The app runs in demo mode with in-memory sample data when `src/js/config.js` is absent or has an empty `clientId`.

```bash
npm install
npm run dev
```

Open `http://localhost:8080`. You can also append `?demo` to force demo mode after configuring a client ID.

## Scripts

- `npm run dev` — serve `src/` unbundled at `http://localhost:8080`.
- `npm run build` — bundle and minify HTML, CSS, JS, and assets with content hashes into `dist/`.
- `npm run preview` — run `npm run build` and serve `dist/` at `http://localhost:8080`.
- `npm test` — run unit tests (`node:test`).
- `npm run test:e2e` — build `dist/` and run the Puppeteer smoke test against `/?demo`.

## Google Cloud setup (one-time)

1. Sign in to [Google Cloud Console](https://console.cloud.google.com/) with the shared family Google account (or another personal account) and create a new project.
2. Open **APIs & Services → Library** and enable three APIs:
   1. Google Calendar API
   2. Google Sheets API
   3. Google Drive API
3. Open **APIs & Services → OAuth consent screen**:
   1. Choose **External** and enter an app name such as `Family Dash`.
   2. Add these scopes:
      - `https://www.googleapis.com/auth/calendar.events`
      - `https://www.googleapis.com/auth/calendar.readonly`
      - `https://www.googleapis.com/auth/drive.file`
   3. Under **Test users**, add the shared family Google account.
4. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   1. Select **Web application**.
   2. Under **Authorized JavaScript origins**, add `http://localhost:8080`.
   3. Copy the generated client ID.
5. Copy `src/js/config.example.js` to `src/js/config.js` (gitignored) and paste your client ID:

```js
export const config = {
  clientId: 'YOUR_CLIENT_ID.apps.googleusercontent.com',
  sheetName: 'Family Dash data',
  pollMinutes: 5,
};
```

6. Run `npm run preview`, open `http://localhost:8080`, open **Instellingen**, and select **Aanmelden met Google**.

On first sign-in, the app looks for a spreadsheet named `Family Dash data` that it created. If none exists, it creates one with frozen header rows for these tabs: `Members`, `Chores`, `Shopping`, `Meals`, `Notes`, and `Dates`.

## Sharing the Sheet

Open the Sheet from the **Open Google Spreadsheet** link inside **Instellingen** and share it with other family members so everyone can edit lists or meals directly in Google Sheets. Because the app writes with `valueInputOption=RAW`, ISO dates stay literal strings and spreadsheet formulas are not evaluated.

## Cloud Run deployment (stays signed in)

To avoid 1-hour browser OAuth token expiry on wall-mounted tablets and phones, deploy the included `Dockerfile` and `server.mjs` to Google Cloud Run:

1. In **Google Auth Platform → Audience**, set **User type** to **Internal** (Google Workspace) so refresh tokens do not expire after 7 days.
2. Temporarily add `http://localhost:8089/auth/callback` under **Authorized redirect URIs**, then run:

```bash
GOOGLE_CLIENT_ID=... GOOGLE_CLIENT_SECRET=... npm run auth:token
```

3. Open the printed URL, approve once, and save the printed `GOOGLE_REFRESH_TOKEN`.
4. Connect your GitHub repository in **Cloud Run → Connect repository** (using `Dockerfile`, `--min-instances=0`, and request-based CPU) and set these environment variables on the Cloud Run service:
   - `GOOGLE_CLIENT_ID`
   - `GOOGLE_CLIENT_SECRET`
   - `GOOGLE_REFRESH_TOKEN`
   - `FAMILY_PASSCODE` (entered once per device to store a rolling 1-year `HttpOnly` cookie)
   - `SPREADSHEET_ID` (optional, skips Drive lookup on cold start)

Every push to `main` builds and deploys a new Cloud Run revision automatically. Open dashboards check `buildVersion` on each sync and reload automatically when idle.

## Kiosk tips

- Launch Chrome in kiosk mode: `google-chrome --kiosk http://localhost:8080`.
- On a tablet or phone, use **Add to Home Screen** (the app includes a web app manifest).
- The app uses the Screen Wake Lock API to keep the display awake while visible and switches to dark mode between 22:00 and 06:00 (overrideable in **Instellingen**).
- Google Identity Services access tokens expire after 1 hour and are kept strictly in memory (no refresh token in a static app). The app attempts silent refresh 5 minutes before expiry. If the browser blocks the popup, cached data remains visible and a banner lets you reconnect with one tap.
