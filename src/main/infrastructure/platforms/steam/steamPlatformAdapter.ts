import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, normalize } from 'path';
import {
  PlatformAdapterError,
  type PlatformAdapter,
  type PlatformDiscoveryResponse
} from '@main/infrastructure/platforms/platformAdapter';
import { parseVdf, type VdfObject } from '@main/infrastructure/platforms/steam/vdfParser';
import {
  createWindowsRegistryReader,
  type WindowsRegistryReader
} from '@main/infrastructure/platforms/windowsRegistryReader';
import type {
  DiscoveredGameCandidate,
  PlatformCapabilities,
  PlatformDiscoveryWarning
} from '@shared/platforms/types';

export interface SteamPlatformAdapterOptions {
  steamRootPath?: string;
  steamRootPaths?: readonly string[];
  steamLibraryPaths?: readonly string[];
  defaultSearchPaths?: readonly string[];
  registryReader?: WindowsRegistryReader;
}

const DEFAULT_WINDOWS_STEAM_PATHS = [
  'C:\\Program Files (x86)\\Steam',
  'C:\\Program Files\\Steam'
] as const;

function asVdfObject(value: string | VdfObject | undefined): VdfObject | null {
  return value && typeof value === 'object' ? value : null;
}

function asString(value: string | VdfObject | undefined): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : null;
}

function normalizePathKey(targetPath: string): string {
  const normalized = normalize(targetPath.trim()).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? normalized.toLowerCase() : normalized;
}

function addUniquePath(
  target: string[],
  seenKeys: Set<string>,
  candidatePath: string | null | undefined
): void {
  if (!candidatePath || !candidatePath.trim()) {
    return;
  }
  const normalized = normalize(candidatePath.trim());
  const key = normalizePathKey(normalized);
  if (!seenKeys.has(key)) {
    seenKeys.add(key);
    target.push(normalized);
  }
}

/**
 * Discovers locally installed Steam games across configured roots, library folders,
 * Windows Registry fallback keys, and default installation directories.
 */
export class SteamPlatformAdapter implements PlatformAdapter {
  readonly platformKey = 'steam' as const;
  readonly capabilities: PlatformCapabilities = {
    supportsAutoDiscovery: true,
    supportsClientLaunch: true,
    supportsPlaytimeReference: true
  };

  private readonly steamRootPath?: string;
  private readonly steamRootPaths: readonly string[];
  private readonly steamLibraryPaths: readonly string[];
  private readonly defaultSearchPaths: readonly string[];
  private readonly registryReader: WindowsRegistryReader;

  constructor(options: SteamPlatformAdapterOptions = {}) {
    this.steamRootPath = options.steamRootPath;
    this.steamRootPaths = options.steamRootPaths ?? [];
    this.steamLibraryPaths = options.steamLibraryPaths ?? [];
    this.defaultSearchPaths = options.defaultSearchPaths ?? DEFAULT_WINDOWS_STEAM_PATHS;
    this.registryReader = options.registryReader ?? createWindowsRegistryReader();
  }

  async discoverInstalledGames(): Promise<PlatformDiscoveryResponse> {
    const warnings: PlatformDiscoveryWarning[] = [];
    const roots = await this.resolveSteamRoots(warnings);
    const libraryPaths = this.resolveAllLibraryFolders(roots, warnings);

    if (libraryPaths.length === 0) {
      throw new PlatformAdapterError(
        this.platformKey,
        'PLATFORM_NOT_INSTALLED',
        'Steam installation directory was not found on this system.'
      );
    }

    const candidates: DiscoveredGameCandidate[] = [];
    const seenAppIds = new Set<string>();
    let readableLibraryCount = 0;

    for (const libraryPath of libraryPaths) {
      const steamAppsDir = join(libraryPath, 'steamapps');
      if (!existsSync(steamAppsDir)) {
        warnings.push({
          code: 'STEAM_LIBRARY_MISSING',
          message: `Steam library directory does not exist: ${steamAppsDir}`,
          sourcePath: steamAppsDir
        });
        continue;
      }

      let entries: string[];
      try {
        entries = readdirSync(steamAppsDir).filter(
          (name) => name.startsWith('appmanifest_') && name.endsWith('.acf')
        );
      } catch (error) {
        warnings.push({
          code: 'STEAM_LIBRARY_UNREADABLE',
          message:
            error instanceof Error ? error.message : 'Unable to read Steam library directory.',
          sourcePath: steamAppsDir
        });
        continue;
      }

      readableLibraryCount += 1;

      for (const fileName of entries) {
        const manifestPath = join(steamAppsDir, fileName);
        const candidate = this.parseAppManifest(manifestPath, steamAppsDir, warnings);
        if (candidate && !seenAppIds.has(candidate.platformGameId)) {
          seenAppIds.add(candidate.platformGameId);
          candidates.push(candidate);
        }
      }
    }

    if (readableLibraryCount === 0 && roots.length === 0) {
      throw new PlatformAdapterError(
        this.platformKey,
        'PLATFORM_NOT_INSTALLED',
        'No readable Steam library folders were found.'
      );
    }

    return { candidates, warnings };
  }

