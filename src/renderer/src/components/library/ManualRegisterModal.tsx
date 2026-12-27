import { useEffect, useState } from 'react';
import { usePickFileMutation, useRegisterManualGameMutation } from '@renderer/hooks/useLibrary';
import type { PickFileDialogKind } from '@shared/ipc/contracts';
import type { GameSummaryDto } from '@shared/library/types';

export interface ManualRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRegistered?: (game: GameSummaryDto) => void;
}

export function ManualRegisterModal({
  isOpen,
  onClose,
  onRegistered
}: ManualRegisterModalProps): React.JSX.Element | null {
  const [title, setTitle] = useState('');
  const [executablePath, setExecutablePath] = useState('');
  const [launchOptions, setLaunchOptions] = useState('');
  const [workingDirectory, setWorkingDirectory] = useState('');
  const [artworkPath, setArtworkPath] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const registerMutation = useRegisterManualGameMutation();
  const pickFileMutation = usePickFileMutation();

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !registerMutation.isPending) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, registerMutation.isPending]);

  if (!isOpen) {
    return null;
  }

  const resetForm = () => {
    setTitle('');
    setExecutablePath('');
    setLaunchOptions('');
    setWorkingDirectory('');
    setArtworkPath('');
    setValidationError(null);
  };

  const handleClose = () => {
    if (registerMutation.isPending) {
      return;
    }
    resetForm();
    onClose();
  };

  const handleBrowse = async (kind: PickFileDialogKind, onPicked: (filePath: string) => void) => {
    setValidationError(null);
    try {
      const result = await pickFileMutation.mutateAsync({ kind });
      if (!result.canceled && result.filePath) {
        onPicked(result.filePath);
      }
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : 'Failed to open file dialog.');
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    const trimmedExecutable = executablePath.trim();

    if (!trimmedTitle) {
      setValidationError('게임 이름을 입력해 주세요.');
      return;
    }
    if (!trimmedExecutable) {
      setValidationError('실행 파일 경로를 입력해 주세요.');
      return;
    }

    setValidationError(null);
    try {
      const registered = await registerMutation.mutateAsync({
        title: trimmedTitle,
        executablePath: trimmedExecutable,
        launchOptions: launchOptions.trim() || null,
        workingDirectory: workingDirectory.trim() || null,
        artworkPath: artworkPath.trim() || null
      });
      resetForm();
      onRegistered?.(registered);
      onClose();
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : '수동 게임 등록에 실패했습니다.');
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          handleClose();
        }
      }}
    >
      <section
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-register-title"
      >
        <header className="modal-dialog__header">
          <h3 id="manual-register-title">Add Game Manually</h3>
          <button
            type="button"
            className="btn btn--ghost"
            aria-label="Close manual registration dialog"
            onClick={handleClose}
            disabled={registerMutation.isPending}
          >
            Close
          </button>
        </header>

        <form className="modal-form" onSubmit={handleSubmit} noValidate>
          {validationError ? (
            <div className="feedback-alert feedback-alert--error" role="alert">
              {validationError}
            </div>
          ) : null}

          <div className="form-field">
            <label htmlFor="manual-game-title">Game Title *</label>
            <input
              id="manual-game-title"
              type="text"
              className="input"
              placeholder="e.g. Celeste"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="manual-game-exe">Executable Path *</label>
            <div className="form-field__with-action">
              <input
                id="manual-game-exe"
                type="text"
                className="input"
                placeholder="C:\Games\Celeste\Celeste.exe"
                value={executablePath}
                onChange={(event) => setExecutablePath(event.target.value)}
                required
              />
              <button
                type="button"
                className="btn"
                onClick={() => void handleBrowse('executable', setExecutablePath)}
                disabled={pickFileMutation.isPending || registerMutation.isPending}
              >
                Browse Executable
              </button>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="manual-game-args">Launch Arguments (Optional)</label>
            <input
              id="manual-game-args"
              type="text"
              className="input"
              placeholder="--fullscreen"
              value={launchOptions}
              onChange={(event) => setLaunchOptions(event.target.value)}
            />
          </div>

          <div className="form-field">
            <label htmlFor="manual-game-workdir">Working Directory (Optional)</label>
            <div className="form-field__with-action">
              <input
                id="manual-game-workdir"
                type="text"
                className="input"
                placeholder="Defaults to executable directory"
                value={workingDirectory}
                onChange={(event) => setWorkingDirectory(event.target.value)}
              />
              <button
                type="button"
                className="btn"
                onClick={() => void handleBrowse('directory', setWorkingDirectory)}
                disabled={pickFileMutation.isPending || registerMutation.isPending}
              >
                Browse Folder
              </button>
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="manual-game-artwork">Artwork Image (Optional)</label>
            <div className="form-field__with-action">
              <input
                id="manual-game-artwork"
                type="text"
                className="input"
                placeholder="C:\Games\Celeste\cover.png"
                value={artworkPath}
                onChange={(event) => setArtworkPath(event.target.value)}
              />
              <button
                type="button"
                className="btn"
                onClick={() => void handleBrowse('image', setArtworkPath)}
                disabled={pickFileMutation.isPending || registerMutation.isPending}
              >
                Browse Artwork
              </button>
            </div>
          </div>

          <footer className="modal-dialog__footer">
            <button
              type="button"
              className="btn"
              onClick={handleClose}
              disabled={registerMutation.isPending}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? 'Registering...' : 'Register Game'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
