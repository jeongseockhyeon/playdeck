import {
  BackgroundTaskCoordinator,
  type BackgroundTaskExecutor
} from '@main/application/background/backgroundTaskCoordinator';
import { DiscoverySyncService } from '@main/application/library/discoverySyncService';
import { createUtilityProcessExecutor } from '@main/infrastructure/workers/utilityProcessRunner';
import type { BackgroundTaskSnapshot } from '@shared/background/types';
import type { DiscoveryStatusDto } from '@shared/ipc/contracts';
import type { DiscoverySyncReport } from '@shared/library/types';
import type { DiscoveryBatchResult } from '@shared/platforms/types';

export interface DiscoverySessionServiceOptions {
  taskCoordinator: BackgroundTaskCoordinator;
  syncService: DiscoverySyncService;
  executorFactory?: () => BackgroundTaskExecutor<undefined, DiscoveryBatchResult>;
}

/**
 * Coordinates background platform discovery tasks and syncs completed results into SQLite.
 */
export class DiscoverySessionService {
  private readonly taskCoordinator: BackgroundTaskCoordinator;
  private readonly syncService: DiscoverySyncService;
  private readonly executorFactory: () => BackgroundTaskExecutor<undefined, DiscoveryBatchResult>;
  private lastSyncReport: DiscoverySyncReport | null = null;

  constructor(options: DiscoverySessionServiceOptions) {
    this.taskCoordinator = options.taskCoordinator;
    this.syncService = options.syncService;
    this.executorFactory =
      options.executorFactory ??
      (() =>
        createUtilityProcessExecutor<undefined, DiscoveryBatchResult>({ taskType: 'DISCOVERY' }));
  }

  startDiscovery(): BackgroundTaskSnapshot {
    const baseExecutor = this.executorFactory();

    return this.taskCoordinator.startTask<undefined, DiscoveryBatchResult>(
      'DISCOVERY',
      undefined,
      (taskId, payload, callbacks) =>
        baseExecutor(taskId, payload, {
          onProgress: callbacks.onProgress,
          onCancelled: callbacks.onCancelled,
          onFailed: callbacks.onFailed,
          onCompleted: (batch) => {
            try {
              this.lastSyncReport = this.syncService.applyDiscoveryResult(batch);
              callbacks.onCompleted(batch);
            } catch (error) {
              const message =
                error instanceof Error ? error.message : 'Failed to persist discovery results.';
              callbacks.onFailed(message);
            }
          }
        })
    );
  }

  async cancelDiscovery(): Promise<boolean> {
    const active = this.taskCoordinator.getActiveTaskByType('DISCOVERY');
    if (!active) {
      return false;
    }
    await this.taskCoordinator.cancelTask(active.taskId);
    return true;
  }

  getStatus(): DiscoveryStatusDto {
    return {
      activeTask: this.taskCoordinator.getActiveTaskByType('DISCOVERY'),
      lastSyncReport: this.lastSyncReport
    };
  }
}
