import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, normalize } from 'path';
import {
  PlatformAdapterError,
  type PlatformAdapter,
  type PlatformDiscoveryResponse
} from '@main/infrastructure/platforms/platformAdapter';
import { parseVdf, type VdfObject } from '@main/infrastructure/platforms/steam/vdfParser';
import type {
  DiscoveredGameCandidate,
  PlatformCapabilities,
  PlatformDiscoveryWarning
} from '@shared/platforms/types';

export interface SteamPlatformAdapterOptions {
  steamRootPath?: string;
  defaultSearchPaths?: readonly string[];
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

/**
 * Discovers locally installed Steam games from libraryfolders.vdf and appmanifest_*.acf.
 */
export class SteamPlatformAdapter implements PlatformAdapter {
  readonly platformKey = 'steam' as const;
  readonly capabilities: PlatformCapabilities = {
    supportsAutoDiscovery: true,
    supportsClientLaunch: true,
    supportsPlaytimeReference: true
  };

  private readonly steamRootPath?: string;
  private readonly defaultSearchPaths: readonly string[];

  constructor(options: SteamPlatformAdapterOptions = {}) {
    this.steamRootPath = options.steamRootPath;
    this.defaultSearchPaths = options.defaultSearchPaths ?? DEFAULT_WINDOWS_STEAM_PATHS;
  }

  async discoverInstalledGames(): Promise<PlatformDiscoveryResponse> {
    const rootPath = this.resolveSteamRoot();
    const warnings: PlatformDiscoveryWarning[] = [];
    const libraryPaths = this.resolveLibraryFolders(rootPath, warnings);

    const candidates: DiscoveredGameCandidate[] = [];
    const seenAppIds = new Set<string>();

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

      for (const fileName of entries) {
        const manifestPath = join(steamAppsDir, fileName);
        const candidate = this.parseAppManifest(manifestPath, steamAppsDir, warnings);
        if (candidate && !seenAppIds.has(candidate.platformGameId)) {
          seenAppIds.add(candidate.platformGameId);
          candidates.push(candidate);
        }
      }
    }

    return { candidates, warnings };
  }

  private resolveSteamRoot(): string {
    if (this.steamRootPath) {
      if (!existsSync(this.steamRootPath)) {
        throw new PlatformAdapterError(
          this.platformKey,
          'PLATFORM_NOT_INSTALLED',
          `Configured Steam path does not exist: ${this.steamRootPath}`
        );
      }
      return this.steamRootPath;
    }

    for (const candidatePath of this.defaultSearchPaths) {
      if (existsSync(candidatePath)) {
        return candidatePath;
      }
    }

    throw new PlatformAdapterError(
      this.platformKey,
      'PLATFORM_NOT_INSTALLED',
      'Steam installation directory was not found on this system.'
    );
  }

  private resolveLibraryFolders(rootPath: string, warnings: PlatformDiscoveryWarning[]): string[] {
    const normalizedRoot = normalize(rootPath);
    const folderSet = new Set<string>([normalizedRoot]);
    const libraryFoldersVdfPath = join(normalizedRoot, 'steamapps', 'libraryfolders.vdf');

    if (!existsSync(libraryFoldersVdfPath)) {
      warnings.push({
        code: 'STEAM_LIBRARY_VDF_MISSING',
        message: 'libraryfolders.vdf not found; falling back to primary Steam root.',
        sourcePath: libraryFoldersVdfPath
      });
      return Array.from(folderSet);
    }

    let parsed: VdfObject;
    try {
      parsed = parseVdf(readFileSync(libraryFoldersVdfPath, 'utf8'));
    } catch (error) {
      throw new PlatformAdapterError(
        this.platformKey,
        'MANIFEST_PARSE_ERROR',
        error instanceof Error ? error.message : 'Failed to parse libraryfolders.vdf.'
      );
    }

    const rootNode = asVdfObject(parsed['libraryfolders']) ?? asVdfObject(parsed['LibraryFolders']);
    if (!rootNode) {
      return Array.from(folderSet);
    }

    for (const value of Object.values(rootNode)) {
      const entry = asVdfObject(value);
      const pathValue = entry ? asString(entry['path']) : asString(value);
      if (pathValue) {
        folderSet.add(normalize(pathValue));
      }
    }

    return Array.from(folderSet);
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
