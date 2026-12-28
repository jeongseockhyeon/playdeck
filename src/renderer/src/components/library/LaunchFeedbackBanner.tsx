import { useState } from 'react';
import type { LaunchGameResultDto } from '@shared/launch/types';
import type { PlatformKey } from '@shared/platforms/types';

export interface LaunchFeedbackBannerProps {
  result: LaunchGameResultDto | null;
  errorMessage: string | null;
  isBusy?: boolean;
  onLaunchAlternative: (gameId: string, installationId: string) => void;
  onSetDefaultAndLaunch: (gameId: string, installationId: string) => void;
  onDismiss: () => void;
}

function formatPlatformLabel(platformKey: PlatformKey): string {
  if (platformKey === 'steam') return 'Steam';
  if (platformKey === 'epic') return 'Epic';
  return 'Manual';
}

export function LaunchFeedbackBanner({
  result,
  errorMessage,
  isBusy = false,
  onLaunchAlternative,
  onSetDefaultAndLaunch,
  onDismiss
}: LaunchFeedbackBannerProps): React.JSX.Element | null {
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  if (errorMessage) {
    return (
      <div className="feedback-banner feedback-banner--error" role="alert">
        <div className="feedback-banner__content">
          <strong>게임 실행 요청에 실패했습니다.</strong>
          <p>{errorMessage}</p>
        </div>
        <div className="feedback-banner__actions">
          <button type="button" className="btn btn--sm" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  if (!result || result.status === 'LAUNCHED') {
    return null;
  }

  if (result.status === 'ALTERNATIVE_REQUIRED') {
    return (
      <div className="feedback-banner feedback-banner--warning" role="alert">
        <div className="feedback-banner__content">
          <strong>기본 설치본을 실행할 수 없습니다.</strong>
          <p>{result.reason}</p>
          <p className="feedback-banner__hint">
            예상하지 못한 대상을 자동 선택하지 않습니다. 사용할 대체 설치본을 선택해 주세요.
          </p>
          <ul className="alternative-installations">
            {result.alternatives.map((alt) => (
              <li key={alt.installationId} className="alternative-installation-item">
                <div>
                  <span className="badge badge--platform">
                    {formatPlatformLabel(alt.platformKey)}
                  </span>{' '}
                  <span>{alt.executablePath ?? alt.installationPath}</span>
                </div>
                <div className="alternative-installation-item__actions">
                  <button
                    type="button"
                    className="btn btn--sm"
                    disabled={isBusy}
                    onClick={() => onLaunchAlternative(result.gameId, alt.installationId)}
                  >
                    Launch This Installation
                  </button>
                  <button
                    type="button"
                    className="btn btn--sm btn--primary"
                    disabled={isBusy}
                    onClick={() => onSetDefaultAndLaunch(result.gameId, alt.installationId)}
                  >
                    Set as Default &amp; Launch
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="feedback-banner__actions">
          <button type="button" className="btn btn--sm" onClick={onDismiss}>
            Dismiss
          </button>
        </div>
      </div>
    );
  }

  const { failure } = result;
  return (
    <div className="feedback-banner feedback-banner--error" role="alert">
      <div className="feedback-banner__content">
        <strong>게임 실행 실패: {failure.title}</strong>
        <dl className="launch-failure-details">
          <div>
            <dt>Target Path</dt>
            <dd>{failure.targetPath ?? 'N/A'}</dd>
          </div>
          <div>
            <dt>Occurred At</dt>
            <dd>{failure.occurredAt}</dd>
          </div>
          <div>
            <dt>Reason</dt>
            <dd>{failure.reason}</dd>
          </div>
        </dl>
        {showDiagnostics ? (
          <pre className="launch-failure-diagnostics">{failure.diagnosticDetails}</pre>
        ) : null}
      </div>
      <div className="feedback-banner__actions">
        <button
          type="button"
          className="btn btn--sm"
          onClick={() => setShowDiagnostics((prev) => !prev)}
        >
          {showDiagnostics ? 'Hide Diagnostics' : 'Show Diagnostics'}
        </button>
        <button type="button" className="btn btn--sm" onClick={onDismiss}>
          Dismiss
        </button>
      </div>
    </div>
  );
}
