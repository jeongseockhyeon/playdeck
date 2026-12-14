import { mkdirSync, statSync } from 'fs';
import { join } from 'path';
import log from 'electron-log/main';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { ApplicationLogFilesRepository } from '@main/infrastructure/logging/applicationLogFilesRepository';
import type {
  LogCategory,
  LogLevel,
  StructuredLogEntry,
  StructuredLogInput
} from '@shared/logging/types';

export interface StructuredLoggerOptions {
  logsDir: string;
  consoleEnabled?: boolean;
  nowProvider?: () => Date;
}

export function formatLogDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function formatDailyLogFilename(date: Date): string {
  return `playdeck-${formatLogDate(date)}.log`;
}

export function formatStructuredLogLine(entry: StructuredLogEntry): string {
  return JSON.stringify(entry);
}

/**
 * Structured daily-rotating logger powered by electron-log v5 (ADR-012).
 * Records file metadata in application_log_files when the Main SQLite DB is open.
 */
export class StructuredLogger {
  private readonly logsDir: string;
  private readonly nowProvider: () => Date;
  private readonly loggerInstance: ReturnType<typeof log.create>;
  private dbManager: SqliteDatabaseManager | null = null;
  private logFilesRepo: ApplicationLogFilesRepository | null = null;

  constructor(options: StructuredLoggerOptions) {
    this.logsDir = options.logsDir;
    this.nowProvider = options.nowProvider ?? (() => new Date());
    mkdirSync(this.logsDir, { recursive: true });

    this.loggerInstance = log.create({ logId: `playdeck-${Math.random().toString(36).slice(2)}` });
    this.loggerInstance.transports.console.level = options.consoleEnabled ? 'debug' : false;
    this.loggerInstance.transports.file.level = 'debug';
    this.loggerInstance.transports.file.sync = true;
    this.loggerInstance.transports.file.format = ({ message }) => [String(message.data[0] ?? '')];
    this.loggerInstance.transports.file.resolvePathFn = () => this.getCurrentLogFilePath();
  }

  attachDatabase(dbManager: SqliteDatabaseManager): void {
    this.dbManager = dbManager;
    this.logFilesRepo = new ApplicationLogFilesRepository(dbManager);
  }

  detachDatabase(): void {
    this.dbManager = null;
    this.logFilesRepo = null;
  }

  getCurrentLogFilePath(): string {
    return join(this.logsDir, formatDailyLogFilename(this.nowProvider()));
  }

  log(input: StructuredLogInput): StructuredLogEntry {
    const now = this.nowProvider();
    const entry: StructuredLogEntry = {
      timestamp: now.toISOString(),
      ...input
    };

    const line = formatStructuredLogLine(entry);
    this.writeToTransport(input.level, line);
    this.syncFileMetadata(now, input.level);

    return entry;
  }

  debug(
    category: LogCategory,
    module: string,
    eventCode: string,
    message: string,
    meta?: Pick<
      StructuredLogInput,
      'correlationId' | 'details' | 'relatedEntityType' | 'relatedEntityId'
    >
  ): StructuredLogEntry {
    return this.log({ level: 'DEBUG', category, module, eventCode, message, ...meta });
  }

  info(
    category: LogCategory,
    module: string,
    eventCode: string,
    message: string,
    meta?: Pick<
      StructuredLogInput,
      'correlationId' | 'details' | 'relatedEntityType' | 'relatedEntityId'
    >
  ): StructuredLogEntry {
    return this.log({ level: 'INFO', category, module, eventCode, message, ...meta });
  }

  warn(
    category: LogCategory,
    module: string,
    eventCode: string,
    message: string,
    meta?: Pick<
      StructuredLogInput,
      'correlationId' | 'details' | 'relatedEntityType' | 'relatedEntityId'
    >
  ): StructuredLogEntry {
    return this.log({ level: 'WARN', category, module, eventCode, message, ...meta });
  }

  error(
    category: LogCategory,
    module: string,
    eventCode: string,
    message: string,
    meta?: Pick<
      StructuredLogInput,
      'correlationId' | 'details' | 'relatedEntityType' | 'relatedEntityId'
    >
  ): StructuredLogEntry {
    return this.log({ level: 'ERROR', category, module, eventCode, message, ...meta });
  }

  private writeToTransport(level: LogLevel, line: string): void {
    switch (level) {
      case 'DEBUG':
        this.loggerInstance.debug(line);
        break;
      case 'INFO':
        this.loggerInstance.info(line);
        break;
      case 'WARN':
        this.loggerInstance.warn(line);
        break;
      case 'ERROR':
        this.loggerInstance.error(line);
        break;
    }
  }

  private syncFileMetadata(now: Date, level: LogLevel): void {
    if (!this.dbManager?.isOpen() || !this.logFilesRepo) {
      return;
    }

    try {
      const filePath = this.getCurrentLogFilePath();
      const fileSize = this.safeGetFileSize(filePath);
      this.logFilesRepo.recordLogActivity({
        filePath,
        logDate: formatLogDate(now),
        fileSize,
        logLevel: level,
        loggedAt: now.toISOString()
      });
    } catch {
      // Never allow DB metadata sync failures to break logging or crash the app.
    }
  }

  private safeGetFileSize(filePath: string): number {
    try {
      return statSync(filePath).size;
    } catch {
      return 0;
    }
  }
}
