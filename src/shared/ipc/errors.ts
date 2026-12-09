export type IpcErrorCode = 'VALIDATION_ERROR' | 'CHANNEL_NOT_ALLOWED' | 'INTERNAL_ERROR';

export interface SanitizedIpcError {
  code: IpcErrorCode;
  message: string;
  correlationId: string;
  retryable: boolean;
}

export type IpcResult<T> =
  | {
      ok: true;
      data: T;
      correlationId: string;
    }
  | {
      ok: false;
      error: SanitizedIpcError;
    };
