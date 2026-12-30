import type { DiscoverySettingsService } from '@main/application/settings/discoverySettingsService';
import { registerIpcHandler, type IpcRegistrar } from '@main/ipc/registerIpcHandler';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import { EmptyIpcRequestSchema, UpdateDiscoverySettingsSchema } from '@shared/ipc/contracts';

export interface SettingsIpcHandlersOptions {
  discoverySettingsService: DiscoverySettingsService;
  registrar?: IpcRegistrar;
}

/**
 * Registers typed, Zod-validated allowlist IPC handlers for application settings.
 */
export function registerSettingsIpcHandlers({
  discoverySettingsService,
  registrar
}: SettingsIpcHandlersOptions): void {
  registerIpcHandler({
    channel: IPC_CHANNELS.SETTINGS_GET_DISCOVERY,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: () => discoverySettingsService.getDiscoverySettings()
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.SETTINGS_UPDATE_DISCOVERY,
    schema: UpdateDiscoverySettingsSchema,
    registrar,
    handler: (input) => discoverySettingsService.updateDiscoverySettings(input)
  });
}
