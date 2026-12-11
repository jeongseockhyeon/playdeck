import { ZodError } from 'zod';
import type { IpcErrorCode, SanitizedIpcError } from '@shared/ipc/errors';

/**
 * Controlled application error whose safeMessage may be surfaced to the Renderer.
 */
export class IpcApplicationError extends Error {
  readonly code: IpcErrorCode;
  readonly safeMessage: string;
  readonly retryable: boolean;

  constructor(code: IpcErrorCode, safeMessage: string, retryable = false) {
    super(safeMessage);
    this.name = 'IpcApplicationError';
    this.code = code;
    this.safeMessage = safeMessage;
    this.retryable = retryable;
  }
}

/**
 * Converts any thrown value into a sanitized error object without stack traces or internal paths.
 */
export function sanitizeIpcError(error: unknown, correlationId: string): SanitizedIpcError {
  if (error instanceof ZodError) {
    return {
      code: 'VALIDATION_ERROR',
      message: 'Invalid IPC request payload.',
      correlationId,
      retryable: false
    };
  }

  if (error instanceof IpcApplicationError) {
    return {
      code: error.code,
      message: error.safeMessage,
      correlationId,
      retryable: error.retryable
    };
  }

  return {
    code: 'INTERNAL_ERROR',
    message: 'An unexpected internal error occurred.',
    correlationId,
    retryable: false
  };
}
