import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EpicPlatformAdapter } from '@main/infrastructure/platforms/epic/epicPlatformAdapter';
import { PlatformAdapterError } from '@main/infrastructure/platforms/platformAdapter';
import type { WindowsRegistryReader } from '@main/infrastructure/platforms/windowsRegistryReader';

describe('EpicPlatformAdapter', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    for (const dir of tempDirs) {
      rmSync(dir, { recursive: true, force: true });
    }
    tempDirs.length = 0;
  });

  it('discovers installed Epic games from .item JSON and isolates corrupt/incomplete files', async () => {
    const manifestsDir = mkdtempSync(join(tmpdir(), 'playdeck-epic-manifests-'));
    const gameInstallDir = mkdtempSync(join(tmpdir(), 'playdeck-epic-game-'));
    tempDirs.push(manifestsDir, gameInstallDir);

    writeFileSync(
      join(manifestsDir, 'game1.item'),
      JSON.stringify({
        AppName: 'AlanWake2',
        CatalogItemId: 'cat-aw2',
        DisplayName: 'Alan Wake 2',
        InstallLocation: gameInstallDir,
        LaunchExecutable: 'AlanWake2.exe',
        LaunchCommand: '-dx12'
      }),
      'utf8'
    );

    writeFileSync(join(manifestsDir, 'corrupt.item'), '{ invalid json', 'utf8');
    writeFileSync(
      join(manifestsDir, 'incomplete.item'),
      JSON.stringify({ AppName: 'MissingTitle' }),
      'utf8'
    );

    const adapter = new EpicPlatformAdapter({ manifestsDir });
    const response = await adapter.discoverInstalledGames();

    expect(response.candidates).toHaveLength(1);
    expect(response.candidates[0]).toMatchObject({
      platformKey: 'epic',
      platformGameId: 'AlanWake2',
      title: 'Alan Wake 2',
      installationPath: gameInstallDir,
      executablePath: join(gameInstallDir, 'AlanWake2.exe'),
      launchOptions: '-dx12',
      installationStatus: 'INSTALLED',
      launchStatus: 'AVAILABLE'
    });
    expect(response.warnings).toHaveLength(2);
    expect(response.warnings.map((w) => w.code).sort()).toEqual([
      'EPIC_MANIFEST_CORRUPT',
      'EPIC_MANIFEST_INCOMPLETE'
    ]);
  });

  it('marks game as MISSING when install folder is absent or bIsIncompleteInstall is true', async () => {
    const manifestsDir = mkdtempSync(join(tmpdir(), 'playdeck-epic-missing-'));
    const existingDir = join(manifestsDir, 'installed-dir');
    mkdirSync(existingDir, { recursive: true });
    tempDirs.push(manifestsDir);

    writeFileSync(
      join(manifestsDir, 'incomplete-install.item'),
      JSON.stringify({
        AppName: 'PartialGame',
        DisplayName: 'Partial Game',
        InstallLocation: existingDir,
        bIsIncompleteInstall: true
      }),
      'utf8'
    );

    const adapter = new EpicPlatformAdapter({ manifestsDir });
    const response = await adapter.discoverInstalledGames();

    expect(response.candidates).toHaveLength(1);
    expect(response.candidates[0].installationStatus).toBe('MISSING');
    expect(response.candidates[0].launchStatus).toBe('UNAVAILABLE');
  });

  it('throws PLATFORM_NOT_INSTALLED when manifests directory does not exist', async () => {
    const adapter = new EpicPlatformAdapter({
      manifestsDir: 'Z:\\NonExistent\\Epic\\Manifests'
    });

    await expect(adapter.discoverInstalledGames()).rejects.toThrowError(PlatformAdapterError);
  });

  it('merges configured epicManifestPaths with registry AppDataPath fallback and isolates missing dirs', async () => {
    const customDir = mkdtempSync(join(tmpdir(), 'playdeck-epic-custom-'));
    const registryAppData = mkdtempSync(join(tmpdir(), 'playdeck-epic-reg-'));
    const registryManifests = join(registryAppData, 'Manifests');
    const gameDir1 = mkdtempSync(join(tmpdir(), 'playdeck-epic-g1-'));
    const gameDir2 = mkdtempSync(join(tmpdir(), 'playdeck-epic-g2-'));
    mkdirSync(registryManifests, { recursive: true });
    tempDirs.push(customDir, registryAppData, gameDir1, gameDir2);

    writeFileSync(
      join(customDir, 'custom.item'),
      JSON.stringify({
        AppName: 'CustomGame',
        DisplayName: 'Custom Game',
        InstallLocation: gameDir1
      }),
      'utf8'
    );
    writeFileSync(
      join(registryManifests, 'reg.item'),
      JSON.stringify({
        AppName: 'RegGame',
        DisplayName: 'Registry Game',
        InstallLocation: gameDir2
      }),
      'utf8'
    );

    const registryReader: WindowsRegistryReader = {
      readAllowlistedPath: vi.fn(async (id) =>
        id === 'EPIC_HKLM_WOW64_APPDATA' ? registryAppData : null
      )
    };

    const adapter = new EpicPlatformAdapter({
      epicManifestPaths: [customDir, 'Z:\\Missing\\Epic\\Manifests'],
      defaultManifestsDir: 'Z:\\Missing\\Default\\Epic\\Manifests',
      registryReader
    });

    const response = await adapter.discoverInstalledGames();
    expect(response.candidates.map((c) => c.platformGameId).sort()).toEqual([
      'CustomGame',
      'RegGame'
    ]);
    expect(response.warnings.map((w) => w.code)).toContain('EPIC_MANIFEST_DIR_MISSING');
  });
});
