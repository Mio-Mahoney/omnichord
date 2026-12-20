// Desktop shell for the Online Omnichord. It opens one window and loads the static web build
// (`npm run build` in the repository root) from inside the app over a private `app://` scheme.
// Nothing is loaded from the network; links to other sites open in the default browser.

import { app, BrowserWindow, net, protocol, session, shell } from 'electron';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCHEME = 'app';
const HOST = 'omnichord';
const START_URL = `${SCHEME}://${HOST}/index.html`;

// Packaged: electron-builder copies the web build to Resources/web. Development: ../dist.
const WEB_ROOT = app.isPackaged
  ? join(process.resourcesPath, 'web')
  : join(dirname(fileURLToPath(import.meta.url)), '..', 'dist');

// A standard, secure scheme behaves like https for the page: relative URLs, fetch() of the
// samples and module scripts all work. Service workers are not allowed here; the app is already
// local, so the web build skips its offline cache.
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

/** Maps an app:// request to a file inside WEB_ROOT, refusing anything outside it. */
async function serveWebBuild(request) {
  const url = new URL(request.url);
  if (url.host !== HOST) return new Response('Not found', { status: 404 });
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return new Response('Bad request', { status: 400 });
  }
  const file = join(WEB_ROOT, pathname === '/' ? 'index.html' : pathname);
  const inside = relative(WEB_ROOT, file);
  if (inside.startsWith('..') || isAbsolute(inside)) return new Response('Forbidden', { status: 403 });
  try {
    return await net.fetch(pathToFileURL(file).href);
  } catch {
    return new Response('Not found', { status: 404 });
  }
}

function isAppUrl(url) {
  try {
    const { protocol: p, host } = new URL(url);
    return p === `${SCHEME}:` && host === HOST;
  } catch {
    return false;
  }
}

function openInBrowser(url) {
  if (/^https?:\/\//i.test(url)) void shell.openExternal(url);
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 720,
    minHeight: 560,
    title: 'Online Omnichord',
    backgroundColor: '#ece5d6',
    show: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      // Keep the rhythm steady when the window is in the background or minimized.
      backgroundThrottling: false,
    },
  });
  win.once('ready-to-show', () => {
    win.show();
  });
  void win.loadURL(START_URL);
  return win;
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  // The page stays inside the app; links to other sites open in the default browser.
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(({ url }) => {
      openInBrowser(url);
      return { action: 'deny' };
    });
    contents.on('will-navigate', (event, url) => {
      if (isAppUrl(url)) return;
      event.preventDefault();
      openInBrowser(url);
    });
  });

  app.setAboutPanelOptions({
    applicationName: 'Online Omnichord',
    credits:
      'Based on online-omnichord by arcticmatt, the project behind onlineomnichord.com. ' +
      'Its code and OM-27 recordings were the starting point for this app.\n\n' +
      'github.com/arcticmatt/online-omnichord',
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  void app.whenReady().then(() => {
    const { defaultSession } = session;
    // The instrument needs no camera, microphone, location or notifications.
    defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => {
      callback(false);
    });
    // There is no text to check, and on Windows and Linux the spellchecker would download its
    // dictionaries from Google: the app makes no network requests of its own.
    defaultSession.setSpellCheckerEnabled(false);
    protocol.handle(SCHEME, serveWebBuild);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });
}
