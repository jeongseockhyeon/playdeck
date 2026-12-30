import { normalize } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiscoverySettingsService } from '@main/application/settings/discoverySettingsService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import type { WindowsRegistryReader } from '@main/infrastructure/platforms/windowsRegistryReader';

describe('DiscoverySettingsService', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  function setupDb() {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);
    return dbManager;
  }

  it('persists normalized scan paths in app_settings and reports detected registry/default paths', async () => {
    const db = setupDb();
    const registryReader: WindowsRegistryReader = {
      readAllowlistedPath: vi.fn(async (id) => {
        if (id === 'STEAM_HKCU') return 'D:\\Steam';
        if (id === 'EPIC_HKLM_WOW64_APPDATA') return 'E:\\EpicData';
        return null;
      })
    };

    const existingSet = new Set([normalize('D:\\Steam'), normalize('E:\\EpicData\\Manifests')]);

    const service = new DiscoverySettingsService(db, {
      registryReader,
      pathExists: (p) => existingSet.has(normalize(p)),
      defaultSteamPaths: ['C:\\Program Files (x86)\\Steam'],
      defaultEpicManifestsDir: 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests'
    });

    const initial = await service.getDiscoverySettings();
    expect(initial.scanPaths).toEqual({
      steamRootPaths: [],
      steamLibraryPaths: [],
      epicManifestPaths: []
    });
    expect(initial.detectedPaths).toEqual([
      { platformKey: 'steam', source: 'REGISTRY', path: normalize('D:\\Steam'), exists: true },
      {
        platformKey: 'steam',
        source: 'DEFAULT',
        path: normalize('C:\\Program Files (x86)\\Steam'),
        exists: false
      },
      {
        platformKey: 'epic',
        source: 'REGISTRY',
        path: normalize('E:\\EpicData\\Manifests'),
        exists: true
      },
      {
        platformKey: 'epic',
        source: 'DEFAULT',
        path: normalize('C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests'),
        exists: false
      }
    ]);

    const updated = await service.updateDiscoverySettings({
      steamRootPaths: [' D:\\Steam ', 'D:\\Steam'],
      steamLibraryPaths: ['F:\\SteamLibrary'],
      epicManifestPaths: ['G:\\EpicManifests']
    });

    expect(updated.scanPaths).toEqual({
      steamRootPaths: [normalize('D:\\Steam')],
      steamLibraryPaths: [normalize('F:\\SteamLibrary')],
      epicManifestPaths: [normalize('G:\\EpicManifests')]
    });
    expect(updated.updatedAt).not.toBeNull();
    expect(service.toWorkerPayload()).toEqual(updated.scanPaths);
  });
});
