import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

test.describe('Phase 1 Core Library E2E (P1-QA-03)', () => {
  let userDataDir: string;

  test.beforeEach(() => {
    userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'playdeck-e2e-p1-'));
  });

  test.afterEach(() => {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  });

  test('covers manual registration, search/filter, favorites, collections, and launch failure diagnostics', async () => {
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
      await expect(window.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();
      await expect(window.getByTestId('app-health')).toContainText('Health: ok');

      // 1. Manual Game Registration
      const missingExePath = path.join(userDataDir, 'nonexistent-qa-game.exe');
      await window.getByRole('button', { name: 'Add Game' }).click();
      await expect(window.getByRole('dialog')).toBeVisible();
      await window.getByLabel('Game Title *').fill('QA Test Game');
      await window.getByLabel('Executable Path *').fill(missingExePath);
      await window.getByRole('button', { name: 'Register Game' }).click();
      await expect(
        window.getByRole('heading', { name: 'QA Test Game', exact: true })
      ).toBeVisible();

      // Register a second manual game to verify search & filter behavior
      const secondExePath = path.join(userDataDir, 'alpha-runner.exe');
      await window.getByRole('button', { name: 'Add Game' }).click();
      await window.getByLabel('Game Title *').fill('Alpha Runner');
      await window.getByLabel('Executable Path *').fill(secondExePath);
      await window.getByRole('button', { name: 'Register Game' }).click();
      await expect(
        window.getByRole('heading', { name: 'Alpha Runner', exact: true })
      ).toBeVisible();

      // 2. Search & Platform Filter
      const searchInput = window.getByLabel('Search library');
      await searchInput.fill('QA Test');
      await expect(
        window.getByRole('heading', { name: 'QA Test Game', exact: true })
      ).toBeVisible();
      await expect(window.getByRole('heading', { name: 'Alpha Runner', exact: true })).toBeHidden();

      await window.getByLabel('Filter by platform').selectOption('steam');
      await expect(window.getByText('No matching games')).toBeVisible();

      await window.getByRole('button', { name: 'Reset' }).click();
      await expect(
        window.getByRole('heading', { name: 'QA Test Game', exact: true })
      ).toBeVisible();
      await expect(
        window.getByRole('heading', { name: 'Alpha Runner', exact: true })
      ).toBeVisible();

      // 3. Favorites toggle & Favorites view
      await window.getByRole('button', { name: 'Add QA Test Game to favorites' }).click();
      await expect(
        window.getByRole('button', { name: 'Remove QA Test Game from favorites' })
      ).toBeVisible();

      await window.getByRole('button', { name: 'Favorites', exact: true }).click();
      await expect(window.getByRole('heading', { name: 'Favorites', exact: true })).toBeVisible();
      await expect(
        window.getByRole('heading', { name: 'QA Test Game', exact: true })
      ).toBeVisible();
      await expect(window.getByRole('heading', { name: 'Alpha Runner', exact: true })).toBeHidden();

      // 4. Collections creation & game assignment
      await window.getByRole('button', { name: 'Collections', exact: true }).click();
      await expect(window.getByRole('heading', { name: 'Collections', exact: true })).toBeVisible();
      await window.getByLabel('New collection name').fill('QA Picks');
      await window.getByRole('button', { name: 'Create Collection' }).click();
      await expect(
        window.getByRole('heading', { name: 'QA Picks', exact: true, level: 3 })
      ).toBeVisible();

      const gameSelect = window.getByLabel('Select game to add to collection');
      const qaOptionValue = await gameSelect
        .locator('option', { hasText: 'QA Test Game' })
        .getAttribute('value');
      expect(qaOptionValue).toBeTruthy();
      await gameSelect.selectOption(qaOptionValue!);
      await window.getByRole('button', { name: 'Add Game' }).click();
      await expect(
        window.getByRole('heading', { name: 'QA Test Game', exact: true })
      ).toBeVisible();

      // 5. Launch attempt & failure diagnostic banner
      await window.getByRole('button', { name: 'Library', exact: true }).click();
      await window.getByRole('button', { name: 'Play QA Test Game' }).click();

      const alertBanner = window.getByRole('alert');
      await expect(alertBanner).toBeVisible();
      await expect(alertBanner).toContainText('QA Test Game');
      await expect(alertBanner).toContainText(missingExePath);
    } finally {
      await electronApp.close();
    }
  });

  test('adds custom multi-drive scan paths in Settings, runs discovery, and shows discovered games in Library', async () => {
    const steamLibDir = path.join(userDataDir, 'CustomDriveE', 'SteamLibrary');
    const steamAppsDir = path.join(steamLibDir, 'steamapps');
    fs.mkdirSync(path.join(steamAppsDir, 'common', 'E2E Portal'), { recursive: true });
    fs.writeFileSync(
      path.join(steamAppsDir, 'appmanifest_620001.acf'),
      '"AppState"\n{\n  "appid"\t\t"620001"\n  "name"\t\t"E2E Portal"\n  "installdir"\t\t"E2E Portal"\n}\n'
    );

    const epicManifestDir = path.join(userDataDir, 'CustomDriveD', 'EpicManifests');
    const epicGameDir = path.join(userDataDir, 'CustomDriveD', 'EpicGames', 'E2E Celeste');
    fs.mkdirSync(epicManifestDir, { recursive: true });
    fs.mkdirSync(epicGameDir, { recursive: true });
    fs.writeFileSync(path.join(epicGameDir, 'Celeste.exe'), '');
    fs.writeFileSync(
      path.join(epicManifestDir, 'e2e-celeste.item'),
      JSON.stringify({
        AppName: 'E2ECelesteApp',
        CatalogItemId: 'cat-e2e-celeste',
        DisplayName: 'E2E Celeste',
        InstallLocation: epicGameDir,
        LaunchExecutable: 'Celeste.exe',
        bIsIncompleteInstall: false
      })
    );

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
      await expect(window.getByRole('heading', { name: 'Library', exact: true })).toBeVisible();

      await window.getByRole('button', { name: 'Settings', exact: true }).click();
      await expect(window.getByRole('heading', { name: 'Settings', exact: true })).toBeVisible();

      await window.getByLabel('Steam Additional Library Folders').fill(steamLibDir);
      await window.getByRole('button', { name: 'Add Steam Library' }).click();
      await expect(window.getByText(steamLibDir)).toBeVisible();

      await window.getByLabel('Epic Games Manifest Folders').fill(epicManifestDir);
      await window.getByRole('button', { name: 'Add Epic Folder' }).click();
      await expect(window.getByText(epicManifestDir)).toBeVisible();

      await window.getByRole('button', { name: 'Rescan Library' }).click();
      await expect(window.getByText('백그라운드 라이브러리 재스캔을 시작했습니다.')).toBeVisible();

      await window.getByRole('button', { name: 'Library', exact: true }).click();
      await expect(window.getByRole('heading', { name: 'E2E Portal', exact: true })).toBeVisible({
        timeout: 15_000
      });
      await expect(window.getByRole('heading', { name: 'E2E Celeste', exact: true })).toBeVisible({
        timeout: 15_000
      });
    } finally {
      await electronApp.close();
    }
  });
});
