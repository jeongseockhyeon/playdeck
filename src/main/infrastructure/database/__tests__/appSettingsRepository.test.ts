import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { AppSettingsRepository } from '@main/infrastructure/database/repositories/appSettingsRepository';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

describe('AppSettingsRepository', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('supports upsert, getByKey, deleteByKey and enforces json_valid constraint', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);
    const repo = new AppSettingsRepository(dbManager);

    expect(repo.getByKey('library.gridColumns')).toBeNull();

    repo.upsert('library.gridColumns', '5', 'library', '2026-12-11T00:00:00.000Z');
    expect(repo.getByKey('library.gridColumns')).toEqual({
      key: 'library.gridColumns',
      valueJson: '5',
      category: 'library',
      updatedAt: '2026-12-11T00:00:00.000Z'
    });

    repo.upsert('library.gridColumns', '6', 'library', '2026-12-11T01:00:00.000Z');
    expect(repo.getByKey('library.gridColumns')?.valueJson).toBe('6');

    expect(() => repo.upsert('library.invalid', '{not-json', 'library')).toThrow(
      /CHECK constraint failed/
    );

    expect(repo.deleteByKey('library.gridColumns')).toBe(true);
    expect(repo.deleteByKey('library.gridColumns')).toBe(false);
    expect(repo.getByKey('library.gridColumns')).toBeNull();
  });
});
