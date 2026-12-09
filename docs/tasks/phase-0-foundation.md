# Phase 0 — 기반 구축 (Foundation)

**목표:** PlayDeck 앱의 실행 가능한 뼈대(Electron + React + TypeScript + SQLite), 안전한 Main/Preload/Renderer 경계, 기본 로깅/오류 모델, Git/CI 기반을 구축합니다.  
**참고 기준:** `docs/product/ROADMAP.md` (Phase 0), `docs/architecture/ARCHITECTURE.md`, `docs/architecture/DATA_MODEL.md`, `docs/architecture/ADR.md`, `docs/development/PHASE_GATES.md`

---

## 1. 사전 결정 및 기획 정리 `[PM]`

- [x] **P0-PM-01** `[PM]` Phase 0 기술 선택지(`PROPOSED` ADR) 사용자 확정 조율
  - **확정 내역:**
    - `ADR-001`: `main/`, `preload/`, `renderer/`, `shared/` 최상위 분리 + `main/` 내부 계층·도메인 모듈화 (`ACCEPTED`)
    - `ADR-010`: `better-sqlite3` + 자체 경량 SQL Migration Runner (`schema_migrations`, SHA-256 Checksum) (`ACCEPTED`)
    - `ADR-011`: Electron `Utility Process` (`ACCEPTED`)
    - `ADR-012`: `electron-log` v5 + 구조화 포맷 (`ACCEPTED`)
    - 저장소/운영: `Private` 저장소, `MIT` 라이선스, `Squash and merge` PR 전략 (`DEVELOPMENT_WORKFLOW.md` 반영)
  - **완료 조건:** 사용자 확정 내용이 `docs/architecture/ADR.md` 및 `docs/development/DEVELOPMENT_WORKFLOW.md`에 반영됨

---

## 2. 저장소 및 개발/CI 환경 구축 `[DEVOPS]`

- [x] **P0-DO-01** `[DEVOPS]` Git 저장소 초기화 및 기본 브랜치(`main` / `dev`) 구성
  - **선행:** `P0-PM-01` 중 저장소/라이선스 결정
  - **범위:**
    - `git init -b main`, 민감정보/로컬 파일 포함 여부 점검(`.gitignore` 확인)
    - 사용자 승인 후 초기 커밋 및 `dev` 브랜치 분기
    - (원격 저장소 연결 시) `main`/`dev` 브랜치 보호 규칙 안내
  - **완료 조건:** `main`, `dev` 브랜치 존재 및 `.gitignore`가 DB/로그/백업/환경변수를 정상 제외함

- [ ] **P0-DO-02** `[DEVOPS]` GitHub Actions 기본 CI 워크플로 구축
  - **선행:** `P0-DEV-01` (`package.json` 및 스크립트 생성)
  - **범위:**
    - `.github/workflows/ci.yml` 작성: 의존성 lockfile 검증 → ESLint → Type Check → Vitest → SQLite 스키마/Migration 검사
    - 실제 `package.json`에 존재하는 스크립트와 100% 일치하도록 구성
  - **완료 조건:** 로컬 및 CI 정의가 일치하고 PR/Push 트리거가 검증됨

---

## 3. 애플리케이션 기반 및 데이터 레이어 구현 `[DEV]`

> **주의:** 각 `[DEV]` 태스크는 구현 전 `/plan`으로 범위와 테스트 계획을 제시하고 사용자 승인을 받은 뒤 `feature/*` 브랜치에서 진행합니다.

- [x] **P0-DEV-01** `[DEV]` Electron + React + TypeScript 프로젝트 Scaffold (`electron-vite`)
  - **선행:** `P0-PM-01` (모듈 경계 합의)
  - **범위:**
    - `package.json`, TypeScript 설정, ESLint/Prettier, Vitest 설정
    - Main / Preload / Renderer 기본 엔트리포인트 및 기본 앱 창 생성
    - 보안 설정 고정: `contextIsolation=true`, `nodeIntegration=false`
  - **완료 조건:** `dev` 실행 시 창이 뜨고, Lint / Type Check / 기본 빌드 및 보안 설정 단위 검증 통과

