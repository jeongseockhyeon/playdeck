import { useEffect, useMemo, useRef } from 'react';
import { EmptyState } from '@renderer/components/feedback/EmptyState';
import { LibraryGrid } from '@renderer/components/library/LibraryGrid';
import {
  useLaunchGameMutation,
  useLibraryGames,
  useRunningGames,
  useSetFavoriteMutation
} from '@renderer/hooks/useLibrary';
import { useUiStore } from '@renderer/stores/uiStore';
import type { InstallationStatus, LibrarySortField, SortDirection } from '@shared/library/types';
import type { PlatformKey } from '@shared/platforms/types';

export function LibraryPage(): React.JSX.Element {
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

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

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
  const setFavoriteMutation = useSetFavoriteMutation();
  const launchGameMutation = useLaunchGameMutation();

  const runningGameIds = useMemo(
    () => new Set((runningQuery.data ?? []).map((item) => item.gameId)),
    [runningQuery.data]
  );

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
        </div>
      </header>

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
            onLaunchGame={(gameId) => launchGameMutation.mutate({ gameId })}
            onToggleFavorite={(gameId, nextFavorite) =>
              setFavoriteMutation.mutate({ gameId, isFavorite: nextFavorite })
            }
          />
        )}
      </div>
    </section>
  );
}
