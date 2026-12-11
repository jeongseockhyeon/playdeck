import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { TransactionManager } from '@main/infrastructure/database/transactionManager';

describe('TransactionManager', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('commits changes on success and rolls back all changes on error', () => {
    dbManager = new SqliteDatabaseManager();
    const db = dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);
    const txManager = new TransactionManager(dbManager);

    const now = new Date().toISOString();
    txManager.runInTransaction((txDb) => {
      txDb
        .prepare(
          'INSERT INTO app_settings (key, value_json, category, updated_at) VALUES (?, ?, ?, ?)'
        )
        .run('tx.committed', 'true', 'test', now);
    });

    expect(() =>
      txManager.runInTransaction((txDb) => {
        txDb
          .prepare(
            'INSERT INTO app_settings (key, value_json, category, updated_at) VALUES (?, ?, ?, ?)'
          )
          .run('tx.rolledback', 'true', 'test', now);
        throw new Error('Force rollback');
      })
    ).toThrow('Force rollback');

    const committed = db.prepare('SELECT key FROM app_settings WHERE key = ?').get('tx.committed');
    const rolledBack = db
      .prepare('SELECT key FROM app_settings WHERE key = ?')
      .get('tx.rolledback');

    expect(committed).toEqual({ key: 'tx.committed' });
    expect(rolledBack).toBeUndefined();
  });
});
