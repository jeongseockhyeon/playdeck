export type PlatformKey = 'steam' | 'epic' | 'manual';

export interface PlatformCapabilities {
  supportsAutoDiscovery: boolean;
  supportsClientLaunch: boolean;
  supportsPlaytimeReference: boolean;
}

export interface DiscoveredGameCandidate {
  platformKey: Exclude<PlatformKey, 'manual'>;
  platformGameId: string;
  title: string;
  installationPath: string;
  executablePath: string | null;
  launchOptions: string | null;
  workingDirectory: string | null;
  installationStatus: 'INSTALLED' | 'MISSING' | 'UNVERIFIED';
  launchStatus: 'AVAILABLE' | 'UNAVAILABLE' | 'UNKNOWN';
  metadata: Record<string, unknown>;
}

export interface PlatformDiscoveryWarning {
  code: string;
  message: string;
  sourcePath?: string;
}

export interface PlatformDiscoveryOutcome {
  platformKey: PlatformKey;
  status: 'SUCCEEDED' | 'SKIPPED' | 'FAILED';
  candidates: DiscoveredGameCandidate[];
  warnings: PlatformDiscoveryWarning[];
  errorMessage: string | null;
  preserveExistingOnFailure: true;
}

export interface DiscoveryBatchResult {
  outcomes: PlatformDiscoveryOutcome[];
  candidates: DiscoveredGameCandidate[];
  hasFailures: boolean;
  preserveExistingData: true;
}

export interface DiscoveryScanPathsConfig {
  steamRootPaths: string[];
  steamLibraryPaths: string[];
  epicManifestPaths: string[];
}

export interface DetectedDiscoveryPathDto {
  platformKey: Exclude<PlatformKey, 'manual'>;
  source: 'REGISTRY' | 'DEFAULT';
  path: string;
  exists: boolean;
}

export interface DiscoverySettingsStateDto {
  scanPaths: DiscoveryScanPathsConfig;
  detectedPaths: DetectedDiscoveryPathDto[];
  updatedAt: string | null;
}
