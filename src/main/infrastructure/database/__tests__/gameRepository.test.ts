import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { GameRepository } from '@main/infrastructure/database/repositories/gameRepository';
import { PlatformRepository } from '@main/infrastructure/database/repositories/platformRepository';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

describe('GameRepository & PlatformRepository', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('stores games, installations, metadata overrides, cover images, and filters/sorts cleanly', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const platformRepo = new PlatformRepository(dbManager);
    platformRepo.ensureDefaultPlatforms();
    const steam = platformRepo.getByKey('steam');
    expect(steam).not.toBeNull();

    const gameRepo = new GameRepository(dbManager);
    const gameId = gameRepo.insertGame('game-1', true);
    const instId = gameRepo.insertInstallation({
      gameId,
      platformId: steam!.id,
      sourceType: 'PLATFORM',
      platformGameId: '620',
      installationPath: 'C:\\Steam\\Portal 2',
      executablePath: null,
      launchOptions: null,
      workingDirectory: 'C:\\Steam\\Portal 2',
      installationStatus: 'INSTALLED',
      launchStatus: 'AVAILABLE'
    });
    gameRepo.setDefaultInstallation(gameId, instId);
    gameRepo.upsertPlatformMetadata(gameId, 'steam', '620', { title: 'Portal 2' });
    gameRepo.upsertTitleOverride(gameId, 'Portal 2 (Custom)');
    gameRepo.setCoverImage(gameId, 'C:\\Images\\portal2.png');

    const games = gameRepo.listGames({
      favoritesOnly: true,
      platformKey: 'steam',
      search: 'custom'
    });
    expect(games).toHaveLength(1);
    expect(games[0].title).toBe('Portal 2 (Custom)');
    expect(games[0].defaultInstallationId).toBe(instId);
    expect(games[0].coverImagePath).toBe('C:\\Images\\portal2.png');
    expect(games[0].installations).toHaveLength(1);
  });
});
