import { isAllowedIpcChannel, IPC_CHANNELS, type AllowedIpcChannel } from '@shared/ipc/channels';
import type { PlayDeckApi } from '@shared/ipc/contracts';

export type IpcInvoker = (channel: AllowedIpcChannel, payload?: unknown) => Promise<unknown>;

function invokeAllowlisted<T>(invoker: IpcInvoker, channel: AllowedIpcChannel): Promise<T> {
  if (!isAllowedIpcChannel(channel)) {
    return Promise.reject(new Error(`Blocked non-allowlisted IPC channel: ${String(channel)}`));
  }

  return invoker(channel) as Promise<T>;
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
    }
  };
}
