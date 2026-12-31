# PlayDeck 기술 검증 목록

**상태:** OPEN 항목. 해당 기능 구현 전에 검증해야 합니다.

| ID | 영역 | 검증 항목 | 주요 담당 | 우선순위 |
|---|---|---|---|---|
| VERIFY-01 | Steam | 로컬 라이브러리/설치 검색 및 메타데이터 출처 동작 | DEV / QA | 높음 (`VERIFIED`) |
| VERIFY-02 | Epic | Manifest 검색, 설치 경로, 실행 방식 | DEV / QA | 높음 (`VERIFIED`) |
| VERIFY-03 | Process | 다중 프로세스 게임 생명주기 및 신뢰할 수 있는 종료 판정 | DEV / QA | 높음 |
| VERIFY-04 | Power | 절전/최대 절전 제외 및 복귀 복구 | DEV / QA | 높음 |
| VERIFY-05 | SQLite | 최소 지원 버전, WAL 동작, JSON 함수, Snapshot 방식 | DEV / QA | 높음 (`VERIFIED`) |
| VERIFY-06 | Migration | Driver, Migration Runner, Checksum, 업그레이드/롤백 전략 | DEV / QA | 높음 (`VERIFIED`) |
| VERIFY-07 | Update | 다운로드 재개, 설치 실패, 롤백 가능성 | DEVOPS / QA | 중간 |
| VERIFY-08 | Metadata | 외부 메타데이터 제공자, API 약관, Rate Limit, 매칭 품질 | PM / DEV | 중간 |
| VERIFY-09 | Worker | 작업 격리 및 취소를 위한 Utility Process vs Worker Thread | DEV | 중간 (`VERIFIED`) |
| VERIFY-10 | Files | 이미지 참조, Orphan 정리, 안전한 파일 이동/복구 | DEV / QA | 중간 |
| VERIFY-11 | Windows UX | 알림, Tray 생명주기, 자동 시작, 창 복원 | DEV / QA | 중간 |

## 검증 절차

각 항목에 대해:
1. 테스트한 정확한 환경과 버전을 기록합니다.
2. 실험 내용과 재현 가능한 단계를 설명합니다.
3. 실패를 포함한 관찰 결과를 기록합니다.
4. 문서화된 동작과 경험적으로 관찰한 동작을 구분합니다.
5. 영향을 받는 `FEATURES.md`, `ARCHITECTURE.md`, `ADR.md` 문서를 갱신합니다.
6. 가능한 경우 자동화 테스트를 추가합니다.
7. 동결된 제품 요구사항을 조용히 변경하지 않습니다.

## 배포 차단 검증

기능을 배포하기 전에 해당 기능과 관련된 높음(High) 우선순위 항목을 해결해야 합니다. 지원하지 않는 플랫폼 기능은 제품 동작과 UI에서 명시해야 합니다.

---

## 검증 기록 (`P0-QA-01`)

### VERIFY-05: SQLite 환경, WAL, JSON 함수, Snapshot 방식 (`2026-12-14`)

- **검증 환경:** Windows 11 (`win32 10.0.26300 x64`), Node `v26.13.0`, Electron `35.7.5` (내장 Node `v22.16.0`, ABI `133`), `better-sqlite3@13.2.0`, SQLite `3.54.1`
- **실험 및 재현 단계:**
  1. `SqliteDatabaseManager` 및 `better-sqlite3`로 임시 파일 기반 DB를 열어 `SELECT sqlite_version()`, `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL` 실행
  2. WAL 활성 상태에서 `-wal`/`-shm` 파일 생성 확인 및 `readonly` 동시 연결 조회 확인
  3. `CHECK (json_valid(meta_json))` 및 `json_extract` 동작 확인
  4. WAL 활성 상태에서 `db.backup()` 및 `VACUUM INTO`로 스냅샷 생성 후 `PRAGMA integrity_check` 및 데이터 건수 검증
  5. `db.close()` 호출 후 `-wal`/`-shm` 정리 확인
