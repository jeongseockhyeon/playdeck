import { randomUUID } from 'crypto';
import { BaseRepository } from '@main/infrastructure/database/repositories/baseRepository';
import type {
  GameInstallationDto,
  GameSummaryDto,
  InstallationSourceType,
  InstallationStatus,
  LaunchStatus,
  LibraryQueryOptions
} from '@shared/library/types';
import type { PlatformKey } from '@shared/platforms/types';

interface GameRow {
  id: string;
  default_installation_id: string | null;
  is_favorite: number;
  created_at: string;
  updated_at: string;
  override_title_json: string | null;
  source_metadata_json: string | null;
  cover_image_path: string | null;
}

interface InstallationRow {
  id: string;
  game_id: string;
  platform_id: string | null;
  platform_key: Exclude<PlatformKey, 'manual'> | null;
  source_type: InstallationSourceType;
  platform_game_id: string | null;
  installation_path: string;
  executable_path: string | null;
  launch_options: string | null;
  working_directory: string | null;
  installation_status: InstallationStatus;
  launch_status: LaunchStatus;
  last_verified_at: string | null;
}

export interface CreateInstallationParams {
  id?: string;
  gameId: string;
  platformId: string | null;
  sourceType: InstallationSourceType;
  platformGameId: string | null;
  installationPath: string;
  executablePath: string | null;
  launchOptions: string | null;
  workingDirectory: string | null;
  installationStatus: InstallationStatus;
  launchStatus: LaunchStatus;
  lastVerifiedAt?: string | null;
  now?: string;
}

