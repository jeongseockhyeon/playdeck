import { afterEach, describe, expect, it } from 'vitest';
import { DiscoverySyncService } from '@main/application/library/discoverySyncService';
import { LibraryService } from '@main/application/library/libraryService';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import type { DiscoveredGameCandidate, DiscoveryBatchResult } from '@shared/platforms/types';

function makeCandidate(
  platformKey: 'steam' | 'epic',
  platformGameId: string,
  title: string
): DiscoveredGameCandidate {
  return {
    platformKey,
    platformGameId,
    title,
    installationPath: `C:\\Games\\${platformKey}\\${title}`,
    executablePath: null,
    launchOptions: null,
    workingDirectory: null,
    installationStatus: 'INSTALLED',
    launchStatus: 'AVAILABLE',
    metadata: {}
  };
}

function makeBatch(candidates: DiscoveredGameCandidate[]): DiscoveryBatchResult {
  return {
    candidates,
    hasFailures: false,
    preserveExistingData: true,
    outcomes: [
      {
        platformKey: 'steam',
        status: 'SUCCEEDED',
        candidates: candidates.filter((c) => c.platformKey === 'steam'),
        warnings: [],
        errorMessage: null,
        preserveExistingOnFailure: true
      },
      {
        platformKey: 'epic',
        status: 'SUCCEEDED',
        candidates: candidates.filter((c) => c.platformKey === 'epic'),
        warnings: [],
        errorMessage: null,
        preserveExistingOnFailure: true
      }
    ]
  };
}

describe('DiscoverySyncService', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('never auto-merges by title alone and surfaces ambiguous candidates for user choice', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manualService = new ManualRegistrationService(dbManager);
    const syncService = new DiscoverySyncService(dbManager);
    const libraryService = new LibraryService(dbManager);

    const manualGame = manualService.registerManualGame({
      title: 'Hades',
      executablePath: 'D:\\Manual\\Hades\\Hades.exe'
    });

    const steamHades = makeCandidate('steam', '1145360', 'Hades');
    const report = syncService.applyDiscoveryResult(makeBatch([steamHades]));

    expect(report.addedCount).toBe(0);
    expect(report.preservedManualCount).toBe(1);
    expect(report.ambiguousCandidates).toHaveLength(1);
    expect(report.ambiguousCandidates[0].reason).toBe('SIMILAR_MANUAL_GAME');
    expect(report.ambiguousCandidates[0].matchingGames[0].gameId).toBe(manualGame.id);

    const linked = syncService.resolveAmbiguity({
      candidate: steamHades,
      resolution: 'LINK_TO_EXISTING',
      targetGameId: manualGame.id
    });
    expect(linked.installations).toHaveLength(2);
    expect(libraryService.listGames()).toHaveLength(1);
  });

  it('marks disappeared platform installations as MISSING while preserving Game and manual entries', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manualService = new ManualRegistrationService(dbManager);
    const syncService = new DiscoverySyncService(dbManager);
    const libraryService = new LibraryService(dbManager);

    manualService.registerManualGame({
      title: 'Indie Game',
      executablePath: 'D:\\Manual\\Indie\\game.exe'
    });

    const portal2 = makeCandidate('steam', '620', 'Portal 2');
    const first = syncService.applyDiscoveryResult(makeBatch([portal2]));
    expect(first.addedCount).toBe(1);

    const second = syncService.applyDiscoveryResult(makeBatch([]));
    expect(second.markedMissingCount).toBe(1);
    expect(second.preservedManualCount).toBe(1);

    const games = libraryService.listGames();
    expect(games).toHaveLength(2);
    const portalRow = games.find((g) => g.title === 'Portal 2');
    expect(portalRow?.installations[0].installationStatus).toBe('MISSING');
    expect(portalRow?.installations[0].launchStatus).toBe('UNAVAILABLE');
  });

  it('supports creating a separate Game record when user declines merging', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const syncService = new DiscoverySyncService(dbManager);
    const libraryService = new LibraryService(dbManager);

    const steamGame = makeCandidate('steam', '620', 'Control');
    syncService.applyDiscoveryResult(makeBatch([steamGame]));

    const epicGame = makeCandidate('epic', 'epic-control', 'Control');
    const report = syncService.applyDiscoveryResult(makeBatch([steamGame, epicGame]));
    expect(report.ambiguousCandidates).toHaveLength(1);
    expect(report.ambiguousCandidates[0].reason).toBe('TITLE_MATCH_EXISTING_GAME');

    syncService.resolveAmbiguity({
      candidate: epicGame,
      resolution: 'CREATE_SEPARATE'
    });

    expect(libraryService.listGames()).toHaveLength(2);
  });
});
