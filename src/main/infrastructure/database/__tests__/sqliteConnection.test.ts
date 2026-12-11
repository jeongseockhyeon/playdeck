import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

describe('SqliteDatabaseManager', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('enables PRAGMA foreign_keys = ON on every opened connection', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');

    expect(dbManager.isOpen()).toBe(true);
    expect(dbManager.isForeignKeysEnabled()).toBe(true);
  });

  it('rejects foreign key violations and reports clean integrity check', () => {
    dbManager = new SqliteDatabaseManager();
    const db = dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const now = new Date().toISOString();
    expect(() =>
      db
        .prepare(
          `INSERT INTO game_installations (
            id, game_id, platform_id, source_type, platform_game_id,
            installation_path, executable_path, installation_status, launch_status,
            created_at, updated_at
          ) VALUES (?, ?, NULL, 'MANUAL', NULL, ?, ?, 'INSTALLED', 'AVAILABLE', ?, ?)`
        )
        .run(
          'inst-1',
          'non-existent-game',
          'C:\\Games\\Test',
          'C:\\Games\\Test\\game.exe',
          now,
          now
        )
    ).toThrow(/FOREIGN KEY constraint failed/);

    const integrity = dbManager.checkIntegrity();
    expect(integrity.ok).toBe(true);
    expect(integrity.foreignKeyViolations).toEqual([]);
    expect(integrity.integrityCheckResult).toEqual(['ok']);
  });
});
