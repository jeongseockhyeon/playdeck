import { afterEach, describe, expect, it } from 'vitest';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';

describe('ManualRegistrationService', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('registers a manual game with required and optional fields', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const service = new ManualRegistrationService(dbManager);
    const created = service.registerManualGame({
      title: 'Celeste',
      executablePath: 'C:\\Games\\Celeste\\Celeste.exe',
      launchOptions: '--windowed',
      workingDirectory: 'C:\\Games\\Celeste',
      artworkPath: 'C:\\Art\\celeste.png'
    });

    expect(created.title).toBe('Celeste');
    expect(created.coverImagePath).toBe('C:\\Art\\celeste.png');
    expect(created.installations).toHaveLength(1);
    expect(created.installations[0]).toMatchObject({
      sourceType: 'MANUAL',
      platformKey: 'manual',
      executablePath: 'C:\\Games\\Celeste\\Celeste.exe',
      launchOptions: '--windowed',
      workingDirectory: 'C:\\Games\\Celeste'
    });
    expect(created.defaultInstallationId).toBe(created.installations[0].id);
  });

  it('rejects empty title or executablePath', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const service = new ManualRegistrationService(dbManager);
    expect(() =>
      service.registerManualGame({ title: '  ', executablePath: 'C:\\game.exe' })
    ).toThrowError(IpcApplicationError);

    expect(() => service.registerManualGame({ title: 'Valid', executablePath: '  ' })).toThrowError(
      IpcApplicationError
    );
  });
});
