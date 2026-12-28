import { useEffect, useState } from 'react';
import { useResolveAmbiguityMutation } from '@renderer/hooks/useLibrary';
import type { DiscoveryAmbiguityCandidate } from '@shared/library/types';

export interface AmbiguityResolutionModalProps {
  isOpen: boolean;
  candidates: DiscoveryAmbiguityCandidate[];
  onClose: () => void;
}

function getReasonLabel(reason: DiscoveryAmbiguityCandidate['reason']): string {
  if (reason === 'SIMILAR_MANUAL_GAME') {
    return '유사한 수동 등록 게임이 있어 사용자 확인이 필요합니다.';
  }
  return '동일한 제목의 기존 게임이 있어 자동 병합하지 않았습니다.';
}

export function AmbiguityResolutionModal({
  isOpen,
  candidates,
  onClose
}: AmbiguityResolutionModalProps): React.JSX.Element | null {
  const [selectedGameId, setSelectedGameId] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const resolveMutation = useResolveAmbiguityMutation();

  const currentCandidate = candidates[0] ?? null;

  useEffect(() => {
    if (currentCandidate) {
      setSelectedGameId(currentCandidate.matchingGames[0]?.gameId ?? '');
      setErrorMessage(null);
    }
  }, [currentCandidate]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !resolveMutation.isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, resolveMutation.isPending]);

  if (!isOpen) {
    return null;
  }

  const handleResolve = async (resolution: 'LINK_TO_EXISTING' | 'CREATE_SEPARATE') => {
    if (!currentCandidate) {
      return;
    }

    if (resolution === 'LINK_TO_EXISTING' && !selectedGameId) {
      setErrorMessage('연결할 기존 게임을 선택해 주세요.');
      return;
    }

    setErrorMessage(null);
    try {
      await resolveMutation.mutateAsync({
        candidate: currentCandidate.candidate,
        resolution,
        targetGameId: resolution === 'LINK_TO_EXISTING' ? selectedGameId : undefined
      });
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : '중복 해결 처리 중 오류가 발생했습니다.'
      );
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget && !resolveMutation.isPending) {
          onClose();
        }
      }}
    >
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ambiguity-modal-title"
      >
        <header className="modal-dialog__header">
          <h3 id="ambiguity-modal-title">Resolve Ambiguous Game ({candidates.length} remaining)</h3>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={resolveMutation.isPending}
          >
            Close
          </button>
        </header>

        {!currentCandidate ? (
          <div className="modal-form">
            <p>모든 모호한 항목을 확인했습니다.</p>
            <footer className="modal-dialog__footer">
              <button type="button" className="btn btn--primary" onClick={onClose}>
                Done
              </button>
            </footer>
          </div>
        ) : (
          <div className="modal-form">
            {errorMessage ? (
              <div className="feedback-alert feedback-alert--error" role="alert">
                {errorMessage}
              </div>
            ) : null}

            <div className="ambiguity-candidate">
              <p className="ambiguity-candidate__reason">
                {getReasonLabel(currentCandidate.reason)}
              </p>
              <dl className="ambiguity-candidate__details">
                <div>
                  <dt>Discovered Title</dt>
                  <dd>{currentCandidate.candidate.title}</dd>
                </div>
                <div>
                  <dt>Platform</dt>
                  <dd>{currentCandidate.candidate.platformKey.toUpperCase()}</dd>
                </div>
                <div>
                  <dt>Installation Path</dt>
                  <dd>{currentCandidate.candidate.installationPath}</dd>
                </div>
              </dl>
            </div>

            <fieldset className="ambiguity-matches">
              <legend>Matching Existing Games</legend>
              {currentCandidate.matchingGames.map((match) => (
                <label key={match.gameId} className="ambiguity-match-option">
                  <input
                    type="radio"
                    name="targetGameId"
                    value={match.gameId}
                    checked={selectedGameId === match.gameId}
                    onChange={() => setSelectedGameId(match.gameId)}
                  />
                  <span>{match.title}</span>
                  {match.hasManualInstallation ? (
                    <span className="badge badge--platform">Manual</span>
                  ) : null}
                </label>
              ))}
            </fieldset>

            <footer className="modal-dialog__footer">
              <button
                type="button"
                className="btn"
                onClick={() => void handleResolve('CREATE_SEPARATE')}
                disabled={resolveMutation.isPending}
              >
                Create Separate Game
              </button>
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => void handleResolve('LINK_TO_EXISTING')}
                disabled={resolveMutation.isPending || !selectedGameId}
              >
                Link to Existing Game
              </button>
            </footer>
          </div>
        )}
      </section>
    </div>
  );
}
