import type { DiscoveryStatusDto } from '@shared/ipc/contracts';

export interface DiscoveryStatusBannerProps {
  status: DiscoveryStatusDto | undefined;
  isStarting: boolean;
  isCancelling: boolean;
  startError: string | null;
  onStartDiscovery: () => void;
  onCancelDiscovery: () => void;
  onOpenAmbiguityModal: () => void;
}

export function DiscoveryStatusBanner({
  status,
  isStarting,
  isCancelling,
  startError,
  onStartDiscovery,
  onCancelDiscovery,
  onOpenAmbiguityModal
}: DiscoveryStatusBannerProps): React.JSX.Element | null {
  if (startError) {
    return (
      <div className="feedback-banner feedback-banner--error" role="alert">
        <div className="feedback-banner__content">
          <strong>게임 검색을 시작할 수 없습니다.</strong>
          <p>{startError}</p>
          <p className="feedback-banner__hint">
            기존 라이브러리와 수동 등록 게임은 그대로 보존되었습니다.
          </p>
        </div>
        <div className="feedback-banner__actions">
          <button
            type="button"
            className="btn btn--sm"
            onClick={onStartDiscovery}
            disabled={isStarting}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const activeTask = status?.activeTask ?? null;
  const lastSyncReport = status?.lastSyncReport ?? null;

  if (
    activeTask &&
    (activeTask.status === 'QUEUED' ||
      activeTask.status === 'RUNNING' ||
      activeTask.status === 'CANCELLING')
  ) {
    const progressText = activeTask.progress
      ? activeTask.progress.total !== null
        ? `${activeTask.progress.stage} (${activeTask.progress.current}/${activeTask.progress.total})`
        : `${activeTask.progress.stage} (${activeTask.progress.current})`
      : '플랫폼 게임 검색을 준비하고 있습니다...';

    return (
      <div className="feedback-banner feedback-banner--info" role="status" aria-live="polite">
        <div className="feedback-banner__content">
          <strong>
            {activeTask.status === 'CANCELLING' ? '검색 중단 중...' : '백그라운드 게임 검색 중'}
          </strong>
          <p>{progressText}</p>
        </div>
        <div className="feedback-banner__actions">
          <button
            type="button"
            className="btn btn--sm"
            onClick={onCancelDiscovery}
            disabled={activeTask.status === 'CANCELLING' || isCancelling}
          >
            {activeTask.status === 'CANCELLING' || isCancelling ? 'Cancelling...' : 'Cancel'}
          </button>
        </div>
      </div>
    );
  }

  if (activeTask?.status === 'FAILED') {
    return (
      <div className="feedback-banner feedback-banner--error" role="alert">
        <div className="feedback-banner__content">
          <strong>플랫폼 검색에 실패했습니다.</strong>
          <p>{activeTask.errorMessage ?? '알 수 없는 오류가 발생했습니다.'}</p>
          <p className="feedback-banner__hint">
            기존 라이브러리와 수동 등록 게임은 그대로 보존되었습니다.
          </p>
        </div>
        <div className="feedback-banner__actions">
          <button
            type="button"
            className="btn btn--sm"
            onClick={onStartDiscovery}
            disabled={isStarting}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (lastSyncReport) {
    const ambiguityCount = lastSyncReport.ambiguousCandidates.length;
    return (
      <div
        className={`feedback-banner ${
          ambiguityCount > 0 ? 'feedback-banner--warning' : 'feedback-banner--info'
        }`}
        role="status"
      >
        <div className="feedback-banner__content">
          <strong>검색 동기화 완료</strong>
          <p>
            추가 {lastSyncReport.addedCount} · 갱신 {lastSyncReport.updatedCount} · 누락 처리{' '}
            {lastSyncReport.markedMissingCount} · 수동 보존 {lastSyncReport.preservedManualCount}
          </p>
          {ambiguityCount > 0 ? (
            <p className="feedback-banner__hint">
              일치 여부가 모호한 {ambiguityCount}개 항목에 사용자 확인이 필요합니다.
            </p>
          ) : null}
        </div>
        {ambiguityCount > 0 ? (
          <div className="feedback-banner__actions">
            <button
              type="button"
              className="btn btn--sm btn--primary"
              onClick={onOpenAmbiguityModal}
            >
              Resolve Ambiguities ({ambiguityCount})
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return null;
}
