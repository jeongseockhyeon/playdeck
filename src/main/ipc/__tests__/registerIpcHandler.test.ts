import type { IpcMainInvokeEvent } from 'electron';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { IPC_CHANNELS, type AllowedIpcChannel } from '@shared/ipc/channels';
import type { IpcResult } from '@shared/ipc/errors';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';
import { registerIpcHandler } from '@main/ipc/registerIpcHandler';

type RegisteredListener = (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown>;

function createFakeRegistrar() {
  const listeners = new Map<string, RegisteredListener>();
  return {
    registrar: (channel: string, listener: RegisteredListener) => {
      listeners.set(channel, listener);
    },
    invoke: async <T>(channel: string, payload?: unknown): Promise<IpcResult<T>> => {
      const listener = listeners.get(channel);
      if (!listener) {
        throw new Error(`No listener registered for ${channel}`);
      }
      return (await listener({} as IpcMainInvokeEvent, payload)) as IpcResult<T>;
    }
  };
}

describe('registerIpcHandler', () => {
  it('rejects registering a channel outside the allowlist', () => {
    const fake = createFakeRegistrar();

    expect(() =>
      registerIpcHandler({
        channel: 'db:rawSql' as AllowedIpcChannel,
        schema: z.undefined(),
        registrar: fake.registrar,
        handler: () => 'never'
      })
    ).toThrowError(IpcApplicationError);
  });

  it('validates payload with Zod and returns sanitized VALIDATION_ERROR on mismatch', async () => {
    const fake = createFakeRegistrar();

    registerIpcHandler({
      channel: IPC_CHANNELS.APP_GET_HEALTH,
      schema: z.object({ verbose: z.boolean() }),
      registrar: fake.registrar,
      handler: (input) => ({ verbose: input.verbose })
    });

    const invalidResult = await fake.invoke(IPC_CHANNELS.APP_GET_HEALTH, { verbose: 'yes' });
    expect(invalidResult.ok).toBe(false);
    if (!invalidResult.ok) {
      expect(invalidResult.error.code).toBe('VALIDATION_ERROR');
      expect(invalidResult.error.correlationId).toBeTruthy();
      expect(invalidResult.error.message).toBe('Invalid IPC request payload.');
    }
  });

  it('sanitizes unexpected errors without leaking stack traces or internal paths', async () => {
    const fake = createFakeRegistrar();

    registerIpcHandler({
      channel: IPC_CHANNELS.APP_GET_VERSION,
      schema: z.undefined().optional(),
      registrar: fake.registrar,
      handler: () => {
        throw new Error('SQLITE_CANTOPEN: C:\\Users\\secret\\playdeck.db');
      }
    });

    const result = await fake.invoke(IPC_CHANNELS.APP_GET_VERSION);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('INTERNAL_ERROR');
      expect(result.error.message).toBe('An unexpected internal error occurred.');
      expect(result.error.message).not.toContain('SQLITE_CANTOPEN');
      expect(result.error.message).not.toContain('C:\\Users');
      expect(result.error.correlationId).toBeTruthy();
    }
  });

  it('returns ok result with correlationId when payload and handler succeed', async () => {
    const fake = createFakeRegistrar();

    registerIpcHandler({
      channel: IPC_CHANNELS.APP_GET_HEALTH,
      schema: z.undefined().optional(),
      registrar: fake.registrar,
      handler: () => ({ status: 'ok' })
    });

    const result = await fake.invoke<{ status: string }>(IPC_CHANNELS.APP_GET_HEALTH);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data).toEqual({ status: 'ok' });
      expect(result.correlationId).toBeTruthy();
    }
  });
});