- **관찰 결과:**
  - 시스템 Node(`v26.13.0`)와 Electron 런타임(`v22.16.0`, ABI `133`) 모두에서 `better-sqlite3@13.2.0`가 SQLite `3.54.1`로 정상 로드·실행됨
  - `PRAGMA foreign_keys = ON` 적용 시 FK 위반 `INSERT`가 `FOREIGN KEY constraint failed`로 차단됨 (`sqliteConnection.test.ts` 및 경험적 실행 일치)
  - 파일 DB에서 `journal_mode = wal`이 활성화되며 열린 동안 `-wal`, `-shm` 생성, `readonly` 동시 읽기 성공, `close()` 후 `-wal`/`-shm` 정리 확인
  - `json_valid` CHECK 제약이 잘못된 JSON(`'{invalid'`)을 거부하고 `json_extract`가 정상 값을 반환함
  - WAL 활성 상태에서 `db.backup()` 및 `VACUUM INTO` 모두 `integrity_check = ok`, 데이터 건수 일치 스냅샷을 생성함 (Phase 4 백업 구현 시 단순 파일 복사 대신 사용 가능)
- **문서화 동작 vs 경험적 관찰 구분:**
  - 문서상 WAL 모드에서 단순 파일 복사를 금지한 원칙에 대해, `db.backup()` 및 `VACUUM INTO` 두 방식 모두 WAL 활성 중 무결한 스냅샷 생성이 가능함을 Windows 실측으로 확인함

### VERIFY-06: Migration Driver, Runner, Checksum, 업그레이드/롤백 (`2026-12-14`)

- **검증 환경:** 상동 (`better-sqlite3@13.2.0`, `Vitest v3.2.7`, `migrationRunner.test.ts` 6개 테스트 및 Node/Electron 런타임 확인)
- **실험 및 재현 단계:**
  1. 빈 DB에서 `001_initial_schema.sql` 실행 후 `sqlite_master` 테이블/트리거 수 및 `PRAGMA foreign_key_check`/`integrity_check` 확인
  2. 동일 마이그레이션 재실행으로 멱등성 및 기존 데이터(`app_settings`) 보존 확인
  3. SQL 변조 시 `MigrationChecksumMismatchError` 발생 확인
  4. v1 데이터 존재 상태에서 v2 마이그레이션 추가 적용(업그레이드) 및 데이터 보존 확인
  5. 중간에 오류 SQL이 포함된 v2 마이그레이션 실행 시 트랜잭션 롤백(`qa_broken_temp` 미생성, `schema_migrations` v2 미기록, `integrity_check = ok`) 확인
- **관찰 결과:**
  - 초기 스키마 적용 시 33개 테이블, 5개 트리거 생성 및 `integrity_check = ok` 통과
  - 재실행 시 `appliedVersions = []`, `skippedVersions = [1]`로 멱등 동작
  - SHA-256 Checksum 불일치 시 `MigrationChecksumMismatchError`로 즉시 차단됨
  - v1 → v2 업그레이드 시 기존 데이터 보존, 실패한 v2 마이그레이션은 SQLite 트랜잭션 DDL 롤백으로 부분 반영 없이 원복됨 (`migrationRunner.test.ts` 6/6 PASS)
- **문서화 동작 vs 경험적 관찰 구분:**
  - `ADR-010`에 정의된 Forward-only + SHA-256 Checksum 구조는 실패 시 트랜잭션 롤백까지 정상 동작함을 확인함. 단, 적용 완료된 버전의 스키마 다운그레이드(`down` SQL)는 현재 Runner 범위 외이며(Forward-only), Phase 4 복구 전략은 사전 안전 백업 스냅샷 복원에 의존함.

---

## 검증 기록 (`P1-QA-01`)

### VERIFY-01: Steam 로컬 라이브러리/설치 검색 및 실행 방식 (`2026-12-28`)

- **검증 환경:** Windows 11 (`win32 10.0.26300 x64`), Node `v26.13.0`, Electron `35.7.5` (내장 Node `v22.16.0`), `Vitest v3.2.7`
- **실험 및 재현 단계:**
  1. `SteamPlatformAdapter`, `VdfParser`, `ElectronProcessLauncher` 관련 Unit Test 실행 (`steamPlatformAdapter.test.ts`, `vdfParser.test.ts`, `processLauncher.test.ts`)
  2. 현재 Windows 머신의 기본 Steam 경로(`C:\Program Files (x86)\Steam`, `C:\Program Files\Steam`) 및 프로토콜 핸들러(`HKEY_CLASSES_ROOT\steam\shell\open\command`) 존재 여부 확인
  3. Electron `35.7.5` 런타임에서 임시 다중 라이브러리(`libraryfolders.vdf` 2개 경로, `appmanifest_*.acf`, `steamapps\common\<dir>`) 및 미설치 경로를 대상으로 `discoveryWorker.js` 실행
