import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, normalize } from 'path';
import {
  PlatformAdapterError,
  type PlatformAdapter,
  type PlatformDiscoveryResponse
} from '@main/infrastructure/platforms/platformAdapter';
import {
  createWindowsRegistryReader,
  type WindowsRegistryReader
} from '@main/infrastructure/platforms/windowsRegistryReader';
import type {
  DiscoveredGameCandidate,
  PlatformCapabilities,
  PlatformDiscoveryWarning
} from '@shared/platforms/types';

export interface EpicPlatformAdapterOptions {
  manifestsDir?: string;
  epicManifestPaths?: readonly string[];
  defaultManifestsDir?: string;
  registryReader?: WindowsRegistryReader;
}

interface RawEpicItemManifest {
  AppName?: unknown;
  CatalogItemId?: unknown;
  DisplayName?: unknown;
  InstallLocation?: unknown;
  LaunchExecutable?: unknown;
  LaunchCommand?: unknown;
  bIsIncompleteInstall?: unknown;
}

export function getDefaultEpicManifestsDir(): string {
  const programData = process.env['ProgramData'] ?? 'C:\\ProgramData';
  return join(programData, 'Epic', 'EpicGamesLauncher', 'Data', 'Manifests');
}

function asNonEmptyString(value: unknown): string | null {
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
 * Discovers locally installed Epic Games titles from *.item JSON manifests across
 * configured manifest directories, Windows Registry AppDataPath fallback, and default location.
 */
export class EpicPlatformAdapter implements PlatformAdapter {
  readonly platformKey = 'epic' as const;
  readonly capabilities: PlatformCapabilities = {
    supportsAutoDiscovery: true,
    supportsClientLaunch: true,
    supportsPlaytimeReference: false
  };

  private readonly manifestsDir?: string;
  private readonly epicManifestPaths: readonly string[];
  private readonly defaultManifestsDir: string;
  private readonly registryReader: WindowsRegistryReader;

  constructor(options: EpicPlatformAdapterOptions = {}) {
    this.manifestsDir = options.manifestsDir;
    this.epicManifestPaths = options.epicManifestPaths ?? [];
    this.defaultManifestsDir = options.defaultManifestsDir ?? getDefaultEpicManifestsDir();
    this.registryReader = options.registryReader ?? createWindowsRegistryReader();
  }

  async discoverInstalledGames(): Promise<PlatformDiscoveryResponse> {
    if (this.manifestsDir) {
      return this.discoverSingleLegacyDirectory(this.manifestsDir);
    }

    const candidateDirs = await this.resolveCandidateManifestDirs();
    const configuredKeys = new Set(this.epicManifestPaths.map((dir) => normalizePathKey(dir)));

    const candidates: DiscoveredGameCandidate[] = [];
    const warnings: PlatformDiscoveryWarning[] = [];
    const seenIds = new Set<string>();
    let readableDirCount = 0;

    for (const dir of candidateDirs) {
      if (!existsSync(dir)) {
        if (configuredKeys.has(normalizePathKey(dir))) {
          warnings.push({
            code: 'EPIC_MANIFEST_DIR_MISSING',
            message: `Configured Epic Games manifests directory does not exist: ${dir}`,
            sourcePath: dir
          });
        }
        continue;
      }

      let entries: string[];
      try {
        entries = readdirSync(dir).filter((name) => name.endsWith('.item'));
      } catch (error) {
        warnings.push({
          code: 'EPIC_MANIFEST_DIR_UNREADABLE',
          message:
            error instanceof Error
              ? error.message
              : 'Unable to read Epic Games manifests directory.',
          sourcePath: dir
        });
        continue;
      }

      readableDirCount += 1;

      for (const fileName of entries) {
        const manifestPath = join(dir, fileName);
        const candidate = this.parseItemManifest(manifestPath, warnings);
        if (candidate && !seenIds.has(candidate.platformGameId)) {
          seenIds.add(candidate.platformGameId);
          candidates.push(candidate);
        }
      }
    }

    if (readableDirCount === 0) {
      throw new PlatformAdapterError(
        this.platformKey,
        'PLATFORM_NOT_INSTALLED',
        'Epic Games manifests directory was not found on this system.'
      );
    }

    return { candidates, warnings };
  }

  private discoverSingleLegacyDirectory(manifestsDir: string): PlatformDiscoveryResponse {
    if (!existsSync(manifestsDir)) {
      throw new PlatformAdapterError(
        this.platformKey,
        'PLATFORM_NOT_INSTALLED',
        `Epic Games manifests directory was not found: ${manifestsDir}`
      );
    }

    let entries: string[];
    try {
      entries = readdirSync(manifestsDir).filter((name) => name.endsWith('.item'));
    } catch (error) {
      throw new PlatformAdapterError(
        this.platformKey,
        'MANIFEST_READ_ERROR',
        error instanceof Error ? error.message : 'Unable to read Epic Games manifests directory.'
      );
    }

    const candidates: DiscoveredGameCandidate[] = [];
    const warnings: PlatformDiscoveryWarning[] = [];
    const seenIds = new Set<string>();

    for (const fileName of entries) {
      const manifestPath = join(manifestsDir, fileName);
      const candidate = this.parseItemManifest(manifestPath, warnings);
      if (candidate && !seenIds.has(candidate.platformGameId)) {
        seenIds.add(candidate.platformGameId);
        candidates.push(candidate);
      }
    }

    return { candidates, warnings };
  }

  private async resolveCandidateManifestDirs(): Promise<string[]> {
    const dirs: string[] = [];
    const seenKeys = new Set<string>();

    for (const configuredDir of this.epicManifestPaths) {
      addUniquePath(dirs, seenKeys, configuredDir);
    }

    const registryAppDataPath =
      await this.registryReader.readAllowlistedPath('EPIC_HKLM_WOW64_APPDATA');
    if (registryAppDataPath) {
      addUniquePath(dirs, seenKeys, join(registryAppDataPath, 'Manifests'));
    }

    addUniquePath(dirs, seenKeys, this.defaultManifestsDir);
    return dirs;
  }

  private parseItemManifest(
    manifestPath: string,
    warnings: PlatformDiscoveryWarning[]
  ): DiscoveredGameCandidate | null {
    let raw: RawEpicItemManifest;
    try {
      raw = JSON.parse(readFileSync(manifestPath, 'utf8')) as RawEpicItemManifest;
    } catch (error) {
      warnings.push({
        code: 'EPIC_MANIFEST_CORRUPT',
        message: error instanceof Error ? error.message : 'Failed to parse Epic .item manifest.',
        sourcePath: manifestPath
      });
      return null;
    }

    const appId = asNonEmptyString(raw.AppName) ?? asNonEmptyString(raw.CatalogItemId);
    const title = asNonEmptyString(raw.DisplayName);
    const installLocation = asNonEmptyString(raw.InstallLocation);

    if (!appId || !title || !installLocation) {
      warnings.push({
        code: 'EPIC_MANIFEST_INCOMPLETE',
        message:
          'Epic manifest is missing required fields (AppName, DisplayName, InstallLocation).',
        sourcePath: manifestPath
      });
      return null;
    }

    const launchExecutable = asNonEmptyString(raw.LaunchExecutable);
    const launchOptions = asNonEmptyString(raw.LaunchCommand);
    const executablePath = launchExecutable ? join(installLocation, launchExecutable) : null;
    const isInstalledOnDisk = existsSync(installLocation) && raw.bIsIncompleteInstall !== true;

    return {
      platformKey: 'epic',
      platformGameId: appId,
      title,
      installationPath: installLocation,
      executablePath,
      launchOptions,
      workingDirectory: installLocation,
      installationStatus: isInstalledOnDisk ? 'INSTALLED' : 'MISSING',
      launchStatus: isInstalledOnDisk ? 'AVAILABLE' : 'UNAVAILABLE',
      metadata: {
        manifestPath,
        catalogItemId: asNonEmptyString(raw.CatalogItemId),
        appName: asNonEmptyString(raw.AppName)
      }
    };
  }
}
