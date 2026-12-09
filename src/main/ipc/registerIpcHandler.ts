import { randomUUID } from 'crypto';
import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { ZodType } from 'zod';
import { isAllowedIpcChannel, type AllowedIpcChannel } from '@shared/ipc/channels';
import type { IpcResult } from '@shared/ipc/errors';
import { IpcApplicationError, sanitizeIpcError } from '@main/ipc/errorSanitizer';

export interface IpcHandlerContext {
  correlationId: string;
}

export type IpcRegistrar = (
  channel: string,
  listener: (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown>
) => void;

export interface RegisterIpcHandlerOptions<TInput, TOutput> {
  channel: AllowedIpcChannel;
  schema: ZodType<TInput>;
  handler: (input: TInput, context: IpcHandlerContext) => Promise<TOutput> | TOutput;
  registrar?: IpcRegistrar;
}

/**
 * Registers a validated, allowlisted IPC handler that always returns a sanitized IpcResult.
 */
export function registerIpcHandler<TInput, TOutput>({
  channel,
  schema,
  handler,
  registrar = ipcMain.handle.bind(ipcMain)
}: RegisterIpcHandlerOptions<TInput, TOutput>): void {
  if (!isAllowedIpcChannel(channel)) {
    throw new IpcApplicationError(
      'CHANNEL_NOT_ALLOWED',
      `IPC channel "${String(channel)}" is not in the allowlist.`
    );
  }

  registrar(channel, async (_event, rawPayload): Promise<IpcResult<TOutput>> => {
    const correlationId = randomUUID();

    try {
      const parsed = schema.parse(rawPayload);
      const data = await handler(parsed, { correlationId });
      return {
        ok: true,
        data,
        correlationId
      };
    } catch (error) {
      return {
        ok: false,
        error: sanitizeIpcError(error, correlationId)
      };
    }
  });
}
