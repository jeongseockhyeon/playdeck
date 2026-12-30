import { execFile } from 'child_process';
import { normalize } from 'path';

export type RegistryAllowlistId = 'STEAM_HKCU' | 'STEAM_HKLM_WOW64' | 'EPIC_HKLM_WOW64_APPDATA';

interface StaticRegistryTarget {
  readonly key: string;
  readonly valueName: string;
}

const REGISTRY_ALLOWLIST: Readonly<Record<RegistryAllowlistId, StaticRegistryTarget>> = {
  STEAM_HKCU: {
    key: 'HKCU\\Software\\Valve\\Steam',
    valueName: 'SteamPath'
  },
  STEAM_HKLM_WOW64: {
    key: 'HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam',
    valueName: 'InstallPath'
  },
  EPIC_HKLM_WOW64_APPDATA: {
    key: 'HKLM\\SOFTWARE\\WOW6432Node\\Epic Games\\EpicGamesLauncher',
    valueName: 'AppDataPath'
  }
};

export type ExecFileLike = (
  file: string,
  args: readonly string[],
  options: { shell: false; windowsHide: boolean; timeout: number }
) => Promise<{ stdout: string; stderr: string }>;

export interface WindowsRegistryReader {
  readAllowlistedPath: (id: RegistryAllowlistId) => Promise<string | null>;
}

export interface WindowsRegistryReaderOptions {
  platform?: NodeJS.Platform;
  execFileFn?: ExecFileLike;
}

function defaultExecFile(
  file: string,
  args: readonly string[],
  options: { shell: false; windowsHide: boolean; timeout: number }
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(file, args, options, (error, stdout, stderr) => {
      if (error) {
        reject(error);
        return;
      }
      resolve({ stdout: String(stdout), stderr: String(stderr) });
    });
  });
}

export function parseRegQueryValueOutput(stdout: string, valueName: string): string | null {
  const lines = stdout.split(/\r?\n/);
  const lowerValueName = valueName.toLowerCase();

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    const match = /^(\S+)\s+(REG_[A-Z_]+)\s+(.+)$/.exec(trimmed);
    if (!match) {
      continue;
    }

    const [, foundName, , rawValue] = match;
    if (foundName.toLowerCase() !== lowerValueName) {
      continue;
    }

    const cleaned = rawValue.trim();
    if (!cleaned) {
      return null;
    }
    return normalize(cleaned);
  }

  return null;
}

/**
 * Read-only Windows Registry helper restricted strictly to static allowlisted keys.
 * Never constructs registry paths from user input and always runs reg.exe with shell: false.
 */
export function createWindowsRegistryReader(
  options: WindowsRegistryReaderOptions = {}
): WindowsRegistryReader {
  const platform = options.platform ?? process.platform;
  const execFileFn = options.execFileFn ?? defaultExecFile;

  return {
    async readAllowlistedPath(id: RegistryAllowlistId): Promise<string | null> {
      if (platform !== 'win32') {
        return null;
      }

      const target = REGISTRY_ALLOWLIST[id];
      if (!target) {
        return null;
      }

      try {
        const { stdout } = await execFileFn(
          'reg.exe',
          ['query', target.key, '/v', target.valueName],
          {
            shell: false,
            windowsHide: true,
            timeout: 3000
          }
        );
        return parseRegQueryValueOutput(stdout, target.valueName);
      } catch {
        return null;
      }
    }
  };
}
