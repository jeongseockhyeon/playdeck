import { useRef } from 'react';
import { GameCard } from '@renderer/components/library/GameCard';
import type { GameSummaryDto } from '@shared/library/types';

export interface LibraryGridProps {
  games: GameSummaryDto[];
  selectedGameId: string | null;
  runningGameIds: ReadonlySet<string>;
  onSelectGame: (gameId: string) => void;
  onLaunchGame: (gameId: string) => void;
  onToggleFavorite: (gameId: string, nextFavorite: boolean) => void;
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName.toLowerCase();
  return (
    tagName === 'input' ||
    tagName === 'textarea' ||
    tagName === 'select' ||
    target.isContentEditable
  );
}

export function LibraryGrid({
  games,
  selectedGameId,
  runningGameIds,
  onSelectGame,
  onLaunchGame,
  onToggleFavorite
}: LibraryGridProps): React.JSX.Element {
  const cardRefs = useRef<Map<string, HTMLElement>>(new Map());

  const handleCardKeyDown = (index: number, event: React.KeyboardEvent<HTMLElement>) => {
    if (isEditableElement(event.target) || games.length === 0) {
      return;
    }

    let nextIndex = index;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = Math.min(games.length - 1, index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = Math.max(0, index - 1);
    } else {
      return;
    }

    if (nextIndex !== index) {
      event.preventDefault();
      const nextGame = games[nextIndex];
      onSelectGame(nextGame.id);
      cardRefs.current.get(nextGame.id)?.focus();
    }
  };

  return (
    <div className="library-grid" role="region" aria-label="Game library grid">
      {games.map((game, index) => (
        <GameCard
          key={game.id}
          game={game}
          isSelected={selectedGameId === game.id}
          isRunning={runningGameIds.has(game.id)}
          onSelect={onSelectGame}
          onLaunch={onLaunchGame}
          onToggleFavorite={onToggleFavorite}
          onKeyDown={(event) => handleCardKeyDown(index, event)}
          cardRef={(el) => {
            if (el) {
              cardRefs.current.set(game.id, el);
            } else {
              cardRefs.current.delete(game.id);
            }
          }}
        />
      ))}
    </div>
  );
}
