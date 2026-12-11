import initialSchemaSql from '@main/infrastructure/database/migrations/001_initial_schema.sql?raw';
import type { MigrationDefinition } from '@main/infrastructure/database/migrationRunner';

export const INITIAL_MIGRATIONS: readonly MigrationDefinition[] = [
  {
    version: 1,
    name: '001_initial_schema',
    sql: initialSchemaSql
  }
];
