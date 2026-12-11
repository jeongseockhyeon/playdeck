import { z } from 'zod';
import type { IpcResult } from '@shared/ipc/errors';

export const EmptyIpcRequestSchema = z.union([z.undefined(), z.object({}).strict()]).optional();

export interface AppHealthDto {
  status: 'ok';
  uptimeSeconds: number;
  timestamp: string;
}

export interface AppVersionDto {
  name: string;
  version: string;
  electron: string;
  node: string;
}

/**
 * Narrow typed API exposed to the Renderer via contextBridge.
 */
export interface PlayDeckApi {
  app: {
    getHealth: () => Promise<IpcResult<AppHealthDto>>;
    getVersion: () => Promise<IpcResult<AppVersionDto>>;
  };
}
