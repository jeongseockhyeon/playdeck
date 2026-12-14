import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { ApplicationLogFilesRepository } from '@main/infrastructure/logging/applicationLogFilesRepository';

describe('ApplicationLogFilesRepository', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('inserts and updates daily log file metadata while preserving firstLoggedAt', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const repo = new ApplicationLogFilesRepository(dbManager);
    const filePath = 'C:\\Users\\test\\AppData\\Roaming\\PlayDeck\\logs\\playdeck-2026-12-11.log';

    repo.recordLogActivity({
      filePath,
      logDate: '2026-12-11',
      fileSize: 120,
      logLevel: 'INFO',
      loggedAt: '2026-12-11T10:00:00.000Z'
    });

    const first = repo.getByFilePath(filePath);
    expect(first).not.toBeNull();
    expect(first?.fileSize).toBe(120);
    expect(first?.firstLoggedAt).toBe('2026-12-11T10:00:00.000Z');
    expect(first?.lastLoggedAt).toBe('2026-12-11T10:00:00.000Z');
    expect(first?.fileStatus).toBe('ACTIVE');

    repo.recordLogActivity({
      filePath,
      logDate: '2026-12-11',
      fileSize: 340,
      logLevel: 'ERROR',
      loggedAt: '2026-12-11T10:05:00.000Z'
    });

    const updated = repo.getByFilePath(filePath);
    expect(updated?.id).toBe(first?.id);
    expect(updated?.fileSize).toBe(340);
    expect(updated?.logLevel).toBe('ERROR');
    expect(updated?.firstLoggedAt).toBe('2026-12-11T10:00:00.000Z');
    expect(updated?.lastLoggedAt).toBe('2026-12-11T10:05:00.000Z');
    expect(repo.listRecent(10)).toHaveLength(1);
  });
});
