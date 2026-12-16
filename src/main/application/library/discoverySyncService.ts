import { GameRepository } from '@main/infrastructure/database/repositories/gameRepository';
import { PlatformRepository } from '@main/infrastructure/database/repositories/platformRepository';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { TransactionManager } from '@main/infrastructure/database/transactionManager';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';
import type {
  DiscoveryAmbiguityCandidate,
  DiscoverySyncReport,
  GameSummaryDto,
  ResolveDiscoveryAmbiguityInput
} from '@shared/library/types';
import type { DiscoveredGameCandidate, DiscoveryBatchResult } from '@shared/platforms/types';

function normalizeTitle(title: string): string {
  return title.trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Synchronizes platform discovery results into SQLite without auto-merging by title alone,
 * preserving manual registrations, and only marking missing installations on succeeded scans.
 */
export class DiscoverySyncService {
  private readonly gameRepo: GameRepository;
  private readonly platformRepo: PlatformRepository;
  private readonly txManager: TransactionManager;

  constructor(dbManager: SqliteDatabaseManager) {
    this.gameRepo = new GameRepository(dbManager);
    this.platformRepo = new PlatformRepository(dbManager);
    this.txManager = new TransactionManager(dbManager);
  }

  applyDiscoveryResult(batch: DiscoveryBatchResult): DiscoverySyncReport {
    return this.txManager.runInTransaction(() => {
      const now = new Date().toISOString();
      this.platformRepo.ensureDefaultPlatforms(now);

      let addedCount = 0;
      let updatedCount = 0;
      let markedMissingCount = 0;
      const ambiguousCandidates: DiscoveryAmbiguityCandidate[] = [];

      const existingGames = this.gameRepo.listGames();

      for (const candidate of batch.candidates) {
        const platform = this.platformRepo.getByKey(candidate.platformKey);
        if (!platform) {
          continue;
        }

        const mappedGameId = this.gameRepo.findGameIdByPlatformMapping(
          platform.id,
          candidate.platformGameId
        );

        if (mappedGameId) {
          this.updateMappedCandidate(mappedGameId, platform.id, candidate, now);
          updatedCount += 1;
          continue;
        }

        const normalizedCandidateTitle = normalizeTitle(candidate.title);
        const matchingGames = existingGames.filter(
          (game) => normalizeTitle(game.title) === normalizedCandidateTitle
        );

        if (matchingGames.length > 0) {
          const hasManualMatch = matchingGames.some((game) =>
            game.installations.some((inst) => inst.sourceType === 'MANUAL')
          );

          ambiguousCandidates.push({
            candidate,
            matchingGames: matchingGames.map((game) => ({
              gameId: game.id,
              title: game.title,
              hasManualInstallation: game.installations.some((inst) => inst.sourceType === 'MANUAL')
            })),
            reason: hasManualMatch ? 'SIMILAR_MANUAL_GAME' : 'TITLE_MATCH_EXISTING_GAME'
          });
          continue;
        }

        this.createNewDiscoveredGame(platform.id, candidate, now);
        addedCount += 1;
      }

      for (const outcome of batch.outcomes) {
        if (outcome.status !== 'SUCCEEDED' || outcome.platformKey === 'manual') {
          continue;
        }

        const platform = this.platformRepo.getByKey(outcome.platformKey);
        if (!platform) {
          continue;
        }

        const seenIds = new Set(outcome.candidates.map((c) => c.platformGameId));
        const existingInstallations = this.gameRepo.listPlatformInstallations(platform.id);

        for (const installation of existingInstallations) {
          if (
            installation.platformGameId &&
            !seenIds.has(installation.platformGameId) &&
            installation.installationStatus !== 'MISSING'
          ) {
            this.gameRepo.updateInstallationStatus(
              installation.id,
              'MISSING',
              'UNAVAILABLE',
              undefined,
              undefined,
              undefined,
              now
            );
            markedMissingCount += 1;
          }
        }
      }

      return {
        addedCount,
        updatedCount,
        markedMissingCount,
        preservedManualCount: this.gameRepo.countManualInstallations(),
        ambiguousCandidates
      };
    });
  }

  resolveAmbiguity(input: ResolveDiscoveryAmbiguityInput): GameSummaryDto {
    const gameId = this.txManager.runInTransaction(() => {
      const now = new Date().toISOString();
      this.platformRepo.ensureDefaultPlatforms(now);

      const platform = this.platformRepo.getByKey(input.candidate.platformKey);
      if (!platform) {
        throw new IpcApplicationError(
          'VALIDATION_ERROR',
          `Unsupported platform: ${input.candidate.platformKey}`
        );
      }

      if (input.resolution === 'LINK_TO_EXISTING') {
        if (!input.targetGameId) {
          throw new IpcApplicationError(
            'VALIDATION_ERROR',
            'targetGameId is required when linking to an existing game.'
          );
        }

        const existingGame = this.gameRepo.getGameById(input.targetGameId);
        if (!existingGame) {
          throw new IpcApplicationError('VALIDATION_ERROR', 'Target game was not found.');
        }

        this.gameRepo.insertInstallation({
          gameId: existingGame.id,
          platformId: platform.id,
          sourceType: 'PLATFORM',
          platformGameId: input.candidate.platformGameId,
          installationPath: input.candidate.installationPath,
          executablePath: input.candidate.executablePath,
          launchOptions: input.candidate.launchOptions,
          workingDirectory: input.candidate.workingDirectory,
          installationStatus: input.candidate.installationStatus,
          launchStatus: input.candidate.launchStatus,
          now
        });

        this.gameRepo.upsertPlatformMapping(
          platform.id,
          input.candidate.platformGameId,
          existingGame.id,
          now
        );
        this.gameRepo.upsertPlatformMetadata(
          existingGame.id,
          input.candidate.platformKey,
          input.candidate.platformGameId,
          { title: input.candidate.title, ...input.candidate.metadata },
          now
        );

        return existingGame.id;
      }

      return this.createNewDiscoveredGame(platform.id, input.candidate, now);
    });

    const resolved = this.gameRepo.getGameById(gameId);
    if (!resolved) {
      throw new IpcApplicationError('INTERNAL_ERROR', 'Failed to load resolved game.');
    }
    return resolved;
  }

  private updateMappedCandidate(
    gameId: string,
    platformId: string,
    candidate: DiscoveredGameCandidate,
    now: string
  ): void {
    const existingInstallations = this.gameRepo
      .listPlatformInstallations(platformId)
      .filter((inst) => inst.gameId === gameId && inst.platformGameId === candidate.platformGameId);

    if (existingInstallations.length > 0) {
      this.gameRepo.updateInstallationStatus(
        existingInstallations[0].id,
        candidate.installationStatus,
        candidate.launchStatus,
        candidate.installationPath,
        candidate.executablePath,
        candidate.launchOptions,
        now
      );
    } else {
      this.gameRepo.insertInstallation({
        gameId,
        platformId,
        sourceType: 'PLATFORM',
        platformGameId: candidate.platformGameId,
        installationPath: candidate.installationPath,
        executablePath: candidate.executablePath,
        launchOptions: candidate.launchOptions,
        workingDirectory: candidate.workingDirectory,
        installationStatus: candidate.installationStatus,
        launchStatus: candidate.launchStatus,
        now
      });
    }

    this.gameRepo.upsertPlatformMetadata(
      gameId,
      candidate.platformKey,
      candidate.platformGameId,
      { title: candidate.title, ...candidate.metadata },
      now
    );
  }

  private createNewDiscoveredGame(
    platformId: string,
    candidate: DiscoveredGameCandidate,
    now: string
  ): string {
    const gameId = this.gameRepo.insertGame(undefined, false, now);
    const installationId = this.gameRepo.insertInstallation({
      gameId,
      platformId,
      sourceType: 'PLATFORM',
      platformGameId: candidate.platformGameId,
      installationPath: candidate.installationPath,
      executablePath: candidate.executablePath,
      launchOptions: candidate.launchOptions,
      workingDirectory: candidate.workingDirectory,
      installationStatus: candidate.installationStatus,
      launchStatus: candidate.launchStatus,
      now
    });

    this.gameRepo.setDefaultInstallation(gameId, installationId, now);
    this.gameRepo.upsertPlatformMapping(platformId, candidate.platformGameId, gameId, now);
    this.gameRepo.upsertPlatformMetadata(
      gameId,
      candidate.platformKey,
      candidate.platformGameId,
      { title: candidate.title, ...candidate.metadata },
      now
    );

    return gameId;
  }
}
