import type { IpcMainInvokeEvent } from 'electron';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameLaunchService } from '@main/application/launch/gameLaunchService';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import type { ProcessLauncher } from '@main/infrastructure/launch/processLauncher';
import { registerLaunchIpcHandlers } from '@main/ipc/handlers/launchIpcHandlers';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { IpcResult } from '@shared/ipc/errors';
import type { LaunchGameResultDto, RunningGameStateDto } from '@shared/launch/types';

type RegisteredListener = (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown>;

function createFakeRegistrar() {
  const listeners = new Map<string, RegisteredListener>();
  return {
    registrar: (channel: string, listener: RegisteredListener) => {
      listeners.set(channel, listener);
    },
    invoke: async <T>(channel: string, payload?: unknown): Promise<IpcResult<T>> => {
      const listener = listeners.get(channel);
      if (!listener) {
        throw new Error(`No listener registered for ${channel}`);
      }
      return (await listener({} as IpcMainInvokeEvent, payload)) as IpcResult<T>;
    }
  };
}

describe('registerLaunchIpcHandlers', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('validates payloads, launches game, and returns running games', async () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manual = new ManualRegistrationService(dbManager);
    const game = manual.registerManualGame({
      title: 'Celeste',
      executablePath: 'C:\\Games\\Celeste\\Celeste.exe'
    });

    const launcher: ProcessLauncher = {
      isInstallationAvailable: () => true,
      launch: vi.fn().mockResolvedValue({ pid: 777, targetPath: 'C:\\Games\\Celeste\\Celeste.exe' })
    };

    const gameLaunchService = new GameLaunchService({ dbManager, processLauncher: launcher });
    const fake = createFakeRegistrar();
    registerLaunchIpcHandlers({ gameLaunchService, registrar: fake.registrar });

    const invalid = await fake.invoke(IPC_CHANNELS.LAUNCH_START_GAME, { gameId: '' });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe('VALIDATION_ERROR');
    }

    const launched = await fake.invoke<LaunchGameResultDto>(IPC_CHANNELS.LAUNCH_START_GAME, {
      gameId: game.id
    });
    expect(launched.ok).toBe(true);
    if (launched.ok) {
      expect(launched.data.status).toBe('LAUNCHED');
    }

    const running = await fake.invoke<RunningGameStateDto[]>(IPC_CHANNELS.LAUNCH_GET_RUNNING_GAMES);
    expect(running.ok).toBe(true);
    if (running.ok) {
      expect(running.data).toHaveLength(1);
      expect(running.data[0].gameId).toBe(game.id);
    }
  });
});
