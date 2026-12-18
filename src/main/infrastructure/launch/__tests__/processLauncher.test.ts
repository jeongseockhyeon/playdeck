import { EventEmitter } from 'events';
import { describe, expect, it, vi } from 'vitest';
import {
  buildPlatformLaunchUri,
  ElectronProcessLauncher,
  parseLaunchArguments
} from '@main/infrastructure/launch/processLauncher';
import type { GameInstallationDto } from '@shared/library/types';

function createManualInstallation(
  overrides: Partial<GameInstallationDto> = {}
): GameInstallationDto {
  return {
    id: 'inst-1',
    gameId: 'game-1',
    platformId: null,
    platformKey: 'manual',
    sourceType: 'MANUAL',
    platformGameId: null,
    installationPath: 'C:\\Games\\Celeste',
    executablePath: 'C:\\Games\\Celeste\\Celeste.exe',
    launchOptions: '--windowed --log "my log.txt"',
    workingDirectory: 'C:\\Games\\Celeste',
    installationStatus: 'INSTALLED',
    launchStatus: 'AVAILABLE',
    lastVerifiedAt: null,
    ...overrides
  };
}

describe('ElectronProcessLauncher', () => {
  it('parses quoted and unquoted launch arguments', () => {
    expect(parseLaunchArguments('--windowed -lang "en US"')).toEqual([
      '--windowed',
      '-lang',
      'en US'
    ]);
    expect(parseLaunchArguments(null)).toEqual([]);
  });

  it('builds Steam and Epic launch URIs', () => {
    expect(
      buildPlatformLaunchUri(
        createManualInstallation({
          sourceType: 'PLATFORM',
          platformKey: 'steam',
          platformGameId: '620'
        })
      )
    ).toBe('steam://rungameid/620');

    expect(
      buildPlatformLaunchUri(
        createManualInstallation({
          sourceType: 'PLATFORM',
          platformKey: 'epic',
          platformGameId: 'AlanWake2'
        })
      )
    ).toBe('com.epicgames.launcher://apps/AlanWake2?action=launch&silent=true');
  });

  it('spawns manual executable with arguments and cwd, and notifies onExit', async () => {
    const fakeChild = new EventEmitter() as EventEmitter & {
      pid: number;
      unref: () => void;
    };
    fakeChild.pid = 4321;
    fakeChild.unref = vi.fn();

    const spawnMock = vi.fn().mockImplementation(() => {
      queueMicrotask(() => fakeChild.emit('spawn'));
      return fakeChild;
    });

    const launcher = new ElectronProcessLauncher({
      fileExists: () => true,
      spawnProcess: spawnMock as never
    });

    const onExit = vi.fn();
    const handle = await launcher.launch(createManualInstallation(), { onExit });

    expect(handle).toEqual({
      pid: 4321,
      targetPath: 'C:\\Games\\Celeste\\Celeste.exe'
    });
    expect(spawnMock).toHaveBeenCalledWith(
      'C:\\Games\\Celeste\\Celeste.exe',
      ['--windowed', '--log', 'my log.txt'],
      expect.objectContaining({ cwd: 'C:\\Games\\Celeste', detached: true })
    );

    fakeChild.emit('exit', 0);
    expect(onExit).toHaveBeenCalledWith(0);
  });

  it('launches platform installations via shell.openExternal', async () => {
    const openExternalMock = vi.fn().mockResolvedValue(undefined);
    const launcher = new ElectronProcessLauncher({
      openExternal: openExternalMock
    });

    const handle = await launcher.launch(
      createManualInstallation({
        sourceType: 'PLATFORM',
        platformKey: 'steam',
        platformGameId: '620',
        executablePath: null
      })
    );

    expect(openExternalMock).toHaveBeenCalledWith('steam://rungameid/620');
    expect(handle.targetPath).toBe('steam://rungameid/620');
  });
});
