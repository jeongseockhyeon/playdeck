export type BackgroundTaskStatus =
  'QUEUED' | 'RUNNING' | 'CANCELLING' | 'COMPLETED' | 'FAILED' | 'CANCELLED';

export type BackgroundTaskType = 'DISCOVERY';

export interface BackgroundTaskProgress {
  current: number;
  total: number | null;
  stage: string;
}

export interface BackgroundTaskSnapshot<TResult = unknown> {
  taskId: string;
  taskType: BackgroundTaskType;
  status: BackgroundTaskStatus;
  progress: BackgroundTaskProgress | null;
  result: TResult | null;
  errorMessage: string | null;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
}

export type WorkerInboundMessage<TPayload = unknown> =
  | {
      type: 'start';
      taskId: string;
      taskType: BackgroundTaskType;
      payload?: TPayload;
    }
  | {
      type: 'cancel';
      taskId: string;
    };

export type WorkerOutboundMessage<TResult = unknown> =
  | {
      type: 'progress';
      taskId: string;
      progress: BackgroundTaskProgress;
    }
  | {
      type: 'completed';
      taskId: string;
      result: TResult;
    }
  | {
      type: 'cancelled';
      taskId: string;
    }
  | {
      type: 'failed';
      taskId: string;
      errorMessage: string;
    };