- **관찰 결과:**
  - `steamPlatformAdapter.test.ts` (3/3 PASS), `vdfParser.test.ts` (2/2 PASS), `processLauncher.test.ts` (4/4 PASS) 통과
  - 현재 테스트 머신에서는 `steam://` URL 프로토콜 핸들러는 등록되어 있으나 기본 Steam 설치 디렉터리가 없어, 미설정 상태에서 `PLATFORM_NOT_INSTALLED` 오류로 안전 격리(`preserveExistingOnFailure: true`)됨을 확인
  - 임시 다중 라이브러리 Fixture 대상 Electron 실측 시 `libraryfolders.vdf`의 2개 라이브러리 경로를 모두 순회하여 `appmanifest_620.acf`, `appmanifest_1145360.acf`를 정상 파싱하고, `installationStatus: 'INSTALLED'`, `launchStatus: 'AVAILABLE'` 후보를 반환함
  - 실행 방식은 `buildPlatformLaunchUri`가 `steam://rungameid/<platformGameId>` URI를 생성하고 `shell.openExternal`을 호출해 Steam 클라이언트/DRM 실행 흐름을 존중함
- **문서화 동작 vs 경험적 관찰 구분:**
  - 문서화된 VDF/ACF 파싱 및 다중 라이브러리 지원, `steam://rungameid/<appId>` 위임 실행은 구현 및 실측과 일치함. 단, 현재 `SteamPlatformAdapter`는 `steamRootPath` 미지정 시 `C:\Program Files (x86)\Steam`과 `C:\Program Files\Steam`만 탐색하며 Windows 레지스트리(`HKCU\Software\Valve\Steam\SteamPath`) 자동 조회는 수행하지 않음(비표준 경로 설치 시 향후 개선 또는 설정 경로 지정 필요, Non-blocking).
  - **후속 보완 (`P1-DEV-07` / `P1-QA-04`, `2026-12-30`):**
    - **다중 드라이브·레지스트리 보조 탐지 실측:** `WindowsRegistryReader`(`reg.exe` + `shell: false`, 정적 화이트리스트 키만 조회)로 현재 Windows 11 머신에서 `STEAM_HKLM_WOW64`(`HKLM\SOFTWARE\WOW6432Node\Valve\Steam\InstallPath`)가 비표준 드라이브 경로를 정상 반환함을 확인함(`STEAM_HKCU` 미존재 시에도 fallback 동작).
    - **다중 경로·경고 격리 실측:** `out/main/discoveryWorker.js`를 Electron `35.7.5` `utilityProcess.fork()`로 실행하여 사용자 지정 `steamRootPaths[]`, `steamLibraryPaths[]`(보조 라이브러리 + 존재하지 않는 경로 혼합)를 동시 스캔함. 유효한 경로의 게임은 정상 수집되고, 누락·접근 오류 경로는 `STEAM_LIBRARY_MISSING` / `STEAM_LIBRARY_VDF_MISSING` / `STEAM_MANIFEST_CORRUPT` `warnings`로 격리되어 전체 스캔이 중단되지 않음을 확인함(`steamPlatformAdapter.test.ts` 4/4, `windowsRegistryReader.test.ts` 3/3 PASS).

### VERIFY-02: Epic Games Manifest 검색, 설치 경로, 실행 방식 (`2026-12-28`)

- **검증 환경:** 상동 (`Windows 11 10.0.26300 x64`, Electron `35.7.5`, `Vitest v3.2.7`)
- **실험 및 재현 단계:**
  1. `EpicPlatformAdapter`, `ElectronProcessLauncher` 관련 Unit Test 실행 (`epicPlatformAdapter.test.ts`, `processLauncher.test.ts`)
  2. Windows 기본 Manifest 경로(`%ProgramData%\Epic\EpicGamesLauncher\Data\Manifests`) 및 `com.epicgames.launcher://` 프로토콜 핸들러 존재 여부 확인
  3. Electron `35.7.5` 런타임에서 임시 `.item` JSON Manifest(`AppName`, `CatalogItemId`, `DisplayName`, `InstallLocation`, `LaunchExecutable`, `LaunchCommand`, `bIsIncompleteInstall`) 및 미설치 경로 대상 `discoveryWorker.js` 실행
