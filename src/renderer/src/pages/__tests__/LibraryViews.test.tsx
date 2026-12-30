import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import App from '@renderer/App';
import { useUiStore } from '@renderer/stores/uiStore';
import type { CollectionDto, GameSummaryDto, LibraryQueryOptions } from '@shared/library/types';

function makeGame(
  id: string,
  title: string,
  isFavorite = false,
  collectionIds: string[] = []
): GameSummaryDto {
  return {
    id,
    title,
    defaultInstallationId: `inst-${id}`,
    isFavorite,
    coverImagePath: null,
    collectionIds,
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    installations: [
      {
        id: `inst-${id}`,
        gameId: id,
        platformId: 'platform-steam',
        platformKey: 'steam',
        sourceType: 'PLATFORM',
        platformGameId: id,
        installationPath: `C:\\Steam\\${title}`,
        executablePath: null,
        launchOptions: null,
        workingDirectory: null,
        installationStatus: 'INSTALLED',
        launchStatus: 'AVAILABLE',
        lastVerifiedAt: null
      }
    ]
  };
}

function renderAppWithLibraryState() {
  const games: GameSummaryDto[] = [
    makeGame('g1', 'Hades', true),
    makeGame('g2', 'Portal 2', false)
  ];
  const collections: CollectionDto[] = [];

  window.playdeck = {
    app: {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-health',
        data: { status: 'ok', uptimeSeconds: 10, timestamp: '2026-12-21T00:00:00.000Z' }
      }),
      getVersion: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-version',
        data: { name: 'PlayDeck', version: '0.1.0', electron: '35.7.5', node: '22.0.0' }
      }),
      getBootstrapStatus: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-bootstrap',
        data: { ready: true, fatalError: null }
      }),
      quit: vi.fn()
    },
    library: {
      listGames: vi.fn(async (options: LibraryQueryOptions = {}) => {
        let filtered = games.map((g) => ({ ...g, collectionIds: [...g.collectionIds] }));
        if (options.favoritesOnly) {
          filtered = filtered.filter((g) => g.isFavorite);
        }
        if (options.search) {
          const needle = options.search.toLowerCase();
          filtered = filtered.filter((g) => g.title.toLowerCase().includes(needle));
        }
        return { ok: true as const, correlationId: 'cid-list', data: filtered };
      }),
      registerManualGame: vi.fn(),
      setFavorite: vi.fn(async (gameId: string, isFavorite: boolean) => {
        const target = games.find((g) => g.id === gameId)!;
        target.isFavorite = isFavorite;
        return { ok: true as const, correlationId: 'cid-fav', data: { ...target } };
      }),
      listCollections: vi.fn(async () => ({
        ok: true as const,
        correlationId: 'cid-cols',
        data: [...collections]
      })),
      createCollection: vi.fn(async (input) => {
        const created: CollectionDto = {
          id: 'col-1',
          name: input.name,
          description: null,
          sortOrder: 0,
          gameCount: 0,
          createdAt: '2026-12-21T00:00:00.000Z',
          updatedAt: '2026-12-21T00:00:00.000Z'
        };
        collections.push(created);
        return { ok: true as const, correlationId: 'cid-col-create', data: created };
      }),
      deleteCollection: vi.fn(async (collectionId: string) => {
        const index = collections.findIndex((c) => c.id === collectionId);
        if (index >= 0) collections.splice(index, 1);
        return { ok: true as const, correlationId: 'cid-col-del', data: { deleted: true } };
      }),
      addGameToCollection: vi.fn(async (collectionId: string, gameId: string) => {
        const target = games.find((g) => g.id === gameId);
        target?.collectionIds.push(collectionId);
        const col = collections.find((c) => c.id === collectionId);
        if (col) col.gameCount += 1;
        return { ok: true as const, correlationId: 'cid-col-add', data: { added: true } };
      }),
      removeGameFromCollection: vi.fn(),
      resolveAmbiguity: vi.fn()
    },
    discovery: {
      start: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-disc-start',
        data: {
          taskId: 'task-1',
          taskType: 'DISCOVERY',
          status: 'RUNNING',
          progress: { current: 1, total: 2, stage: 'Scanning Steam' },
          result: null,
          errorMessage: null,
          createdAt: '2026-12-27T00:00:00.000Z',
          startedAt: '2026-12-27T00:00:00.000Z',
          finishedAt: null
        }
      }),
      cancel: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-disc-cancel',
        data: { cancelled: true }
      }),
      getStatus: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-disc-status',
        data: { activeTask: null, lastSyncReport: null }
      })
    },
    launch: {
      startGame: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-launch',
        data: {
          status: 'LAUNCHED',
          runningGame: {
            gameId: 'g1',
            installationId: 'inst-g1',
            title: 'Hades',
            platformKey: 'steam',
            pid: null,
            startedAt: '2026-12-21T00:00:00.000Z'
          }
        }
      }),
      setDefaultInstallation: vi.fn(),
      getRunningGames: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-running',
        data: []
      })
    },
    dialog: {
      pickFile: vi.fn()
    },
    settings: {
      getDiscovery: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-settings',
        data: {
          scanPaths: { steamRootPaths: [], steamLibraryPaths: [], epicManifestPaths: [] },
          detectedPaths: [],
          updatedAt: null
        }
      }),
      updateDiscovery: vi.fn()
    }
  };

  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  });

  const result = render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );

  return { ...result, games };
}

