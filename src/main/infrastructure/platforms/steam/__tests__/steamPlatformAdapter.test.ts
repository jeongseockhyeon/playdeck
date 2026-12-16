import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { PlatformAdapterError } from '@main/infrastructure/platforms/platformAdapter';
import { SteamPlatformAdapter } from '@main/infrastructure/platforms/steam/steamPlatformAdapter';

describe('SteamPlatformAdapter', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('discovers installed games across multiple library folders and isolates corrupt manifests', async () => {
    const root = mkdtempSync(join(tmpdir(), 'playdeck-steam-'));
    const secondaryLib = mkdtempSync(join(tmpdir(), 'playdeck-steam-lib2-'));
    tempDirs.push(root, secondaryLib);

    mkdirSync(join(root, 'steamapps', 'common', 'Portal 2'), { recursive: true });
    mkdirSync(join(secondaryLib, 'steamapps', 'common', 'Hades'), { recursive: true });

    const escapedRoot = root.replace(/\\/g, '\\\\');
    const escapedLib2 = secondaryLib.replace(/\\/g, '\\\\');

    writeFileSync(
      join(root, 'steamapps', 'libraryfolders.vdf'),
      `"libraryfolders"\n{\n  "0"\n  {\n    "path" "${escapedRoot}"\n  }\n  "1"\n  {\n    "path" "${escapedLib2}"\n  }\n}\n`,
      'utf8'
    );

    writeFileSync(
      join(root, 'steamapps', 'appmanifest_620.acf'),
      `"AppState"\n{\n  "appid" "620"\n  "name" "Portal 2"\n  "installdir" "Portal 2"\n  "StateFlags" "4"\n}\n`,
      'utf8'
    );

    writeFileSync(
      join(secondaryLib, 'steamapps', 'appmanifest_1145360.acf'),
      `"AppState"\n{\n  "appid" "1145360"\n  "name" "Hades"\n  "installdir" "Hades"\n  "StateFlags" "4"\n}\n`,
      'utf8'
    );

    writeFileSync(
      join(secondaryLib, 'steamapps', 'appmanifest_999.acf'),
      '"AppState" { "appid" "999" "broken',
      'utf8'
    );

    const adapter = new SteamPlatformAdapter({ steamRootPath: root });
    const response = await adapter.discoverInstalledGames();

    expect(response.candidates).toHaveLength(2);
    expect(response.candidates.map((c) => `${c.platformGameId}:${c.title}`).sort()).toEqual([
      '1145360:Hades',
      '620:Portal 2'
    ]);
    expect(response.candidates[0].installationStatus).toBe('INSTALLED');
    expect(response.warnings).toHaveLength(1);
    expect(response.warnings[0].code).toBe('STEAM_MANIFEST_CORRUPT');
  });

  it('marks game as MISSING when installdir does not exist on disk', async () => {
    const root = mkdtempSync(join(tmpdir(), 'playdeck-steam-missing-'));
    tempDirs.push(root);
    mkdirSync(join(root, 'steamapps'), { recursive: true });

    writeFileSync(
      join(root, 'steamapps', 'appmanifest_400.acf'),
      `"AppState"\n{\n  "appid" "400"\n  "name" "Portal"\n  "installdir" "Portal"\n}\n`,
      'utf8'
    );

    const adapter = new SteamPlatformAdapter({ steamRootPath: root });
    const response = await adapter.discoverInstalledGames();

    expect(response.candidates).toHaveLength(1);
    expect(response.candidates[0].installationStatus).toBe('MISSING');
    expect(response.candidates[0].launchStatus).toBe('UNAVAILABLE');
  });

  it('throws PLATFORM_NOT_INSTALLED when Steam root does not exist', async () => {
    const adapter = new SteamPlatformAdapter({
      steamRootPath: 'Z:\\NonExistent\\Steam\\Path'
    });

    await expect(adapter.discoverInstalledGames()).rejects.toThrowError(PlatformAdapterError);
  });
});
