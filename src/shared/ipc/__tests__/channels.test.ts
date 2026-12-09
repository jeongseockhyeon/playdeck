import { describe, expect, it } from 'vitest';
import { IPC_CHANNELS, isAllowedIpcChannel } from '@shared/ipc/channels';

describe('IPC allowlist channels', () => {
  it('accepts all registered allowlist channels', () => {
    for (const channel of Object.values(IPC_CHANNELS)) {
      expect(isAllowedIpcChannel(channel)).toBe(true);
    }
  });

  it('rejects arbitrary or SQL channels outside the allowlist', () => {
    expect(isAllowedIpcChannel('db:query')).toBe(false);
    expect(isAllowedIpcChannel('sql:execute')).toBe(false);
    expect(isAllowedIpcChannel('shell:exec')).toBe(false);
    expect(isAllowedIpcChannel('')).toBe(false);
  });
});
