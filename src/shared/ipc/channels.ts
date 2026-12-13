/**
 * Strict allowlist of IPC channels permitted between Renderer and Main.
 * Any channel outside this map is rejected at registration and invocation.
 */
export const IPC_CHANNELS = {
  APP_GET_HEALTH: 'app:getHealth',
  APP_GET_VERSION: 'app:getVersion',
  APP_GET_BOOTSTRAP_STATUS: 'app:getBootstrapStatus',
  APP_QUIT: 'app:quit'
} as const;

export type AllowedIpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];

const ALLOWED_IPC_CHANNEL_SET: ReadonlySet<string> = new Set(Object.values(IPC_CHANNELS));

/**
 * Type guard verifying that a channel name belongs to the IPC allowlist.
 */
export function isAllowedIpcChannel(channel: string): channel is AllowedIpcChannel {
  return ALLOWED_IPC_CHANNEL_SET.has(channel);
}
