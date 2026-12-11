import { join } from 'path';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import {
  MigrationRunner,
  type MigrationRunResult
} from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

export const PLAYDECK_DB_FILENAME = 'playdeck.db';

/**
 * Opens the Main-process SQLite database and applies all pending migrations.
 */
export function bootstrapDatabase(userDataPath: string): {
  dbManager: SqliteDatabaseManager;
  migrationResult: MigrationRunResult;
} {
  const dbPath = join(userDataPath, PLAYDECK_DB_FILENAME);
  const dbManager = new SqliteDatabaseManager();
  dbManager.open(dbPath);

  const runner = new MigrationRunner(dbManager);
  const migrationResult = runner.run(INITIAL_MIGRATIONS);

  return { dbManager, migrationResult };
}
