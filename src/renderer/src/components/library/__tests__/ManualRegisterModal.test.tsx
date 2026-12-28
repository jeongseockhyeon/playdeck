import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { ManualRegisterModal } from '@renderer/components/library/ManualRegisterModal';
import type { GameSummaryDto } from '@shared/library/types';

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

function makeRegisteredGame(): GameSummaryDto {
  return {
    id: 'manual-1',
    title: 'Celeste',
    defaultInstallationId: 'inst-manual-1',
    isFavorite: false,
    coverImagePath: 'C:\\Games\\Celeste\\cover.png',
    collectionIds: [],
    createdAt: '2026-12-27T00:00:00.000Z',
    updatedAt: '2026-12-27T00:00:00.000Z',
    installations: [
      {
        id: 'inst-manual-1',
        gameId: 'manual-1',
        platformId: null,
        platformKey: 'manual',
        sourceType: 'MANUAL',
        platformGameId: null,
        installationPath: 'C:\\Games\\Celeste',
        executablePath: 'C:\\Games\\Celeste\\Celeste.exe',
        launchOptions: '--fullscreen',
        workingDirectory: 'C:\\Games\\Celeste',
        installationStatus: 'INSTALLED',
        launchStatus: 'AVAILABLE',
        lastVerifiedAt: null
      }
    ]
  };
}

describe('ManualRegisterModal', () => {
  it('validates required title and executable path before submitting', async () => {
    const registerManualGame = vi.fn();
    window.playdeck = {
      library: { registerManualGame },
      dialog: { pickFile: vi.fn() }
    } as unknown as typeof window.playdeck;

    renderWithQueryClient(<ManualRegisterModal isOpen={true} onClose={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Register Game' }));
    expect(screen.getByRole('alert')).toHaveTextContent('게임 이름을 입력해 주세요.');
    expect(registerManualGame).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Game Title *'), { target: { value: 'Celeste' } });
    fireEvent.click(screen.getByRole('button', { name: 'Register Game' }));
    expect(screen.getByRole('alert')).toHaveTextContent('실행 파일 경로를 입력해 주세요.');
    expect(registerManualGame).not.toHaveBeenCalled();
  });

  it('picks files via dialog:pickFile and registers a manual game', async () => {
    const registeredGame = makeRegisteredGame();
    const registerManualGame = vi.fn().mockResolvedValue({
      ok: true,
      correlationId: 'cid-reg',
      data: registeredGame
    });
    const pickFile = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        correlationId: 'cid-exe',
        data: { canceled: false, filePath: 'C:\\Games\\Celeste\\Celeste.exe' }
      })
      .mockResolvedValueOnce({
        ok: true,
        correlationId: 'cid-dir',
        data: { canceled: false, filePath: 'C:\\Games\\Celeste' }
      })
      .mockResolvedValueOnce({
        ok: true,
        correlationId: 'cid-art',
        data: { canceled: false, filePath: 'C:\\Games\\Celeste\\cover.png' }
      });

    window.playdeck = {
      library: { registerManualGame },
      dialog: { pickFile }
    } as unknown as typeof window.playdeck;

    const onClose = vi.fn();
    const onRegistered = vi.fn();

    renderWithQueryClient(
      <ManualRegisterModal isOpen={true} onClose={onClose} onRegistered={onRegistered} />
    );

    fireEvent.change(screen.getByLabelText('Game Title *'), { target: { value: 'Celeste' } });
    fireEvent.click(screen.getByRole('button', { name: 'Browse Executable' }));
    await waitFor(() => {
      expect(screen.getByLabelText('Executable Path *')).toHaveValue(
        'C:\\Games\\Celeste\\Celeste.exe'
      );
    });

    fireEvent.change(screen.getByLabelText('Launch Arguments (Optional)'), {
      target: { value: '--fullscreen' }
    });

    fireEvent.click(screen.getByRole('button', { name: 'Browse Folder' }));
    await waitFor(() => {
      expect(screen.getByLabelText('Working Directory (Optional)')).toHaveValue(
        'C:\\Games\\Celeste'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Browse Artwork' }));
    await waitFor(() => {
      expect(screen.getByLabelText('Artwork Image (Optional)')).toHaveValue(
        'C:\\Games\\Celeste\\cover.png'
      );
    });

    fireEvent.click(screen.getByRole('button', { name: 'Register Game' }));

    await waitFor(() => {
      expect(registerManualGame).toHaveBeenCalledWith({
        title: 'Celeste',
        executablePath: 'C:\\Games\\Celeste\\Celeste.exe',
        launchOptions: '--fullscreen',
        workingDirectory: 'C:\\Games\\Celeste',
        artworkPath: 'C:\\Games\\Celeste\\cover.png'
      });
    });

    expect(onRegistered).toHaveBeenCalledWith(registeredGame);
    expect(onClose).toHaveBeenCalled();
  });
});
