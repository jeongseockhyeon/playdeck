import { mkdirSync } from 'fs';
import { dirname } from 'path';
import Database from 'better-sqlite3';

export interface ForeignKeyViolation {
  table: string;
  rowid: number;
  parent: string;
  fkid: number;
}

export interface DatabaseIntegrityReport {
  ok: boolean;
  foreignKeyViolations: ForeignKeyViolation[];
  integrityCheckResult: string[];
}

/**
 * Main-process exclusive SQLite connection manager.
 * Enforces PRAGMA foreign_keys = ON on every opened connection.
 */
export class SqliteDatabaseManager {
  private db: Database.Database | null = null;

  open(dbPath: string): Database.Database {
    if (this.db) {
      return this.db;
    }

    const isInMemory = dbPath === ':memory:';
    if (!isInMemory) {
      mkdirSync(dirname(dbPath), { recursive: true });
    }

    const connection = new Database(dbPath);
    connection.pragma('foreign_keys = ON');

    const fkEnabled = connection.pragma('foreign_keys', { simple: true });
    if (fkEnabled !== 1) {
      connection.close();
      throw new Error('Failed to enable SQLite foreign_keys enforcement.');
    }

    if (!isInMemory) {
      connection.pragma('journal_mode = WAL');
    }

    this.db = connection;
    return connection;
  }

  isOpen(): boolean {
    return this.db !== null;
  }

  getDatabase(): Database.Database {
    if (!this.db) {
      throw new Error('SQLite database connection has not been opened.');
    }
    return this.db;
  }

  isForeignKeysEnabled(): boolean {
    const fkEnabled = this.getDatabase().pragma('foreign_keys', { simple: true });
    return fkEnabled === 1;
  }

  checkIntegrity(): DatabaseIntegrityReport {
    const db = this.getDatabase();
    const foreignKeyViolations = db.pragma('foreign_key_check') as ForeignKeyViolation[];
    const integrityCheckResult = db.pragma('integrity_check', {
      simple: false
    }) as Array<{ integrity_check: string }>;

    const messages = integrityCheckResult.map((row) => row.integrity_check);
    const ok = foreignKeyViolations.length === 0 && messages.length === 1 && messages[0] === 'ok';

    return {
      ok,
      foreignKeyViolations,
      integrityCheckResult: messages
    };
  }

  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }
}
