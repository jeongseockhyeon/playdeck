import type { IpcMainInvokeEvent } from 'electron';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackgroundTaskCoordinator } from '@main/application/background/backgroundTaskCoordinator';
import { DiscoverySessionService } from '@main/application/discovery/discoverySessionService';
import { DiscoverySyncService } from '@main/application/library/discoverySyncService';
import { LibraryService } from '@main/application/library/libraryService';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { registerLibraryIpcHandlers } from '@main/ipc/handlers/libraryIpcHandlers';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { IpcResult } from '@shared/ipc/errors';
import type { CollectionDto, GameSummaryDto } from '@shared/library/types';
import type { DiscoveryBatchResult } from '@shared/platforms/types';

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

describe('registerLibraryIpcHandlers', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('validates payloads and executes manual registration, favorites, collections, and discovery', async () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const libraryService = new LibraryService(dbManager);
    const manualRegistrationService = new ManualRegistrationService(dbManager);
    const discoverySyncService = new DiscoverySyncService(dbManager);
    const taskCoordinator = new BackgroundTaskCoordinator();
    const discoverySessionService = new DiscoverySessionService({
      taskCoordinator,
      syncService: discoverySyncService,
      executorFactory: () => (_taskId, _payload, callbacks) => {
        const batch: DiscoveryBatchResult = {
          candidates: [],
          hasFailures: false,
          preserveExistingData: true,
          outcomes: []
        };
        callbacks.onCompleted(batch);
        return { cancel: vi.fn() };
      }
    });

    const fake = createFakeRegistrar();
    registerLibraryIpcHandlers({
      libraryService,
      manualRegistrationService,
      discoverySyncService,
      discoverySessionService,
      registrar: fake.registrar
    });

    const invalidManual = await fake.invoke(IPC_CHANNELS.LIBRARY_REGISTER_MANUAL_GAME, {
      title: ''
    });
    expect(invalidManual.ok).toBe(false);
    if (!invalidManual.ok) {
      expect(invalidManual.error.code).toBe('VALIDATION_ERROR');
    }

    const registered = await fake.invoke<GameSummaryDto>(
      IPC_CHANNELS.LIBRARY_REGISTER_MANUAL_GAME,
      {
        title: 'Hollow Knight',
        executablePath: 'C:\\Games\\Hollow Knight\\hollow_knight.exe'
      }
    );
    expect(registered.ok).toBe(true);
    if (!registered.ok) {
      return;
    }

    const favorited = await fake.invoke<GameSummaryDto>(IPC_CHANNELS.LIBRARY_SET_FAVORITE, {
      gameId: registered.data.id,
      isFavorite: true
    });
    expect(favorited.ok && favorited.data.isFavorite).toBe(true);

    const collection = await fake.invoke<CollectionDto>(IPC_CHANNELS.LIBRARY_CREATE_COLLECTION, {
      name: 'Metroidvania'
    });
    expect(collection.ok).toBe(true);
    if (!collection.ok) {
      return;
    }

    const added = await fake.invoke<{ added: boolean }>(
      IPC_CHANNELS.LIBRARY_ADD_GAME_TO_COLLECTION,
      { collectionId: collection.data.id, gameId: registered.data.id }
    );
    expect(added.ok && added.data.added).toBe(true);

    const listed = await fake.invoke<GameSummaryDto[]>(IPC_CHANNELS.LIBRARY_LIST_GAMES, {
      collectionId: collection.data.id,
      favoritesOnly: true
    });
    expect(listed.ok && listed.data).toHaveLength(1);

    const started = await fake.invoke(IPC_CHANNELS.DISCOVERY_START);
    expect(started.ok).toBe(true);
  });
});
