import { app } from 'electron';
import { APP_NAME } from '@shared/constants/app';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  EmptyIpcRequestSchema,
  type AppHealthDto,
  type AppVersionDto
} from '@shared/ipc/contracts';
import { registerIpcHandler, type IpcRegistrar } from '@main/ipc/registerIpcHandler';

/**
 * Registers application-level IPC handlers for health and version queries.
 */
export function registerAppIpcHandlers(registrar?: IpcRegistrar): void {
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
}
