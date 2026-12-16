import {
  PlatformAdapterError,
  type PlatformAdapter,
  type PlatformDiscoveryResponse
} from '@main/infrastructure/platforms/platformAdapter';
import type { PlatformCapabilities } from '@shared/platforms/types';

/**
 * Adapter representing manually registered games.
 * Explicitly declares supportsAutoDiscovery = false per ADR-006.
 */
export class ManualPlatformAdapter implements PlatformAdapter {
  readonly platformKey = 'manual' as const;
  readonly capabilities: PlatformCapabilities = {
    supportsAutoDiscovery: false,
    supportsClientLaunch: false,
    supportsPlaytimeReference: false
  };

  async discoverInstalledGames(): Promise<PlatformDiscoveryResponse> {
    throw new PlatformAdapterError(
      this.platformKey,
      'UNSUPPORTED_OPERATION',
      'Manual games are registered by the user and do not support auto-discovery.'
    );
  }
}
