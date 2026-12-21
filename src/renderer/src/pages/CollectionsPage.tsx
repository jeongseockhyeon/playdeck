import { useMemo, useState } from 'react';
import { EmptyState } from '@renderer/components/feedback/EmptyState';
import { LibraryGrid } from '@renderer/components/library/LibraryGrid';
import {
  useAddGameToCollectionMutation,
  useCollections,
  useCreateCollectionMutation,
  useDeleteCollectionMutation,
  useLaunchGameMutation,
  useLibraryGames,
  useRemoveGameFromCollectionMutation,
  useRunningGames,
  useSetFavoriteMutation
} from '@renderer/hooks/useLibrary';
import { useUiStore } from '@renderer/stores/uiStore';

export function CollectionsPage(): React.JSX.Element {
  const [newCollectionName, setNewCollectionName] = useState('');
  const [gameToAddId, setGameToAddId] = useState('');

  const selectedCollectionId = useUiStore((state) => state.selectedCollectionId);
  const setSelectedCollectionId = useUiStore((state) => state.setSelectedCollectionId);
  const selectedGameId = useUiStore((state) => state.selectedGameId);
  const setSelectedGameId = useUiStore((state) => state.setSelectedGameId);

  const collectionsQuery = useCollections();
  const allGamesQuery = useLibraryGames({ sortBy: 'NAME', sortDirection: 'ASC' });
  const runningQuery = useRunningGames();

  const createCollection = useCreateCollectionMutation();
  const deleteCollection = useDeleteCollectionMutation();
  const addGameToCollection = useAddGameToCollectionMutation();
  const removeGameFromCollection = useRemoveGameFromCollectionMutation();
  const setFavoriteMutation = useSetFavoriteMutation();
  const launchGameMutation = useLaunchGameMutation();

  const collections = collectionsQuery.data ?? [];
  const activeCollection =
    collections.find((c) => c.id === selectedCollectionId) ?? collections[0] ?? null;

  const allGames = useMemo(() => allGamesQuery.data ?? [], [allGamesQuery.data]);
  const collectionGames = useMemo(
    () =>
      activeCollection
        ? allGames.filter((game) => game.collectionIds.includes(activeCollection.id))
        : [],
    [allGames, activeCollection]
  );

  const availableGamesToAdd = useMemo(
    () =>
      activeCollection
        ? allGames.filter((game) => !game.collectionIds.includes(activeCollection.id))
        : [],
    [allGames, activeCollection]
  );

  const runningGameIds = useMemo(
    () => new Set((runningQuery.data ?? []).map((item) => item.gameId)),
    [runningQuery.data]
  );

  const handleCreateCollection = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = newCollectionName.trim();
    if (!trimmed) {
      return;
    }

    createCollection.mutate(
      { name: trimmed },
      {
        onSuccess: (created) => {
          setNewCollectionName('');
          setSelectedCollectionId(created.id);
        }
      }
    );
  };

  return (
    <section className="collections-page" aria-label="Collections">
      <header className="library-toolbar">
        <h2>Collections</h2>
        <form className="collection-create-form" onSubmit={handleCreateCollection}>
          <input
            type="text"
            className="input"
            aria-label="New collection name"
            placeholder="New collection name"
            value={newCollectionName}
            onChange={(event) => setNewCollectionName(event.target.value)}
          />
          <button type="submit" className="btn btn--primary" disabled={createCollection.isPending}>
            Create Collection
          </button>
        </form>
      </header>

      {collections.length === 0 ? (
        <EmptyState
          title="No collections yet"
          description="생성된 컬렉션이 없습니다."
          hint="위 입력란에서 새 컬렉션을 만들어 게임을 그룹으로 정리해 보세요."
        />
      ) : (
        <div className="collections-layout">
          <aside className="collections-sidebar" aria-label="Collection list">
            {collections.map((collection) => (
              <div
                key={collection.id}
                className={`collection-list-item ${activeCollection?.id === collection.id ? 'collection-list-item--active' : ''}`}
              >
                <button
                  type="button"
                  className="collection-list-item__select"
                  onClick={() => setSelectedCollectionId(collection.id)}
                >
                  <span>{collection.name}</span>
                  <span className="badge badge--platform">{collection.gameCount}</span>
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  aria-label={`Delete collection ${collection.name}`}
                  onClick={() => {
                    deleteCollection.mutate(collection.id, {
                      onSuccess: () => {
                        if (selectedCollectionId === collection.id) {
                          setSelectedCollectionId(null);
                        }
                      }
                    });
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </aside>

          <div className="collections-content">
            {activeCollection ? (
              <>
                <div className="collections-content__toolbar">
                  <h3>{activeCollection.name}</h3>
                  {availableGamesToAdd.length > 0 ? (
                    <div className="collections-content__add">
                      <select
                        className="select"
                        aria-label="Select game to add to collection"
                        value={gameToAddId || availableGamesToAdd[0].id}
                        onChange={(event) => setGameToAddId(event.target.value)}
                      >
                        {availableGamesToAdd.map((game) => (
                          <option key={game.id} value={game.id}>
                            {game.title}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          const targetId = gameToAddId || availableGamesToAdd[0]?.id;
                          if (targetId) {
                            addGameToCollection.mutate({
                              collectionId: activeCollection.id,
                              gameId: targetId
                            });
                            setGameToAddId('');
                          }
                        }}
                      >
                        Add Game
                      </button>
                    </div>
                  ) : null}
                </div>

                {collectionGames.length === 0 ? (
                  <EmptyState
                    title={activeCollection.name}
                    description="이 컬렉션에 추가된 게임이 없습니다."
                    hint="상단 선택 메뉴에서 라이브러리의 게임을 추가할 수 있습니다."
                  />
                ) : (
                  <>
                    <LibraryGrid
                      games={collectionGames}
                      selectedGameId={selectedGameId}
                      runningGameIds={runningGameIds}
                      onSelectGame={setSelectedGameId}
                      onLaunchGame={(gameId) => launchGameMutation.mutate({ gameId })}
                      onToggleFavorite={(gameId, nextFavorite) =>
                        setFavoriteMutation.mutate({ gameId, isFavorite: nextFavorite })
                      }
                    />
                    <div className="collections-remove-row">
                      {collectionGames.map((game) => (
                        <button
                          key={game.id}
                          type="button"
                          className="btn btn--sm"
                          onClick={() =>
                            removeGameFromCollection.mutate({
                              collectionId: activeCollection.id,
                              gameId: game.id
                            })
                          }
                        >
                          Remove {game.title}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </section>
  );
}
