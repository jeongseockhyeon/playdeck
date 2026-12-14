import type { FatalStartupErrorDto } from '@shared/ipc/contracts';

export interface FatalErrorScreenProps {
  error: FatalStartupErrorDto;
  onQuit: () => void;
}

export function FatalErrorScreen({ error, onQuit }: FatalErrorScreenProps): React.JSX.Element {
  return (
    <main className="fatal-screen" role="alert">
      <div className="fatal-card">
        <span className="fatal-card__badge">{error.code}</span>
        <h1 className="fatal-card__title">{error.title}</h1>
        <p className="fatal-card__message">{error.message}</p>

        <dl className="fatal-card__details">
          <div>
            <dt>데이터 안전 안내</dt>
            <dd>{error.preservedDataNotice}</dd>
          </div>
          <div>
            <dt>권장 복구 절차</dt>
            <dd>{error.recoveryHint}</dd>
          </div>
          <div>
            <dt>로그 파일 위치</dt>
            <dd>
              <code>{error.logFilePath}</code>
            </dd>
          </div>
        </dl>

        <div className="fatal-card__actions">
          <button type="button" className="btn btn--danger" onClick={onQuit}>
            안전하게 종료
          </button>
        </div>
      </div>
    </main>
  );
}
