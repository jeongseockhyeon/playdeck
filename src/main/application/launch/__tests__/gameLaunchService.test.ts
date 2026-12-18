import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLaunchService } from '@main/application/launch/gameLaunchService';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { GameRepository } from '@main/infrastructure/database/repositories/gameRepository';
import { PlatformRepository } from '@main/infrastructure/database/repositories/platformRepository';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import type {
  ProcessLauncher,
  ProcessLauncherCallbacks
} from '@main/infrastructure/launch/processLauncher';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';

describe('GameLaunchService', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('launches multiple games concurrently and clears running state on process exit', async () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manual = new ManualRegistrationService(dbManager);
    const game1 = manual.registerManualGame({
      title: 'Celeste',
      executablePath: 'C:\\Games\\Celeste\\Celeste.exe'
    });
    const game2 = manual.registerManualGame({
      title: 'Balatro',
      executablePath: 'C:\\Games\\Balatro\\Balatro.exe'
    });

    const exitCallbacks = new Map<string, ProcessLauncherCallbacks>();
    const launcher: ProcessLauncher = {
      isInstallationAvailable: () => true,
      launch: vi.fn(async (inst, callbacks = {}) => {
        exitCallbacks.set(inst.id, callbacks);
        return {
          pid: inst.gameId === game1.id ? 1001 : 1002,
          targetPath: inst.executablePath ?? inst.installationPath
        };
      })
    };

    const launchService = new GameLaunchService({ dbManager, processLauncher: launcher });

    const r1 = await launchService.launchGame({ gameId: game1.id });
    const r2 = await launchService.launchGame({ gameId: game2.id });

    expect(r1.status).toBe('LAUNCHED');
    expect(r2.status).toBe('LAUNCHED');
    expect(launchService.listRunningGames()).toHaveLength(2);

    exitCallbacks.get(game1.installations[0].id)?.onExit?.(0);
    expect(launchService.listRunningGames().map((g) => g.gameId)).toEqual([game2.id]);
  });

  it('suggests alternative installations instead of auto-launching when default is unavailable', async () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const platformRepo = new PlatformRepository(dbManager);
    platformRepo.ensureDefaultPlatforms();
    const steam = platformRepo.getByKey('steam')!;

    const gameRepo = new GameRepository(dbManager);
    const gameId = gameRepo.insertGame('game-multi');
    const missingDefaultId = gameRepo.insertInstallation({
      gameId,
      platformId: steam.id,
      sourceType: 'PLATFORM',
      platformGameId: '1145360',
      installationPath: 'C:\\Steam\\Hades',
      executablePath: null,
      launchOptions: null,
      workingDirectory: null,
      installationStatus: 'MISSING',
      launchStatus: 'UNAVAILABLE'
    });
    const manualAltId = gameRepo.insertInstallation({
      gameId,
      platformId: null,
      sourceType: 'MANUAL',
      platformGameId: null,
      installationPath: 'D:\\Manual\\Hades',
      executablePath: 'D:\\Manual\\Hades\\Hades.exe',
      launchOptions: null,
      workingDirectory: 'D:\\Manual\\Hades',
      installationStatus: 'INSTALLED',
      launchStatus: 'AVAILABLE'
    });
    gameRepo.setDefaultInstallation(gameId, missingDefaultId);
    gameRepo.upsertTitleOverride(gameId, 'Hades');

    const launchMock = vi
      .fn()
      .mockResolvedValue({ pid: 999, targetPath: 'D:\\Manual\\Hades\\Hades.exe' });
    const launcher: ProcessLauncher = {
      isInstallationAvailable: (inst) => inst.installationStatus === 'INSTALLED',
      launch: launchMock
    };

    const launchService = new GameLaunchService({ dbManager, processLauncher: launcher });
    const result = await launchService.launchGame({ gameId });

    expect(launchMock).not.toHaveBeenCalled();
    expect(result.status).toBe('ALTERNATIVE_REQUIRED');
    if (result.status === 'ALTERNATIVE_REQUIRED') {
      expect(result.unavailableInstallationId).toBe(missingDefaultId);
      expect(result.alternatives).toHaveLength(1);
      expect(result.alternatives[0].installationId).toBe(manualAltId);
    }

    const updatedGame = launchService.setDefaultInstallation(gameId, manualAltId);
    expect(updatedGame.defaultInstallationId).toBe(manualAltId);

    const launched = await launchService.launchGame({ gameId });
    expect(launched.status).toBe('LAUNCHED');
  });

  it('returns structured diagnostic failure details when launch fails', async () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manual = new ManualRegistrationService(dbManager);
    const game = manual.registerManualGame({
      title: 'Broken Game',
      executablePath: 'C:\\Games\\Broken\\broken.exe'
    });

    const launcher: ProcessLauncher = {
      isInstallationAvailable: () => true,
      launch: vi.fn().mockRejectedValue(new Error('ENOENT: spawn failed'))
    };

    const launchService = new GameLaunchService({ dbManager, processLauncher: launcher });
    const result = await launchService.launchGame({ gameId: game.id });

    expect(result.status).toBe('FAILED');
    if (result.status === 'FAILED') {
      expect(result.failure.gameId).toBe(game.id);
      expect(result.failure.title).toBe('Broken Game');
      expect(result.failure.targetPath).toBe('C:\\Games\\Broken\\broken.exe');
      expect(result.failure.occurredAt).toBeTruthy();
      expect(result.failure.diagnosticDetails).toContain('ENOENT');
    }
  });

  it('rejects setting a default installation that belongs to a different game', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manual = new ManualRegistrationService(dbManager);
    const game1 = manual.registerManualGame({ title: 'G1', executablePath: 'C:\\g1.exe' });
    const game2 = manual.registerManualGame({ title: 'G2', executablePath: 'C:\\g2.exe' });

    const launchService = new GameLaunchService({ dbManager });
    expect(() =>
      launchService.setDefaultInstallation(game1.id, game2.installations[0].id)
    ).toThrowError(IpcApplicationError);
  });
});
