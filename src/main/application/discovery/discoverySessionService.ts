import {
  BackgroundTaskCoordinator,
  type BackgroundTaskExecutor
} from '@main/application/background/backgroundTaskCoordinator';
import { DiscoverySyncService } from '@main/application/library/discoverySyncService';
import { createUtilityProcessExecutor } from '@main/infrastructure/workers/utilityProcessRunner';
import type { DiscoveryWorkerPayload } from '@main/workers/discoveryWorker';
import type { BackgroundTaskSnapshot } from '@shared/background/types';
import type { DiscoveryStatusDto } from '@shared/ipc/contracts';
import type { DiscoverySyncReport } from '@shared/library/types';
import type { DiscoveryBatchResult } from '@shared/platforms/types';

export interface DiscoverySessionServiceOptions {
  taskCoordinator: BackgroundTaskCoordinator;
  syncService: DiscoverySyncService;
  executorFactory?: () => BackgroundTaskExecutor<DiscoveryWorkerPayload, DiscoveryBatchResult>;
  getDiscoveryPayload?: () => DiscoveryWorkerPayload;
}

/**
 * Coordinates background platform discovery tasks and syncs completed results into SQLite.
 */
export class DiscoverySessionService {
  private readonly taskCoordinator: BackgroundTaskCoordinator;
  private readonly syncService: DiscoverySyncService;
  private readonly executorFactory: () => BackgroundTaskExecutor<
    DiscoveryWorkerPayload,
    DiscoveryBatchResult
  >;
  private readonly getDiscoveryPayload: () => DiscoveryWorkerPayload;
  private lastSyncReport: DiscoverySyncReport | null = null;

  constructor(options: DiscoverySessionServiceOptions) {
    this.taskCoordinator = options.taskCoordinator;
    this.syncService = options.syncService;
    this.executorFactory =
      options.executorFactory ??
      (() =>
        createUtilityProcessExecutor<DiscoveryWorkerPayload, DiscoveryBatchResult>({
          taskType: 'DISCOVERY'
        }));
    this.getDiscoveryPayload = options.getDiscoveryPayload ?? (() => ({}));
  }

  startDiscovery(): BackgroundTaskSnapshot {
    const baseExecutor = this.executorFactory();
    const payload = this.getDiscoveryPayload();

    return this.taskCoordinator.startTask<DiscoveryWorkerPayload, DiscoveryBatchResult>(
      'DISCOVERY',
      payload,
      (taskId, taskPayload, callbacks) =>
        baseExecutor(taskId, taskPayload, {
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
