import { expect, test } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';

const DIST = join(import.meta.dirname, '..', 'dist');
const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
};

/** Serves the build, and after `deploy()` a newer version of it: another page and service worker. */
async function serveBuild() {
  let deployed = false;
  const server = createServer((request, response) => {
    const { pathname } = new URL(request.url ?? '/', 'http://localhost');
    const name = pathname === '/' ? 'index.html' : pathname.slice(1);
    const file = join(DIST, name);
    if (!existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    let body: Buffer | string = readFileSync(file);
    if (deployed && name === 'index.html')
      body = body.toString().replace('<title>', '<meta name="build" content="new" /><title>');
    if (deployed && name === 'sw.js')
      body = body.toString().replace(/(url:"index.html",revision:")\w+/, '$1new');
    response
      .writeHead(200, {
        'content-type': TYPES[extname(name)] ?? 'application/octet-stream',
        'cache-control': 'no-cache',
      })
      .end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    deploy: () => {
      deployed = true;
    },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}

test('a new version is offered in the footer, and waits for the player to take it', async ({ page }) => {
  const site = await serveBuild();
  try {
    await page.goto(site.url);
    await expect(page.getByText('Works offline')).toBeVisible({ timeout: 30_000 });
    const reload = page.getByRole('button', { name: 'New version: reload' });
    await expect(reload).toBeHidden();

    site.deploy();
    await page.reload();
    await expect(reload).toBeVisible({ timeout: 30_000 });
    const build = page.locator('meta[name="build"]');
    await expect(build).toHaveCount(0); // still the version being played

    await reload.click();
    await expect(build).toHaveCount(1);
    await expect(reload).toBeHidden();
  } finally {
    site.close();
  }
});
