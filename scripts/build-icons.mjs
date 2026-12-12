#!/usr/bin/env node
// Renders public/icons/icon.svg to the PNG sizes the web app manifest, iOS and the desktop app need.
// Uses Playwright's Chromium (set PW_CHROMIUM_PATH to use a preinstalled browser). Run with `npm run icons`.

import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ICONS = join(ROOT, 'public', 'icons');
const svg = readFileSync(join(ICONS, 'icon.svg'), 'utf8');

const targets = [
  { file: 'icon-192.png', size: 192, padding: 0, transparent: true },
  { file: 'icon-512.png', size: 512, padding: 0, transparent: true },
  // iOS shows transparent corners as black, so this one is opaque.
  { file: 'apple-touch-icon.png', size: 180, padding: 0, transparent: false },
  // Maskable icons need their content inside the central 80% safe zone.
  { file: 'icon-maskable-512.png', size: 512, padding: 0.12, transparent: false },
  // Desktop app icon (electron-builder converts it to .icns and .ico). macOS icons leave a 100 px
  // margin on a 1024 px canvas around the rounded square.
  { file: join(ROOT, 'desktop', 'build', 'icon.png'), size: 1024, padding: 100 / 1024, transparent: true },
];

const executablePath = process.env.PW_CHROMIUM_PATH;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage();
for (const { file, size, padding, transparent } of targets) {
  await page.setViewportSize({ width: size, height: size });
  const inset = Math.round(size * padding);
  await page.setContent(
    `<html><body style="margin:0;background:${transparent ? 'transparent' : '#ece5d6'}">
      <div style="position:absolute;inset:${inset}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
    </body></html>`,
  );
  await page.screenshot({ path: isAbsolute(file) ? file : join(ICONS, file), omitBackground: transparent });
  process.stdout.write(`${relative(ROOT, isAbsolute(file) ? file : join(ICONS, file))}\n`);
}
await browser.close();
