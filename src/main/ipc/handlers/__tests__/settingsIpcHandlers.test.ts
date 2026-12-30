import type { IpcMainInvokeEvent } from 'electron';
import { normalize } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DiscoverySettingsService } from '@main/application/settings/discoverySettingsService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { registerSettingsIpcHandlers } from '@main/ipc/handlers/settingsIpcHandlers';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { IpcResult } from '@shared/ipc/errors';
import type { DiscoverySettingsStateDto } from '@shared/platforms/types';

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

describe('settingsIpcHandlers', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('gets and updates discovery scan paths with Zod validation', async () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const discoverySettingsService = new DiscoverySettingsService(dbManager, {
      registryReader: { readAllowlistedPath: vi.fn().mockResolvedValue(null) },
      pathExists: () => false
    });

    const fake = createFakeRegistrar();
    registerSettingsIpcHandlers({ discoverySettingsService, registrar: fake.registrar });

    const initial = await fake.invoke<DiscoverySettingsStateDto>(
      IPC_CHANNELS.SETTINGS_GET_DISCOVERY
    );
    expect(initial.ok).toBe(true);

    const updated = await fake.invoke<DiscoverySettingsStateDto>(
      IPC_CHANNELS.SETTINGS_UPDATE_DISCOVERY,
      {
        steamRootPaths: ['D:\\Steam'],
        steamLibraryPaths: ['E:\\SteamLibrary'],
        epicManifestPaths: ['F:\\Epic\\Manifests']
      }
    );
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.data.scanPaths).toEqual({
        steamRootPaths: [normalize('D:\\Steam')],
        steamLibraryPaths: [normalize('E:\\SteamLibrary')],
        epicManifestPaths: [normalize('F:\\Epic\\Manifests')]
      });
    }

    const invalid = await fake.invoke<DiscoverySettingsStateDto>(
      IPC_CHANNELS.SETTINGS_UPDATE_DISCOVERY,
      {
        steamRootPaths: ['   '],
        steamLibraryPaths: [],
        epicManifestPaths: []
      }
    );
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe('VALIDATION_ERROR');
    }
  });
});
