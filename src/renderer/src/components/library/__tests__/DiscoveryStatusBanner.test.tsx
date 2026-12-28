import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { DiscoveryStatusBanner } from '@renderer/components/library/DiscoveryStatusBanner';
import type { DiscoveryStatusDto } from '@shared/ipc/contracts';

describe('DiscoveryStatusBanner', () => {
  it('displays active discovery progress and supports cancellation', () => {
    const onCancelDiscovery = vi.fn();
    const status: DiscoveryStatusDto = {
      activeTask: {
        taskId: 'task-1',
        taskType: 'DISCOVERY',
        status: 'RUNNING',
        progress: { current: 2, total: 5, stage: 'Scanning Steam library' },
        result: null,
        errorMessage: null,
        createdAt: '2026-12-27T00:00:00.000Z',
        startedAt: '2026-12-27T00:00:01.000Z',
        finishedAt: null
      },
      lastSyncReport: null
    };

    render(
      <DiscoveryStatusBanner
        status={status}
        isStarting={false}
        isCancelling={false}
        startError={null}
        onStartDiscovery={vi.fn()}
        onCancelDiscovery={onCancelDiscovery}
        onOpenAmbiguityModal={vi.fn()}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('Scanning Steam library (2/5)');
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancelDiscovery).toHaveBeenCalledTimes(1);
  });

  it('displays failure message with preserved-data notice and retry button', () => {
    const onStartDiscovery = vi.fn();
    const status: DiscoveryStatusDto = {
      activeTask: {
        taskId: 'task-2',
        taskType: 'DISCOVERY',
        status: 'FAILED',
        progress: null,
        result: null,
        errorMessage: 'Steam manifest directory unreadable',
        createdAt: '2026-12-27T00:00:00.000Z',
        startedAt: '2026-12-27T00:00:01.000Z',
        finishedAt: '2026-12-27T00:00:02.000Z'
      },
      lastSyncReport: null
    };

    render(
      <DiscoveryStatusBanner
        status={status}
        isStarting={false}
        isCancelling={false}
        startError={null}
        onStartDiscovery={onStartDiscovery}
        onCancelDiscovery={vi.fn()}
        onOpenAmbiguityModal={vi.fn()}
      />
    );

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Steam manifest directory unreadable');
    expect(alert).toHaveTextContent('기존 라이브러리와 수동 등록 게임은 그대로 보존되었습니다.');

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onStartDiscovery).toHaveBeenCalledTimes(1);
  });

  it('displays sync summary and ambiguity resolution trigger when ambiguous candidates exist', () => {
    const onOpenAmbiguityModal = vi.fn();
    const status: DiscoveryStatusDto = {
      activeTask: null,
      lastSyncReport: {
        addedCount: 3,
        updatedCount: 1,
        markedMissingCount: 0,
        preservedManualCount: 2,
        ambiguousCandidates: [
          {
            reason: 'SIMILAR_MANUAL_GAME',
            matchingGames: [{ gameId: 'g-1', title: 'Hades', hasManualInstallation: true }],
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
          }
        ]
      }
    };

    render(
      <DiscoveryStatusBanner
        status={status}
        isStarting={false}
        isCancelling={false}
        startError={null}
        onStartDiscovery={vi.fn()}
        onCancelDiscovery={vi.fn()}
        onOpenAmbiguityModal={onOpenAmbiguityModal}
      />
    );

    expect(screen.getByRole('status')).toHaveTextContent('추가 3');
    fireEvent.click(screen.getByRole('button', { name: 'Resolve Ambiguities (1)' }));
    expect(onOpenAmbiguityModal).toHaveBeenCalledTimes(1);
  });
});
