import { BaseRepository } from '@main/infrastructure/database/repositories/baseRepository';
import type { PlatformKey } from '@shared/platforms/types';

export interface PlatformRecord {
  id: string;
  platformKey: Exclude<PlatformKey, 'manual'>;
  name: string;
  isSupported: boolean;
}

interface PlatformRow {
  id: string;
  platform_key: Exclude<PlatformKey, 'manual'>;
  name: string;
  is_supported: number;
}

const DEFAULT_PLATFORMS: ReadonlyArray<{
  id: string;
  platformKey: Exclude<PlatformKey, 'manual'>;
  name: string;
}> = [
  { id: 'platform-steam', platformKey: 'steam', name: 'Steam' },
  { id: 'platform-epic', platformKey: 'epic', name: 'Epic Games' }
];

/**
 * Repository for supported launcher platforms in the platforms table.
 */
export class PlatformRepository extends BaseRepository {
  ensureDefaultPlatforms(now = new Date().toISOString()): void {
    const stmt = this.db.prepare(
      `INSERT INTO platforms (id, platform_key, name, is_supported, created_at, updated_at)
       VALUES (?, ?, ?, 1, ?, ?)
       ON CONFLICT(platform_key) DO NOTHING`
    );

    for (const platform of DEFAULT_PLATFORMS) {
      stmt.run(platform.id, platform.platformKey, platform.name, now, now);
    }
  }

  getByKey(platformKey: Exclude<PlatformKey, 'manual'>): PlatformRecord | null {
    const row = this.db
      .prepare('SELECT id, platform_key, name, is_supported FROM platforms WHERE platform_key = ?')
      .get(platformKey) as PlatformRow | undefined;

    if (!row) {
      return null;
    }

    return {
      id: row.id,
      platformKey: row.platform_key,
      name: row.name,
      isSupported: row.is_supported === 1
    };
  }

  listAll(): PlatformRecord[] {
    const rows = this.db
      .prepare('SELECT id, platform_key, name, is_supported FROM platforms ORDER BY name ASC')
      .all() as PlatformRow[];

    return rows.map((row) => ({
      id: row.id,
      platformKey: row.platform_key,
      name: row.name,
      isSupported: row.is_supported === 1
    }));
  }
}
