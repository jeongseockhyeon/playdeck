import { GameRepository } from '@main/infrastructure/database/repositories/gameRepository';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { TransactionManager } from '@main/infrastructure/database/transactionManager';
import {
  ElectronProcessLauncher,
  type ProcessLauncher
} from '@main/infrastructure/launch/processLauncher';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';
import type {
  AlternativeInstallationSuggestionDto,
  LaunchGameInput,
  LaunchGameResultDto,
  RunningGameStateDto
} from '@shared/launch/types';
import type { GameInstallationDto, GameSummaryDto } from '@shared/library/types';

export interface GameLaunchServiceOptions {
  dbManager: SqliteDatabaseManager;
  processLauncher?: ProcessLauncher;
}

/**
 * Orchestrates game launching, default installation switching, alternative suggestions,
 * and concurrent running game state tracking (FEATURES.md §5).
 */
export class GameLaunchService {
  private readonly gameRepo: GameRepository;
  private readonly txManager: TransactionManager;
  private readonly processLauncher: ProcessLauncher;
  private readonly runningGames = new Map<string, RunningGameStateDto>();

  constructor({ dbManager, processLauncher }: GameLaunchServiceOptions) {
    this.gameRepo = new GameRepository(dbManager);
    this.txManager = new TransactionManager(dbManager);
    this.processLauncher = processLauncher ?? new ElectronProcessLauncher();
  }

  async launchGame(input: LaunchGameInput): Promise<LaunchGameResultDto> {
    const occurredAt = new Date().toISOString();
    const game = this.gameRepo.getGameById(input.gameId);

    if (!game) {
      return {
        status: 'FAILED',
        failure: {
          gameId: input.gameId,
          installationId: input.installationId ?? null,
          title: 'Unknown Game',
          targetPath: null,
          occurredAt,
          reason: '게임을 찾을 수 없습니다.',
          diagnosticDetails: `Game ID "${input.gameId}" does not exist in library.`
        }
      };
    }

    const targetInstallation = this.resolveTargetInstallation(game, input.installationId);
    if (!targetInstallation) {
      return {
        status: 'FAILED',
        failure: {
          gameId: game.id,
          installationId: input.installationId ?? null,
          title: game.title,
          targetPath: null,
          occurredAt,
          reason: '실행 가능한 설치본이 등록되어 있지 않습니다.',
          diagnosticDetails: input.installationId
            ? `Installation "${input.installationId}" was not found for game "${game.id}".`
            : `No installations exist for game "${game.id}".`
        }
      };
    }

    if (!this.processLauncher.isInstallationAvailable(targetInstallation)) {
      const alternatives: AlternativeInstallationSuggestionDto[] = game.installations
        .filter(
          (inst) =>
            inst.id !== targetInstallation.id && this.processLauncher.isInstallationAvailable(inst)
        )
        .map((inst) => ({
          installationId: inst.id,
          platformKey: inst.platformKey,
          installationPath: inst.installationPath,
          executablePath: inst.executablePath
        }));

      if (!input.installationId && alternatives.length > 0) {
        return {
          status: 'ALTERNATIVE_REQUIRED',
          gameId: game.id,
          unavailableInstallationId: targetInstallation.id,
          reason: '기본 설치본을 사용할 수 없습니다. 실행할 대체 설치본을 선택해 주세요.',
          alternatives
        };
      }

      return {
        status: 'FAILED',
        failure: {
          gameId: game.id,
          installationId: targetInstallation.id,
          title: game.title,
          targetPath: targetInstallation.executablePath ?? targetInstallation.installationPath,
          occurredAt,
          reason: '선택한 설치본의 실행 파일 또는 경로를 찾을 수 없습니다.',
          diagnosticDetails: `Installation "${targetInstallation.id}" (${targetInstallation.platformKey}) is unavailable (status=${targetInstallation.installationStatus}, launchStatus=${targetInstallation.launchStatus}).`
        }
      };
    }

    try {
      const handle = await this.processLauncher.launch(targetInstallation, {
        onExit: () => {
          const current = this.runningGames.get(game.id);
          if (current?.installationId === targetInstallation.id) {
            this.runningGames.delete(game.id);
          }
        }
      });

      const runningGame: RunningGameStateDto = {
        gameId: game.id,
        installationId: targetInstallation.id,
        title: game.title,
        platformKey: targetInstallation.platformKey,
        pid: handle.pid,
        startedAt: occurredAt
      };

      this.runningGames.set(game.id, runningGame);

      return {
        status: 'LAUNCHED',
        runningGame
      };
    } catch (error) {
      const diagnosticDetails = error instanceof Error ? error.message : 'Unknown launch error.';
      return {
        status: 'FAILED',
        failure: {
          gameId: game.id,
          installationId: targetInstallation.id,
          title: game.title,
          targetPath: targetInstallation.executablePath ?? targetInstallation.installationPath,
          occurredAt,
          reason: '게임 프로세스 실행에 실패했습니다.',
          diagnosticDetails
        }
      };
    }
  }

  setDefaultInstallation(gameId: string, installationId: string): GameSummaryDto {
    this.txManager.runInTransaction(() => {
      const game = this.gameRepo.getGameById(gameId);
      if (!game) {
        throw new IpcApplicationError('VALIDATION_ERROR', 'Game was not found.');
      }

      const belongsToGame = game.installations.some((inst) => inst.id === installationId);
      if (!belongsToGame) {
        throw new IpcApplicationError(
          'VALIDATION_ERROR',
          'Installation does not belong to the specified game.'
        );
      }

      this.gameRepo.setDefaultInstallation(gameId, installationId);
    });

    const updated = this.gameRepo.getGameById(gameId);
    if (!updated) {
      throw new IpcApplicationError('INTERNAL_ERROR', 'Failed to load updated game.');
    }
    return updated;
  }

  listRunningGames(): RunningGameStateDto[] {
    return Array.from(this.runningGames.values());
  }

  private resolveTargetInstallation(
    game: GameSummaryDto,
    explicitInstallationId?: string
  ): GameInstallationDto | null {
    if (explicitInstallationId) {
      return game.installations.find((inst) => inst.id === explicitInstallationId) ?? null;
    }

    if (game.defaultInstallationId) {
      const foundDefault = game.installations.find(
        (inst) => inst.id === game.defaultInstallationId
      );
      if (foundDefault) {
        return foundDefault;
      }
    }

    return game.installations[0] ?? null;
  }
}
