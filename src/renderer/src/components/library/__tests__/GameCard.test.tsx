import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { GameCard } from '@renderer/components/library/GameCard';
import type { GameSummaryDto } from '@shared/library/types';

function makeGame(overrides: Partial<GameSummaryDto> = {}): GameSummaryDto {
  return {
    id: 'game-1',
    title: 'Portal 2',
    defaultInstallationId: 'inst-1',
    isFavorite: false,
    coverImagePath: 'C:\\Art\\portal2.png',
    collectionIds: [],
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    installations: [
      {
        id: 'inst-1',
        gameId: 'game-1',
        platformId: 'platform-steam',
        platformKey: 'steam',
        sourceType: 'PLATFORM',
        platformGameId: '620',
        installationPath: 'C:\\Steam\\Portal 2',
        executablePath: null,
        launchOptions: null,
        workingDirectory: null,
        installationStatus: 'INSTALLED',
        launchStatus: 'AVAILABLE',
        lastVerifiedAt: null
      }
    ],
    ...overrides
  };
}

describe('GameCard', () => {
  it('renders artwork fallback on missing image or load error and shows status badges', () => {
    const game = makeGame({
      coverImagePath: 'C:\\Missing\\broken.png',
      installations: [
        {
          id: 'inst-1',
          gameId: 'game-1',
          platformId: 'platform-steam',
          platformKey: 'steam',
          sourceType: 'PLATFORM',
          platformGameId: '620',
          installationPath: 'C:\\Steam\\Portal 2',
          executablePath: null,
          launchOptions: null,
          workingDirectory: null,
          installationStatus: 'MISSING',
          launchStatus: 'UNAVAILABLE',
          lastVerifiedAt: null
        }
      ]
    });

    render(
      <GameCard
        game={game}
        isSelected={true}
        isRunning={true}
        onSelect={vi.fn()}
        onLaunch={vi.fn()}
        onToggleFavorite={vi.fn()}
      />
    );

    const img = screen.getByRole('img', { name: 'Portal 2' });
    fireEvent.error(img);

    expect(screen.getByLabelText('Portal 2 fallback artwork')).toBeInTheDocument();
    expect(screen.getByText('Running')).toBeInTheDocument();
    expect(screen.getByText('Missing')).toBeInTheDocument();
    expect(screen.getByText('Steam')).toBeInTheDocument();
  });

  it('supports single-click select, double-click launch, Play button, and favorite toggle', () => {
    const onSelect = vi.fn();
    const onLaunch = vi.fn();
    const onToggleFavorite = vi.fn();

    render(
      <GameCard
        game={makeGame({ coverImagePath: null })}
        isSelected={false}
        isRunning={false}
        onSelect={onSelect}
        onLaunch={onLaunch}
        onToggleFavorite={onToggleFavorite}
      />
    );

    const card = screen.getByTestId('game-card-game-1');
    fireEvent.click(card);
    expect(onSelect).toHaveBeenCalledWith('game-1');

    fireEvent.doubleClick(card);
    expect(onLaunch).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Play Portal 2' }));
    expect(onLaunch).toHaveBeenCalledTimes(2);
    expect(onSelect).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Add Portal 2 to favorites' }));
    expect(onToggleFavorite).toHaveBeenCalledWith('game-1', true);
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
