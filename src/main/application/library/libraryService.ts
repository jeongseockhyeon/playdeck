import { CollectionRepository } from '@main/infrastructure/database/repositories/collectionRepository';
import { GameRepository } from '@main/infrastructure/database/repositories/gameRepository';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { TransactionManager } from '@main/infrastructure/database/transactionManager';
import { IpcApplicationError } from '@main/ipc/errorSanitizer';
import type {
  CollectionDto,
  CreateCollectionInput,
  GameSummaryDto,
  LibraryQueryOptions
} from '@shared/library/types';

/**
 * Application service for querying the library, toggling favorites, and managing collections.
 */
export class LibraryService {
  private readonly gameRepo: GameRepository;
  private readonly collectionRepo: CollectionRepository;
  private readonly txManager: TransactionManager;

  constructor(dbManager: SqliteDatabaseManager) {
    this.gameRepo = new GameRepository(dbManager);
    this.collectionRepo = new CollectionRepository(dbManager);
    this.txManager = new TransactionManager(dbManager);
  }

  listGames(options: LibraryQueryOptions = {}): GameSummaryDto[] {
    return this.gameRepo.listGames(options);
  }

  setFavorite(gameId: string, isFavorite: boolean): GameSummaryDto {
    const updated = this.txManager.runInTransaction(() =>
      this.gameRepo.setFavorite(gameId, isFavorite)
    );
    if (!updated) {
      throw new IpcApplicationError('VALIDATION_ERROR', 'Game was not found.');
    }

    const game = this.gameRepo.getGameById(gameId);
    if (!game) {
      throw new IpcApplicationError('INTERNAL_ERROR', 'Failed to load updated game.');
    }
    return game;
  }

  listCollections(): CollectionDto[] {
    return this.collectionRepo.listAll();
  }

  createCollection(input: CreateCollectionInput): CollectionDto {
    const name = input.name.trim();
    if (!name) {
      throw new IpcApplicationError('VALIDATION_ERROR', 'Collection name is required.');
    }

    return this.txManager.runInTransaction(() =>
      this.collectionRepo.create(name, input.description?.trim() || null)
    );
  }

  deleteCollection(collectionId: string): boolean {
    return this.txManager.runInTransaction(() => this.collectionRepo.deleteById(collectionId));
  }

  addGameToCollection(collectionId: string, gameId: string): void {
    this.txManager.runInTransaction(() => {
      const game = this.gameRepo.getGameById(gameId);
      if (!game) {
        throw new IpcApplicationError('VALIDATION_ERROR', 'Game was not found.');
      }
      this.collectionRepo.addGame(collectionId, gameId);
    });
  }

  removeGameFromCollection(collectionId: string, gameId: string): boolean {
    return this.txManager.runInTransaction(() =>
      this.collectionRepo.removeGame(collectionId, gameId)
    );
  }
}
