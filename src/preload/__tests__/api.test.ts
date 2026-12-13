import { describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import { createPlayDeckApi } from '@preload/api';

describe('createPlayDeckApi', () => {
  it('exposes only typed allowlist methods and does not expose raw ipcRenderer', async () => {
    const invoker = vi.fn().mockResolvedValue({ ok: true, data: {}, correlationId: 'cid-1' });
    const api = createPlayDeckApi(invoker);

    expect(Object.keys(api)).toEqual(['app']);
    expect(Object.keys(api.app)).toEqual(['getHealth', 'getVersion', 'getBootstrapStatus', 'quit']);
    expect('ipcRenderer' in api).toBe(false);
    expect('invoke' in api).toBe(false);

    await api.app.getHealth();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.APP_GET_HEALTH);

    await api.app.getVersion();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.APP_GET_VERSION);

    await api.app.getBootstrapStatus();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.APP_GET_BOOTSTRAP_STATUS);

    await api.app.quit();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.APP_QUIT);
  });
});
