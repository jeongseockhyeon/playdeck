import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { CollectionRepository } from '@main/infrastructure/database/repositories/collectionRepository';
import { GameRepository } from '@main/infrastructure/database/repositories/gameRepository';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

describe('CollectionRepository', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('creates collections, manages game membership, and filters library by collection', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const gameRepo = new GameRepository(dbManager);
    const gameId = gameRepo.insertGame('game-1');
    gameRepo.upsertTitleOverride(gameId, 'Hades');

    const collectionRepo = new CollectionRepository(dbManager);
    const created = collectionRepo.create('Roguelikes', 'Favorite runs');
    expect(created.name).toBe('Roguelikes');
    expect(created.gameCount).toBe(0);

    collectionRepo.addGame(created.id, gameId);
    expect(collectionRepo.listAll()[0].gameCount).toBe(1);
    expect(gameRepo.listGames({ collectionId: created.id })).toHaveLength(1);

    expect(collectionRepo.removeGame(created.id, gameId)).toBe(true);
    expect(collectionRepo.listAll()[0].gameCount).toBe(0);

    expect(collectionRepo.deleteById(created.id)).toBe(true);
    expect(collectionRepo.listAll()).toHaveLength(0);
  });
});
