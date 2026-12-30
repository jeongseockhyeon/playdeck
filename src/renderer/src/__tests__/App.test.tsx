import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import App from '@renderer/App';
import { useUiStore } from '@renderer/stores/uiStore';
import type { AppBootstrapStatusDto } from '@shared/ipc/contracts';

function setupMockBridge(
  bootstrapStatus: AppBootstrapStatusDto = { ready: true, fatalError: null }
) {
  const quitMock = vi.fn().mockResolvedValue({
    ok: true,
    correlationId: 'cid-quit',
    data: { quitting: true }
  });

  window.playdeck = {
    app: {
      getHealth: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-health',
        data: { status: 'ok', uptimeSeconds: 12, timestamp: '2026-12-13T00:00:00.000Z' }
      }),
      getVersion: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-version',
        data: { name: 'PlayDeck', version: '0.1.0', electron: '35.7.5', node: '22.0.0' }
      }),
      getBootstrapStatus: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-bootstrap',
        data: bootstrapStatus
      }),
      quit: quitMock
    },
    library: {
      listGames: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-list',
        data: []
      }),
      registerManualGame: vi.fn(),
      setFavorite: vi.fn(),
      listCollections: vi.fn().mockResolvedValue({
        ok: true,
        correlationId: 'cid-cols',
        data: []
      }),
      createCollection: vi.fn(),
      deleteCollection: vi.fn(),
      addGameToCollection: vi.fn(),
      removeGameFromCollection: vi.fn(),
      resolveAmbiguity: vi.fn()
    },
    discovery: {
      start: vi.fn(),
      cancel: vi.fn(),
      getStatus: vi.fn()
    },
    launch: {
      startGame: vi.fn(),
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

  return { quitMock };
}

function renderAppWithBridge() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false
      }
    }
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  );
}

describe('App', () => {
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

  it('renders 5-nav AppShell, switches between all empty views, and toggles sidebar', async () => {
    setupMockBridge();
    renderAppWithBridge();

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'PlayDeck' })).toBeInTheDocument();
      expect(screen.getAllByRole('heading', { name: 'Library' }).length).toBeGreaterThan(0);
    });

    await waitFor(() => {
      expect(screen.getByTestId('app-version')).toHaveTextContent('v0.1.0');
      expect(screen.getByTestId('app-health')).toHaveTextContent('Health: ok');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Statistics' }));
    expect(screen.getByRole('heading', { name: 'Statistics' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Favorites' }));
    expect(screen.getByRole('heading', { name: 'Favorites' })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Collections' }));
    expect(screen.getAllByRole('heading', { name: 'Collections' }).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('Game Discovery')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse Sidebar' }));
    expect(screen.getByRole('button', { name: 'Expand Sidebar' })).toBeInTheDocument();
  });

  it('renders FatalErrorScreen when bootstrap fails and invokes quit on user action', async () => {
    const { quitMock } = setupMockBridge({
      ready: false,
      fatalError: {
        code: 'MIGRATION_CHECKSUM_MISMATCH',
        title: '데이터베이스 스키마 검증에 실패했습니다',
        message: 'Checksum mismatch detected.',
        preservedDataNotice: '기존 게임 라이브러리 DB 파일은 수정되지 않았습니다.',
        recoveryHint: '앱을 안전하게 종료한 뒤 로그를 확인해 주세요.',
        logFilePath: 'C:\\Logs\\playdeck-2026-12-13.log'
      }
    });

    renderAppWithBridge();

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });

    expect(screen.getByText('MIGRATION_CHECKSUM_MISMATCH')).toBeInTheDocument();
    expect(screen.getByText('데이터베이스 스키마 검증에 실패했습니다')).toBeInTheDocument();
    expect(screen.getByText('C:\\Logs\\playdeck-2026-12-13.log')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '안전하게 종료' }));
    expect(quitMock).toHaveBeenCalledTimes(1);
  });

  it('renders fallback error state when bootstrap status IPC rejects', async () => {
    setupMockBridge();
    window.playdeck.app.getBootstrapStatus = vi.fn().mockResolvedValue({
      ok: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected internal error occurred.',
        correlationId: 'cid-err',
        retryable: false
      }
    });

    renderAppWithBridge();

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: '초기화 상태를 불러올 수 없습니다' })
      ).toBeInTheDocument();
    });
  });
});
