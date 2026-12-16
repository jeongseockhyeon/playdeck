import { dirname } from 'path';
import { GameRepository } from '@main/infrastructure/database/repositories/gameRepository';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { TransactionManager } from '@main/infrastructure/database/transactionManager';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';
import type { GameSummaryDto, ManualGameRegistrationInput } from '@shared/library/types';

/**
 * Registers user-provided games with a MANUAL installation source (FEATURES.md §3).
 */
export class ManualRegistrationService {
  private readonly gameRepo: GameRepository;
  private readonly txManager: TransactionManager;

  constructor(dbManager: SqliteDatabaseManager) {
    this.gameRepo = new GameRepository(dbManager);
    this.txManager = new TransactionManager(dbManager);
  }

  registerManualGame(input: ManualGameRegistrationInput): GameSummaryDto {
    const title = input.title.trim();
    const executablePath = input.executablePath.trim();

    if (!title) {
      throw new IpcApplicationError('VALIDATION_ERROR', 'Game title is required.');
    }
    if (!executablePath) {
      throw new IpcApplicationError('VALIDATION_ERROR', 'Executable path is required.');
    }

    const launchOptions = input.launchOptions?.trim() || null;
    const workingDirectory = input.workingDirectory?.trim() || dirname(executablePath);
    const artworkPath = input.artworkPath?.trim() || null;

    const gameId = this.txManager.runInTransaction(() => {
      const now = new Date().toISOString();
      const createdGameId = this.gameRepo.insertGame(undefined, false, now);
      const installationId = this.gameRepo.insertInstallation({
        gameId: createdGameId,
        platformId: null,
        sourceType: 'MANUAL',
        platformGameId: null,
        installationPath: dirname(executablePath),
        executablePath,
        launchOptions,
        workingDirectory,
        installationStatus: 'INSTALLED',
        launchStatus: 'AVAILABLE',
        now
      });

      this.gameRepo.setDefaultInstallation(createdGameId, installationId, now);
      this.gameRepo.upsertTitleOverride(createdGameId, title, now);

      if (artworkPath) {
        this.gameRepo.setCoverImage(createdGameId, artworkPath, now);
      }

      return createdGameId;
    });

    const created = this.gameRepo.getGameById(gameId);
    if (!created) {
      throw new IpcApplicationError('INTERNAL_ERROR', 'Failed to load registered game.');
    }
    return created;
  }
}
