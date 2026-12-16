import { join } from 'path';
import { utilityProcess } from 'electron';
import type {
  BackgroundTaskExecutionHandle,
  BackgroundTaskRunnerCallbacks
} from '@main/application/background/backgroundTaskCoordinator';
import type {
  BackgroundTaskType,
  WorkerInboundMessage,
  WorkerOutboundMessage
} from '@shared/background/types';

export interface ForkedUtilityProcess {
  postMessage: (message: WorkerInboundMessage) => void;
  kill: () => boolean;
  on: {
    (event: 'message', listener: (message: unknown) => void): unknown;
    (event: 'exit', listener: (code: number) => void): unknown;
  };
}

export type UtilityProcessForkFn = (modulePath: string) => ForkedUtilityProcess;

export interface UtilityProcessRunnerOptions {
  workerPath?: string;
  taskType: BackgroundTaskType;
  cancelGraceMs?: number;
  forkFn?: UtilityProcessForkFn;
}

const DEFAULT_CANCEL_GRACE_MS = 2000;

/**
 * Runs a background task inside an isolated Electron Utility Process (ADR-011).
 */
export function createUtilityProcessExecutor<TPayload, TResult>(
  options: UtilityProcessRunnerOptions
): (
  taskId: string,
  payload: TPayload,
  callbacks: BackgroundTaskRunnerCallbacks<TResult>
) => BackgroundTaskExecutionHandle {
  const workerPath = options.workerPath ?? join(__dirname, 'discoveryWorker.js');
  const cancelGraceMs = options.cancelGraceMs ?? DEFAULT_CANCEL_GRACE_MS;
  const forkFn: UtilityProcessForkFn =
    options.forkFn ?? ((modulePath) => utilityProcess.fork(modulePath));

  return (taskId, payload, callbacks) => {
    const child = forkFn(workerPath);
    let settled = false;
    let cancelRequested = false;
    let killTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (killTimer) {
        clearTimeout(killTimer);
        killTimer = null;
      }
    };

    child.on('message', (rawMessage) => {
      const message = rawMessage as WorkerOutboundMessage<TResult> | undefined;
      if (!message || message.taskId !== taskId || settled) {
        return;
      }

      switch (message.type) {
        case 'progress':
          callbacks.onProgress(message.progress);
          break;
        case 'completed':
          settled = true;
          cleanup();
          callbacks.onCompleted(message.result);
          break;
        case 'cancelled':
          settled = true;
          cleanup();
          callbacks.onCancelled();
          break;
        case 'failed':
          settled = true;
          cleanup();
          callbacks.onFailed(message.errorMessage);
          break;
      }
    });

    child.on('exit', (code) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup();

      if (cancelRequested) {
        callbacks.onCancelled();
        return;
      }

      if (code !== 0) {
        callbacks.onFailed(`Utility process exited unexpectedly with code ${code}.`);
      } else {
        callbacks.onFailed('Utility process exited before reporting a terminal result.');
      }
    });

    child.postMessage({
      type: 'start',
      taskId,
      taskType: options.taskType,
      payload
    });

    return {
      cancel: () => {
        if (settled || cancelRequested) {
          return;
        }
        cancelRequested = true;
        child.postMessage({ type: 'cancel', taskId });

        killTimer = setTimeout(() => {
          if (!settled) {
            child.kill();
          }
        }, cancelGraceMs);
      }
    };
  };
}
