import { DiscoveryOrchestrator } from '@main/application/discovery/discoveryOrchestrator';
import { EpicPlatformAdapter } from '@main/infrastructure/platforms/epic/epicPlatformAdapter';
import { SteamPlatformAdapter } from '@main/infrastructure/platforms/steam/steamPlatformAdapter';
import type {
  BackgroundTaskProgress,
  WorkerInboundMessage,
  WorkerOutboundMessage
} from '@shared/background/types';
import type { DiscoveryBatchResult } from '@shared/platforms/types';

export interface WorkerPort {
  on: (event: 'message', listener: (event: { data: unknown }) => void) => void;
  postMessage: (message: WorkerOutboundMessage) => void;
}

export interface DiscoveryWorkerContext {
  isCancelled: () => boolean;
  reportProgress: (progress: BackgroundTaskProgress) => void;
}

export type DiscoveryWorkHandler = (
  payload: unknown,
  context: DiscoveryWorkerContext
) => Promise<unknown> | unknown;

export interface DiscoveryWorkerPayload {
  steamRootPath?: string;
  steamRootPaths?: string[];
  steamLibraryPaths?: string[];
  epicManifestsDir?: string;
  epicManifestPaths?: string[];
}

export async function runPlatformDiscoveryWork(
  payload: unknown,
  context: DiscoveryWorkerContext
): Promise<DiscoveryBatchResult> {
  const options = (payload && typeof payload === 'object' ? payload : {}) as DiscoveryWorkerPayload;
  const orchestrator = new DiscoveryOrchestrator([
    new SteamPlatformAdapter({
      steamRootPath: options.steamRootPath,
      steamRootPaths: options.steamRootPaths,
      steamLibraryPaths: options.steamLibraryPaths
    }),
    new EpicPlatformAdapter({
      manifestsDir: options.epicManifestsDir,
      epicManifestPaths: options.epicManifestPaths
    })
  ]);

  return orchestrator.runDiscovery({
    isCancelled: context.isCancelled,
    onPlatformStarted: (platformKey, index, total) => {
      context.reportProgress({
        current: index,
        total,
        stage: platformKey
      });
    }
  });
}

/**
 * Attaches the discovery worker message loop to a Utility Process parentPort.
 */
export function attachDiscoveryWorker(
  port: WorkerPort,
  handler: DiscoveryWorkHandler = runPlatformDiscoveryWork
): void {
  const cancelledTasks = new Set<string>();

  port.on('message', (event) => {
    const message = event.data as WorkerInboundMessage | undefined;
    if (!message || typeof message !== 'object') {
      return;
    }

    if (message.type === 'cancel') {
      cancelledTasks.add(message.taskId);
      return;
    }

    if (message.type === 'start') {
      const { taskId, payload } = message;

      Promise.resolve()
        .then(() =>
          handler(payload, {
            isCancelled: () => cancelledTasks.has(taskId),
            reportProgress: (progress) => {
              if (!cancelledTasks.has(taskId)) {
                port.postMessage({ type: 'progress', taskId, progress });
              }
            }
          })
        )
        .then((result) => {
          if (cancelledTasks.has(taskId)) {
            port.postMessage({ type: 'cancelled', taskId });
            return;
          }
          port.postMessage({ type: 'completed', taskId, result });
        })
        .catch((error: unknown) => {
          if (cancelledTasks.has(taskId)) {
            port.postMessage({ type: 'cancelled', taskId });
            return;
          }
          const errorMessage = error instanceof Error ? error.message : 'Discovery worker failed.';
          port.postMessage({ type: 'failed', taskId, errorMessage });
        })
        .finally(() => {
          cancelledTasks.delete(taskId);
        });
    }
  });
}

if (process.parentPort) {
  attachDiscoveryWorker(process.parentPort);
}
