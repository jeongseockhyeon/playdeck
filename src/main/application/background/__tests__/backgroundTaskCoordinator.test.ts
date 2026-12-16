import { describe, expect, it, vi } from 'vitest';
import {
  BackgroundTaskCoordinator,
  DuplicateBackgroundTaskError,
  type BackgroundTaskRunnerCallbacks
} from '@main/application/background/backgroundTaskCoordinator';

describe('BackgroundTaskCoordinator', () => {
  it('tracks RUNNING -> progress -> COMPLETED lifecycle and clears active slot', () => {
    const coordinator = new BackgroundTaskCoordinator();
    let capturedCallbacks: BackgroundTaskRunnerCallbacks<{ count: number }> | null = null;

    const initial = coordinator.startTask<{ scope: string }, { count: number }>(
      'DISCOVERY',
      { scope: 'all' },
      (_taskId, _payload, callbacks) => {
        capturedCallbacks = callbacks;
        return { cancel: vi.fn() };
      }
    );

    expect(initial.status).toBe('RUNNING');
    expect(coordinator.getActiveTaskByType('DISCOVERY')?.taskId).toBe(initial.taskId);

    capturedCallbacks!.onProgress({ current: 1, total: 2, stage: 'steam' });
    expect(coordinator.getTask(initial.taskId)?.progress).toEqual({
      current: 1,
      total: 2,
      stage: 'steam'
    });

    capturedCallbacks!.onCompleted({ count: 12 });
    const completed = coordinator.getTask(initial.taskId);
    expect(completed?.status).toBe('COMPLETED');
    expect(completed?.result).toEqual({ count: 12 });
    expect(completed?.finishedAt).toBeTruthy();
    expect(coordinator.getActiveTaskByType('DISCOVERY')).toBeNull();
  });

  it('prevents overlapping tasks of the same type while active', () => {
    const coordinator = new BackgroundTaskCoordinator();

    const first = coordinator.startTask('DISCOVERY', undefined, () => ({ cancel: vi.fn() }));

    expect(() =>
      coordinator.startTask('DISCOVERY', undefined, () => ({ cancel: vi.fn() }))
    ).toThrowError(DuplicateBackgroundTaskError);

    expect(coordinator.getActiveTaskByType('DISCOVERY')?.taskId).toBe(first.taskId);
  });

  it('transitions through CANCELLING to CANCELLED and allows starting a new task afterward', async () => {
    const coordinator = new BackgroundTaskCoordinator();
    let capturedCallbacks: BackgroundTaskRunnerCallbacks<unknown> | null = null;
    const cancelSpy = vi.fn(() => {
      capturedCallbacks?.onCancelled();
    });

    const task = coordinator.startTask('DISCOVERY', undefined, (_taskId, _payload, callbacks) => {
      capturedCallbacks = callbacks;
      return { cancel: cancelSpy };
    });

    const result = await coordinator.cancelTask(task.taskId);
    expect(cancelSpy).toHaveBeenCalledTimes(1);
    expect(result?.status).toBe('CANCELLED');
    expect(coordinator.getActiveTaskByType('DISCOVERY')).toBeNull();

    const next = coordinator.startTask('DISCOVERY', undefined, () => ({ cancel: vi.fn() }));
    expect(next.status).toBe('RUNNING');
  });

  it('transitions to FAILED when executor throws synchronously or reports failure', () => {
    const coordinator = new BackgroundTaskCoordinator();

    const failedSync = coordinator.startTask('DISCOVERY', undefined, () => {
      throw new Error('Worker spawn failed');
    });
    expect(failedSync.status).toBe('FAILED');
    expect(failedSync.errorMessage).toBe('Worker spawn failed');
    expect(coordinator.getActiveTaskByType('DISCOVERY')).toBeNull();

    let capturedCallbacks: BackgroundTaskRunnerCallbacks<unknown> | null = null;
    const second = coordinator.startTask('DISCOVERY', undefined, (_taskId, _payload, callbacks) => {
      capturedCallbacks = callbacks;
      return { cancel: vi.fn() };
    });

    capturedCallbacks!.onFailed('Manifest read error');
    expect(coordinator.getTask(second.taskId)?.status).toBe('FAILED');
    expect(coordinator.getTask(second.taskId)?.errorMessage).toBe('Manifest read error');
  });

  it('cancels all active tasks on shutdownAll', async () => {
    const coordinator = new BackgroundTaskCoordinator();
    let capturedCallbacks: BackgroundTaskRunnerCallbacks<unknown> | null = null;

    const task = coordinator.startTask('DISCOVERY', undefined, (_taskId, _payload, callbacks) => {
      capturedCallbacks = callbacks;
      return {
        cancel: () => {
          capturedCallbacks?.onCancelled();
        }
      };
    });

    await coordinator.shutdownAll();
    expect(coordinator.getTask(task.taskId)?.status).toBe('CANCELLED');
    expect(coordinator.listActiveTasks()).toEqual([]);
  });
});
