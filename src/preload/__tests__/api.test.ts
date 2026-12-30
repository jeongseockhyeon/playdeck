import { describe, expect, it, vi } from 'vitest';
import { IPC_CHANNELS } from '@shared/ipc/channels';
import { createPlayDeckApi } from '@preload/api';

describe('createPlayDeckApi', () => {
  it('exposes only typed allowlist methods and does not expose raw ipcRenderer', async () => {
    const invoker = vi.fn().mockResolvedValue({ ok: true, data: {}, correlationId: 'cid-1' });
    const api = createPlayDeckApi(invoker);

    expect(Object.keys(api)).toEqual([
      'app',
      'library',
      'discovery',
      'launch',
      'dialog',
      'settings'
    ]);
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
    expect(Object.keys(api.launch)).toEqual([
      'startGame',
      'setDefaultInstallation',
      'getRunningGames'
    ]);
    expect(Object.keys(api.dialog)).toEqual(['pickFile']);
    expect(Object.keys(api.settings)).toEqual(['getDiscovery', 'updateDiscovery']);
    expect('ipcRenderer' in api).toBe(false);
    expect('invoke' in api).toBe(false);

    await api.app.getHealth();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.APP_GET_HEALTH);

    await api.library.listGames({ favoritesOnly: true });
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.LIBRARY_LIST_GAMES, { favoritesOnly: true });

    await api.discovery.start();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.DISCOVERY_START);

    await api.launch.startGame({ gameId: 'g-1' });
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.LAUNCH_START_GAME, { gameId: 'g-1' });

    await api.dialog.pickFile({ kind: 'executable' });
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.DIALOG_PICK_FILE, { kind: 'executable' });

    await api.settings.getDiscovery();
    expect(invoker).toHaveBeenCalledWith(IPC_CHANNELS.SETTINGS_GET_DISCOVERY);
  });
});
