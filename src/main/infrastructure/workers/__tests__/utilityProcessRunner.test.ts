import { EventEmitter } from 'events';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackgroundTaskCoordinator } from '@main/application/background/backgroundTaskCoordinator';
import {
  createUtilityProcessExecutor,
  type ForkedUtilityProcess
} from '@main/infrastructure/workers/utilityProcessRunner';
import { attachDiscoveryWorker, type WorkerPort } from '@main/workers/discoveryWorker';
import type { WorkerInboundMessage, WorkerOutboundMessage } from '@shared/background/types';

class FakeUtilityProcess extends EventEmitter implements ForkedUtilityProcess {
  readonly sentMessages: WorkerInboundMessage[] = [];
  killed = false;

  postMessage(message: WorkerInboundMessage): void {
    this.sentMessages.push(message);
  }

  kill(): boolean {
    this.killed = true;
    this.emit('exit', 1);
    return true;
  }
}

describe('UtilityProcessRunner & discoveryWorker', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('forwards start/progress/completed messages between coordinator and worker', () => {
    const fakeProcess = new FakeUtilityProcess();
    const coordinator = new BackgroundTaskCoordinator();

    const executor = createUtilityProcessExecutor<undefined, { discoveredItems: string[] }>({
      taskType: 'DISCOVERY',
      workerPath: 'fake-worker.js',
      forkFn: () => fakeProcess
    });

    const started = coordinator.startTask('DISCOVERY', undefined, executor);
    expect(fakeProcess.sentMessages[0]).toEqual({
      type: 'start',
      taskId: started.taskId,
      taskType: 'DISCOVERY',
      payload: undefined
    });

    fakeProcess.emit('message', {
      type: 'progress',
      taskId: started.taskId,
      progress: { current: 1, total: 3, stage: 'steam' }
    } satisfies WorkerOutboundMessage);

    expect(coordinator.getTask(started.taskId)?.progress).toEqual({
      current: 1,
      total: 3,
      stage: 'steam'
    });

    fakeProcess.emit('message', {
      type: 'completed',
      taskId: started.taskId,
      result: { discoveredItems: ['game-1'] }
    } satisfies WorkerOutboundMessage);

    const completed = coordinator.getTask(started.taskId);
    expect(completed?.status).toBe('COMPLETED');
    expect(completed?.result).toEqual({ discoveredItems: ['game-1'] });
  });

  it('sends cancel message and falls back to kill() after grace period', async () => {
    vi.useFakeTimers();
    const fakeProcess = new FakeUtilityProcess();
    const coordinator = new BackgroundTaskCoordinator();

    const executor = createUtilityProcessExecutor({
      taskType: 'DISCOVERY',
      workerPath: 'fake-worker.js',
      cancelGraceMs: 500,
      forkFn: () => fakeProcess
    });

    const task = coordinator.startTask('DISCOVERY', undefined, executor);
    await coordinator.cancelTask(task.taskId);

    expect(fakeProcess.sentMessages[1]).toEqual({
      type: 'cancel',
      taskId: task.taskId
    });
    expect(fakeProcess.killed).toBe(false);

    vi.advanceTimersByTime(500);
    expect(fakeProcess.killed).toBe(true);
    expect(coordinator.getTask(task.taskId)?.status).toBe('CANCELLED');
  });

  it('marks task as FAILED when utility process exits unexpectedly with non-zero code', () => {
    const fakeProcess = new FakeUtilityProcess();
    const coordinator = new BackgroundTaskCoordinator();

    const executor = createUtilityProcessExecutor({
      taskType: 'DISCOVERY',
      workerPath: 'fake-worker.js',
      forkFn: () => fakeProcess
    });

    const task = coordinator.startTask('DISCOVERY', undefined, executor);
    fakeProcess.emit('exit', 137);

    const failed = coordinator.getTask(task.taskId);
    expect(failed?.status).toBe('FAILED');
    expect(failed?.errorMessage).toContain('137');
  });

  it('attaches discoveryWorker port and reports progress and completion', async () => {
    const emitter = new EventEmitter();
    const posted: WorkerOutboundMessage[] = [];
    const port: WorkerPort = {
      on: (event, listener) => {
        emitter.on(event, listener);
      },
      postMessage: (message) => {
        posted.push(message);
      }
    };

    attachDiscoveryWorker(port, async (_payload, ctx) => {
      ctx.reportProgress({ current: 1, total: 1, stage: 'epic' });
      return { count: 1 };
    });

    emitter.emit('message', {
      data: { type: 'start', taskId: 'task-1', taskType: 'DISCOVERY' }
    });

    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(posted).toEqual([
      {
        type: 'progress',
        taskId: 'task-1',
        progress: { current: 1, total: 1, stage: 'epic' }
      },
      {
        type: 'completed',
        taskId: 'task-1',
        result: { count: 1 }
      }
    ]);
  });
});
