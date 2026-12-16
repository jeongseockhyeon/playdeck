import { randomUUID } from 'crypto';
import type {
  BackgroundTaskProgress,
  BackgroundTaskSnapshot,
  BackgroundTaskStatus,
  BackgroundTaskType
} from '@shared/background/types';

export interface BackgroundTaskExecutionHandle {
  cancel: () => Promise<void> | void;
}

export interface BackgroundTaskRunnerCallbacks<TResult> {
  onProgress: (progress: BackgroundTaskProgress) => void;
  onCompleted: (result: TResult) => void;
  onCancelled: () => void;
  onFailed: (errorMessage: string) => void;
}

export type BackgroundTaskExecutor<TPayload, TResult> = (
  taskId: string,
  payload: TPayload,
  callbacks: BackgroundTaskRunnerCallbacks<TResult>
) => BackgroundTaskExecutionHandle;

export class DuplicateBackgroundTaskError extends Error {
  readonly taskType: BackgroundTaskType;
  readonly activeTaskId: string;

  constructor(taskType: BackgroundTaskType, activeTaskId: string) {
    super(`A ${taskType} background task (${activeTaskId}) is already active.`);
    this.name = 'DuplicateBackgroundTaskError';
    this.taskType = taskType;
    this.activeTaskId = activeTaskId;
  }
}

const ACTIVE_STATUSES: ReadonlySet<BackgroundTaskStatus> = new Set([
  'QUEUED',
  'RUNNING',
  'CANCELLING'
]);

const TERMINAL_STATUSES: ReadonlySet<BackgroundTaskStatus> = new Set([
  'COMPLETED',
  'FAILED',
  'CANCELLED'
]);

interface InternalTaskEntry<TResult = unknown> {
  snapshot: BackgroundTaskSnapshot<TResult>;
  handle: BackgroundTaskExecutionHandle | null;
}

/**
 * Coordinates in-memory background task lifecycles, prevents overlapping tasks of the same type,
 * and safely cancels active tasks during application shutdown (ARCHITECTURE.md §6).
 */
export class BackgroundTaskCoordinator {
  private readonly tasks = new Map<string, InternalTaskEntry>();
  private readonly activeByType = new Map<BackgroundTaskType, string>();

  startTask<TPayload = unknown, TResult = unknown>(
    taskType: BackgroundTaskType,
    payload: TPayload,
    executor: BackgroundTaskExecutor<TPayload, TResult>
  ): BackgroundTaskSnapshot<TResult> {
    const existingActiveId = this.activeByType.get(taskType);
    if (existingActiveId) {
      throw new DuplicateBackgroundTaskError(taskType, existingActiveId);
    }

    const taskId = randomUUID();
    const now = new Date().toISOString();
    const snapshot: BackgroundTaskSnapshot<TResult> = {
      taskId,
      taskType,
      status: 'QUEUED',
      progress: null,
      result: null,
      errorMessage: null,
      createdAt: now,
      startedAt: null,
      finishedAt: null
    };

    const entry: InternalTaskEntry<TResult> = {
      snapshot,
      handle: null
    };

    this.tasks.set(taskId, entry as InternalTaskEntry);
    this.activeByType.set(taskType, taskId);

    entry.snapshot.status = 'RUNNING';
    entry.snapshot.startedAt = new Date().toISOString();

    try {
      entry.handle = executor(taskId, payload, {
        onProgress: (progress) => this.handleProgress(taskId, progress),
        onCompleted: (result) => this.finishTask(taskId, 'COMPLETED', result, null),
        onCancelled: () => this.finishTask(taskId, 'CANCELLED', null, null),
        onFailed: (errorMessage) => this.finishTask(taskId, 'FAILED', null, errorMessage)
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to start background task.';
      this.finishTask(taskId, 'FAILED', null, message);
    }

    return this.cloneSnapshot(entry.snapshot);
  }

  async cancelTask(taskId: string): Promise<BackgroundTaskSnapshot | null> {
    const entry = this.tasks.get(taskId);
    if (!entry) {
      return null;
    }

    if (TERMINAL_STATUSES.has(entry.snapshot.status)) {
      return this.cloneSnapshot(entry.snapshot);
    }

    if (entry.snapshot.status !== 'CANCELLING') {
      entry.snapshot.status = 'CANCELLING';
      if (entry.handle) {
        await entry.handle.cancel();
      } else {
        this.finishTask(taskId, 'CANCELLED', null, null);
      }
    }

    return this.cloneSnapshot(entry.snapshot);
  }

  async shutdownAll(): Promise<void> {
    const activeIds = Array.from(this.activeByType.values());
    await Promise.all(activeIds.map((taskId) => this.cancelTask(taskId)));
  }

  getTask(taskId: string): BackgroundTaskSnapshot | null {
    const entry = this.tasks.get(taskId);
    return entry ? this.cloneSnapshot(entry.snapshot) : null;
  }

  getActiveTaskByType(taskType: BackgroundTaskType): BackgroundTaskSnapshot | null {
    const taskId = this.activeByType.get(taskType);
    return taskId ? this.getTask(taskId) : null;
  }

  listActiveTasks(): BackgroundTaskSnapshot[] {
    return Array.from(this.tasks.values())
      .filter((entry) => ACTIVE_STATUSES.has(entry.snapshot.status))
      .map((entry) => this.cloneSnapshot(entry.snapshot));
  }

  private handleProgress(taskId: string, progress: BackgroundTaskProgress): void {
    const entry = this.tasks.get(taskId);
    if (!entry || TERMINAL_STATUSES.has(entry.snapshot.status)) {
      return;
    }
    entry.snapshot.progress = { ...progress };
  }

  private finishTask<TResult>(
    taskId: string,
    terminalStatus: 'COMPLETED' | 'FAILED' | 'CANCELLED',
    result: TResult | null,
    errorMessage: string | null
  ): void {
    const entry = this.tasks.get(taskId);
    if (!entry || TERMINAL_STATUSES.has(entry.snapshot.status)) {
      return;
    }

    entry.snapshot.status = terminalStatus;
    entry.snapshot.result = result;
    entry.snapshot.errorMessage = errorMessage;
    entry.snapshot.finishedAt = new Date().toISOString();

    if (this.activeByType.get(entry.snapshot.taskType) === taskId) {
      this.activeByType.delete(entry.snapshot.taskType);
    }
  }

  private cloneSnapshot<TResult>(
    snapshot: BackgroundTaskSnapshot<TResult>
  ): BackgroundTaskSnapshot<TResult> {
    return {
      ...snapshot,
      progress: snapshot.progress ? { ...snapshot.progress } : null
    };
  }
}
