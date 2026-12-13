import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { StartupCoordinator } from '@main/app/startupCoordinator';
import {
  MigrationChecksumMismatchError,
  MigrationIntegrityError
} from '@main/infrastructure/database/migrationRunner';

describe('StartupCoordinator', () => {
  const tempDirs: string[] = [];
  const coordinators: StartupCoordinator[] = [];

  afterEach(() => {
    for (const coordinator of coordinators) {
      coordinator.shutdown();
    }
    coordinators.length = 0;

    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('initializes database and logger cleanly on normal startup', () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'playdeck-startup-ok-'));
    tempDirs.push(userDataPath);

    const coordinator = new StartupCoordinator({ userDataPath });
    coordinators.push(coordinator);

    const status = coordinator.initialize();
    expect(status.ready).toBe(true);
    expect(status.fatalError).toBeNull();
    expect(coordinator.getStatus()).toEqual(status);

    const logFilePath = coordinator.getLogger()?.getCurrentLogFilePath();
    expect(logFilePath).toBeTruthy();
    if (logFilePath) {
      expect(existsSync(logFilePath)).toBe(true);
      expect(readFileSync(logFilePath, 'utf8')).toContain('"eventCode":"APP_INITIALIZED"');
    }
  });

  it('captures MigrationChecksumMismatchError as a safe fatal startup error', () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'playdeck-startup-checksum-'));
    tempDirs.push(userDataPath);

    const coordinator = new StartupCoordinator({
      userDataPath,
      bootstrapDb: () => {
        throw new MigrationChecksumMismatchError(1, '001_initial_schema', 'abc', 'def');
      }
    });
    coordinators.push(coordinator);

    const status = coordinator.initialize();
    expect(status.ready).toBe(false);
    expect(status.fatalError?.code).toBe('MIGRATION_CHECKSUM_MISMATCH');
    expect(status.fatalError?.logFilePath).toBeTruthy();

    if (status.fatalError?.logFilePath) {
      expect(readFileSync(status.fatalError.logFilePath, 'utf8')).toContain(
        '"eventCode":"MIGRATION_CHECKSUM_MISMATCH"'
      );
    }
  });

  it('captures MigrationIntegrityError and generic errors safely', () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'playdeck-startup-integrity-'));
    tempDirs.push(userDataPath);

    const integrityCoordinator = new StartupCoordinator({
      userDataPath,
      bootstrapDb: () => {
        throw new MigrationIntegrityError({
          ok: false,
          foreignKeyViolations: [],
          integrityCheckResult: ['corrupt']
        });
      }
    });
    coordinators.push(integrityCoordinator);

    expect(integrityCoordinator.initialize().fatalError?.code).toBe('DB_INTEGRITY_FAILED');

    const genericCoordinator = new StartupCoordinator({
      userDataPath,
      bootstrapDb: () => {
        throw new Error('SQLITE_CANTOPEN');
      }
    });
    coordinators.push(genericCoordinator);

    expect(genericCoordinator.initialize().fatalError?.code).toBe('DB_INIT_FAILED');
  });
});
