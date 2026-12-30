import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runPlatformDiscoveryWork } from '@main/workers/discoveryWorker';

describe('runPlatformDiscoveryWork', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('runs Steam and Epic discovery with failure isolation and progress reporting', async () => {
    const epicManifestsDir = mkdtempSync(join(tmpdir(), 'playdeck-worker-epic-'));
    const gameDir = mkdtempSync(join(tmpdir(), 'playdeck-worker-game-'));
    tempDirs.push(epicManifestsDir, gameDir);
    mkdirSync(gameDir, { recursive: true });

    writeFileSync(
      join(epicManifestsDir, 'rocket.item'),
      JSON.stringify({
        AppName: 'Sugar',
        DisplayName: 'Rocket League',
        InstallLocation: gameDir
      }),
      'utf8'
    );

    const reportProgress = vi.fn();
    const result = await runPlatformDiscoveryWork(
      {
        steamRootPath: 'Z:\\NonExistent\\Steam',
        epicManifestsDir
      },
      {
        isCancelled: () => false,
        reportProgress
      }
    );

    expect(reportProgress).toHaveBeenCalledTimes(2);
    expect(result.preserveExistingData).toBe(true);
    expect(result.hasFailures).toBe(true);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].title).toBe('Rocket League');
  });

  it('passes multi-drive steamLibraryPaths and epicManifestPaths arrays to adapters', async () => {
    const steamLib = mkdtempSync(join(tmpdir(), 'playdeck-worker-steamlib-'));
    const epicDir = mkdtempSync(join(tmpdir(), 'playdeck-worker-epicdir-'));
    const steamGameDir = join(steamLib, 'steamapps', 'common', 'Balatro');
    const epicGameDir = mkdtempSync(join(tmpdir(), 'playdeck-worker-epicgame-'));
    tempDirs.push(steamLib, epicDir, epicGameDir);

    mkdirSync(steamGameDir, { recursive: true });
    writeFileSync(
      join(steamLib, 'steamapps', 'appmanifest_2379780.acf'),
      `"AppState"\n{\n  "appid" "2379780"\n  "name" "Balatro"\n  "installdir" "Balatro"\n}\n`,
      'utf8'
    );
    writeFileSync(
      join(epicDir, 'hades.item'),
      JSON.stringify({
        AppName: 'Minos',
        DisplayName: 'Hades',
        InstallLocation: epicGameDir
      }),
      'utf8'
    );

    const result = await runPlatformDiscoveryWork(
      {
        steamLibraryPaths: [steamLib],
        epicManifestPaths: [epicDir]
      },
      {
        isCancelled: () => false,
        reportProgress: vi.fn()
      }
    );

    expect(result.candidates.map((c) => `${c.platformKey}:${c.title}`).sort()).toEqual([
      'epic:Hades',
      'steam:Balatro'
    ]);
  });
});
