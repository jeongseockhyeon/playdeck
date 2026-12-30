import { z } from 'zod';
import type { BackgroundTaskSnapshot } from '@shared/background/types';
import type { IpcResult } from '@shared/ipc/errors';
import type {
  LaunchGameInput,
  LaunchGameResultDto,
  RunningGameStateDto
} from '@shared/launch/types';
import type {
  CollectionDto,
  CreateCollectionInput,
  DiscoverySyncReport,
  GameSummaryDto,
  LibraryQueryOptions,
  ManualGameRegistrationInput,
  ResolveDiscoveryAmbiguityInput
} from '@shared/library/types';
import type { DiscoveryScanPathsConfig, DiscoverySettingsStateDto } from '@shared/platforms/types';

export const EmptyIpcRequestSchema = z.union([z.undefined(), z.object({}).strict()]).optional();

export const LibraryQueryOptionsSchema = z
  .object({
    search: z.string().optional(),
    favoritesOnly: z.boolean().optional(),
    collectionId: z.string().min(1).optional(),
    platformKey: z.enum(['steam', 'epic', 'manual']).optional(),
    installationStatus: z.enum(['INSTALLED', 'MISSING', 'UNVERIFIED']).optional(),
    sortBy: z.enum(['NAME', 'CREATED_AT', 'UPDATED_AT']).optional(),
    sortDirection: z.enum(['ASC', 'DESC']).optional()
  })
  .strict()
  .optional();

export const ManualGameRegistrationSchema = z
  .object({
    title: z.string().trim().min(1),
    executablePath: z.string().trim().min(1),
    launchOptions: z.string().nullable().optional(),
    workingDirectory: z.string().nullable().optional(),
    artworkPath: z.string().nullable().optional()
  })
  .strict();

export const SetFavoriteSchema = z
  .object({
    gameId: z.string().min(1),
    isFavorite: z.boolean()
  })
  .strict();

export const CreateCollectionSchema = z
  .object({
    name: z.string().trim().min(1),
    description: z.string().nullable().optional()
  })
  .strict();

export const CollectionIdSchema = z
  .object({
    collectionId: z.string().min(1)
  })
  .strict();

export const CollectionGameMembershipSchema = z
  .object({
    collectionId: z.string().min(1),
    gameId: z.string().min(1)
  })
  .strict();

const DiscoveredGameCandidateSchema = z.object({
  platformKey: z.enum(['steam', 'epic']),
  platformGameId: z.string().min(1),
  title: z.string().min(1),
  installationPath: z.string().min(1),
  executablePath: z.string().nullable(),
  launchOptions: z.string().nullable(),
  workingDirectory: z.string().nullable(),
  installationStatus: z.enum(['INSTALLED', 'MISSING', 'UNVERIFIED']),
  launchStatus: z.enum(['AVAILABLE', 'UNAVAILABLE', 'UNKNOWN']),
  metadata: z.record(z.string(), z.unknown())
});

export const ResolveDiscoveryAmbiguitySchema = z
  .object({
    candidate: DiscoveredGameCandidateSchema,
    resolution: z.enum(['LINK_TO_EXISTING', 'CREATE_SEPARATE']),
    targetGameId: z.string().min(1).optional()
  })
  .strict();

export const LaunchGameSchema = z
  .object({
    gameId: z.string().min(1),
    installationId: z.string().min(1).optional()
  })
  .strict();

export const SetDefaultInstallationSchema = z
  .object({
    gameId: z.string().min(1),
    installationId: z.string().min(1)
  })
  .strict();

export const PickFileDialogSchema = z
  .object({
    kind: z.enum(['executable', 'directory', 'image']),
    title: z.string().trim().min(1).optional(),
    defaultPath: z.string().trim().min(1).optional()
  })
  .strict();

export const UpdateDiscoverySettingsSchema = z
  .object({
    steamRootPaths: z.array(z.string().trim().min(1)),
    steamLibraryPaths: z.array(z.string().trim().min(1)),
    epicManifestPaths: z.array(z.string().trim().min(1))
  })
  .strict();

export type PickFileDialogKind = 'executable' | 'directory' | 'image';

export interface PickFileDialogInput {
  kind: PickFileDialogKind;
  title?: string;
  defaultPath?: string;
}

export interface PickFileDialogResultDto {
  canceled: boolean;
  filePath: string | null;
}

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

export interface DiscoveryStatusDto {
  activeTask: BackgroundTaskSnapshot | null;
  lastSyncReport: DiscoverySyncReport | null;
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
  library: {
    listGames: (options?: LibraryQueryOptions) => Promise<IpcResult<GameSummaryDto[]>>;
    registerManualGame: (input: ManualGameRegistrationInput) => Promise<IpcResult<GameSummaryDto>>;
    setFavorite: (gameId: string, isFavorite: boolean) => Promise<IpcResult<GameSummaryDto>>;
    listCollections: () => Promise<IpcResult<CollectionDto[]>>;
    createCollection: (input: CreateCollectionInput) => Promise<IpcResult<CollectionDto>>;
    deleteCollection: (collectionId: string) => Promise<IpcResult<{ deleted: boolean }>>;
    addGameToCollection: (
      collectionId: string,
      gameId: string
    ) => Promise<IpcResult<{ added: boolean }>>;
    removeGameFromCollection: (
      collectionId: string,
      gameId: string
    ) => Promise<IpcResult<{ removed: boolean }>>;
    resolveAmbiguity: (input: ResolveDiscoveryAmbiguityInput) => Promise<IpcResult<GameSummaryDto>>;
  };
  discovery: {
    start: () => Promise<IpcResult<BackgroundTaskSnapshot>>;
    cancel: () => Promise<IpcResult<{ cancelled: boolean }>>;
    getStatus: () => Promise<IpcResult<DiscoveryStatusDto>>;
  };
  launch: {
    startGame: (input: LaunchGameInput) => Promise<IpcResult<LaunchGameResultDto>>;
    setDefaultInstallation: (
      gameId: string,
      installationId: string
    ) => Promise<IpcResult<GameSummaryDto>>;
    getRunningGames: () => Promise<IpcResult<RunningGameStateDto[]>>;
  };
  dialog: {
    pickFile: (input: PickFileDialogInput) => Promise<IpcResult<PickFileDialogResultDto>>;
  };
  settings: {
    getDiscovery: () => Promise<IpcResult<DiscoverySettingsStateDto>>;
    updateDiscovery: (
      input: DiscoveryScanPathsConfig
    ) => Promise<IpcResult<DiscoverySettingsStateDto>>;
  };
}
