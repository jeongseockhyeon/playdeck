import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { AmbiguityResolutionModal } from '@renderer/components/library/AmbiguityResolutionModal';
import type { DiscoveryAmbiguityCandidate, GameSummaryDto } from '@shared/library/types';

function renderWithQueryClient(ui: React.ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false }
    }
  });
  return render(<QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>);
}

const SAMPLE_CANDIDATE: DiscoveryAmbiguityCandidate = {
  reason: 'SIMILAR_MANUAL_GAME',
  matchingGames: [
    { gameId: 'manual-1', title: 'Hades (Manual)', hasManualInstallation: true },
    { gameId: 'other-2', title: 'Hades II', hasManualInstallation: false }
  ],
  candidate: {
    platformKey: 'steam',
    platformGameId: '1145360',
    title: 'Hades',
    installationPath: 'C:\\Steam\\steamapps\\common\\Hades',
    executablePath: null,
    launchOptions: null,
    workingDirectory: null,
    installationStatus: 'INSTALLED',
    launchStatus: 'AVAILABLE',
    metadata: {}
  }
};

describe('AmbiguityResolutionModal', () => {
  it('links discovered candidate to selected existing game', async () => {
    const resolveAmbiguity = vi.fn().mockResolvedValue({
      ok: true,
      correlationId: 'cid-resolve',
      data: { id: 'manual-1', title: 'Hades (Manual)' } as GameSummaryDto
    });

    window.playdeck = {
      library: { resolveAmbiguity }
    } as unknown as typeof window.playdeck;

    renderWithQueryClient(
      <AmbiguityResolutionModal isOpen={true} candidates={[SAMPLE_CANDIDATE]} onClose={vi.fn()} />
    );

    expect(
      screen.getByText('유사한 수동 등록 게임이 있어 사용자 확인이 필요합니다.')
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /Hades II/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Link to Existing Game' }));

    await waitFor(() => {
      expect(resolveAmbiguity).toHaveBeenCalledWith({
        candidate: SAMPLE_CANDIDATE.candidate,
        resolution: 'LINK_TO_EXISTING',
        targetGameId: 'other-2'
      });
    });
  });

  it('creates a separate game when user chooses Create Separate Game', async () => {
    const resolveAmbiguity = vi.fn().mockResolvedValue({
      ok: true,
      correlationId: 'cid-resolve-sep',
      data: { id: 'new-1', title: 'Hades' } as GameSummaryDto
    });

    window.playdeck = {
      library: { resolveAmbiguity }
    } as unknown as typeof window.playdeck;

    renderWithQueryClient(
      <AmbiguityResolutionModal isOpen={true} candidates={[SAMPLE_CANDIDATE]} onClose={vi.fn()} />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Create Separate Game' }));

    await waitFor(() => {
      expect(resolveAmbiguity).toHaveBeenCalledWith({
        candidate: SAMPLE_CANDIDATE.candidate,
        resolution: 'CREATE_SEPARATE',
        targetGameId: undefined
      });
    });
  });
});
