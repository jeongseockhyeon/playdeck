import {
  PlatformAdapterError,
  type PlatformAdapter
} from '@main/infrastructure/platforms/platformAdapter';
import type {
  DiscoveredGameCandidate,
  DiscoveryBatchResult,
  PlatformDiscoveryOutcome
} from '@shared/platforms/types';

export interface DiscoveryOrchestratorCallbacks {
  onPlatformStarted?: (platformKey: string, index: number, total: number) => void;
  isCancelled?: () => boolean;
}

/**
 * Executes discovery across enabled PlatformAdapters with strict failure isolation.
 * A failing or incomplete adapter never invalidates other platforms or existing library records.
 */
export class DiscoveryOrchestrator {
  constructor(private readonly adapters: readonly PlatformAdapter[]) {}

  async runDiscovery(
    callbacks: DiscoveryOrchestratorCallbacks = {}
  ): Promise<DiscoveryBatchResult> {
    const discoverable = this.adapters.filter(
      (adapter) => adapter.capabilities.supportsAutoDiscovery
    );
    const outcomes: PlatformDiscoveryOutcome[] = [];
    const candidates: DiscoveredGameCandidate[] = [];
    let hasFailures = false;

    for (let index = 0; index < discoverable.length; index += 1) {
      if (callbacks.isCancelled?.()) {
        break;
      }

      const adapter = discoverable[index];
      callbacks.onPlatformStarted?.(adapter.platformKey, index, discoverable.length);

      try {
        const response = await adapter.discoverInstalledGames();
        candidates.push(...response.candidates);
        outcomes.push({
          platformKey: adapter.platformKey,
          status: 'SUCCEEDED',
          candidates: response.candidates,
          warnings: response.warnings,
          errorMessage: null,
          preserveExistingOnFailure: true
        });
      } catch (error) {
        hasFailures = true;
        const message =
          error instanceof PlatformAdapterError
            ? `${error.code}: ${error.message}`
            : error instanceof Error
              ? error.message
              : 'Unknown platform discovery failure.';

        outcomes.push({
          platformKey: adapter.platformKey,
          status: 'FAILED',
          candidates: [],
          warnings: [],
          errorMessage: message,
          preserveExistingOnFailure: true
        });
      }
    }

    return {
      outcomes,
      candidates,
      hasFailures,
      preserveExistingData: true
    };
  }
}
