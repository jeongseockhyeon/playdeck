import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult
} from '@tanstack/react-query';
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
  LibraryQueryOptions
} from '@shared/library/types';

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
  runningGames: () => ['launch', 'runningGames'] as const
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
