import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { access, mkdir, readdir, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import puppeteer from 'puppeteer';

const PORT = 8091;
const BASE_URL = `http://localhost:${PORT}`;
const SCREENSHOT_DIR = process.env.SCREENSHOT_DIR || path.join(os.tmpdir(), 'family-dash-shots');

const findChrome = async () => {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'];
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try next candidate.
    }
  }
  return undefined;
};

const verifyBuildOutput = async () => {
  const files = await readdir('dist');
  const jsFiles = files.filter((f) => f.endsWith('.js'));
  const cssFiles = files.filter((f) => f.endsWith('.css'));
  const webpFiles = files.filter((f) => f.endsWith('.webp'));

  assert.equal(files.includes('index.html'), true, 'dist/index.html must exist');
  assert.equal(jsFiles.length, 1, `Expected 1 JS file in dist, got ${jsFiles.join(', ')}`);
  assert.equal(cssFiles.length, 1, `Expected 1 CSS file in dist, got ${cssFiles.join(', ')}`);
  assert.equal(webpFiles.length, 4, `Expected 4 theme WebP banners in dist, got ${webpFiles.join(', ')}`);
  assert.match(jsFiles[0], /^main-[A-Za-z0-9_-]{8,}\.js$/, 'JS filename must contain a hash');
  assert.match(cssFiles[0], /^main-[A-Za-z0-9_-]{8,}\.css$/, 'CSS filename must contain a hash');

  const jsCode = await readFile(path.join('dist', jsFiles[0]), 'utf8');
  assert.equal(jsCode.includes('./assets/themes/'), false, 'Bundled JS must rewrite unhashed theme asset paths');
  for (const webp of webpFiles) {
    assert.equal(jsCode.includes(`./${webp}`), true, `Bundled JS must reference hashed ${webp}`);
  }

  const html = await readFile('dist/index.html', 'utf8');
  assert.equal(html.includes(jsFiles[0]), true, 'index.html must reference hashed JS');
  assert.equal(html.includes(cssFiles[0]), true, 'index.html must reference hashed CSS');
  assert.equal(html.includes('./js/main.js'), false, 'index.html must not reference unhashed JS');
  assert.equal(html.includes('./styles/main.css'), false, 'index.html must not reference unhashed CSS');
  assert.equal(html.includes('initial-scale'), false, 'viewport meta must omit initial-scale');
  console.log(`Build verified: ${files.join(', ')}`);
};

