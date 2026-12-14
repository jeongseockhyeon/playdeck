import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { ApplicationLogFilesRepository } from '@main/infrastructure/logging/applicationLogFilesRepository';
import { StructuredLogger } from '@main/infrastructure/logging/structuredLogger';

describe('StructuredLogger', () => {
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

  it('writes daily structured JSON log lines and records metadata when DB is attached', () => {
    const logsDir = mkdtempSync(join(tmpdir(), 'playdeck-logs-'));
    tempDirs.push(logsDir);

    const fixedDate = new Date('2026-12-11T15:30:00.000Z');
    const logger = new StructuredLogger({
      logsDir,
      consoleEnabled: false,
      nowProvider: () => fixedDate
    });

    const dbManager = new SqliteDatabaseManager();
    managers.push(dbManager);
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);
    logger.attachDatabase(dbManager);

    logger.info('APP', 'StartupCoordinator', 'APP_STARTED', 'PlayDeck initialized', {
      correlationId: 'corr-123',
      details: { version: '0.1.0' }
    });

    const expectedPath = join(logsDir, 'playdeck-2026-12-11.log');
    const rawContent = readFileSync(expectedPath, 'utf8').trim();
    const parsed = JSON.parse(rawContent) as Record<string, unknown>;

    expect(parsed.timestamp).toBe('2026-12-11T15:30:00.000Z');
    expect(parsed.level).toBe('INFO');
    expect(parsed.category).toBe('APP');
    expect(parsed.module).toBe('StartupCoordinator');
    expect(parsed.eventCode).toBe('APP_STARTED');
    expect(parsed.correlationId).toBe('corr-123');
    expect(parsed.message).toBe('PlayDeck initialized');

    const repo = new ApplicationLogFilesRepository(dbManager);
    const metadata = repo.getByFilePath(expectedPath);
    expect(metadata).not.toBeNull();
    expect(metadata?.logDate).toBe('2026-12-11');
    expect(metadata?.fileSize).toBeGreaterThan(0);
    expect(metadata?.fileStatus).toBe('ACTIVE');
  });

  it('writes file logs safely even when no database is attached', () => {
    const logsDir = mkdtempSync(join(tmpdir(), 'playdeck-logs-nodb-'));
    tempDirs.push(logsDir);

    const logger = new StructuredLogger({
      logsDir,
      consoleEnabled: false,
      nowProvider: () => new Date('2026-12-11T16:00:00.000Z')
    });

    expect(() =>
      logger.error('DATABASE', 'Bootstrap', 'DB_INIT_FAILED', 'Database open failed')
    ).not.toThrow();

    const content = readFileSync(join(logsDir, 'playdeck-2026-12-11.log'), 'utf8');
    expect(content).toContain('"eventCode":"DB_INIT_FAILED"');
  });
});
