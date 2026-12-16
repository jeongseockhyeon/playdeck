import { describe, expect, it } from 'vitest';
import { ManualPlatformAdapter } from '@main/infrastructure/platforms/manualPlatformAdapter';
import { PlatformAdapterError } from '@main/infrastructure/platforms/platformAdapter';

describe('ManualPlatformAdapter', () => {
  it('declares unsupported auto-discovery capability and throws PlatformAdapterError', async () => {
    const adapter = new ManualPlatformAdapter();

    expect(adapter.platformKey).toBe('manual');
    expect(adapter.capabilities.supportsAutoDiscovery).toBe(false);
    expect(adapter.capabilities.supportsClientLaunch).toBe(false);
    expect(adapter.capabilities.supportsPlaytimeReference).toBe(false);

    await expect(adapter.discoverInstalledGames()).rejects.toThrowError(PlatformAdapterError);
  });
});
