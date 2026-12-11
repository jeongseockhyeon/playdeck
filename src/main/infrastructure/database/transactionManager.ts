import type Database from 'better-sqlite3';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

/**
 * Coordinates synchronous SQLite transaction boundaries in the Main process.
 */
export class TransactionManager {
  constructor(private readonly dbManager: SqliteDatabaseManager) {}

  runInTransaction<T>(work: (db: Database.Database) => T): T {
    const db = this.dbManager.getDatabase();
    const execute = db.transaction(() => work(db));
    return execute();
  }
}
