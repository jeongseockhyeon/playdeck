import { spawn } from 'child_process';
import { existsSync } from 'fs';
import { dirname } from 'path';
import { shell } from 'electron';
import type { GameInstallationDto } from '@shared/library/types';

export interface ProcessLaunchHandle {
  pid: number | null;
  targetPath: string;
}

export interface ProcessLauncherCallbacks {
  onExit?: (code: number | null) => void;
}

export interface ProcessLauncher {
  isInstallationAvailable(installation: GameInstallationDto): boolean;
  launch(
    installation: GameInstallationDto,
    callbacks?: ProcessLauncherCallbacks
  ): Promise<ProcessLaunchHandle>;
}

/**
 * Splits a command-line argument string while respecting quoted segments.
 */
export function parseLaunchArguments(rawArgs: string | null): string[] {
  if (!rawArgs || !rawArgs.trim()) {
    return [];
  }

  const args: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < rawArgs.length; i += 1) {
    const char = rawArgs[i];

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if ((char === ' ' || char === '\t') && !inQuotes) {
      if (current.length > 0) {
        args.push(current);
        current = '';
      }
      continue;
    }

    current += char;
  }

  if (current.length > 0) {
    args.push(current);
  }

  return args;
}

export function buildPlatformLaunchUri(installation: GameInstallationDto): string | null {
  if (!installation.platformGameId) {
    return null;
  }

  if (installation.platformKey === 'steam') {
    return `steam://rungameid/${installation.platformGameId}`;
  }

  if (installation.platformKey === 'epic') {
    return `com.epicgames.launcher://apps/${encodeURIComponent(installation.platformGameId)}?action=launch&silent=true`;
  }

  return null;
}

export interface ElectronProcessLauncherDeps {
  fileExists?: (path: string) => boolean;
  spawnProcess?: typeof spawn;
  openExternal?: (url: string) => Promise<void>;
}

/**
 * Launches MANUAL games via child_process.spawn and Steam/Epic games via platform URIs,
 * respecting each platform's own client/DRM launch flow.
 */
export class ElectronProcessLauncher implements ProcessLauncher {
  private readonly fileExists: (path: string) => boolean;
  private readonly spawnProcess: typeof spawn;
  private readonly openExternal: (url: string) => Promise<void>;

  constructor(deps: ElectronProcessLauncherDeps = {}) {
    this.fileExists = deps.fileExists ?? existsSync;
    this.spawnProcess = deps.spawnProcess ?? spawn;
    this.openExternal = deps.openExternal ?? ((url) => shell.openExternal(url));
  }

  isInstallationAvailable(installation: GameInstallationDto): boolean {
    if (
      installation.installationStatus === 'MISSING' ||
      installation.launchStatus === 'UNAVAILABLE'
    ) {
      return false;
    }

    if (installation.sourceType === 'MANUAL') {
      return Boolean(installation.executablePath && this.fileExists(installation.executablePath));
    }

    return buildPlatformLaunchUri(installation) !== null;
  }

  async launch(
    installation: GameInstallationDto,
    callbacks: ProcessLauncherCallbacks = {}
  ): Promise<ProcessLaunchHandle> {
    if (installation.sourceType === 'MANUAL') {
      const exePath = installation.executablePath;
      if (!exePath) {
        throw new Error('Executable path is not configured for this manual game.');
      }

      if (!this.fileExists(exePath)) {
        throw new Error(`Executable file was not found at path: ${exePath}`);
      }

      const args = parseLaunchArguments(installation.launchOptions);
      const cwd = installation.workingDirectory ?? dirname(exePath);

      const child = this.spawnProcess(exePath, args, {
        cwd,
        detached: true,
        stdio: 'ignore'
      });

      await new Promise<void>((resolve, reject) => {
        child.once('error', reject);
        child.once('spawn', () => resolve());
      });

      child.once('exit', (code) => {
        callbacks.onExit?.(code);
      });
      child.unref();

      return {
        pid: child.pid ?? null,
        targetPath: exePath
      };
    }

    const uri = buildPlatformLaunchUri(installation);
    if (!uri) {
      throw new Error(`Platform launch URI cannot be constructed for ${installation.platformKey}.`);
    }

    await this.openExternal(uri);

    return {
      pid: null,
      targetPath: uri
    };
  }
}
