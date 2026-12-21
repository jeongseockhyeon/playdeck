import { useState } from 'react';
import type { GameSummaryDto } from '@shared/library/types';

export interface GameCardProps {
  game: GameSummaryDto;
  isSelected: boolean;
  isRunning: boolean;
  onSelect: (gameId: string) => void;
  onLaunch: (gameId: string) => void;
  onToggleFavorite: (gameId: string, nextFavorite: boolean) => void;
  onKeyDown?: (event: React.KeyboardEvent<HTMLElement>) => void;
  cardRef?: (element: HTMLElement | null) => void;
}

function getPlatformLabels(game: GameSummaryDto): string[] {
  const unique = new Set(game.installations.map((inst) => inst.platformKey));
  return Array.from(unique).map((key) => {
    if (key === 'steam') return 'Steam';
    if (key === 'epic') return 'Epic';
    return 'Manual';
  });
}

function isUnavailable(game: GameSummaryDto): boolean {
  if (game.installations.length === 0) {
    return true;
  }
  return game.installations.every((inst) => inst.installationStatus === 'MISSING');
}

function getFallbackInitials(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) {
    return 'PD';
  }
  return trimmed
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? '')
    .join('');
}

export function GameCard({
  game,
  isSelected,
  isRunning,
  onSelect,
  onLaunch,
  onToggleFavorite,
  onKeyDown,
  cardRef
}: GameCardProps): React.JSX.Element {
  const [imageFailed, setImageFailed] = useState(false);
  const showFallback = !game.coverImagePath || imageFailed;
  const unavailable = isUnavailable(game);
  const platformLabels = getPlatformLabels(game);

  const classNames = [
    'game-card',
    isSelected ? 'game-card--selected' : '',
    isRunning ? 'game-card--running' : '',
    unavailable ? 'game-card--missing' : ''
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <article
      ref={cardRef}
      className={classNames}
      tabIndex={0}
      role="button"
      aria-label={game.title}
      aria-pressed={isSelected}
      data-testid={`game-card-${game.id}`}
      onClick={() => onSelect(game.id)}
      onDoubleClick={() => onLaunch(game.id)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && event.target === event.currentTarget) {
          event.preventDefault();
          onLaunch(game.id);
          return;
        }
        onKeyDown?.(event);
      }}
    >
      <div className="game-card__artwork">
        {showFallback ? (
          <div className="game-card__fallback" aria-label={`${game.title} fallback artwork`}>
            <span>{getFallbackInitials(game.title)}</span>
          </div>
        ) : (
          <img
            src={game.coverImagePath ?? undefined}
            alt={game.title}
            className="game-card__image"
            onError={() => setImageFailed(true)}
          />
        )}

        <div className="game-card__badges">
          {isRunning ? <span className="badge badge--running">Running</span> : null}
          {unavailable ? <span className="badge badge--missing">Missing</span> : null}
        </div>

        <button
          type="button"
          className={`game-card__favorite ${game.isFavorite ? 'game-card__favorite--active' : ''}`}
          aria-label={
            game.isFavorite
              ? `Remove ${game.title} from favorites`
              : `Add ${game.title} to favorites`
          }
          aria-pressed={game.isFavorite}
          onClick={(event) => {
            event.stopPropagation();
            onToggleFavorite(game.id, !game.isFavorite);
          }}
        >
          {game.isFavorite ? '★' : '☆'}
        </button>
      </div>

      <div className="game-card__body">
        <h3 className="game-card__title">{game.title}</h3>
        <div className="game-card__meta">
          <div className="game-card__platforms">
            {platformLabels.map((label) => (
              <span key={label} className="badge badge--platform">
                {label}
              </span>
            ))}
          </div>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            aria-label={`Play ${game.title}`}
            onClick={(event) => {
              event.stopPropagation();
              onLaunch(game.id);
            }}
          >
            Play
          </button>
        </div>
      </div>
    </article>
  );
}
