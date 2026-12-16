import { describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import { createPlayDeckApi } from '@preload/api';

describe('createPlayDeckApi', () => {
  it('exposes only typed allowlist methods and does not expose raw ipcRenderer', async () => {
    const invoker = vi.fn().mockResolvedValue({ ok: true, data: {}, correlationId: 'cid-1' });
    const api = createPlayDeckApi(invoker);

    expect(Object.keys(api)).toEqual(['app', 'library', 'discovery']);
    expect(Object.keys(api.app)).toEqual(['getHealth', 'getVersion', 'getBootstrapStatus', 'quit']);
    expect(Object.keys(api.library)).toEqual([
      'listGames',
      'registerManualGame',
      'setFavorite',
      'listCollections',
      'createCollection',
      'deleteCollection',
      'addGameToCollection',
      'removeGameFromCollection',
      'resolveAmbiguity'
    ]);
    expect(Object.keys(api.discovery)).toEqual(['start', 'cancel', 'getStatus']);
    expect('ipcRenderer' in api).toBe(false);
    expect('invoke' in api).toBe(false);

    await api.app.getHealth();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.APP_GET_HEALTH);

    await api.library.listGames({ favoritesOnly: true });
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.LIBRARY_LIST_GAMES, { favoritesOnly: true });

    await api.discovery.start();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.DISCOVERY_START);
  });
});
