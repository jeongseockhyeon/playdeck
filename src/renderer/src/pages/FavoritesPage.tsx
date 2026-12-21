import { useMemo } from 'react';
import { EmptyState } from '@renderer/components/feedback/EmptyState';
import { LibraryGrid } from '@renderer/components/library/LibraryGrid';
import {
  useLaunchGameMutation,
  useLibraryGames,
  useRunningGames,
  useSetFavoriteMutation
} from '@renderer/hooks/useLibrary';
import { useUiStore } from '@renderer/stores/uiStore';

export function FavoritesPage(): React.JSX.Element {
  const selectedGameId = useUiStore((state) => state.selectedGameId);
  const setSelectedGameId = useUiStore((state) => state.setSelectedGameId);

  const favoritesQuery = useLibraryGames({
    favoritesOnly: true,
    sortBy: 'NAME',
    sortDirection: 'ASC'
  });
  const runningQuery = useRunningGames();
  const setFavoriteMutation = useSetFavoriteMutation();
  const launchGameMutation = useLaunchGameMutation();

  const runningGameIds = useMemo(
    () => new Set((runningQuery.data ?? []).map((item) => item.gameId)),
    [runningQuery.data]
  );

  const games = favoritesQuery.data ?? [];

  if (games.length === 0) {
    return (
      <EmptyState
        title="Favorites"
        description="즐겨찾기에 추가된 게임이 없습니다."
        hint="라이브러리에서 즐겨찾기로 표시한 게임만 모아볼 수 있습니다."
      />
    );
  }

  return (
    <section className="library-page" aria-label="Favorites">
      <header className="library-toolbar">
        <h2>Favorites</h2>
      </header>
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
    </section>
  );
}
