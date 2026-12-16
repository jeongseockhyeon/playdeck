import { DuplicateBackgroundTaskError } from '@main/application/background/backgroundTaskCoordinator';
import type { DiscoverySessionService } from '@main/application/discovery/discoverySessionService';
import type { DiscoverySyncService } from '@main/application/library/discoverySyncService';
import type { LibraryService } from '@main/application/library/libraryService';
import type { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';
import { registerIpcHandler, type IpcRegistrar } from '@main/ipc/registerIpcHandler';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  CollectionGameMembershipSchema,
  CollectionIdSchema,
  CreateCollectionSchema,
  EmptyIpcRequestSchema,
  LibraryQueryOptionsSchema,
  ManualGameRegistrationSchema,
  ResolveDiscoveryAmbiguitySchema,
  SetFavoriteSchema
} from '@shared/ipc/contracts';

export interface LibraryIpcHandlersOptions {
  libraryService: LibraryService;
  manualRegistrationService: ManualRegistrationService;
  discoverySyncService: DiscoverySyncService;
  discoverySessionService: DiscoverySessionService;
  registrar?: IpcRegistrar;
}

/**
 * Registers typed, Zod-validated allowlist IPC handlers for library, collections, and discovery.
 */
export function registerLibraryIpcHandlers({
  libraryService,
  manualRegistrationService,
  discoverySyncService,
  discoverySessionService,
  registrar
}: LibraryIpcHandlersOptions): void {
  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_LIST_GAMES,
    schema: LibraryQueryOptionsSchema,
    registrar,
    handler: (options) => libraryService.listGames(options ?? {})
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_REGISTER_MANUAL_GAME,
    schema: ManualGameRegistrationSchema,
    registrar,
    handler: (input) => manualRegistrationService.registerManualGame(input)
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_SET_FAVORITE,
    schema: SetFavoriteSchema,
    registrar,
    handler: (input) => libraryService.setFavorite(input.gameId, input.isFavorite)
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_LIST_COLLECTIONS,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: () => libraryService.listCollections()
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_CREATE_COLLECTION,
    schema: CreateCollectionSchema,
    registrar,
    handler: (input) => libraryService.createCollection(input)
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_DELETE_COLLECTION,
    schema: CollectionIdSchema,
    registrar,
    handler: (input) => ({ deleted: libraryService.deleteCollection(input.collectionId) })
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_ADD_GAME_TO_COLLECTION,
    schema: CollectionGameMembershipSchema,
    registrar,
    handler: (input) => {
      libraryService.addGameToCollection(input.collectionId, input.gameId);
      return { added: true };
    }
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_REMOVE_GAME_FROM_COLLECTION,
    schema: CollectionGameMembershipSchema,
    registrar,
    handler: (input) => ({
      removed: libraryService.removeGameFromCollection(input.collectionId, input.gameId)
    })
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LIBRARY_RESOLVE_AMBIGUITY,
    schema: ResolveDiscoveryAmbiguitySchema,
    registrar,
    handler: (input) => discoverySyncService.resolveAmbiguity(input)
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.DISCOVERY_START,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: () => {
      try {
        return discoverySessionService.startDiscovery();
      } catch (error) {
        if (error instanceof DuplicateBackgroundTaskError) {
          throw new IpcApplicationError(
            'VALIDATION_ERROR',
            'A library discovery task is already running.',
            true
          );
        }
        throw error;
      }
    }
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.DISCOVERY_CANCEL,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: async () => ({ cancelled: await discoverySessionService.cancelDiscovery() })
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.DISCOVERY_GET_STATUS,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: () => discoverySessionService.getStatus()
  });
}
