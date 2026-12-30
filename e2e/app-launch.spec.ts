import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test.describe('PlayDeck Electron app shell', () => {
  let userDataDir: string;

  test.beforeEach(() => {
    userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'playdeck-e2e-'));
  });

  test.afterEach(() => {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  });

  test('launches main window and renders 5-nav shell', async () => {
    const appEntry = path.resolve(process.cwd(), 'out/main/index.js');
    const electronApp = await electron.launch({
      args: [appEntry, `--user-data-dir=${userDataDir}`],
      env: {
        ...process.env,
        NODE_ENV: 'production'
      }
    });

    try {
      const window = await electronApp.firstWindow();
      await expect(window.getByRole('heading', { name: 'PlayDeck', exact: true })).toBeVisible();
      await expect(window.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
      await expect(window.getByTestId('app-health')).toContainText('Health: ok');

      for (const navLabel of ['Statistics', 'Favorites', 'Collections', 'Settings', 'Library']) {
        await window.getByRole('button', { name: navLabel, exact: true }).click();
        await expect(window.getByRole('heading', { name: navLabel, exact: true })).toBeVisible();
      }
    } finally {
      await electronApp.close();
    }
  });
});
