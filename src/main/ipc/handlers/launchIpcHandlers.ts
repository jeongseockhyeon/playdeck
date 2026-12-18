import type { GameLaunchService } from '@main/application/launch/gameLaunchService';
import { registerIpcHandler, type IpcRegistrar } from '@main/ipc/registerIpcHandler';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import {
  EmptyIpcRequestSchema,
  LaunchGameSchema,
  SetDefaultInstallationSchema
} from '@shared/ipc/contracts';

export interface LaunchIpcHandlersOptions {
  gameLaunchService: GameLaunchService;
  registrar?: IpcRegistrar;
}

/**
 * Registers typed, Zod-validated allowlist IPC handlers for launching games and tracking running state.
 */
export function registerLaunchIpcHandlers({
  gameLaunchService,
  registrar
}: LaunchIpcHandlersOptions): void {
  registerIpcHandler({
    channel: IPC_CHANNELS.LAUNCH_START_GAME,
    schema: LaunchGameSchema,
    registrar,
    handler: (input) => gameLaunchService.launchGame(input)
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LAUNCH_SET_DEFAULT_INSTALLATION,
    schema: SetDefaultInstallationSchema,
    registrar,
    handler: (input) => gameLaunchService.setDefaultInstallation(input.gameId, input.installationId)
  });

  registerIpcHandler({
    channel: IPC_CHANNELS.LAUNCH_GET_RUNNING_GAMES,
    schema: EmptyIpcRequestSchema,
    registrar,
    handler: () => gameLaunchService.listRunningGames()
  });
}