describe('LibraryViews integration', () => {
  afterEach(() => {
    useUiStore.setState({
      activeNav: 'library',
      isSidebarCollapsed: false,
      searchQuery: '',
      sortBy: 'NAME',
      sortDirection: 'ASC',
      platformFilter: 'all',
      statusFilter: 'all',
      selectedCollectionId: null,
      selectedGameId: null,
      libraryScrollTop: 0
    });
    vi.restoreAllMocks();
  });

  it('supports Ctrl+F focus, search filtering, and preserves search context across tab navigation', async () => {
    renderAppWithLibraryState();

    await waitFor(() => {
      expect(screen.getByText('Hades')).toBeInTheDocument();
      expect(screen.getByText('Portal 2')).toBeInTheDocument();
    });

    const searchInput = screen.getByLabelText('Search library') as HTMLInputElement;
    fireEvent.keyDown(window, { key: 'f', ctrlKey: true });
    expect(document.activeElement).toBe(searchInput);

    fireEvent.change(searchInput, { target: { value: 'Portal' } });
    await waitFor(() => {
      expect(screen.queryByText('Hades')).not.toBeInTheDocument();
      expect(screen.getByText('Portal 2')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));
    await waitFor(() => {
      expect(screen.getByText('Hades')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    await waitFor(() => {
      expect((screen.getByLabelText('Search library') as HTMLInputElement).value).toBe('Portal');
      expect(screen.getByText('Portal 2')).toBeInTheDocument();
    });
  });

  it('creates a collection and adds a game on CollectionsPage', async () => {
    renderAppWithLibraryState();

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Collections' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Collections' }));
    const nameInput = screen.getByLabelText('New collection name');
    fireEvent.change(nameInput, { target: { value: 'Indie Hits' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create Collection' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 3, name: 'Indie Hits' })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Add Game' }));
    await waitFor(() => {
      expect(screen.getByTestId('game-card-g1')).toBeInTheDocument();
    });
  });

  it('opens ManualRegisterModal, triggers Scan Games, and shows launch failure feedback on LibraryPage', async () => {
    renderAppWithLibraryState();

    await waitFor(() => {
      expect(screen.getByText('Hades')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Add Game' }));
    expect(screen.getByRole('dialog', { name: 'Add Game Manually' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog', { name: 'Add Game Manually' })).not.toBeInTheDocument();

    (window.playdeck.launch.startGame as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      correlationId: 'cid-launch-fail',
      data: {
        status: 'FAILED',
        failure: {
          gameId: 'g1',
          installationId: 'inst-g1',
          title: 'Hades',
          targetPath: 'C:\\Steam\\Hades\\Hades.exe',
          occurredAt: '2026-12-27T05:00:00.000Z',
          reason: 'Executable missing',
          diagnosticDetails: 'ENOENT'
        }
      }
    });

    fireEvent.doubleClick(screen.getByTestId('game-card-g1'));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('게임 실행 실패: Hades');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Scan Games' }));
    await waitFor(() => {
      expect(window.playdeck.discovery.start).toHaveBeenCalledTimes(1);
    });
  });

  it('refreshes Library list automatically when discovery transitions from RUNNING to null with lastSyncReport', async () => {
    const { games } = renderAppWithLibraryState();

    await waitFor(() => {
      expect(screen.getByText('Hades')).toBeInTheDocument();
    });

    (window.playdeck.discovery.start as ReturnType<typeof vi.fn>).mockImplementationOnce(
      async () => {
        games.push(makeGame('g3', 'Celeste', false));
        (window.playdeck.discovery.getStatus as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          correlationId: 'cid-disc-done',
          data: {
            activeTask: null,
            lastSyncReport: {
              addedCount: 1,
              updatedCount: 0,
              markedMissingCount: 0,
              preservedManualCount: 0,
              ambiguousCandidates: []
            }
          }
        });
        return {
          ok: true,
          correlationId: 'cid-disc-start',
          data: {
            taskId: 'task-1',
            taskType: 'DISCOVERY',
            status: 'RUNNING',
            progress: { current: 1, total: 2, stage: 'steam' },
            result: null,
            errorMessage: null,
            createdAt: '2026-12-30T00:00:00.000Z',
            startedAt: '2026-12-30T00:00:00.000Z',
            finishedAt: null
          }
        };
      }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Scan Games' }));

    await waitFor(() => {
      expect(screen.getByText('Celeste')).toBeInTheDocument();
    });
  });

  it('refreshes Library list when Rescan Library completes on SettingsPage while LibraryPage is unmounted', async () => {
    const { games } = renderAppWithLibraryState();

    await waitFor(() => {
      expect(screen.getByText('Hades')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Rescan Library' })).toBeInTheDocument();
    });

    (window.playdeck.discovery.start as ReturnType<typeof vi.fn>).mockImplementationOnce(
      async () => {
        games.push(makeGame('g4', 'Balatro', false));
        (window.playdeck.discovery.getStatus as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
          ok: true,
          correlationId: 'cid-disc-done-settings',
          data: {
            activeTask: null,
            lastSyncReport: {
              addedCount: 1,
              updatedCount: 0,
              markedMissingCount: 0,
              preservedManualCount: 0,
              ambiguousCandidates: []
            }
          }
        });
        return {
          ok: true,
          correlationId: 'cid-disc-start-settings',
          data: {
            taskId: 'task-2',
            taskType: 'DISCOVERY',
            status: 'RUNNING',
            progress: null,
            result: null,
            errorMessage: null,
            createdAt: '2026-12-30T00:00:00.000Z',
            startedAt: '2026-12-30T00:00:00.000Z',
            finishedAt: null
          }
        };
      }
    );

    fireEvent.click(screen.getByRole('button', { name: 'Rescan Library' }));
    await waitFor(() => {
      expect(screen.getByText('백그라운드 라이브러리 재스캔을 시작했습니다.')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Library$/ }));
    await waitFor(() => {
      expect(screen.getByText('Balatro')).toBeInTheDocument();
    });
  });
});
