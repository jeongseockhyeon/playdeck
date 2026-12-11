import { createHash } from 'crypto';
import type Database from 'better-sqlite3';
import type {
  DatabaseIntegrityReport,
  SqliteDatabaseManager
} from '@main/infrastructure/database/sqliteConnection';
import { TransactionManager } from '@main/infrastructure/database/transactionManager';

export interface MigrationDefinition {
  version: number;
  name: string;
  sql: string;
}

export interface MigrationRunResult {
  appliedVersions: number[];
  skippedVersions: number[];
  integrity: DatabaseIntegrityReport;
}

export class MigrationChecksumMismatchError extends Error {
  constructor(version: number, name: string, expected: string, actual: string) {
    super(`Migration ${version} (${name}) checksum mismatch: expected ${expected}, got ${actual}.`);
    this.name = 'MigrationChecksumMismatchError';
  }
}

export class MigrationIntegrityError extends Error {
  readonly report: DatabaseIntegrityReport;

  constructor(report: DatabaseIntegrityReport) {
    super('Database integrity check failed after migration.');
    this.name = 'MigrationIntegrityError';
    this.report = report;
  }
}

export function computeMigrationChecksum(sql: string): string {
  const normalized = sql.replace(/\r\n/g, '\n').trim();
  return createHash('sha256').update(normalized, 'utf8').digest('hex');
}

interface AppliedMigrationRow {
  version: number;
  migration_name: string;
  checksum: string;
}

/**
 * Versioned, SHA-256 checksum-verified SQL migration runner (ADR-010).
 */
export class MigrationRunner {
  private readonly transactionManager: TransactionManager;

  constructor(private readonly dbManager: SqliteDatabaseManager) {
    this.transactionManager = new TransactionManager(dbManager);
  }

  run(migrations: readonly MigrationDefinition[]): MigrationRunResult {
    const sorted = [...migrations].sort((a, b) => a.version - b.version);
    this.assertUniqueVersions(sorted);

    const db = this.dbManager.getDatabase();
    this.ensureMigrationsTable(db);

    const existingMap = this.getAppliedMigrationsMap(db);
    const appliedVersions: number[] = [];
    const skippedVersions: number[] = [];

    for (const migration of sorted) {
      const checksum = computeMigrationChecksum(migration.sql);
      const existing = existingMap.get(migration.version);

      if (existing) {
        if (existing.checksum !== checksum) {
          throw new MigrationChecksumMismatchError(
            migration.version,
            migration.name,
            existing.checksum,
            checksum
          );
        }
        skippedVersions.push(migration.version);
        continue;
      }

      this.transactionManager.runInTransaction((txDb) => {
        txDb.exec(migration.sql);
        txDb
          .prepare(
            `INSERT INTO schema_migrations (version, migration_name, checksum, applied_at)
             VALUES (?, ?, ?, ?)`
          )
          .run(migration.version, migration.name, checksum, new Date().toISOString());
      });

      appliedVersions.push(migration.version);
    }

    const integrity = this.dbManager.checkIntegrity();
    if (!integrity.ok) {
      throw new MigrationIntegrityError(integrity);
    }

    return {
      appliedVersions,
      skippedVersions,
      integrity
    };
  }

  private assertUniqueVersions(migrations: readonly MigrationDefinition[]): void {
    const seen = new Set<number>();
    for (const migration of migrations) {
      if (seen.has(migration.version)) {
        throw new Error(`Duplicate migration version detected: ${migration.version}`);
      }
      seen.add(migration.version);
    }
  }

  private ensureMigrationsTable(db: Database.Database): void {
    db.exec(
      `CREATE TABLE IF NOT EXISTS schema_migrations(
        version INTEGER PRIMARY KEY,
        migration_name TEXT NOT NULL,
        checksum TEXT NOT NULL,
        applied_at TEXT NOT NULL
      );`
    );
  }

  private getAppliedMigrationsMap(db: Database.Database): Map<number, AppliedMigrationRow> {
    const rows = db
      .prepare('SELECT version, migration_name, checksum FROM schema_migrations')
      .all() as AppliedMigrationRow[];

    return new Map(rows.map((row) => [row.version, row]));
  }
}
