import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { BackgroundTaskCoordinator } from '@main/application/background/backgroundTaskCoordinator';
import { DiscoverySessionService } from '@main/application/discovery/discoverySessionService';
import { GameLaunchService } from '@main/application/launch/gameLaunchService';
import { DiscoverySyncService } from '@main/application/library/discoverySyncService';
import { LibraryService } from '@main/application/library/libraryService';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { ElectronProcessLauncher } from '@main/infrastructure/launch/processLauncher';
import type { DiscoveredGameCandidate, DiscoveryBatchResult } from '@shared/platforms/types';

function makeCandidate(
  platformKey: 'steam' | 'epic',
  platformGameId: string,
  title: string,
  installationPath: string
): DiscoveredGameCandidate {
  return {
    platformKey,
    platformGameId,
    title,
    installationPath,
    executablePath: null,
    launchOptions: null,
    workingDirectory: installationPath,
    installationStatus: 'INSTALLED',
    launchStatus: 'AVAILABLE',
    metadata: {}
  };
}

describe('Phase 1 QA Safety and Failure/Recovery Paths (P1-QA-02)', () => {
  let dbManager: SqliteDatabaseManager | null = null;
  let tempDir: string | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
    if (tempDir) {
      fs.rmSync(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('preserves existing platform and manual games when discovery fails partially or completely', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manualService = new ManualRegistrationService(dbManager);
    const syncService = new DiscoverySyncService(dbManager);
    const libraryService = new LibraryService(dbManager);

    manualService.registerManualGame({
      title: 'Manual Keep',
      executablePath: 'D:\\Manual\\Keep\\keep.exe'
    });

    const steamGame = makeCandidate('steam', '620', 'Portal 2', 'C:\\Steam\\Portal 2');
    const epicGame = makeCandidate('epic', 'celeste', 'Celeste', 'C:\\Epic\\Celeste');

    syncService.applyDiscoveryResult({
      candidates: [steamGame, epicGame],
      hasFailures: false,
      preserveExistingData: true,
      outcomes: [
        {
          platformKey: 'steam',
          status: 'SUCCEEDED',
          candidates: [steamGame],
          warnings: [],
          errorMessage: null,
          preserveExistingOnFailure: true
        },
        {
          platformKey: 'epic',
          status: 'SUCCEEDED',
          candidates: [epicGame],
          warnings: [],
          errorMessage: null,
          preserveExistingOnFailure: true
        }
      ]
    });

    // Partial failure: Steam fails while Epic succeeds with empty list
    const partialReport = syncService.applyDiscoveryResult({
      candidates: [],
      hasFailures: true,
      preserveExistingData: true,
      outcomes: [
        {
          platformKey: 'steam',
          status: 'FAILED',
          candidates: [],
          warnings: [],
          errorMessage: 'STEAM_READ_ERROR',
          preserveExistingOnFailure: true
        },
        {
          platformKey: 'epic',
          status: 'SUCCEEDED',
          candidates: [],
          warnings: [],
          errorMessage: null,
          preserveExistingOnFailure: true
        }
      ]
    });

    expect(partialReport.preservedManualCount).toBe(1);
    expect(partialReport.markedMissingCount).toBe(1);

    const games = libraryService.listGames();
    expect(games).toHaveLength(3);

    const portal = games.find((g) => g.title === 'Portal 2');
    const celeste = games.find((g) => g.title === 'Celeste');
    const manual = games.find((g) => g.title === 'Manual Keep');

    expect(portal?.installations[0].installationStatus).toBe('INSTALLED');
    expect(celeste?.installations[0].installationStatus).toBe('MISSING');
    expect(manual?.installations[0].installationStatus).toBe('INSTALLED');
  });

  it('preserves existing and manual games when discovery is cancelled mid-flight', async () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manualService = new ManualRegistrationService(dbManager);
    const syncService = new DiscoverySyncService(dbManager);
    const libraryService = new LibraryService(dbManager);

    manualService.registerManualGame({
      title: 'Manual Safe',
      executablePath: 'D:\\Manual\\Safe\\safe.exe'
    });

    const coordinator = new BackgroundTaskCoordinator();
    const sessionService = new DiscoverySessionService({
      taskCoordinator: coordinator,
      syncService,
      executorFactory: () => (_taskId, _payload, callbacks) => ({
        cancel: () => {
          callbacks.onCancelled();
        }
      })
    });

    const started = sessionService.startDiscovery();
    expect(started.status).toBe('RUNNING');

    const cancelled = await sessionService.cancelDiscovery();
    expect(cancelled).toBe(true);
    expect(sessionService.getStatus().activeTask).toBeNull();
    expect(sessionService.getStatus().lastSyncReport).toBeNull();
    expect(libraryService.listGames()).toHaveLength(1);
  });

  it('never deletes local game files when marking an installation MISSING or when launch fails', async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'playdeck-qa-files-'));
    const sentinelFile = path.join(tempDir, 'save-data.txt');
    fs.writeFileSync(sentinelFile, 'important-user-data', 'utf8');

    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manualService = new ManualRegistrationService(dbManager);
    const syncService = new DiscoverySyncService(dbManager);
    const launchService = new GameLaunchService({
      dbManager,
      processLauncher: new ElectronProcessLauncher()
    });

    const missingExePath = path.join(tempDir, 'missing-game.exe');
    const manualGame = manualService.registerManualGame({
      title: 'Broken Manual',
      executablePath: missingExePath,
      workingDirectory: tempDir
    });

    const launchResult = await launchService.launchGame({ gameId: manualGame.id });
    expect(launchResult.status).toBe('FAILED');
    if (launchResult.status === 'FAILED') {
      expect(launchResult.failure.targetPath).toBe(missingExePath);
      expect(launchResult.failure.diagnosticDetails).toBeTruthy();
    }

    const steamGame = makeCandidate('steam', '999999', 'Temp Steam Game', tempDir);
    const initialBatch: DiscoveryBatchResult = {
      candidates: [steamGame],
      hasFailures: false,
      preserveExistingData: true,
      outcomes: [
        {
          platformKey: 'steam',
          status: 'SUCCEEDED',
          candidates: [steamGame],
          warnings: [],
          errorMessage: null,
          preserveExistingOnFailure: true
        }
      ]
    };
    syncService.applyDiscoveryResult(initialBatch);
    syncService.applyDiscoveryResult({
      ...initialBatch,
      candidates: [],
      outcomes: [{ ...initialBatch.outcomes[0], candidates: [] }]
    });

    expect(fs.existsSync(sentinelFile)).toBe(true);
    expect(fs.readFileSync(sentinelFile, 'utf8')).toBe('important-user-data');
  });

  it('isolates missing multi-drive paths into warnings, preserves manual games, and blocks title-only auto-merge', async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'playdeck-qa-multidrive-'));
    const validSteamLib = path.join(tempDir, 'DriveE', 'SteamLibrary');
    const validSteamApps = path.join(validSteamLib, 'steamapps');
    const missingSteamLib = path.join(tempDir, 'DriveZ', 'MissingSteamLibrary');
    fs.mkdirSync(path.join(validSteamApps, 'common', 'Hades'), { recursive: true });
    fs.writeFileSync(
      path.join(validSteamApps, 'appmanifest_1145360.acf'),
      '"AppState"\n{\n  "appid"\t\t"1145360"\n  "name"\t\t"Hades"\n  "installdir"\t\t"Hades"\n}\n'
    );

    const { SteamPlatformAdapter } =
      await import('@main/infrastructure/platforms/steam/steamPlatformAdapter');
    const adapter = new SteamPlatformAdapter({
      steamLibraryPaths: [validSteamLib, missingSteamLib],
      defaultSearchPaths: [],
      registryReader: { readAllowlistedPath: async () => null }
    });

    const response = await adapter.discoverInstalledGames();
    expect(response.candidates.map((c) => c.title)).toEqual(['Hades']);
    expect(response.warnings.some((w) => w.code === 'STEAM_LIBRARY_MISSING')).toBe(true);

    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manualService = new ManualRegistrationService(dbManager);
    const syncService = new DiscoverySyncService(dbManager);
    const libraryService = new LibraryService(dbManager);

    manualService.registerManualGame({
      title: 'Hades',
      executablePath: 'D:\\Manual\\Hades\\Hades.exe'
    });

    const report = syncService.applyDiscoveryResult({
      candidates: response.candidates,
      hasFailures: false,
      preserveExistingData: true,
      outcomes: [
        {
          platformKey: 'steam',
          status: 'SUCCEEDED',
          candidates: response.candidates,
          warnings: response.warnings,
          errorMessage: null,
          preserveExistingOnFailure: true
        }
      ]
    });

    expect(report.preservedManualCount).toBe(1);
    expect(report.ambiguousCandidates).toHaveLength(1);
    expect(report.ambiguousCandidates[0].reason).toBe('SIMILAR_MANUAL_GAME');
    expect(libraryService.listGames()).toHaveLength(1);
  });
});
