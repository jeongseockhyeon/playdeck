import type { PlatformKey } from '@shared/platforms/types';

export interface LaunchGameInput {
  gameId: string;
  installationId?: string;
}

export interface RunningGameStateDto {
  gameId: string;
  installationId: string;
  title: string;
  platformKey: PlatformKey;
  pid: number | null;
  startedAt: string;
}

export interface AlternativeInstallationSuggestionDto {
  installationId: string;
  platformKey: PlatformKey;
  installationPath: string;
  executablePath: string | null;
}

export interface LaunchFailureDetailDto {
  gameId: string;
  installationId: string | null;
  title: string;
  targetPath: string | null;
  occurredAt: string;
  reason: string;
  diagnosticDetails: string;
}

export type LaunchGameResultDto =
  | {
      status: 'LAUNCHED';
      runningGame: RunningGameStateDto;
    }
  | {
      status: 'ALTERNATIVE_REQUIRED';
      gameId: string;
      unavailableInstallationId: string;
      reason: string;
      alternatives: AlternativeInstallationSuggestionDto[];
    }
  | {
      status: 'FAILED';
      failure: LaunchFailureDetailDto;
    };
