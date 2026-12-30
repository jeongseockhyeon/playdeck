import { existsSync } from 'fs';
import { join, normalize } from 'path';
import { AppSettingsRepository } from '@main/infrastructure/database/repositories/appSettingsRepository';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { getDefaultEpicManifestsDir } from '@main/infrastructure/platforms/epic/epicPlatformAdapter';
import {
  createWindowsRegistryReader,
  type WindowsRegistryReader
} from '@main/infrastructure/platforms/windowsRegistryReader';
import type { DiscoveryWorkerPayload } from '@main/workers/discoveryWorker';
import type {
  DetectedDiscoveryPathDto,
  DiscoveryScanPathsConfig,
  DiscoverySettingsStateDto
} from '@shared/platforms/types';

export const DISCOVERY_SCAN_PATHS_KEY = 'discovery.scanPaths';
export const GAME_DISCOVERY_CATEGORY = 'Game Discovery';

const DEFAULT_STEAM_SEARCH_PATHS = [
  'C:\\Program Files (x86)\\Steam',
  'C:\\Program Files\\Steam'
] as const;

export interface DiscoverySettingsServiceOptions {
  registryReader?: WindowsRegistryReader;
  pathExists?: (targetPath: string) => boolean;
  defaultSteamPaths?: readonly string[];
  defaultEpicManifestsDir?: string;
}

function normalizePathList(paths: readonly string[]): string[] {
  const result: string[] = [];
  const seen = new Set<string>();

  for (const raw of paths) {
    const trimmed = raw.trim();
    if (!trimmed) {
      continue;
    }
    const normalized = normalize(trimmed);
    const key = process.platform === 'win32' ? normalized.toLowerCase() : normalized;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(normalized);
    }
  }

  return result;
}

function sanitizeStoredConfig(rawJson: string): DiscoveryScanPathsConfig {
  try {
    const parsed = JSON.parse(rawJson) as Partial<DiscoveryScanPathsConfig>;
    return {
      steamRootPaths: Array.isArray(parsed.steamRootPaths)
        ? normalizePathList(parsed.steamRootPaths.filter((v): v is string => typeof v === 'string'))
        : [],
      steamLibraryPaths: Array.isArray(parsed.steamLibraryPaths)
        ? normalizePathList(
            parsed.steamLibraryPaths.filter((v): v is string => typeof v === 'string')
          )
        : [],
      epicManifestPaths: Array.isArray(parsed.epicManifestPaths)
        ? normalizePathList(
            parsed.epicManifestPaths.filter((v): v is string => typeof v === 'string')
          )
        : []
    };
  } catch {
    return {
      steamRootPaths: [],
      steamLibraryPaths: [],
      epicManifestPaths: []
    };
  }
}

/**
 * Manages persisted Game Discovery scan paths in app_settings and reports static auto-detection status.
 */
export class DiscoverySettingsService {
  private readonly settingsRepo: AppSettingsRepository;
  private readonly registryReader: WindowsRegistryReader;
  private readonly pathExists: (targetPath: string) => boolean;
  private readonly defaultSteamPaths: readonly string[];
  private readonly defaultEpicManifestsDir: string;

  constructor(dbManager: SqliteDatabaseManager, options: DiscoverySettingsServiceOptions = {}) {
    this.settingsRepo = new AppSettingsRepository(dbManager);
    this.registryReader = options.registryReader ?? createWindowsRegistryReader();
    this.pathExists = options.pathExists ?? existsSync;
    this.defaultSteamPaths = options.defaultSteamPaths ?? DEFAULT_STEAM_SEARCH_PATHS;
    this.defaultEpicManifestsDir = options.defaultEpicManifestsDir ?? getDefaultEpicManifestsDir();
  }

  getScanPaths(): { scanPaths: DiscoveryScanPathsConfig; updatedAt: string | null } {
    const record = this.settingsRepo.getByKey(DISCOVERY_SCAN_PATHS_KEY);
    if (!record) {
      return {
        scanPaths: {
          steamRootPaths: [],
          steamLibraryPaths: [],
          epicManifestPaths: []
        },
        updatedAt: null
      };
    }

    return {
      scanPaths: sanitizeStoredConfig(record.valueJson),
      updatedAt: record.updatedAt
    };
  }

  async getDiscoverySettings(): Promise<DiscoverySettingsStateDto> {
    const { scanPaths, updatedAt } = this.getScanPaths();
    const detectedPaths = await this.probeDetectedPaths();
    return { scanPaths, detectedPaths, updatedAt };
  }

  async updateDiscoverySettings(
    input: DiscoveryScanPathsConfig
  ): Promise<DiscoverySettingsStateDto> {
    const normalized: DiscoveryScanPathsConfig = {
      steamRootPaths: normalizePathList(input.steamRootPaths),
      steamLibraryPaths: normalizePathList(input.steamLibraryPaths),
      epicManifestPaths: normalizePathList(input.epicManifestPaths)
    };
    const now = new Date().toISOString();

    this.settingsRepo.upsert(
      DISCOVERY_SCAN_PATHS_KEY,
      JSON.stringify(normalized),
      GAME_DISCOVERY_CATEGORY,
      now
    );

    const detectedPaths = await this.probeDetectedPaths();
    return {
      scanPaths: normalized,
      detectedPaths,
      updatedAt: now
    };
  }

  toWorkerPayload(): DiscoveryWorkerPayload {
    const { scanPaths } = this.getScanPaths();
    return {
      steamRootPaths: scanPaths.steamRootPaths,
      steamLibraryPaths: scanPaths.steamLibraryPaths,
      epicManifestPaths: scanPaths.epicManifestPaths
    };
  }

  private async probeDetectedPaths(): Promise<DetectedDiscoveryPathDto[]> {
    const [steamHkcu, steamHklm, epicAppData] = await Promise.all([
      this.registryReader.readAllowlistedPath('STEAM_HKCU'),
      this.registryReader.readAllowlistedPath('STEAM_HKLM_WOW64'),
      this.registryReader.readAllowlistedPath('EPIC_HKLM_WOW64_APPDATA')
    ]);

    const detected: DetectedDiscoveryPathDto[] = [];
    const seenKeys = new Set<string>();

    const pushCandidate = (
      platformKey: 'steam' | 'epic',
      source: 'REGISTRY' | 'DEFAULT',
      candidatePath: string | null | undefined
    ) => {
      if (!candidatePath) {
        return;
      }
      const normalized = normalize(candidatePath);
      const dedupeKey = `${platformKey}:${
        process.platform === 'win32' ? normalized.toLowerCase() : normalized
      }`;
      if (seenKeys.has(dedupeKey)) {
        return;
      }
      seenKeys.add(dedupeKey);
      detected.push({
        platformKey,
        source,
        path: normalized,
        exists: this.pathExists(normalized)
      });
    };

    pushCandidate('steam', 'REGISTRY', steamHkcu);
    pushCandidate('steam', 'REGISTRY', steamHklm);
    for (const defaultSteam of this.defaultSteamPaths) {
      pushCandidate('steam', 'DEFAULT', defaultSteam);
    }

    if (epicAppData) {
      pushCandidate('epic', 'REGISTRY', join(epicAppData, 'Manifests'));
    }
    pushCandidate('epic', 'DEFAULT', this.defaultEpicManifestsDir);

    return detected;
  }
}
