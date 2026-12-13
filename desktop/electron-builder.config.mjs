// electron-builder settings for the desktop app. The web build (`npm run build` in the repository
// root) is copied into the app as Resources/web; see main.js for how it is served.

import { readFileSync } from 'node:fs';

const web = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

/** @type {import('electron-builder').Configuration} */
export default {
  appId: 'local.online-omnichord',
  productName: 'Online Omnichord',
  copyright: 'Original instrument and recordings by arcticmatt',
  // One version for the web app and the desktop app: the root package.json.
  extraMetadata: { version: web.version },
  directories: { output: 'release', buildResources: 'build' },
  files: ['main.js', 'package.json'],
  // The service worker files are left out: the app is local, so it has no offline cache.
  extraResources: [{ from: '../dist', to: 'web', filter: ['**/*', '!sw.js', '!workbox-*.js'] }],
  icon: 'build/icon.png',
  // Built locally: no auto-update feed.
  publish: null,
  mac: {
    category: 'public.app-category.music',
    target: ['dmg'],
    // Ad-hoc signature: enough to run on the Mac that built it (Apple silicon refuses unsigned
    // apps). Distributing to other Macs needs a Developer ID certificate and notarization.
    identity: '-',
    hardenedRuntime: false,
  },
  dmg: { title: 'Online Omnichord' },
  win: { target: ['nsis'] },
  nsis: { oneClick: false, allowToChangeInstallationDirectory: true },
  linux: { target: ['AppImage'], category: 'Audio', executableName: 'online-omnichord' },
};