- **관찰 결과:**
  - `epicPlatformAdapter.test.ts` (3/3 PASS), `processLauncher.test.ts` (4/4 PASS) 통과
  - 현재 테스트 머신에는 Epic Games Launcher가 미설치되어 있어 기본 경로 부재 시 `PLATFORM_NOT_INSTALLED`로 안전 격리됨을 확인
  - 임시 `.item` Fixture 실측 시 `AppName`을 `platformGameId`로 식별하고, `InstallLocation`·`LaunchExecutable`·`LaunchCommand`를 정확히 매핑해 `INSTALLED` / `AVAILABLE` 후보를 생성함
  - 실행 방식은 `com.epicgames.launcher://apps/<AppName>?action=launch&silent=true` URI를 생성해 `shell.openExternal`로 위임함
- **문서화 동작 vs 경험적 관찰 구분:**
  - Epic `.item` Manifest 기반 로컬 검색 및 URI 위임 실행은 명세와 일치함. `supportsPlaytimeReference: false`로 설정되어 있어 Phase 1에서는 Epic 클라이언트 플레이타임 참조를 제공하지 않음을 명시적으로 구분함.
  - **후속 보완 (`P1-DEV-07` / `P1-QA-04`, `2026-12-30`):**
    - **다중 경로·레지스트리 fallback 실측:** `WindowsRegistryReader`의 `EPIC_HKLM_WOW64_APPDATA`(`HKLM\SOFTWARE\WOW6432Node\Epic Games\EpicGamesLauncher\AppDataPath`) 조회 및 사용자 지정 `epicManifestPaths[]`(유효 경로 + 미존재 경로 혼합) 대상 Electron `35.7.5` `utilityProcess` 실측을 수행함. 레지스트리 키 부재 시 오류 없이 기본/사용자 지정 경로로 fallback되며, 누락된 경로는 `EPIC_MANIFEST_DIR_MISSING` `warnings`로 격리되고 유효 경로의 `.item` 매니페스트는 정상 수집됨(`epicPlatformAdapter.test.ts` 4/4 PASS).

### VERIFY-09: Utility Process 작업 격리 및 취소 동작 (`2026-12-28`)

- **검증 환경:** 상동 (`Windows 11 10.0.26300 x64`, Electron `35.7.5`, `utilityProcessRunner.ts`, `discoveryWorker.js`, `backgroundTaskCoordinator.ts`)
- **실험 및 재현 단계:**
  1. `utilityProcessRunner.test.ts` (4/4 PASS), `discoveryWorker.test.ts` (1/1 PASS), `backgroundTaskCoordinator.test.ts` (5/5 PASS) 실행
  2. `electron-vite build`로 빌드된 `out/main/discoveryWorker.js`를 Electron `35.7.5` Main Process에서 `utilityProcess.fork()`로 실행
  3. `start` 메시지 전송 후 `progress` → `completed` 전이, 플랫폼 미설치 시 격리 결과, 그리고 `start` 직후 `cancel` 메시지 전송 시 동작을 실측 관찰
- **관찰 결과:**
  - `UtilityProcessRunner`는 Main Process와 분리된 Electron `utilityProcess`에서 `discoveryWorker.js`를 실행하며, `progress`/`completed`/`cancelled`/`failed` 메시지를 정상 수신함
  - 한 플랫폼이 실패(`PLATFORM_NOT_INSTALLED`)해도 워커 프로세스가 비정상 종료되지 않고 `hasFailures: true`, `preserveExistingData: true` 결과를 반환함
  - `BackgroundTaskCoordinator`는 동일 작업 유형의 중복 실행을 차단하고, 취소 요청 시 `CANCELLING` 상태로 전이한 뒤 `cancelGraceMs`(2000ms) 내 미응답 시 `child.kill()`을 호출하여 `CANCELLED` 상태로 안전 종료함
- **문서화 동작 vs 경험적 관찰 구분:**
  - `ADR-011`의 프로세스 격리 및 강제 종료 기반 취소 보장은 실측과 일치함. 단, 현재 `SteamPlatformAdapter`/`EpicPlatformAdapter`가 동기 `fs` API(`readdirSync`, `readFileSync`)를 사용하므로 소규모 라이브러리에서는 `start` 직후 동일 이벤트 루프 턴에서 검색이 즉시 완료되어 `cancel` 메시지가 처리되기 전에 `completed`가 반환될 수 있음(대규모 라이브러리에서 2초 이상 소요될 경우 `cancelGraceMs` 만료 후 `child.kill()`로 취소됨).
