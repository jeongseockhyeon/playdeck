import { join } from 'path';
import { bootstrapDatabase } from '@main/infrastructure/database/bootstrapDatabase';
import {
  MigrationChecksumMismatchError,
  MigrationIntegrityError
} from '@main/infrastructure/database/migrationRunner';
import type { SqliteDatabaseManager } from '@main/infrastructure/database/sqliteConnection';
import { StructuredLogger } from '@main/infrastructure/logging/structuredLogger';
import type { AppBootstrapStatusDto, FatalStartupErrorDto } from '@shared/ipc/contracts';

export interface StartupCoordinatorOptions {
  userDataPath: string;
  bootstrapDb?: typeof bootstrapDatabase;
}

function toFatalStartupError(error: unknown, logFilePath: string): FatalStartupErrorDto {
  if (error instanceof MigrationChecksumMismatchError) {
    return {
      code: 'MIGRATION_CHECKSUM_MISMATCH',
      title: '데이터베이스 스키마 검증에 실패했습니다',
      message: '이미 적용된 데이터베이스 마이그레이션 파일의 무결성(Checksum)이 일치하지 않습니다.',
      preservedDataNotice:
        '기존 게임 라이브러리 DB 파일 및 설치된 게임 파일은 수정되지 않았습니다.',
      recoveryHint: '앱을 안전하게 종료한 뒤 로그 파일을 확인하거나 백업에서 복구해 주세요.',
      logFilePath
    };
  }

  if (error instanceof MigrationIntegrityError) {
    return {
      code: 'DB_INTEGRITY_FAILED',
      title: '데이터베이스 무결성 검사에 실패했습니다',
      message:
        '로컬 SQLite 데이터베이스의 외래 키 또는 구조적 무결성 검사에서 오류가 발견되었습니다.',
      preservedDataNotice: '기존 데이터 보호를 위해 읽기/쓰기 작업을 중단했습니다.',
      recoveryHint: '앱을 안전하게 종료한 뒤 로그 파일을 확인하고 최근 백업으로 복구해 주세요.',
      logFilePath
    };
  }

  return {
    code: 'DB_INIT_FAILED',
    title: '데이터베이스를 초기화할 수 없습니다',
    message: '로컬 데이터베이스 연결 또는 초기화 중 예기치 않은 오류가 발생했습니다.',
    preservedDataNotice: '설치된 게임 파일 및 기존 데이터는 삭제되지 않았습니다.',
    recoveryHint: '앱을 안전하게 종료한 뒤 파일 권한/디스크 공간을 확인하고 다시 실행해 주세요.',
    logFilePath
  };
}

/**
 * Coordinates Main-process logger and SQLite startup without crashing on fatal DB errors.
 */
export class StartupCoordinator {
  private readonly userDataPath: string;
  private readonly bootstrapDb: typeof bootstrapDatabase;
  private dbManager: SqliteDatabaseManager | null = null;
  private logger: StructuredLogger | null = null;
  private status: AppBootstrapStatusDto = { ready: false, fatalError: null };

  constructor(options: StartupCoordinatorOptions) {
    this.userDataPath = options.userDataPath;
    this.bootstrapDb = options.bootstrapDb ?? bootstrapDatabase;
  }

  initialize(): AppBootstrapStatusDto {
    const logsDir = join(this.userDataPath, 'logs');
    this.logger = new StructuredLogger({ logsDir });
    const logFilePath = this.logger.getCurrentLogFilePath();

    try {
      const { dbManager, migrationResult } = this.bootstrapDb(this.userDataPath);
      this.dbManager = dbManager;
      this.logger.attachDatabase(dbManager);

      this.logger.info('APP', 'StartupCoordinator', 'APP_INITIALIZED', 'Database initialized', {
        details: {
          appliedVersions: migrationResult.appliedVersions,
          skippedVersions: migrationResult.skippedVersions
        }
      });

      this.status = { ready: true, fatalError: null };
      return this.status;
    } catch (error) {
      const fatalError = toFatalStartupError(error, logFilePath);
      this.logger.error('DATABASE', 'StartupCoordinator', fatalError.code, fatalError.message, {
        details: {
          errorName: error instanceof Error ? error.name : 'UnknownError'
        }
      });

      this.status = { ready: false, fatalError };
      return this.status;
    }
  }

  getStatus(): AppBootstrapStatusDto {
    return this.status;
  }

  getLogger(): StructuredLogger | null {
    return this.logger;
  }

  getDatabaseManager(): SqliteDatabaseManager | null {
    return this.dbManager;
  }

  shutdown(): void {
    this.logger?.info('APP', 'StartupCoordinator', 'APP_SHUTDOWN', 'Shutting down PlayDeck');
    this.logger?.detachDatabase();
    this.dbManager?.close();
    this.dbManager = null;
  }
}