const startServer = () =>
  new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/serve.mjs', 'dist'], {
      env: { ...process.env, PORT: String(PORT) },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const timer = setTimeout(() => reject(new Error('Server timed out starting.')), 5000);
    child.stdout.on('data', (chunk) => {
      if (chunk.toString().includes(`localhost:${PORT}`)) {
        clearTimeout(timer);
        resolve(child);
      }
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}.`));
    });
  });

const verifyServerSecurity = async () => {
  const traversal = await fetch(`${BASE_URL}/%2e%2e/package.json`);
  assert.equal(traversal.status >= 400 && traversal.status < 500, true, 'Path traversal must be blocked');
  const home = await fetch(BASE_URL);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  assert.ok(home.headers.get('content-security-policy')?.includes("object-src 'none'"));
  console.log('Server security headers and traversal check passed.');
};

const run = async () => {
  await verifyBuildOutput();
  await mkdir(SCREENSHOT_DIR, { recursive: true });
  const server = await startServer();
  let browser;

  try {
    await verifyServerSecurity();

    const executablePath = await findChrome();
    browser = await puppeteer.launch({
      executablePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();
    const errors = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));

    await page.evaluateOnNewDocument(() => {
      globalThis.__cspViolations = [];
      document.addEventListener('securitypolicyviolation', (e) => {
        globalThis.__cspViolations.push(`${e.violatedDirective}: ${e.blockedURI}`);
      });
    });

    // Tablet landscape viewport.
    await page.setViewport({ width: 1280, height: 800, deviceScaleFactor: 2 });
    await page.goto(`${BASE_URL}/?demo`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('#panel-calendar');

    const panelIds = [
      'panel-calendar',
      'panel-chores',
      'panel-shopping',
      'panel-meals',
      'panel-notes',
      'panel-dates',
    ];
    for (const id of panelIds) {
      const visible = await page.$eval(`#${id}`, (el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
      });
      assert.equal(visible, true, `Panel #${id} must be visible on tablet`);
    }

    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'tablet-light.png'), fullPage: true });

    // Toggle dark theme and capture screenshot.
    await page.click('#btn-theme');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'tablet-dark.png'), fullPage: true });
    await page.click('#btn-theme');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

    // Add and check off a shopping item.
    await page.type('#shopping-input', 'Bananen');
    await page.type('#shopping-qty', '6 stuks');
    await page.click('#btn-add-shopping');
    await page.waitForFunction(() => document.body.textContent.includes('Bananen'));

    const bananaPressed = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('[data-shopping-id]'));
      const target = buttons.find((b) => b.textContent.includes('Bananen'));
      if (!target) return null;
      target.click();
      return target.dataset.shoppingId;
    });
    assert.ok(bananaPressed, 'Shopping item button must exist');
    await page.waitForFunction(
      (id) => document.querySelector(`[data-shopping-id="${id}"]`)?.getAttribute('aria-pressed') === 'true',
      {},
      bananaPressed,
    );

    // Complete an incomplete chore.
    await page.click('[data-chore-id="c-3"]');
    await page.waitForFunction(
      () => document.querySelector('[data-chore-id="c-3"]')?.getAttribute('aria-pressed') === 'true',
    );

    // Add a chore repeating on custom days of the week (ma, di, wo, do, zo).
    await page.click('#btn-add-chore');
    await page.waitForSelector('#chore-title');
    await page.type('#chore-title', 'Zwemzak klaarzetten');
    await page.select('#chore-repeat', 'weekly:custom');
    await page.waitForFunction(() => !document.querySelector('#chore-weekdays-fieldset')?.hidden);

    // Submitting with no days chosen must keep the modal open and show validation error.
    await page.click('.modal-card button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('#chore-weekdays-error')?.hidden);

    for (const code of ['MO', 'TU', 'WE', 'TH', 'SU']) {
      await page.click(`label[for="chore-day-${code}"]`);
    }
    await page.waitForFunction(
      () =>
        document.querySelector('#chore-weekdays-hint')?.textContent === 'Herhaling: Elke ma, di, wo, do, zo' &&
        document.querySelector('#chore-weekdays-error')?.hidden === true,
    );
    await page.evaluate(async () => {
      await Promise.all(document.getAnimations().map((anim) => anim.finished.catch(() => {})));
    });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'chore-modal-weekdays.png'), fullPage: false });
    await page.click('.modal-card button[type="submit"]');
    await page.waitForFunction(() => !document.querySelector('#chore-title'));
    await page.waitForFunction(() => {
      const panel = document.querySelector('#panel-chores');
      return Boolean(panel?.textContent.includes('Zwemzak klaarzetten') && panel.textContent.includes('Elke ma, di, wo, do, zo'));
    });

    // Edit an empty meal cell.
    await page.click('.meal-cell.is-empty');
    await page.waitForSelector('#meal-name-input');
    await page.type('#meal-name-input', 'Pannenkoeken');
    await page.click('.modal-card button[type="submit"]');
    await page.waitForFunction(() => document.body.textContent.includes('Pannenkoeken'));

    // Edit a family member’s emoji and color in Settings.
    await page.click('#btn-settings');
    await page.waitForSelector('#settings-drawer');
    await page.waitForFunction(() => {
      const imgs = Array.from(document.querySelectorAll('.theme-card-img'));
      return imgs.length === 2 && imgs.every((img) => img.complete && img.naturalWidth > 0);
    });
    const hasDefaultSvg = await page.evaluate(() => Boolean(document.querySelector('.theme-card-art-svg')));
    assert.equal(hasDefaultSvg, true, 'Standaard theme card must render its SVG preview');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'settings-themes.png'), fullPage: false });
    await page.click('[data-edit-member-id="m-1"]');
    await page.waitForSelector('#edit-member-emoji');
    await page.click('#edit-member-emoji', { clickCount: 3 });
    await page.type('#edit-member-emoji', '🌻');
    await page.click('.member-edit-form [data-color="#7d5678"]');
    await page.waitForFunction(
      () => document.querySelector('.member-edit-form [data-color="#7d5678"]')?.getAttribute('aria-pressed') === 'true',
    );
    await page.evaluate(() => {
      document.querySelector('.member-edit-form')?.scrollIntoView({ block: 'center' });
    });
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'settings-member-edit.png'), fullPage: false });
    await page.click('.member-edit-form button[type="submit"]');
    await page.waitForFunction(() => {
      const row = document.querySelector('[data-member-id="m-1"]');
      const dot = row?.querySelector('.color-dot');
      return row?.textContent.includes('🌻 Sofie') && dot?.style.getPropertyValue('--dot-color') === '#7d5678';
    });

    // Switch to Pokémon theme (light and dark).
    await page.click('[data-style-theme="pokemon"]');
    await page.waitForFunction(
      () =>
        document.documentElement.dataset.style === 'pokemon' &&
        document.querySelector('meta[name="theme-color"]')?.getAttribute('content') === '#c81e1e',
    );
    await page.click('#settings-drawer .icon-btn');
    await page.waitForFunction(() => !document.querySelector('#settings-drawer'));
    await page.waitForFunction(() => {
      const img = document.querySelector('.header-scene');
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    const pokeArt = await page.evaluate(() => ({
      bannerSrc: document.querySelector('.header-scene')?.getAttribute('src') || '',
      hasPokedexLights: Boolean(document.querySelector('.pokedex-lights')),
      stickerCount: document.querySelectorAll('.panel-title .theme-sticker').length,
    }));
    assert.equal(pokeArt.hasPokedexLights, true, 'Pokémon header must render Pokédex lights');
    assert.equal(pokeArt.stickerCount, 6, 'Pokémon theme must render SVG stickers on all 6 panels');
    await page.waitForFunction(() => document.querySelector('#panel-chores')?.textContent.includes('🌻 Sofie'));
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'tablet-pokemon-light.png'), fullPage: true });

    await page.click('#btn-theme');
    await page.waitForFunction(
      (prevSrc) => {
        const img = document.querySelector('.header-scene');
        return (
          document.documentElement.dataset.theme === 'dark' &&
          document.querySelector('meta[name="theme-color"]')?.getAttribute('content') === '#0c1322' &&
          Boolean(img && img.complete && img.naturalWidth > 0 && img.getAttribute('src') !== prevSrc)
        );
      },
      {},
      pokeArt.bannerSrc,
    );
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'tablet-pokemon-dark.png'), fullPage: true });
    await page.click('#btn-theme');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

    // Switch to Mario theme (light and dark) and verify persistence across reload.
    await page.click('#btn-settings');
    await page.waitForSelector('#settings-drawer');
    await page.click('[data-style-theme="mario"]');
    await page.waitForFunction(
      () =>
        document.documentElement.dataset.style === 'mario' &&
        document.querySelector('meta[name="theme-color"]')?.getAttribute('content') === '#cf2017',
    );
    await page.click('#settings-drawer .icon-btn');
    await page.waitForFunction(() => !document.querySelector('#settings-drawer'));
    await page.waitForFunction(() => {
      const img = document.querySelector('.header-scene');
      return Boolean(img && img.complete && img.naturalWidth > 0);
    });
    const marioArt = await page.evaluate(() => ({
      bannerSrc: document.querySelector('.header-scene')?.getAttribute('src') || '',
      stickerCount: document.querySelectorAll('.panel-title .theme-sticker').length,
    }));
    assert.equal(marioArt.stickerCount, 6, 'Mario theme must render SVG stickers on all 6 panels');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'tablet-mario-light.png'), fullPage: true });

    await page.click('#btn-theme');
    await page.waitForFunction(
      (prevSrc) => {
        const img = document.querySelector('.header-scene');
        return (
          document.documentElement.dataset.theme === 'dark' &&
          document.querySelector('meta[name="theme-color"]')?.getAttribute('content') === '#11162a' &&
          Boolean(img && img.complete && img.naturalWidth > 0 && img.getAttribute('src') !== prevSrc)
        );
      },
      {},
      marioArt.bannerSrc,
    );
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'tablet-mario-dark.png'), fullPage: true });
    await page.click('#btn-theme');
    await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');

    await page.reload({ waitUntil: 'networkidle0' });
    await page.waitForSelector('#panel-calendar');
    const persistedStyle = await page.evaluate(() => document.documentElement.dataset.style);
    assert.equal(persistedStyle, 'mario', 'Selected style theme must persist across reload');

    const hasNullText = await page.evaluate(() => document.body.textContent.includes('null'));
    assert.equal(hasNullText, false, 'Rendered DOM must not contain literal "null" text');

    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(tabletOverflow, false, 'Tablet layout must not overflow horizontally');

    // Phone portrait viewport.
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
    await page.waitForFunction(() => {
      const cal = document.querySelector('#panel-calendar').getBoundingClientRect();
      const shop = document.querySelector('#panel-shopping').getBoundingClientRect();
      return cal.width > 0 && shop.width === 0;
    });
    await page.evaluate(() => window.scrollTo(0, 0));
    const phoneOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(phoneOverflow, false, 'Phone layout must not overflow horizontally');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phone-calendar.png'), fullPage: false });

    await page.click('#btn-settings');
    await page.waitForSelector('#settings-drawer');
    await page.waitForFunction(() => {
      const imgs = Array.from(document.querySelectorAll('.theme-card-img'));
      return imgs.length === 2 && imgs.every((img) => img.complete && img.naturalWidth > 0);
    });
    const phoneSettingsOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(phoneSettingsOverflow, false, 'Phone settings drawer must not overflow horizontally');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phone-settings.png'), fullPage: false });
    await page.click('#settings-drawer .icon-btn');
    await page.waitForFunction(() => !document.querySelector('#settings-drawer'));

    await page.click('#tab-shopping');
    await page.waitForFunction(() => document.querySelector('#panel-shopping').getBoundingClientRect().width > 0);
    await page.evaluate(() => window.scrollTo(0, 0));
    const shopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    assert.equal(shopOverflow, false, 'Phone shopping tab must not overflow horizontally');
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'phone-shopping.png'), fullPage: false });

    await page.click('#tab-more');
    await page.waitForFunction(() => {
      const notes = document.querySelector('#panel-notes').getBoundingClientRect();
      const dates = document.querySelector('#panel-dates').getBoundingClientRect();
      return notes.width > 0 && dates.width > 0;
    });

    const cspViolations = await page.evaluate(() => globalThis.__cspViolations);
    assert.deepEqual(cspViolations, [], `Unexpected CSP violations: ${cspViolations.join('; ')}`);
    assert.deepEqual(errors, [], `Unexpected browser errors: ${errors.join('; ')}`);

    console.log(`E2E smoke test passed. Screenshots saved to ${SCREENSHOT_DIR}`);
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
  }
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
