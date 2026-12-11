import { BaseRepository } from '@main/infrastructure/database/repositories/baseRepository';

export interface AppSettingRecord {
  key: string;
  valueJson: string;
  category: string;
  updatedAt: string;
}

interface AppSettingRow {
  key: string;
  value_json: string;
  category: string;
  updated_at: string;
}

/**
 * Repository boundary for persisted key-value JSON settings in app_settings.
 */
export class AppSettingsRepository extends BaseRepository {
  getByKey(key: string): AppSettingRecord | null {
    const row = this.db
      .prepare('SELECT key, value_json, category, updated_at FROM app_settings WHERE key = ?')
      .get(key) as AppSettingRow | undefined;

    if (!row) {
      return null;
    }

    return {
      key: row.key,
      valueJson: row.value_json,
      category: row.category,
      updatedAt: row.updated_at
    };
  }

  upsert(
    key: string,
    valueJson: string,
    category: string,
    updatedAt = new Date().toISOString()
  ): void {
    this.db
      .prepare(
        `INSERT INTO app_settings (key, value_json, category, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET
           value_json = excluded.value_json,
           category = excluded.category,
           updated_at = excluded.updated_at`
      )
      .run(key, valueJson, category, updatedAt);
  }

  deleteByKey(key: string): boolean {
    const result = this.db.prepare('DELETE FROM app_settings WHERE key = ?').run(key);
    return result.changes > 0;
  }
}
