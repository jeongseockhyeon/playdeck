import { describe, expect, it, vi } from 'vitest';
import { DiscoveryOrchestrator } from '@main/application/discovery/discoveryOrchestrator';
import { ManualPlatformAdapter } from '@main/infrastructure/platforms/manualPlatformAdapter';
import {
  PlatformAdapterError,
  type PlatformAdapter
} from '@main/infrastructure/platforms/platformAdapter';
import type { DiscoveredGameCandidate } from '@shared/platforms/types';

function createCandidate(
  platformKey: 'steam' | 'epic',
  platformGameId: string,
  title: string
): DiscoveredGameCandidate {
  return {
    platformKey,
    platformGameId,
    title,
    installationPath: `C:\\Games\\${title}`,
    executablePath: null,
    launchOptions: null,
    workingDirectory: null,
    installationStatus: 'INSTALLED',
    launchStatus: 'AVAILABLE',
    metadata: {}
  };
}

describe('DiscoveryOrchestrator', () => {
  it('skips non-discoverable adapters and isolates failures without losing valid results', async () => {
    const steamAdapter: PlatformAdapter = {
      platformKey: 'steam',
      capabilities: {
        supportsAutoDiscovery: true,
        supportsClientLaunch: true,
        supportsPlaytimeReference: true
      },
      discoverInstalledGames: vi.fn().mockResolvedValue({
        candidates: [createCandidate('steam', '620', 'Portal 2')],
        warnings: []
      })
    };

    const failingEpicAdapter: PlatformAdapter = {
      platformKey: 'epic',
      capabilities: {
        supportsAutoDiscovery: true,
        supportsClientLaunch: true,
        supportsPlaytimeReference: false
      },
      discoverInstalledGames: vi
        .fn()
        .mockRejectedValue(
          new PlatformAdapterError('epic', 'MANIFEST_READ_ERROR', 'Permission denied')
        )
    };

    const orchestrator = new DiscoveryOrchestrator([
      new ManualPlatformAdapter(),
      steamAdapter,
      failingEpicAdapter
    ]);

    const result = await orchestrator.runDiscovery();

    expect(result.preserveExistingData).toBe(true);
    expect(result.hasFailures).toBe(true);
    expect(result.candidates).toHaveLength(1);
    expect(result.candidates[0].title).toBe('Portal 2');
    expect(result.outcomes).toHaveLength(2);
    expect(result.outcomes[0].status).toBe('SUCCEEDED');
    expect(result.outcomes[1].status).toBe('FAILED');
    expect(result.outcomes[1].preserveExistingOnFailure).toBe(true);
    expect(result.outcomes[1].errorMessage).toContain('MANIFEST_READ_ERROR');
  });

  it('stops processing remaining adapters when cancelled', async () => {
    const firstAdapter: PlatformAdapter = {
      platformKey: 'steam',
      capabilities: {
        supportsAutoDiscovery: true,
        supportsClientLaunch: true,
        supportsPlaytimeReference: true
      },
      discoverInstalledGames: vi.fn().mockResolvedValue({ candidates: [], warnings: [] })
    };
    const secondAdapter: PlatformAdapter = {
      platformKey: 'epic',
      capabilities: {
        supportsAutoDiscovery: true,
        supportsClientLaunch: true,
        supportsPlaytimeReference: false
      },
      discoverInstalledGames: vi.fn()
    };

    let calls = 0;
    const orchestrator = new DiscoveryOrchestrator([firstAdapter, secondAdapter]);
    const result = await orchestrator.runDiscovery({
      isCancelled: () => {
        calls += 1;
        return calls > 1;
      }
    });

    expect(result.outcomes).toHaveLength(1);
    expect(secondAdapter.discoverInstalledGames).not.toHaveBeenCalled();
  });
});
