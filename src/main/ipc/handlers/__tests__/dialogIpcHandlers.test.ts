import type { IpcMainInvokeEvent } from 'electron';
import { describe, expect, it, vi } from 'vitest';
import { registerDialogIpcHandlers } from '@main/ipc/handlers/dialogIpcHandlers';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import type { IpcResult } from '@shared/ipc/errors';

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

describe('dialogIpcHandlers', () => {
  it('validates input and invokes file picker via allowlist IPC channel', async () => {
    const fake = createFakeRegistrar();

    const pickFile = vi
      .fn()
      .mockResolvedValueOnce({ canceled: false, filePath: 'C:\\Games\\Hades\\Hades.exe' })
      .mockResolvedValueOnce({ canceled: true, filePath: null });

    registerDialogIpcHandlers({ pickFile, registrar: fake.registrar });

    const picked = await fake.invoke<{ canceled: boolean; filePath: string | null }>(
      IPC_CHANNELS.DIALOG_PICK_FILE,
      { kind: 'executable' }
    );
    expect(picked.ok).toBe(true);
    if (picked.ok) {
      expect(picked.data).toEqual({
        canceled: false,
        filePath: 'C:\\Games\\Hades\\Hades.exe'
      });
    }

    const canceled = await fake.invoke<{ canceled: boolean; filePath: string | null }>(
      IPC_CHANNELS.DIALOG_PICK_FILE,
      { kind: 'directory' }
    );
    expect(canceled.ok).toBe(true);
    if (canceled.ok) {
      expect(canceled.data).toEqual({ canceled: true, filePath: null });
    }

    const invalid = await fake.invoke<unknown>(IPC_CHANNELS.DIALOG_PICK_FILE, {
      kind: 'invalid-kind'
    });
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe('VALIDATION_ERROR');
    }
  });
});
