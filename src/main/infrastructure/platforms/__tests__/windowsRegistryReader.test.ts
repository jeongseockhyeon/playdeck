import { normalize } from 'path';
import { describe, expect, it, vi } from 'vitest';
import {
  createWindowsRegistryReader,
  parseRegQueryValueOutput,
  type RegistryAllowlistId
} from '@main/infrastructure/platforms/windowsRegistryReader';

describe('windowsRegistryReader', () => {
  it('parses REG_SZ and REG_EXPAND_SZ registry output lines', () => {
    const stdout = [
      '',
      'HKEY_CURRENT_USER\\Software\\Valve\\Steam',
      '    SteamPath    REG_SZ    D:/Games/Steam',
      ''
    ].join('\r\n');

    expect(parseRegQueryValueOutput(stdout, 'SteamPath')).toBe(normalize('D:/Games/Steam'));
    expect(parseRegQueryValueOutput(stdout, 'MissingValue')).toBeNull();
  });

  it('invokes reg.exe with shell: false and static allowlist keys on win32', async () => {
    const execFileFn = vi.fn().mockResolvedValue({
      stdout:
        'HKEY_LOCAL_MACHINE\\SOFTWARE\\WOW6432Node\\Epic Games\\EpicGamesLauncher\r\n' +
        '    AppDataPath    REG_SZ    E:\\EpicData\r\n',
      stderr: ''
    });

    const reader = createWindowsRegistryReader({
      platform: 'win32',
      execFileFn
    });

    const result = await reader.readAllowlistedPath('EPIC_HKLM_WOW64_APPDATA');

    expect(result).toBe(normalize('E:\\EpicData'));
    expect(execFileFn).toHaveBeenCalledWith(
      'reg.exe',
      ['query', 'HKLM\\SOFTWARE\\WOW6432Node\\Epic Games\\EpicGamesLauncher', '/v', 'AppDataPath'],
      { shell: false, windowsHide: true, timeout: 3000 }
    );
  });

  it('returns null without executing reg.exe on non-win32 platforms or unknown keys', async () => {
    const execFileFn = vi.fn();
    const linuxReader = createWindowsRegistryReader({ platform: 'linux', execFileFn });

    expect(await linuxReader.readAllowlistedPath('STEAM_HKCU')).toBeNull();
    expect(execFileFn).not.toHaveBeenCalled();

    const winReader = createWindowsRegistryReader({
      platform: 'win32',
      execFileFn: vi.fn().mockRejectedValue(new Error('not found'))
    });
    expect(await winReader.readAllowlistedPath('STEAM_HKCU')).toBeNull();
    expect(
      await winReader.readAllowlistedPath('UNSAFE_KEY' as unknown as RegistryAllowlistId)
    ).toBeNull();
  });
});
