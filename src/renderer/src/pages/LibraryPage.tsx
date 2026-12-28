import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { EmptyState } from '@renderer/components/feedback/EmptyState';
import { AmbiguityResolutionModal } from '@renderer/components/library/AmbiguityResolutionModal';
import { DiscoveryStatusBanner } from '@renderer/components/library/DiscoveryStatusBanner';
import { LaunchFeedbackBanner } from '@renderer/components/library/LaunchFeedbackBanner';
import { LibraryGrid } from '@renderer/components/library/LibraryGrid';
import { ManualRegisterModal } from '@renderer/components/library/ManualRegisterModal';
import {
  libraryQueryKeys,
  useCancelDiscoveryMutation,
  useDiscoveryStatus,
  useLaunchGameMutation,
  useLibraryGames,
  useRunningGames,
  useSetDefaultInstallationMutation,
  useSetFavoriteMutation,
  useStartDiscoveryMutation
} from '@renderer/hooks/useLibrary';
import { useUiStore } from '@renderer/stores/uiStore';
import type { LaunchGameResultDto } from '@shared/launch/types';
import type { InstallationStatus, LibrarySortField, SortDirection } from '@shared/library/types';
import type { PlatformKey } from '@shared/platforms/types';

export function LibraryPage(): React.JSX.Element {
  const queryClient = useQueryClient();

  const searchQuery = useUiStore((state) => state.searchQuery);
  const sortBy = useUiStore((state) => state.sortBy);
  const sortDirection = useUiStore((state) => state.sortDirection);
  const platformFilter = useUiStore((state) => state.platformFilter);
  const statusFilter = useUiStore((state) => state.statusFilter);
  const selectedGameId = useUiStore((state) => state.selectedGameId);
  const libraryScrollTop = useUiStore((state) => state.libraryScrollTop);

  const setSearchQuery = useUiStore((state) => state.setSearchQuery);
  const setSortBy = useUiStore((state) => state.setSortBy);
  const setSortDirection = useUiStore((state) => state.setSortDirection);
  const setPlatformFilter = useUiStore((state) => state.setPlatformFilter);
  const setStatusFilter = useUiStore((state) => state.setStatusFilter);
  const setSelectedGameId = useUiStore((state) => state.setSelectedGameId);
  const setLibraryScrollTop = useUiStore((state) => state.setLibraryScrollTop);
  const resetLibraryFilters = useUiStore((state) => state.resetLibraryFilters);

  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [isAmbiguityModalOpen, setIsAmbiguityModalOpen] = useState(false);
  const [discoveryStartError, setDiscoveryStartError] = useState<string | null>(null);
  const [launchFeedback, setLaunchFeedback] = useState<LaunchGameResultDto | null>(null);
  const [launchError, setLaunchError] = useState<string | null>(null);

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const previousTaskStatusRef = useRef<string | null>(null);

  const queryOptions = useMemo(
    () => ({
      search: searchQuery.trim() || undefined,
      platformKey: platformFilter === 'all' ? undefined : platformFilter,
      installationStatus: statusFilter === 'all' ? undefined : statusFilter,
      sortBy,
      sortDirection
    }),
    [searchQuery, platformFilter, statusFilter, sortBy, sortDirection]
  );

  const gamesQuery = useLibraryGames(queryOptions);
  const runningQuery = useRunningGames();
  const discoveryStatusQuery = useDiscoveryStatus();
  const setFavoriteMutation = useSetFavoriteMutation();
  const launchGameMutation = useLaunchGameMutation();
  const setDefaultInstallationMutation = useSetDefaultInstallationMutation();
  const startDiscoveryMutation = useStartDiscoveryMutation();
  const cancelDiscoveryMutation = useCancelDiscoveryMutation();

  const runningGameIds = useMemo(
    () => new Set((runningQuery.data ?? []).map((item) => item.gameId)),
    [runningQuery.data]
  );

  const activeDiscoveryStatus = discoveryStatusQuery.data?.activeTask?.status ?? null;
  const isDiscoveryActive =
    activeDiscoveryStatus === 'QUEUED' ||
    activeDiscoveryStatus === 'RUNNING' ||
    activeDiscoveryStatus === 'CANCELLING';
  const ambiguousCandidates = discoveryStatusQuery.data?.lastSyncReport?.ambiguousCandidates ?? [];

  useEffect(() => {
    if (previousTaskStatusRef.current !== 'COMPLETED' && activeDiscoveryStatus === 'COMPLETED') {
      void queryClient.invalidateQueries({ queryKey: libraryQueryKeys.all });
    }
    previousTaskStatusRef.current = activeDiscoveryStatus;
  }, [activeDiscoveryStatus, queryClient]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (scrollContainerRef.current && libraryScrollTop > 0) {
      scrollContainerRef.current.scrollTop = libraryScrollTop;
    }
  }, [libraryScrollTop]);

  const handleStartDiscovery = async () => {
    setDiscoveryStartError(null);
    try {
      await startDiscoveryMutation.mutateAsync();
    } catch (error) {
      setDiscoveryStartError(
        error instanceof Error ? error.message : '게임 검색을 시작할 수 없습니다.'
      );
    }
  };

  const handleCancelDiscovery = async () => {
    try {
      await cancelDiscoveryMutation.mutateAsync();
    } catch (error) {
      setDiscoveryStartError(error instanceof Error ? error.message : '검색 취소에 실패했습니다.');
    }
  };

  const handleLaunchGame = async (gameId: string, installationId?: string) => {
    setLaunchError(null);
    try {
      const result = await launchGameMutation.mutateAsync({ gameId, installationId });
      if (result.status === 'LAUNCHED') {
        setLaunchFeedback(null);
      } else {
        setLaunchFeedback(result);
      }
    } catch (error) {
      setLaunchFeedback(null);
      setLaunchError(error instanceof Error ? error.message : '게임 실행에 실패했습니다.');
    }
  };

  const handleSetDefaultAndLaunch = async (gameId: string, installationId: string) => {
    setLaunchError(null);
    try {
      await setDefaultInstallationMutation.mutateAsync({ gameId, installationId });
      await handleLaunchGame(gameId, installationId);
    } catch (error) {
      setLaunchError(error instanceof Error ? error.message : '기본 설치본 변경에 실패했습니다.');
    }
  };

  const games = gamesQuery.data ?? [];
  const hasActiveFilter =
    searchQuery.trim().length > 0 || platformFilter !== 'all' || statusFilter !== 'all';

  return (
    <section className="library-page" aria-label="Library">
      <header className="library-toolbar">
        <div className="library-toolbar__title-group">
          <h2>Library</h2>
          {gamesQuery.isFetching ? (
            <span className="library-toolbar__sync" aria-live="polite">
              Updating...
            </span>
          ) : null}
        </div>

        <div className="library-toolbar__controls">
          <input
            ref={searchInputRef}
            type="search"
            className="input"
            aria-label="Search library"
            placeholder="Search games (Ctrl+F)"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />

          <select
            className="select"
            aria-label="Filter by platform"
            value={platformFilter}
            onChange={(event) => setPlatformFilter(event.target.value as PlatformKey | 'all')}
          >
            <option value="all">All Platforms</option>
            <option value="steam">Steam</option>
            <option value="epic">Epic Games</option>
            <option value="manual">Manual</option>
          </select>

          <select
            className="select"
            aria-label="Filter by installation status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as InstallationStatus | 'all')}
          >
            <option value="all">All Statuses</option>
            <option value="INSTALLED">Installed</option>
            <option value="MISSING">Missing</option>
          </select>

          <select
            className="select"
            aria-label="Sort games by"
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as LibrarySortField)}
          >
            <option value="NAME">Name</option>
            <option value="CREATED_AT">Date Added</option>
            <option value="UPDATED_AT">Recently Updated</option>
          </select>

          <select
            className="select"
            aria-label="Sort direction"
            value={sortDirection}
            onChange={(event) => setSortDirection(event.target.value as SortDirection)}
          >
            <option value="ASC">Ascending</option>
            <option value="DESC">Descending</option>
          </select>

          {hasActiveFilter ? (
            <button type="button" className="btn" onClick={resetLibraryFilters}>
              Reset
            </button>
          ) : null}

          <button
            type="button"
            className="btn"
            onClick={() => void handleStartDiscovery()}
            disabled={isDiscoveryActive || startDiscoveryMutation.isPending}
          >
            {isDiscoveryActive ? 'Scanning...' : 'Scan Games'}
          </button>

          <button
            type="button"
            className="btn btn--primary"
            onClick={() => setIsManualModalOpen(true)}
          >
            Add Game
          </button>
        </div>
      </header>

      <DiscoveryStatusBanner
        status={discoveryStatusQuery.data}
        isStarting={startDiscoveryMutation.isPending}
        isCancelling={cancelDiscoveryMutation.isPending}
        startError={discoveryStartError}
        onStartDiscovery={() => void handleStartDiscovery()}
        onCancelDiscovery={() => void handleCancelDiscovery()}
        onOpenAmbiguityModal={() => setIsAmbiguityModalOpen(true)}
      />

      <LaunchFeedbackBanner
        result={launchFeedback}
        errorMessage={launchError}
        isBusy={launchGameMutation.isPending || setDefaultInstallationMutation.isPending}
        onLaunchAlternative={(gameId, installationId) =>
          void handleLaunchGame(gameId, installationId)
        }
        onSetDefaultAndLaunch={(gameId, installationId) =>
          void handleSetDefaultAndLaunch(gameId, installationId)
        }
        onDismiss={() => {
          setLaunchFeedback(null);
          setLaunchError(null);
        }}
      />

      <div
        ref={scrollContainerRef}
        className="library-scroll"
        onScroll={(event) => setLibraryScrollTop(event.currentTarget.scrollTop)}
      >
        {games.length === 0 ? (
          <EmptyState
            title={hasActiveFilter ? 'No matching games' : 'Your library is empty'}
            description={
              hasActiveFilter
                ? '현재 검색/필터 조건에 일치하는 게임이 없습니다.'
                : '등록된 게임이 아직 없습니다.'
            }
            hint={
              hasActiveFilter
                ? '검색어나 필터를 초기화해 전체 라이브러리를 확인해 보세요.'
                : 'Steam / Epic 검색 또는 수동 등록으로 게임을 추가할 수 있습니다.'
            }
          />
        ) : (
          <LibraryGrid
            games={games}
            selectedGameId={selectedGameId}
            runningGameIds={runningGameIds}
            onSelectGame={setSelectedGameId}
            onLaunchGame={(gameId) => void handleLaunchGame(gameId)}
            onToggleFavorite={(gameId, nextFavorite) =>
              setFavoriteMutation.mutate({ gameId, isFavorite: nextFavorite })
            }
          />
        )}
      </div>

      <ManualRegisterModal
        isOpen={isManualModalOpen}
        onClose={() => setIsManualModalOpen(false)}
        onRegistered={(game) => setSelectedGameId(game.id)}
      />

      <AmbiguityResolutionModal
        isOpen={isAmbiguityModalOpen}
        candidates={ambiguousCandidates}
        onClose={() => setIsAmbiguityModalOpen(false)}
      />
    </section>
  );
}
