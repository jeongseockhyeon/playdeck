import type {
  DiscoveredGameCandidate,
  PlatformCapabilities,
  PlatformDiscoveryWarning,
  PlatformKey
} from '@shared/platforms/types';

export type PlatformAdapterErrorCode =
  | 'PLATFORM_NOT_INSTALLED'
  | 'MANIFEST_READ_ERROR'
  | 'MANIFEST_PARSE_ERROR'
  | 'UNSUPPORTED_OPERATION';

/**
 * Isolated adapter error that never deletes or mutates existing library data.
 */
export class PlatformAdapterError extends Error {
  readonly platformKey: PlatformKey;
  readonly code: PlatformAdapterErrorCode;

  constructor(platformKey: PlatformKey, code: PlatformAdapterErrorCode, message: string) {
    super(message);
    this.name = 'PlatformAdapterError';
    this.platformKey = platformKey;
    this.code = code;
  }
}

export interface PlatformDiscoveryResponse {
  candidates: DiscoveredGameCandidate[];
  warnings: PlatformDiscoveryWarning[];
}

export interface PlatformAdapter {
  readonly platformKey: PlatformKey;
  readonly capabilities: PlatformCapabilities;
  discoverInstalledGames(): Promise<PlatformDiscoveryResponse>;
}
