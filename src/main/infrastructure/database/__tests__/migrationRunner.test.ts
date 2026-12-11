import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { bootstrapDatabase } from '@main/infrastructure/database/bootstrapDatabase';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import {
  MigrationChecksumMismatchError,
  MigrationRunner
} from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

describe('MigrationRunner', () => {
  const tempDirs: string[] = [];
  const managers: SqliteDatabaseManager[] = [];

  afterEach(() => {
    for (const manager of managers) {
      manager.close();
    }
    managers.length = 0;

    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('applies initial schema on empty DB with 33 tables and 5 triggers', () => {
    const dbManager = new SqliteDatabaseManager();
    managers.push(dbManager);
    const db = dbManager.open(':memory:');

    const result = new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    expect(result.appliedVersions).toEqual([1]);
    expect(result.skippedVersions).toEqual([]);
    expect(result.integrity.ok).toBe(true);

    const tableCount = db
      .prepare("SELECT count(*) AS cnt FROM sqlite_master WHERE type = 'table'")
      .get() as { cnt: number };
    const triggerCount = db
      .prepare("SELECT count(*) AS cnt FROM sqlite_master WHERE type = 'trigger'")
      .get() as { cnt: number };

    expect(tableCount.cnt).toBe(33);
    expect(triggerCount.cnt).toBe(5);
  });

  it('is idempotent when re-run with unchanged migrations and preserves data', () => {
    const dbManager = new SqliteDatabaseManager();
    managers.push(dbManager);
    const db = dbManager.open(':memory:');
    const runner = new MigrationRunner(dbManager);

    const first = runner.run(INITIAL_MIGRATIONS);
    expect(first.appliedVersions).toEqual([1]);

    db.prepare(
      'INSERT INTO app_settings (key, value_json, category, updated_at) VALUES (?, ?, ?, ?)'
    ).run('ui.theme', '"dark"', 'ui', new Date().toISOString());

    const second = runner.run(INITIAL_MIGRATIONS);
    expect(second.appliedVersions).toEqual([]);
    expect(second.skippedVersions).toEqual([1]);
    expect(second.integrity.ok).toBe(true);

    const saved = db
      .prepare('SELECT value_json FROM app_settings WHERE key = ?')
      .get('ui.theme') as { value_json: string };
    expect(saved.value_json).toBe('"dark"');
  });

  it('throws MigrationChecksumMismatchError when an applied migration is modified', () => {
    const dbManager = new SqliteDatabaseManager();
    managers.push(dbManager);
    dbManager.open(':memory:');
    const runner = new MigrationRunner(dbManager);

    runner.run(INITIAL_MIGRATIONS);

    const tampered = [
      {
        ...INITIAL_MIGRATIONS[0],
        sql: `${INITIAL_MIGRATIONS[0].sql}\n-- tampered`
      }
    ];

    expect(() => runner.run(tampered)).toThrowError(MigrationChecksumMismatchError);
  });

  it('bootstraps file-based SQLite DB with WAL mode and persists across reopens', () => {
    const tempDir = mkdtempSync(join(tmpdir(), 'playdeck-db-test-'));
    tempDirs.push(tempDir);

    const firstBoot = bootstrapDatabase(tempDir);
    managers.push(firstBoot.dbManager);
    expect(firstBoot.migrationResult.appliedVersions).toEqual([1]);
    expect(firstBoot.dbManager.getDatabase().pragma('journal_mode', { simple: true })).toBe('wal');
    firstBoot.dbManager.close();

    const secondBoot = bootstrapDatabase(tempDir);
    managers.push(secondBoot.dbManager);
    expect(secondBoot.migrationResult.appliedVersions).toEqual([]);
    expect(secondBoot.migrationResult.skippedVersions).toEqual([1]);
  });
});
