import { test as base, expect } from '@playwright/test';
import { existsSync, statSync } from 'node:fs';
import { dirname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ORIGIN = 'http://pomodoro.test';

function localFile(url) {
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (!file.startsWith(ROOT + sep) || !existsSync(file) || !statSync(file).isFile()) return null;
  return file;
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== ORIGIN) return route.abort();
      const file = localFile(url);
      return file ? route.fulfill({ path: file }) : route.fulfill({ status: 404, body: 'Not found' });
    });
    await page.goto('/');
    await expect(page).toHaveTitle('Tập trung');
    await use(page);
  },
});

export { expect };

export const appState = (page) =>
  page.evaluate(async () => {
    const { app } = await import('/src/core/store.js');
    return structuredClone(app);
  });

export const finishSessionSoon = (page) =>
  page.evaluate(async () => {
    const { app } = await import('/src/core/store.js');
    const timer = await import('/src/timer/timer.js');
    if (app.timer.st !== 'running') timer.start();
    app.timer.end = Date.now() + 100;
  });

export const blurActive = (page) => page.evaluate(() => document.activeElement?.blur());
