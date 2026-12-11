import type Database from 'better-sqlite3';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

/**
 * Base class for Main-process SQLite repositories.
 */
export abstract class BaseRepository {
  constructor(protected readonly dbManager: SqliteDatabaseManager) {}

  protected get db(): Database.Database {
    return this.dbManager.getDatabase();
  }
}
