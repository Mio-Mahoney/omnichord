import { defineConfig } from '@playwright/test';

// Desktop app tests: they launch Electron on the web build in ../dist (run `npm run build` in the
// repository root and `npm install` in desktop/ first). Run from the repository root with
// `npm run test:desktop`. On Linux without a display, wrap it in `xvfb-run -a`.
// DESKTOP_APP=<path to a packaged app's executable> tests a packaged build instead.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  reporter: [['list']],
});
