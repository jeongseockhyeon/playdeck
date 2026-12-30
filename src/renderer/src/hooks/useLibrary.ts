import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query';
import type { BackgroundTaskSnapshot } from '@shared/background/types';
import type {
  DiscoveryStatusDto,
  PickFileDialogInput,
  PickFileDialogResultDto
} from '@shared/ipc/contracts';
import type { IpcResult } from '@shared/ipc/errors';
import type {
  LaunchGameInput,
  LaunchGameResultDto,
  RunningGameStateDto
} from '@shared/launch/types';
import type {
  CollectionDto,
  CreateCollectionInput,
  GameSummaryDto,
  LibraryQueryOptions,
  ManualGameRegistrationInput,
  ResolveDiscoveryAmbiguityInput
} from '@shared/library/types';
import type { DiscoveryScanPathsConfig, DiscoverySettingsStateDto } from '@shared/platforms/types';

function unwrapIpcResult<T>(result: IpcResult<T>): T {
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.message}`);
  }
  return result.data;
}

function getBridgeApi() {
  if (!window.playdeck) {
    throw new Error('PlayDeck preload bridge is unavailable.');
  }
  return window.playdeck;
}

export const libraryQueryKeys = {
  all: ['library'] as const,
  games: (options: LibraryQueryOptions = {}) => ['library', 'games', options] as const,
  collections: () => ['library', 'collections'] as const,
  runningGames: () => ['launch', 'runningGames'] as const,
  discoveryStatus: () => ['discovery', 'status'] as const,
  discoverySettings: () => ['settings', 'discovery'] as const
};

export function useLibraryGames(
  options: LibraryQueryOptions = {}
): UseQueryResult<GameSummaryDto[]> {
  return useQuery({
    queryKey: libraryQueryKeys.games(options),
    queryFn: async () => unwrapIpcResult(await getBridgeApi().library.listGames(options))
  });
}

export function useCollections(): UseQueryResult<CollectionDto[]> {
  return useQuery({
    queryKey: libraryQueryKeys.collections(),
    queryFn: async () => unwrapIpcResult(await getBridgeApi().library.listCollections())
  });
}

export function useRunningGames(): UseQueryResult<RunningGameStateDto[]> {
  return useQuery({
    queryKey: libraryQueryKeys.runningGames(),
    queryFn: async () => unwrapIpcResult(await getBridgeApi().launch.getRunningGames()),
    refetchInterval: 5000
  });
}

function isDiscoveryTaskActive(status: BackgroundTaskSnapshot['status'] | undefined): boolean {
  return status === 'QUEUED' || status === 'RUNNING' || status === 'CANCELLING';
}

function didSyncReportChange(
  previous: DiscoveryStatusDto['lastSyncReport'],
  next: DiscoveryStatusDto['lastSyncReport']
): boolean {
  if (!next) {
    return false;
  }
  if (!previous) {
    return true;
  }
  return JSON.stringify(previous) !== JSON.stringify(next);
}

export function useDiscoveryStatus(): UseQueryResult<DiscoveryStatusDto> {
  const queryClient = useQueryClient();

  return useQuery({
    queryKey: libraryQueryKeys.discoveryStatus(),
    queryFn: async () => {
      const previousData = queryClient.getQueryData<DiscoveryStatusDto>(
        libraryQueryKeys.discoveryStatus()
      );
      const nextData = unwrapIpcResult(await getBridgeApi().discovery.getStatus());

      const wasActive = isDiscoveryTaskActive(previousData?.activeTask?.status);
      const isNowActive = isDiscoveryTaskActive(nextData.activeTask?.status);
      const completedTransition = wasActive && !isNowActive && nextData.lastSyncReport !== null;
      const reportUpdated =
        previousData !== undefined &&
        didSyncReportChange(previousData.lastSyncReport, nextData.lastSyncReport);

      if (completedTransition || reportUpdated) {
        void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
      }

      return nextData;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.activeTask?.status;
      return isDiscoveryTaskActive(status) ? 750 : false;
    }
  });
}

export function useStartDiscoveryMutation(): UseMutationResult<
  BackgroundTaskSnapshot,
  Error,
  void
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => unwrapIpcResult(await getBridgeApi().discovery.start()),
    onSuccess: (snapshot) => {
      queryClient.setQueryData<DiscoveryStatusDto>(
        libraryQueryKeys.discoveryStatus(),
        (previous) => ({
          activeTask: snapshot,
          lastSyncReport: previous?.lastSyncReport ?? null
        })
      );
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.discoveryStatus() });
    }
  });
}

export function useCancelDiscoveryMutation(): UseMutationResult<
  { cancelled: boolean },
  Error,
  void
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => unwrapIpcResult(await getBridgeApi().discovery.cancel()),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.discoveryStatus() });
    }
  });
}

export function useRegisterManualGameMutation(): UseMutationResult<
  GameSummaryDto,
  Error,
  ManualGameRegistrationInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) =>
      unwrapIpcResult(await getBridgeApi().library.registerManualGame(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    }
  });
}

export function useResolveAmbiguityMutation(): UseMutationResult<
  GameSummaryDto,
  Error,
  ResolveDiscoveryAmbiguityInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) =>
      unwrapIpcResult(await getBridgeApi().library.resolveAmbiguity(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.discoveryStatus() });
    }
  });
}

export function useSetDefaultInstallationMutation(): UseMutationResult<
  GameSummaryDto,
  Error,
  { gameId: string; installationId: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ gameId, installationId }) =>
      unwrapIpcResult(await getBridgeApi().launch.setDefaultInstallation(gameId, installationId)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    }
  });
}

export function usePickFileMutation(): UseMutationResult<
  PickFileDialogResultDto,
  Error,
  PickFileDialogInput
> {
  return useMutation({
    mutationFn: async (input) => unwrapIpcResult(await getBridgeApi().dialog.pickFile(input))
  });
}

export function useDiscoverySettings(): UseQueryResult<DiscoverySettingsStateDto> {
  return useQuery({
    queryKey: libraryQueryKeys.discoverySettings(),
    queryFn: async () => unwrapIpcResult(await getBridgeApi().settings.getDiscovery())
  });
}

export function useUpdateDiscoverySettingsMutation(): UseMutationResult<
  DiscoverySettingsStateDto,
  Error,
  DiscoveryScanPathsConfig
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) =>
      unwrapIpcResult(await getBridgeApi().settings.updateDiscovery(input)),
    onSuccess: (updated) => {
      queryClient.setQueryData(libraryQueryKeys.discoverySettings(), updated);
    }
  });
}

export function useSetFavoriteMutation(): UseMutationResult<
  GameSummaryDto,
  Error,
  { gameId: string; isFavorite: boolean }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ gameId, isFavorite }) =>
      unwrapIpcResult(await getBridgeApi().library.setFavorite(gameId, isFavorite)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    }
  });
}

export function useCreateCollectionMutation(): UseMutationResult<
  CollectionDto,
  Error,
  CreateCollectionInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) =>
      unwrapIpcResult(await getBridgeApi().library.createCollection(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.collections() });
    }
  });
}

export function useDeleteCollectionMutation(): UseMutationResult<
  { deleted: boolean },
  Error,
  string
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (collectionId) =>
      unwrapIpcResult(await getBridgeApi().library.deleteCollection(collectionId)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    }
  });
}

export function useAddGameToCollectionMutation(): UseMutationResult<
  { added: boolean },
  Error,
  { collectionId: string; gameId: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ collectionId, gameId }) =>
      unwrapIpcResult(await getBridgeApi().library.addGameToCollection(collectionId, gameId)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    }
  });
}

export function useRemoveGameFromCollectionMutation(): UseMutationResult<
  { removed: boolean },
  Error,
  { collectionId: string; gameId: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ collectionId, gameId }) =>
      unwrapIpcResult(await getBridgeApi().library.removeGameFromCollection(collectionId, gameId)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    }
  });
}

export function useLaunchGameMutation(): UseMutationResult<
  LaunchGameResultDto,
  Error,
  LaunchGameInput
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input) => unwrapIpcResult(await getBridgeApi().launch.startGame(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.runningGames() });
    }
  });
}
