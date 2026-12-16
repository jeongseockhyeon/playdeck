import type {
  BackgroundTaskProgress,
  WorkerInboundMessage,
  WorkerOutboundMessage
} from '@shared/background/types';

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

const defaultDiscoveryHandler: DiscoveryWorkHandler = async (_payload, context) => {
  context.reportProgress({ current: 0, total: 0, stage: 'ready' });
  if (context.isCancelled()) {
    return { cancelled: true };
  }
  return { discoveredItems: [] };
};

/**
 * Attaches the discovery worker message loop to a Utility Process parentPort.
 */
export function attachDiscoveryWorker(
  port: WorkerPort,
  handler: DiscoveryWorkHandler = defaultDiscoveryHandler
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
