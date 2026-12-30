import { isAllowedIpcChannel, IPC_CHANNELS, type AllowedIpcChannel } from '@shared/ipc/channels';
import type { PlayDeckApi } from '@shared/ipc/contracts';

export type IpcInvoker = (channel: AllowedIpcChannel, payload?: unknown) => Promise<unknown>;

function invokeAllowlisted<T>(
  invoker: IpcInvoker,
  channel: AllowedIpcChannel,
  payload?: unknown
): Promise<T> {
  if (!isAllowedIpcChannel(channel)) {
    return Promise.reject(new Error(`Blocked non-allowlisted IPC channel: ${String(channel)}`));
  }

  return (payload === undefined ? invoker(channel) : invoker(channel, payload)) as Promise<T>;
}

/**
 * Builds the narrow, typed API object exposed to the Renderer via contextBridge.
 * Never exposes raw ipcRenderer or arbitrary channel invocation.
 */
export function createPlayDeckApi(invoker: IpcInvoker): PlayDeckApi {
  return {
    app: {
      getHealth: () => invokeAllowlisted(invoker, IPC_CHANNELS.APP_GET_HEALTH),
      getVersion: () => invokeAllowlisted(invoker, IPC_CHANNELS.APP_GET_VERSION),
      getBootstrapStatus: () => invokeAllowlisted(invoker, IPC_CHANNELS.APP_GET_BOOTSTRAP_STATUS),
      quit: () => invokeAllowlisted(invoker, IPC_CHANNELS.APP_QUIT)
    },
    library: {
      listGames: (options) => invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_LIST_GAMES, options),
      registerManualGame: (input) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_REGISTER_MANUAL_GAME, input),
      setFavorite: (gameId, isFavorite) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_SET_FAVORITE, { gameId, isFavorite }),
      listCollections: () => invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_LIST_COLLECTIONS),
      createCollection: (input) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_CREATE_COLLECTION, input),
      deleteCollection: (collectionId) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_DELETE_COLLECTION, { collectionId }),
      addGameToCollection: (collectionId, gameId) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_ADD_GAME_TO_COLLECTION, {
          collectionId,
          gameId
        }),
      removeGameFromCollection: (collectionId, gameId) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_REMOVE_GAME_FROM_COLLECTION, {
          collectionId,
          gameId
        }),
      resolveAmbiguity: (input) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LIBRARY_RESOLVE_AMBIGUITY, input)
    },
    discovery: {
      start: () => invokeAllowlisted(invoker, IPC_CHANNELS.DISCOVERY_START),
      cancel: () => invokeAllowlisted(invoker, IPC_CHANNELS.DISCOVERY_CANCEL),
      getStatus: () => invokeAllowlisted(invoker, IPC_CHANNELS.DISCOVERY_GET_STATUS)
    },
    launch: {
      startGame: (input) => invokeAllowlisted(invoker, IPC_CHANNELS.LAUNCH_START_GAME, input),
      setDefaultInstallation: (gameId, installationId) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.LAUNCH_SET_DEFAULT_INSTALLATION, {
          gameId,
          installationId
        }),
      getRunningGames: () => invokeAllowlisted(invoker, IPC_CHANNELS.LAUNCH_GET_RUNNING_GAMES)
    },
    dialog: {
      pickFile: (input) => invokeAllowlisted(invoker, IPC_CHANNELS.DIALOG_PICK_FILE, input)
    },
    settings: {
      getDiscovery: () => invokeAllowlisted(invoker, IPC_CHANNELS.SETTINGS_GET_DISCOVERY),
      updateDiscovery: (input) =>
        invokeAllowlisted(invoker, IPC_CHANNELS.SETTINGS_UPDATE_DISCOVERY, input)
    }
  };
}
