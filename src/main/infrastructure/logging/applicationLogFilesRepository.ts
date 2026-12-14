import { randomUUID } from 'crypto';
import { BaseRepository } from '@main/infrastructure/database/repositories/baseRepository';
import type { LogLevel } from '@shared/logging/types';

export type LogFileStatus = 'ACTIVE' | 'CLOSED' | 'MISSING' | 'ARCHIVED' | 'INVALID';

export interface ApplicationLogFileRecord {
  id: string;
  filePath: string;
  logDate: string;
  fileSize: number;
  logLevel: LogLevel;
  firstLoggedAt: string | null;
  lastLoggedAt: string | null;
  fileStatus: LogFileStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RecordLogActivityInput {
  filePath: string;
  logDate: string;
  fileSize: number;
  logLevel: LogLevel;
  loggedAt: string;
}

interface ApplicationLogFileRow {
  id: string;
  file_path: string;
  log_date: string;
  file_size: number;
  log_level: LogLevel;
  first_logged_at: string | null;
  last_logged_at: string | null;
  file_status: LogFileStatus;
  created_at: string;
  updated_at: string;
}

function mapRow(row: ApplicationLogFileRow): ApplicationLogFileRecord {
  return {
    id: row.id,
    filePath: row.file_path,
    logDate: row.log_date,
    fileSize: row.file_size,
    logLevel: row.log_level,
    firstLoggedAt: row.first_logged_at,
    lastLoggedAt: row.last_logged_at,
    fileStatus: row.file_status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

/**
 * Persists daily log file metadata in the application_log_files table.
 */
export class ApplicationLogFilesRepository extends BaseRepository {
  recordLogActivity(input: RecordLogActivityInput): void {
    const id = randomUUID();
    this.db
      .prepare(
        `INSERT INTO application_log_files (
          id, file_path, log_date, file_size, log_level,
          first_logged_at, last_logged_at, file_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?, ?)
        ON CONFLICT(file_path) DO UPDATE SET
          file_size = excluded.file_size,
          log_level = excluded.log_level,
          last_logged_at = excluded.last_logged_at,
          file_status = 'ACTIVE',
          updated_at = excluded.updated_at`
      )
      .run(
        id,
        input.filePath,
        input.logDate,
        Math.max(0, input.fileSize),
        input.logLevel,
        input.loggedAt,
        input.loggedAt,
        input.loggedAt,
        input.loggedAt
      );
  }

  getByFilePath(filePath: string): ApplicationLogFileRecord | null {
    const row = this.db
      .prepare('SELECT * FROM application_log_files WHERE file_path = ?')
      .get(filePath) as ApplicationLogFileRow | undefined;

    return row ? mapRow(row) : null;
  }

  listRecent(limit = 30): ApplicationLogFileRecord[] {
    const rows = this.db
      .prepare(
        'SELECT * FROM application_log_files ORDER BY log_date DESC, updated_at DESC LIMIT ?'
      )
      .all(limit) as ApplicationLogFileRow[];

    return rows.map(mapRow);
  }
}
