import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { LibraryGrid } from '@renderer/components/library/LibraryGrid';
import type { GameSummaryDto } from '@shared/library/types';

function createGame(id: string, title: string): GameSummaryDto {
  return {
    id,
    title,
    defaultInstallationId: `inst-${id}`,
    isFavorite: false,
    coverImagePath: null,
    collectionIds: [],
    createdAt: '2026-12-21T00:00:00.000Z',
    updatedAt: '2026-12-21T00:00:00.000Z',
    installations: [
      {
        id: `inst-${id}`,
        gameId: id,
        platformId: null,
        platformKey: 'manual',
        sourceType: 'MANUAL',
        platformGameId: null,
        installationPath: 'C:\\Games',
        executablePath: `C:\\Games\\${id}.exe`,
        launchOptions: null,
        workingDirectory: 'C:\\Games',
        installationStatus: 'INSTALLED',
        launchStatus: 'AVAILABLE',
        lastVerifiedAt: null
      }
    ]
  };
}

describe('LibraryGrid', () => {
  it('supports arrow key navigation and Enter to launch selected game', () => {
    const games = [createGame('g1', 'Celeste'), createGame('g2', 'Hades')];
    const onSelectGame = vi.fn();
    const onLaunchGame = vi.fn();

    render(
      <LibraryGrid
        games={games}
        selectedGameId="g1"
        runningGameIds={new Set(['g2'])}
        onSelectGame={onSelectGame}
        onLaunchGame={onLaunchGame}
        onToggleFavorite={vi.fn()}
      />
    );

    const firstCard = screen.getByTestId('game-card-g1');
    const secondCard = screen.getByTestId('game-card-g2');

    firstCard.focus();
    fireEvent.keyDown(firstCard, { key: 'ArrowRight' });
    expect(onSelectGame).toHaveBeenCalledWith('g2');
    expect(document.activeElement).toBe(secondCard);

    fireEvent.keyDown(secondCard, { key: 'Enter' });
    expect(onLaunchGame).toHaveBeenCalledWith('g2');
  });
});
