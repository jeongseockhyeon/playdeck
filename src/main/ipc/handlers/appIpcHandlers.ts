import { app } from 'electron';
import { APP_NAME } from '@shared/constants/app';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  EmptyIpcRequestSchema,
  type AppBootstrapStatusDto,
  type AppHealthDto,
  type AppVersionDto
} from '@shared/ipc/contracts';
import { registerIpcHandler, type IpcRegistrar } from '@main/ipc/registerIpcHandler';

export interface AppIpcHandlersOptions {
  getBootstrapStatus?: () => AppBootstrapStatusDto;
  onQuit?: () => void;
  registrar?: IpcRegistrar;
}

/**
 * Registers application-level IPC handlers for health, version, bootstrap status, and safe quit.
 */
export function registerAppIpcHandlers(options: AppIpcHandlersOptions = {}): void {
  const {
    getBootstrapStatus = () => ({ ready: true, fatalError: null }),
    onQuit = () => setImmediate(() => app.quit()),
    registrar
  } = options;

  registerIpcHandler({
    channel: IPC_CHANNELS.APP_GET_HEALTH,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: (): AppHealthDto => ({
      status: 'ok',
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString()
    })
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.APP_GET_VERSION,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: (): AppVersionDto => ({
      name: APP_NAME,
      version: app.getVersion(),
      electron: process.versions.electron,
      node: process.versions.node
    })
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.APP_GET_BOOTSTRAP_STATUS,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: (): AppBootstrapStatusDto => getBootstrapStatus()
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.APP_QUIT,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: (): { quitting: boolean } => {
      onQuit();
      return { quitting: true };
    }
  });
}
