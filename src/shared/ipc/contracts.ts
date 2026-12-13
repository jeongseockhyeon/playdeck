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

export type FatalStartupErrorCode =
  'MIGRATION_CHECKSUM_MISMATCH' | 'DB_INTEGRITY_FAILED' | 'DB_INIT_FAILED';

export interface FatalStartupErrorDto {
  code: FatalStartupErrorCode;
  title: string;
  message: string;
  preservedDataNotice: string;
  recoveryHint: string;
  logFilePath: string;
}

export interface AppBootstrapStatusDto {
  ready: boolean;
  fatalError: FatalStartupErrorDto | null;
}

/**
 * Narrow typed API exposed to the Renderer via contextBridge.
 */
export interface PlayDeckApi {
  app: {
    getHealth: () => Promise<IpcResult<AppHealthDto>>;
    getVersion: () => Promise<IpcResult<AppVersionDto>>;
    getBootstrapStatus: () => Promise<IpcResult<AppBootstrapStatusDto>>;
    quit: () => Promise<IpcResult<{ quitting: boolean }>>;
  };
}