- [ ] **P0-DEV-02** `[DEV]` Typed Allowlist IPC 및 Preload 브리지 구현
  - **선행:** `P0-DEV-01`
  - **범위:**
    - Preload에서 Allowlist 기반 Typed API 노출 (`ipcRenderer` 직접 노출 금지, 임의 SQL IPC 금지)
    - Main Process IPC 핸들러 등록, 요청 Payload 검증, 정제된 Error Object 반환 구조 구현
    - Zustand + TanStack Query 기본 연결 및 앱 Healthcheck/Version 조회 IPC 샘플 연결
  - **완료 조건:** IPC Allowlist 단위 테스트 통과, Renderer에서 Raw Node/IPC 접근 불가 확인

- [ ] **P0-DEV-03** `[DEV]` SQLite 연결, 초기 스키마 적용 및 Migration Runner 구현
  - **선행:** `P0-PM-01` (`ADR-010`), `P0-DEV-01`
  - **범위:**
    - Main Process 전용 DB 연결 관리자 구현 (Renderer/Worker 직접 접근 차단)
    - 모든 연결에서 `PRAGMA foreign_keys = ON` 활성화
    - `docs/database/game_launcher_001_initial_schema.sql` 기반 버전·Checksum 관리형 Migration Runner 구현
    - Transaction Manager / 기본 Repository 경계 골격 구현
  - **완료 조건:** 빈 DB에서 초기 스키마 Migration 성공, 재실행 시 멱등성(idempotency) 및 `PRAGMA foreign_key_check`/`integrity_check` 통과 (Repository Test 포함)

- [ ] **P0-DEV-04** `[DEV]` 구조화 로깅, 오류 모델 및 기본 앱 Shell UI 골격
  - **선행:** `P0-PM-01` (`ADR-012`), `P0-DEV-02`, `P0-DEV-03`
  - **범위:**
    - 일별 구조화 로그(시각, 레벨, 카테고리, 모듈, 이벤트 코드, Correlation ID) 및 `application_log_files` 메타데이터 기록 골격
    - 치명적 DB/초기화 오류 발생 시 사용자 안내 및 안전한 복구/종료 처리
    - `docs/product/UI_UX_GUIDE.md` 기반 5개 내비게이션(Library, Statistics, Favorites, Collections, Settings) 기본 Shell 레이아웃 및 빈 상태/오류 상태 UI 골격
  - **완료 조건:** 주요 화면 Shell 렌더링 및 빈/오류 상태 Unit/Component 테스트 통과

---

## 4. 기술 검증 및 Phase 0 QA `[QA]`

- [ ] **P0-QA-01** `[QA]` SQLite 및 Migration 기술 검증 (`VERIFY-05`, `VERIFY-06`)
  - **선행:** `P0-DEV-03`
  - **범위:**
    - Windows 대상 환경에서 SQLite 버전, WAL 동작, JSON 함수(`json_valid`), Checksum/재실행/오류 복구 동작 검증
    - `docs/development/VERIFICATION_REGISTER.md`에 테스트 환경·버전·관찰 결과 기록
  - **완료 조건:** `VERIFY-05`, `VERIFY-06` 검증 기록 완료 및 Blocking 결함 없음

- [ ] **P0-QA-02** `[QA]` Phase 0 보안 경계 및 앱 기동 Smoke/E2E 검증
  - **선행:** `P0-DEV-02`, `P0-DEV-04`
  - **범위:**
    - Electron 실행 시 `contextIsolation`/`nodeIntegration` 보안 설정, Allowlist 외 채널 차단, DB Main 단독 접근 경계 점검
    - Playwright 또는 Electron 기동 테스트로 앱 창 실행, 내비게이션 전환, 빈/오류 상태 렌더링 확인
  - **완료 조건:** Phase 0 공통 DoD(`docs/development/PHASE_GATES.md`) 충족 보고 및 사용자 확인 완료
