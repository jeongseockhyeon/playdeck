import { afterEach, describe, expect, it } from 'vitest';
import { LibraryService } from '@main/application/library/libraryService';
import { ManualRegistrationService } from '@main/application/library/manualRegistrationService';
import { INITIAL_MIGRATIONS } from '@main/infrastructure/database/migrations';
import { MigrationRunner } from '@main/infrastructure/database/migrationRunner';
import { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';

describe('LibraryService', () => {
  let dbManager: SqliteDatabaseManager | null = null;

  afterEach(() => {
    dbManager?.close();
    dbManager = null;
  });

  it('manages favorites, collections, search, and sorting', () => {
    dbManager = new SqliteDatabaseManager();
    dbManager.open(':memory:');
    new MigrationRunner(dbManager).run(INITIAL_MIGRATIONS);

    const manual = new ManualRegistrationService(dbManager);
    const library = new LibraryService(dbManager);

    const celeste = manual.registerManualGame({
      title: 'Celeste',
      executablePath: 'C:\\Games\\Celeste.exe'
    });
    const balatro = manual.registerManualGame({
      title: 'Balatro',
      executablePath: 'C:\\Games\\Balatro.exe'
    });

    library.setFavorite(celeste.id, true);
    expect(library.listGames({ favoritesOnly: true }).map((g) => g.title)).toEqual(['Celeste']);

    const col = library.createCollection({ name: 'Favorites Mix' });
    library.addGameToCollection(col.id, balatro.id);
    expect(library.listGames({ collectionId: col.id }).map((g) => g.title)).toEqual(['Balatro']);

    expect(library.listGames({ sortBy: 'NAME', sortDirection: 'ASC' }).map((g) => g.title)).toEqual(
      ['Balatro', 'Celeste']
    );

    library.removeGameFromCollection(col.id, balatro.id);
    expect(library.listGames({ collectionId: col.id })).toEqual([]);
    expect(library.deleteCollection(col.id)).toBe(true);
  });
});
