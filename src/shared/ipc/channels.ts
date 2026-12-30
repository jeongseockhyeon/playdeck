/**
 * Strict allowlist of IPC channels permitted between Renderer and Main.
 * Any channel outside this map is rejected at registration and invocation.
 */
export const IPC_CHANNELS = {
  APP_GET_HEALTH: 'app:getHealth',
  APP_GET_VERSION: 'app:getVersion',
  APP_GET_BOOTSTRAP_STATUS: 'app:getBootstrapStatus',
  APP_QUIT: 'app:quit',
  LIBRARY_LIST_GAMES: 'library:listGames',
  LIBRARY_REGISTER_MANUAL_GAME: 'library:registerManualGame',
  LIBRARY_SET_FAVORITE: 'library:setFavorite',
  LIBRARY_LIST_COLLECTIONS: 'library:listCollections',
  LIBRARY_CREATE_COLLECTION: 'library:createCollection',
  LIBRARY_DELETE_COLLECTION: 'library:deleteCollection',
  LIBRARY_ADD_GAME_TO_COLLECTION: 'library:addGameToCollection',
  LIBRARY_REMOVE_GAME_FROM_COLLECTION: 'library:removeGameFromCollection',
  LIBRARY_RESOLVE_AMBIGUITY: 'library:resolveAmbiguity',
  DISCOVERY_START: 'discovery:start',
  DISCOVERY_CANCEL: 'discovery:cancel',
  DISCOVERY_GET_STATUS: 'discovery:getStatus',
  LAUNCH_START_GAME: 'launch:startGame',
  LAUNCH_SET_DEFAULT_INSTALLATION: 'launch:setDefaultInstallation',
  LAUNCH_GET_RUNNING_GAMES: 'launch:getRunningGames',
  DIALOG_PICK_FILE: 'dialog:pickFile',
  SETTINGS_GET_DISCOVERY: 'settings:getDiscovery',
  SETTINGS_UPDATE_DISCOVERY: 'settings:updateDiscovery'
} as const;

export type AllowedIpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];

const ALLOWED_IPC_CHANNEL_SET: ReadonlySet<string> = new Set(Object.values(IPC_CHANNELS));

/**
 * Type guard verifying that a channel name belongs to the IPC allowlist.
 */
export function isAllowedIpcChannel(channel: string): channel is AllowedIpcChannel {
  return ALLOWED_IPC_CHANNEL_SET.has(channel);
}
