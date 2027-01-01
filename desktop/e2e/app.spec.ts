import { _electron as electron, expect, test, type ElectronApplication, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { harpNotes, padChords } from '../../e2e/helpers';

const DESKTOP = join(dirname(fileURLToPath(import.meta.url)), '..');

/** The packaged app given in DESKTOP_APP, or Electron from desktop/node_modules on this folder. */
function launchOptions(): { executablePath: string; args: string[] } {
  // Electron refuses to run as root on Linux without this; it is never needed on macOS or Windows.
  const noSandbox = process.platform === 'linux' && process.getuid?.() === 0 ? ['--no-sandbox'] : [];
  const packaged = process.env.DESKTOP_APP;
  if (packaged) return { executablePath: packaged, args: noSandbox };
  const pathFile = join(DESKTOP, 'node_modules', 'electron', 'path.txt');
  if (!existsSync(pathFile)) throw new Error('Run `npm install` in desktop/ first.');
  const executablePath = join(DESKTOP, 'node_modules', 'electron', 'dist', readFileSync(pathFile, 'utf8'));
  return { executablePath, args: [...noSandbox, DESKTOP] };
}

let app: ElectronApplication;
let page: Page;
const problems: string[] = [];

test.beforeAll(async () => {
  if (!existsSync(join(DESKTOP, '..', 'dist', 'index.html'))) {
    throw new Error('Run `npm run build` in the repository root first.');
  }
  app = await electron.launch(launchOptions());
  page = await app.firstWindow();
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') problems.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
  page.on('request', (r) => {
    if (!r.url().startsWith('app://omnichord/')) problems.push(`request outside the app: ${r.url()}`);
  });
  page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()}`));
  await page.waitForFunction(() => window.__omnichord.engine.getStatus().state === 'ready', null, {
    timeout: 30_000,
  });
});

test.afterAll(async () => {
  await app.close();
});

test('opens the instrument from inside the app and loads every sample', async () => {
  expect(page.url()).toBe('app://omnichord/index.html');
  expect(await page.title()).toBe('Online Omnichord');
  // The desktop app is local already, so it runs without a service worker or offline cache.
  expect(await page.evaluate(() => navigator.serviceWorker.controller)).toBeNull();
  // The footer keeps the label's space to hold its height, so it is there but not shown.
  await expect(page.getByText('Works offline')).toBeHidden();
});

test('plays chords and the strumplate', async () => {
  await page.keyboard.down('KeyW'); // B♭ major
  for (const k of ['Digit1', 'Digit2', 'Digit3']) await page.keyboard.press(k);
  await page.keyboard.up('KeyW');
  expect(await harpNotes(page)).toHaveLength(3);
  expect((await padChords(page)).length).toBeGreaterThan(0);
});

test('loads and plays with no errors, warnings or network requests', () => {
  expect(problems).toEqual([]);
});

// After the check above: the refused requests below log console errors on purpose.
test('serves only files inside the web build', async () => {
  const status = await page.evaluate(async () => {
    const get = (path: string) => fetch(`app://omnichord/${path}`).then((r) => r.status);
    return {
      inside: await get('index.html'),
      escape: await get('..%2fmain.js'),
      missing: await get('nope.js'),
    };
  });
  expect(status).toEqual({ inside: 200, escape: 403, missing: 404 });
});

test('opens links to other sites in the default browser, not in the app', async () => {
  // Record what would open in the browser. The electron module's types are not installed at the
  // repository root, hence the cast.
  await app.evaluate((electronModule) => {
    const { shell } = electronModule as unknown as { shell: { openExternal(url: string): Promise<void> } };
    const opened: string[] = [];
    (globalThis as unknown as { opened: string[] }).opened = opened;
    shell.openExternal = (url) => {
      opened.push(url);
      return Promise.resolve();
    };
  });
  await page.getByRole('link', { name: 'Instructions & info' }).click();
  // A plain link (the app cancels the navigation, so click it from the page rather than wait for one).
  await page.getByRole('link', { name: 'online-omnichord', exact: true }).evaluate((a: HTMLAnchorElement) => {
    a.click();
  });
  // A new window.
  await page.evaluate(() => window.open('https://example.com/', '_blank'));
  await expect
    .poll(() => app.evaluate(() => (globalThis as unknown as { opened: string[] }).opened))
    .toEqual(['https://github.com/arcticmatt/online-omnichord', 'https://example.com/']);
  expect(app.windows()).toHaveLength(1);
  expect(page.url()).toBe('app://omnichord/index.html#/info');
});
