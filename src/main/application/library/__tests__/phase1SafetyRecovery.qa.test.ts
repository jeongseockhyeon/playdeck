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
});