  private async resolveSteamRoots(warnings: PlatformDiscoveryWarning[]): Promise<string[]> {
    if (this.steamRootPath) {
      if (!existsSync(this.steamRootPath)) {
        throw new PlatformAdapterError(
          this.platformKey,
          'PLATFORM_NOT_INSTALLED',
          `Configured Steam path does not exist: ${this.steamRootPath}`
        );
      }
      return [normalize(this.steamRootPath)];
    }

    const candidateRoots: string[] = [];
    const seenKeys = new Set<string>();

    for (const configuredRoot of this.steamRootPaths) {
      addUniquePath(candidateRoots, seenKeys, configuredRoot);
    }

    const [hkcuPath, hklmPath] = await Promise.all([
      this.registryReader.readAllowlistedPath('STEAM_HKCU'),
      this.registryReader.readAllowlistedPath('STEAM_HKLM_WOW64')
    ]);
    addUniquePath(candidateRoots, seenKeys, hkcuPath);
    addUniquePath(candidateRoots, seenKeys, hklmPath);

    for (const defaultPath of this.defaultSearchPaths) {
      addUniquePath(candidateRoots, seenKeys, defaultPath);
    }

    const configuredKeys = new Set(this.steamRootPaths.map((item) => normalizePathKey(item)));
    const existingRoots: string[] = [];

    for (const root of candidateRoots) {
      if (existsSync(root)) {
        existingRoots.push(root);
      } else if (configuredKeys.has(normalizePathKey(root))) {
        warnings.push({
          code: 'STEAM_ROOT_MISSING',
          message: `Configured Steam root directory does not exist: ${root}`,
          sourcePath: root
        });
      }
    }

    return existingRoots;
  }

  private resolveAllLibraryFolders(
    roots: readonly string[],
    warnings: PlatformDiscoveryWarning[]
  ): string[] {
    const libraryPaths: string[] = [];
    const seenKeys = new Set<string>();

    for (const rootPath of roots) {
      addUniquePath(libraryPaths, seenKeys, rootPath);
      this.collectLibraryFoldersFromVdf(rootPath, libraryPaths, seenKeys, warnings);
    }

    for (const configuredLib of this.steamLibraryPaths) {
      addUniquePath(libraryPaths, seenKeys, configuredLib);
    }

    return libraryPaths;
  }

  private collectLibraryFoldersFromVdf(
    rootPath: string,
    libraryPaths: string[],
    seenKeys: Set<string>,
    warnings: PlatformDiscoveryWarning[]
  ): void {
    const libraryFoldersVdfPath = join(rootPath, 'steamapps', 'libraryfolders.vdf');

    if (!existsSync(libraryFoldersVdfPath)) {
      warnings.push({
        code: 'STEAM_LIBRARY_VDF_MISSING',
        message: 'libraryfolders.vdf not found; falling back to Steam root.',
        sourcePath: libraryFoldersVdfPath
      });
      return;
    }

    let parsed: VdfObject;
    try {
      parsed = parseVdf(readFileSync(libraryFoldersVdfPath, 'utf8'));
    } catch (error) {
      warnings.push({
        code: 'STEAM_LIBRARY_VDF_CORRUPT',
        message: error instanceof Error ? error.message : 'Failed to parse libraryfolders.vdf.',
        sourcePath: libraryFoldersVdfPath
      });
      return;
    }

    const rootNode = asVdfObject(parsed['libraryfolders']) ?? asVdfObject(parsed['LibraryFolders']);
    if (!rootNode) {
      return;
    }

    for (const value of Object.values(rootNode)) {
      const entry = asVdfObject(value);
      const pathValue = entry ? asString(entry['path']) : asString(value);
      addUniquePath(libraryPaths, seenKeys, pathValue);
    }
  }

  private parseAppManifest(
    manifestPath: string,
    steamAppsDir: string,
    warnings: PlatformDiscoveryWarning[]
  ): DiscoveredGameCandidate | null {
    let parsed: VdfObject;
    try {
      parsed = parseVdf(readFileSync(manifestPath, 'utf8'));
    } catch (error) {
      warnings.push({
        code: 'STEAM_MANIFEST_CORRUPT',
        message: error instanceof Error ? error.message : 'Failed to parse appmanifest.',
        sourcePath: manifestPath
      });
      return null;
    }

    const appState = asVdfObject(parsed['AppState']) ?? parsed;
    const appId = asString(appState['appid']);
    const title = asString(appState['name']);
    const installDir = asString(appState['installdir']);

    if (!appId || !title || !installDir) {
      warnings.push({
        code: 'STEAM_MANIFEST_INCOMPLETE',
        message: 'App manifest is missing required fields (appid, name, installdir).',
        sourcePath: manifestPath
      });
      return null;
    }

    const installationPath = join(steamAppsDir, 'common', installDir);
    const isInstalledOnDisk = existsSync(installationPath);

    return {
      platformKey: 'steam',
      platformGameId: appId,
      title,
      installationPath,
      executablePath: null,
      launchOptions: null,
      workingDirectory: installationPath,
      installationStatus: isInstalledOnDisk ? 'INSTALLED' : 'MISSING',
      launchStatus: isInstalledOnDisk ? 'AVAILABLE' : 'UNAVAILABLE',
      metadata: {
        manifestPath,
        stateFlags: asString(appState['StateFlags']),
        sizeOnDisk: asString(appState['SizeOnDisk']),
        lastUpdated: asString(appState['LastUpdated'])
      }
    };
  }
}
