import { randomUUID } from 'crypto';
import { BaseRepository } from '@main/infrastructure/database/repositories/baseRepository';
import type { CollectionDto } from '@shared/library/types';

interface CollectionRow {
  id: string;
  name: string;
  description: string | null;
  sort_order: number;
  game_count: number;
  created_at: string;
  updated_at: string;
}

function mapRow(row: CollectionRow): CollectionDto {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    sortOrder: row.sort_order,
    gameCount: row.game_count,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Persistence repository for user-defined collections and collection_games memberships.
 */
export class CollectionRepository extends BaseRepository {
  create(
    name: string,
    description: string | null = null,
    now = new Date().toISOString()
  ): CollectionDto {
    const id = randomUUID();
    const trimmedName = name.trim();
    const normalizedName = trimmedName.toLowerCase();

    const maxOrderRow = this.db
      .prepare('SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM collections')
      .get() as { max_order: number };

    const sortOrder = maxOrderRow.max_order + 1;

    this.db
      .prepare(
        `INSERT INTO collections (id, name, normalized_name, description, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(id, trimmedName, normalizedName, description, sortOrder, now, now);

    return {
      id,
      name: trimmedName,
      description,
      sortOrder,
      gameCount: 0,
      createdAt: now,
      updatedAt: now
    };
  }

  listAll(): CollectionDto[] {
    const rows = this.db
      .prepare(
        `SELECT c.*, COUNT(cg.game_id) AS game_count
         FROM collections c
         LEFT JOIN collection_games cg ON cg.collection_id = c.id
         GROUP BY c.id
         ORDER BY c.sort_order ASC, c.name ASC`
      )
      .all() as CollectionRow[];

    return rows.map(mapRow);
  }

  deleteById(collectionId: string): boolean {
    const result = this.db.prepare('DELETE FROM collections WHERE id = ?').run(collectionId);
    return result.changes > 0;
  }

  addGame(collectionId: string, gameId: string, now = new Date().toISOString()): void {
    const maxOrderRow = this.db
      .prepare(
        'SELECT COALESCE(MAX(sort_order), -1) AS max_order FROM collection_games WHERE collection_id = ?'
      )
      .get(collectionId) as { max_order: number };

    this.db
      .prepare(
        `INSERT INTO collection_games (collection_id, game_id, sort_order, added_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(collection_id, game_id) DO NOTHING`
      )
      .run(collectionId, gameId, maxOrderRow.max_order + 1, now);
  }

  removeGame(collectionId: string, gameId: string): boolean {
    const result = this.db
      .prepare('DELETE FROM collection_games WHERE collection_id = ? AND game_id = ?')
      .run(collectionId, gameId);

    return result.changes > 0;
  }
}
