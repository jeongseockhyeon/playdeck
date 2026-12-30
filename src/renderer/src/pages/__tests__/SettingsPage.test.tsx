import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { SettingsPage } from '@renderer/pages/SettingsPage';
import type { DiscoveryScanPathsConfig, DiscoverySettingsStateDto } from '@shared/platforms/types';

function renderSettingsPage() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <SettingsPage />
    </QueryClientProvider>
  );
}

describe('SettingsPage', () => {
  it('renders auto/registry detection status, adds/removes scan paths immediately, and triggers rescan', async () => {
    let currentConfig: DiscoveryScanPathsConfig = {
      steamRootPaths: ['D:\\Steam'],
      steamLibraryPaths: [],
      epicManifestPaths: []
    };

    const detectedPaths: DiscoverySettingsStateDto['detectedPaths'] = [
      {
        platformKey: 'steam',
        source: 'REGISTRY',
        path: 'D:\\Steam',
        exists: true
      },
      {
        platformKey: 'epic',
        source: 'DEFAULT',
        path: 'C:\\ProgramData\\Epic\\EpicGamesLauncher\\Data\\Manifests',
        exists: false
      }
    ];

    const getDiscovery = vi.fn(async () => ({
      ok: true as const,
      correlationId: 'cid-get',
      data: {
        scanPaths: { ...currentConfig },
        detectedPaths,
        updatedAt: '2026-12-30T00:00:00.000Z'
      }
    }));

    const updateDiscovery = vi.fn(async (nextConfig: DiscoveryScanPathsConfig) => {
      currentConfig = { ...nextConfig };
      return {
        ok: true as const,
        correlationId: 'cid-update',
        data: {
          scanPaths: { ...currentConfig },
          detectedPaths,
          updatedAt: '2026-12-30T00:01:00.000Z'
        }
      };
    });

    const pickFile = vi.fn().mockResolvedValue({
      ok: true,
      correlationId: 'cid-pick',
      data: { canceled: false, filePath: 'E:\\SteamLibrary' }
    });

    const startDiscovery = vi.fn().mockResolvedValue({
      ok: true,
      correlationId: 'cid-scan',
      data: {
        taskId: 'task-1',
        taskType: 'DISCOVERY',
        status: 'RUNNING',
        progress: null,
        result: null,
        errorMessage: null,
        createdAt: '2026-12-30T00:02:00.000Z',
        startedAt: '2026-12-30T00:02:00.000Z',
        finishedAt: null
      }
    });

    window.playdeck = {
      settings: { getDiscovery, updateDiscovery },
      dialog: { pickFile },
      discovery: {
        start: startDiscovery,
        cancel: vi.fn(),
        getStatus: vi.fn().mockResolvedValue({
          ok: true,
          correlationId: 'cid-status',
          data: { activeTask: null, lastSyncReport: null }
        })
      }
    } as unknown as typeof window.playdeck;

    renderSettingsPage();

    await waitFor(() => {
      expect(screen.getByText('Detected')).toBeInTheDocument();
      expect(screen.getByText('Not Found')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Remove D:\\Steam' })).toBeInTheDocument();
    });

    // Add via folder picker
    fireEvent.click(screen.getByRole('button', { name: 'Browse Steam Library' }));
    await waitFor(() => {
      expect(updateDiscovery).toHaveBeenCalledWith({
        steamRootPaths: ['D:\\Steam'],
        steamLibraryPaths: ['E:\\SteamLibrary'],
        epicManifestPaths: []
      });
    });

    // Remove existing path
    fireEvent.click(screen.getByRole('button', { name: 'Remove D:\\Steam' }));
    await waitFor(() => {
      expect(updateDiscovery).toHaveBeenCalledWith({
        steamRootPaths: [],
        steamLibraryPaths: ['E:\\SteamLibrary'],
        epicManifestPaths: []
      });
    });

    // Trigger rescan
    fireEvent.click(screen.getByRole('button', { name: 'Rescan Library' }));
    await waitFor(() => {
      expect(startDiscovery).toHaveBeenCalledTimes(1);
    });
  });
});