function parseOverrideTitle(json: string | null): string | null {
  if (!json) {
    return null;
  }
  try {
    const parsed = JSON.parse(json) as unknown;
    return typeof parsed === 'string' && parsed.trim().length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function parseSourceTitle(json: string | null): string | null {
  if (!json) {
    return null;
  }
  try {
    const parsed = JSON.parse(json) as { title?: unknown };
    return typeof parsed.title === 'string' && parsed.title.trim().length > 0 ? parsed.title : null;
  } catch {
    return null;
  }
}

function mapInstallationRow(row: InstallationRow): GameInstallationDto {
  return {
    id: row.id,
    gameId: row.game_id,
    platformId: row.platform_id,
    platformKey: row.source_type === 'MANUAL' ? 'manual' : (row.platform_key ?? 'steam'),
    sourceType: row.source_type,
    platformGameId: row.platform_game_id,
    installationPath: row.installation_path,
    executablePath: row.executable_path,
    launchOptions: row.launch_options,
    workingDirectory: row.working_directory,
    installationStatus: row.installation_status,
    launchStatus: row.launch_status,
    lastVerifiedAt: row.last_verified_at
  };
}

/**
 * Persistence repository for games, installations, platform mappings, metadata, and cover images.
 */
export class GameRepository extends BaseRepository {
  insertGame(
    id: string = randomUUID(),
    isFavorite = false,
    now = new Date().toISOString()
  ): string {
    this.db
      .prepare(
        `INSERT INTO games (id, default_installation_id, is_favorite, created_at, updated_at)
         VALUES (?, NULL, ?, ?, ?)`
      )
      .run(id, isFavorite ? 1 : 0, now, now);

    return id;
  }

  setDefaultInstallation(
    gameId: string,
    installationId: string | null,
    now = new Date().toISOString()
  ): void {
    this.db
      .prepare('UPDATE games SET default_installation_id = ?, updated_at = ? WHERE id = ?')
      .run(installationId, now, gameId);
  }

  setFavorite(gameId: string, isFavorite: boolean, now = new Date().toISOString()): boolean {
    const result = this.db
      .prepare(
        'UPDATE games SET is_favorite = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL'
      )
      .run(isFavorite ? 1 : 0, now, gameId);

    return result.changes > 0;
  }

  insertInstallation(params: CreateInstallationParams): string {
    const id = params.id ?? randomUUID();
    const now = params.now ?? new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO game_installations (
          id, game_id, platform_id, source_type, platform_game_id,
          installation_path, executable_path, launch_options, working_directory,
          installation_status, launch_status, last_verified_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        params.gameId,
        params.platformId,
        params.sourceType,
        params.platformGameId,
        params.installationPath,
        params.executablePath,
        params.launchOptions,
        params.workingDirectory,
        params.installationStatus,
        params.launchStatus,
        params.lastVerifiedAt ?? now,
        now,
        now
      );

    return id;
  }

  updateInstallationStatus(
    installationId: string,
    installationStatus: InstallationStatus,
    launchStatus: LaunchStatus,
    installationPath?: string,
    executablePath?: string | null,
    launchOptions?: string | null,
    now = new Date().toISOString()
  ): void {
    if (installationPath !== undefined) {
      this.db
        .prepare(
          `UPDATE game_installations
           SET installation_status = ?, launch_status = ?, installation_path = ?,
               executable_path = ?, launch_options = ?, last_verified_at = ?, updated_at = ?
           WHERE id = ?`
        )
        .run(
          installationStatus,
          launchStatus,
          installationPath,
          executablePath ?? null,
          launchOptions ?? null,
          now,
          now,
          installationId
        );
      return;
    }

    this.db
      .prepare(
        `UPDATE game_installations
         SET installation_status = ?, launch_status = ?, last_verified_at = ?, updated_at = ?
         WHERE id = ?`
      )
      .run(installationStatus, launchStatus, now, now, installationId);
  }

  upsertPlatformMapping(
    platformId: string,
    platformGameId: string,
    gameId: string,
    now = new Date().toISOString()
  ): void {
    this.db
      .prepare(
        `INSERT INTO platform_game_mappings (id, platform_id, platform_game_id, game_id, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(platform_id, platform_game_id) DO UPDATE SET
           game_id = excluded.game_id,
           updated_at = excluded.updated_at`
      )
      .run(randomUUID(), platformId, platformGameId, gameId, now, now);
  }

  findGameIdByPlatformMapping(platformId: string, platformGameId: string): string | null {
    const row = this.db
      .prepare(
        'SELECT game_id FROM platform_game_mappings WHERE platform_id = ? AND platform_game_id = ?'
      )
      .get(platformId, platformGameId) as { game_id: string } | undefined;

    return row?.game_id ?? null;
  }

  listPlatformInstallations(platformId: string): GameInstallationDto[] {
    const rows = this.db
      .prepare(
        `SELECT gi.*, p.platform_key
         FROM game_installations gi
         LEFT JOIN platforms p ON p.id = gi.platform_id
         WHERE gi.platform_id = ? AND gi.source_type = 'PLATFORM'`
      )
      .all(platformId) as InstallationRow[];

    return rows.map(mapInstallationRow);
  }

  countManualInstallations(): number {
    const row = this.db
      .prepare("SELECT count(*) AS cnt FROM game_installations WHERE source_type = 'MANUAL'")
      .get() as { cnt: number };

    return row.cnt;
  }

  upsertPlatformMetadata(
    gameId: string,
    sourceKey: string,
    externalId: string,
    metadata: Record<string, unknown>,
    now = new Date().toISOString()
  ): void {
    this.db
      .prepare(
        `INSERT INTO game_metadata_sources (
          id, game_id, source_type, source_key, external_id, metadata_json, fetched_at, created_at, updated_at
        ) VALUES (?, ?, 'PLATFORM', ?, ?, ?, ?, ?, ?)
        ON CONFLICT(game_id, source_type, source_key) DO UPDATE SET
          external_id = excluded.external_id,
          metadata_json = excluded.metadata_json,
          fetched_at = excluded.fetched_at,
          updated_at = excluded.updated_at`
      )
      .run(randomUUID(), gameId, sourceKey, externalId, JSON.stringify(metadata), now, now, now);
  }

  upsertTitleOverride(gameId: string, title: string, now = new Date().toISOString()): void {
    this.db
      .prepare(
        `INSERT INTO game_metadata_overrides (id, game_id, field_key, value_json, created_at, updated_at)
         VALUES (?, ?, 'title', ?, ?, ?)
         ON CONFLICT(game_id, field_key) DO UPDATE SET
           value_json = excluded.value_json,
           updated_at = excluded.updated_at`
      )
      .run(randomUUID(), gameId, JSON.stringify(title), now, now);
  }

  setCoverImage(gameId: string, imagePath: string, now = new Date().toISOString()): void {
    const imageId = randomUUID();
    this.db
      .prepare(
        `INSERT INTO game_images (
          id, game_id, source_type, original_path, stored_path, image_type,
          availability_status, created_at, updated_at
        ) VALUES (?, ?, 'USER', ?, ?, 'PORTRAIT', 'AVAILABLE', ?, ?)`
      )
      .run(imageId, gameId, imagePath, imagePath, now, now);

    this.db
      .prepare(
        `INSERT INTO game_image_usages (
          id, game_id, image_id, usage_type, fit_mode, position_x, position_y, updated_at
        ) VALUES (?, ?, ?, 'LIBRARY_COVER', 'COVER', 0, 0, ?)
        ON CONFLICT(game_id, usage_type) DO UPDATE SET
          image_id = excluded.image_id,
          updated_at = excluded.updated_at`
      )
      .run(randomUUID(), gameId, imageId, now);
  }

  getGameById(gameId: string): GameSummaryDto | null {
    const all = this.listGames();
    return all.find((game) => game.id === gameId) ?? null;
  }

  listGames(options: LibraryQueryOptions = {}): GameSummaryDto[] {
    const gameRows = this.db
      .prepare(
        `SELECT
           g.id,
           g.default_installation_id,
           g.is_favorite,
           g.created_at,
           g.updated_at,
           (SELECT gmo.value_json FROM game_metadata_overrides gmo
            WHERE gmo.game_id = g.id AND gmo.field_key = 'title' LIMIT 1) AS override_title_json,
           (SELECT gms.metadata_json FROM game_metadata_sources gms
            WHERE gms.game_id = g.id ORDER BY gms.updated_at DESC LIMIT 1) AS source_metadata_json,
           (SELECT COALESCE(gi_img.stored_path, gi_img.original_path)
            FROM game_image_usages giu
            JOIN game_images gi_img ON gi_img.id = giu.image_id
            WHERE giu.game_id = g.id AND giu.usage_type = 'LIBRARY_COVER' LIMIT 1) AS cover_image_path
         FROM games g
         WHERE g.deleted_at IS NULL AND g.removed_at IS NULL`
      )
      .all() as GameRow[];

    const installationRows = this.db
      .prepare(
        `SELECT gi.*, p.platform_key
         FROM game_installations gi
         LEFT JOIN platforms p ON p.id = gi.platform_id
         ORDER BY gi.created_at ASC`
      )
      .all() as InstallationRow[];

    const collectionRows = this.db
      .prepare('SELECT game_id, collection_id FROM collection_games')
      .all() as Array<{ game_id: string; collection_id: string }>;

    const installationsByGame = new Map<string, GameInstallationDto[]>();
    for (const row of installationRows) {
      const list = installationsByGame.get(row.game_id) ?? [];
      list.push(mapInstallationRow(row));
      installationsByGame.set(row.game_id, list);
    }

    const collectionsByGame = new Map<string, string[]>();
    for (const row of collectionRows) {
      const list = collectionsByGame.get(row.game_id) ?? [];
      list.push(row.collection_id);
      collectionsByGame.set(row.game_id, list);
    }

    let games: GameSummaryDto[] = gameRows.map((row) => ({
      id: row.id,
      title:
        parseOverrideTitle(row.override_title_json) ??
        parseSourceTitle(row.source_metadata_json) ??
        'Untitled Game',
      defaultInstallationId: row.default_installation_id,
      isFavorite: row.is_favorite === 1,
      coverImagePath: row.cover_image_path,
      installations: installationsByGame.get(row.id) ?? [],
      collectionIds: collectionsByGame.get(row.id) ?? [],
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }));

    if (options.favoritesOnly) {
      games = games.filter((g) => g.isFavorite);
    }

    if (options.collectionId) {
      games = games.filter((g) => g.collectionIds.includes(options.collectionId!));
    }

    if (options.platformKey) {
      games = games.filter((g) =>
        g.installations.some((inst) => inst.platformKey === options.platformKey)
      );
    }

    if (options.installationStatus) {
      games = games.filter((g) =>
        g.installations.some((inst) => inst.installationStatus === options.installationStatus)
      );
    }

    if (options.search && options.search.trim().length > 0) {
      const needle = options.search.trim().toLowerCase();
      games = games.filter((g) => g.title.toLowerCase().includes(needle));
    }

    const sortBy = options.sortBy ?? 'NAME';
    const direction = options.sortDirection === 'DESC' ? -1 : 1;

    games.sort((a, b) => {
      if (sortBy === 'CREATED_AT') {
        return a.createdAt.localeCompare(b.createdAt) * direction;
      }
      if (sortBy === 'UPDATED_AT') {
        return a.updatedAt.localeCompare(b.updatedAt) * direction;
      }
      return a.title.localeCompare(b.title) * direction;
    });

    return games;
  }
}
