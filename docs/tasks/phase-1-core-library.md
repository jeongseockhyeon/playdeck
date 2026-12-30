# Phase 1 — 핵심 라이브러리 (Core Library)

**목표:** Steam/Epic 설치 게임 비동기 검색, 수동 등록, 게임 식별·중복 해결, 통합 라이브러리(기본 Grid), 검색/정렬/필터/즐겨찾기/컬렉션, 안전한 게임 실행 흐름을 구축합니다.  
**참고 기준:** `docs/product/ROADMAP.md` (Phase 1), `docs/product/FEATURES.md` (1~5, 7장), `docs/product/UI_UX_GUIDE.md` (1~3, 6, 9장), `docs/architecture/ARCHITECTURE.md`, `docs/architecture/DATA_MODEL.md`, `docs/architecture/ADR.md`, `docs/development/PHASE_GATES.md`

---

## 1. 사전 결정 및 아키텍처 확정 `[PM]`

- [x] **P1-PM-01** `[PM]` `ADR-006` (Platform Adapter 공통 인터페이스) 확정 및 Phase 1 Milestone/Issue 정리
  - **선행:** Phase 0 완료
  - **범위:**
    - `ADR-006` (`PROPOSED` → `ACCEPTED`) 확정: Steam/Epic/Manual 대상 공통 Adapter 경계, 지원 기능 Capability 명시, 플랫폼별 실패/제약 노출 규칙 합의
    - GitHub `Phase 1 — Core Library` Milestone 생성(필요 시) 및 태스크별 Issue 연결 준비
  - **완료 조건:** `docs/architecture/ADR.md`의 `ADR-006` 상태가 `ACCEPTED`로 갱신됨

---

## 2. 인프라 및 E2E 테스트 기반 `[DEVOPS]`

- [x] **P1-DO-01** `[DEVOPS]` Playwright Electron E2E 테스트 환경 구성 및 CI 연동
  - **선행:** Phase 0 완료
  - **범위:**
    - `playwright` devDependency 추가 및 Electron 앱 기동 E2E 설정/스크립트(`test:e2e` 등) 구성
    - Windows CI 환경에서의 실행 가능 여부 점검 및 `.github/workflows/ci.yml` 반영
  - **완료 조건:** 로컬에서 Playwright Electron E2E 샘플 테스트가 실행되고, CI 반영 여부가 확정됨

---

## 3. 백엔드·도메인 및 UI 구현 `[DEV]`

> **주의:** 각 `[DEV]` 태스크는 구현 전 `/plan`으로 범위와 테스트 계획을 제시하고 사용자 승인을 받은 뒤 `dev`에서 분기한 `feature/*` 브랜치에서 진행합니다. 커밋 전 `DEVELOPMENT_WORKFLOW.md` 4장에 따라 커밋 예정 메시지를 먼저 명시합니다.

- [x] **P1-DEV-01** `[DEV]` 백그라운드 작업 조정기 (`Utility Process`) 및 검색 생명주기 구현
  - **선행:** `ADR-011` (`ACCEPTED`), `P1-PM-01`
  - **범위:**
    - Electron `Utility Process` 기반 백그라운드 워커 실행·메시지 통신·취소(`QUEUED`→`RUNNING`→`CANCELLING`→`COMPLETED`/`FAILED`/`CANCELLED`) 골격 구현 (`ARCHITECTURE.md` 2장, 6장)
    - 중복/겹치는 검색 작업 방지, 앱 종료 시 안전 중단/취소 처리 (`FEATURES.md` 1장)
  - **완료 조건:** 작업 상태 전이/중복 방지/취소 Unit Test 통과 및 `VERIFY-09` 검증 준비 완료

- [x] **P1-DEV-02** `[DEV]` Steam 및 Epic Games 로컬 검색 Platform Adapter 구현
  - **선행:** `P1-PM-01` (`ADR-006`), `P1-DEV-01`
  - **범위:**
    - Windows 로컬 Steam 라이브러리(`libraryfolders.vdf`, `appmanifest_*.acf` 등) 검색 Adapter 구현
    - Windows 로컬 Epic Games Manifest(`*.item` 등) 검색 Adapter 구현
    - 검색 실패·불완전 결과 시 기존 라이브러리/수동 등록 항목을 삭제하지 않는 격리 규칙 적용 (`FEATURES.md` 1~2장)
  - **완료 조건:** 샘플 Manifest 기반 Unit Test 통과, 실패 시 기존 데이터 보존 검증, `VERIFY-01`/`VERIFY-02` 확인 가능

- [x] **P1-DEV-03** `[DEV]` 게임·설치본 Repository, 수동 등록, 식별·중복 해결 서비스 및 IPC 구현
  - **선행:** `P1-DEV-02`
  - **범위:**
    - `games`, `game_installations`, `platforms`, `collections`, `collection_items` 등 Repository 및 Transaction 기반 Application Service 구현
    - 수동 등록(필수: 이름·실행 파일 경로 / 선택: 인자·작업 디렉터리·아트워크) 및 검색 시 수동 등록 보존 (`FEATURES.md` 3장)
    - 다중 설치본 표현, 제목만 자동 병합 금지, 모호한 일치·유사 수동 등록 연결 시 사용자 선택 요청 로직 구현 (`FEATURES.md` 4장)
    - 즐겨찾기(Boolean), 컬렉션 CRUD, 라이브러리 조회/검색/정렬/필터 Typed IPC 노출
  - **완료 조건:** Repository/Service Unit Test 통과(중복 병합 금지·사라진 설치본 상태만 갱신 등), IPC Allowlist 검증 통과

- [x] **P1-DEV-04** `[DEV]` 게임 실행(Launch) Application Service 및 실행 상태 관리 구현
  - **선행:** `P1-DEV-03`
  - **범위:**
    - 기본 Installation 실행, 다중 설치본 중 기본 설치본 변경, 기본 설치본 불가 시 대체 제안(임의 자동 선택 금지) (`FEATURES.md` 5장)
    - 직접 등록 게임 실행(실행 파일, 인자, 작업 디렉터리) 및 Steam/Epic 플랫폼 실행 존중
    - 다중 게임 동시 실행 상태 추적 및 실행 실패 시 대상/경로/시각/원인/진단 상세 반환
  - **완료 조건:** 실행 성공/실패/대체 제안/동시 실행 Unit Test 통과

- [x] **P1-DEV-05** `[DEV]` 통합 라이브러리 Grid UI, 검색·정렬·필터, 즐겨찾기·컬렉션 UI 구현
  - **선행:** `P1-DEV-03`, `P1-DEV-04`
  - **범위:**
    - `Library` 기본 Grid 레이아웃(아트워크 강조, 대체 이미지, 선택/Hover/실행 중 표시) 구현 (`UI_UX_GUIDE.md` 3장)
    - 카드 클릭(상세 선택 준비), 더블클릭·명시적 실행 버튼(즉시 실행), 검색·정렬·필터·즐겨찾기·컬렉션 화면 연결
    - 비동기 검색 중 UI 비차단 및 탭/패널 이동 시 검색·필터·스크롤 맥락 보존, 기본 키보드 내비게이션(`Ctrl+F`, 방향키, `Enter`) 적용 (`UI_UX_GUIDE.md` 9장)
  - **완료 조건:** 라이브러리 렌더링·필터·즐겨찾기·컬렉션·단축키 Component/Unit Test 통과

- [x] **P1-DEV-06** `[DEV]` 수동 등록, 중복 해결 확인 및 검색 진행·실행 오류 피드백 UI 구현
  - **선행:** `P1-DEV-03`, `P1-DEV-04`, `P1-DEV-05`
  - **범위:**
    - 수동 게임 등록 폼(파일 선택기 포함) 및 유효성 검사 UI
    - 모호한 중복/수동 등록 연결 후보 사용자 선택 UI
    - 앱 시작 시/수동 새로고침 비동기 검색 진행 표시·취소 UI 및 게임 실행 실패 상세 안내 UI
  - **완료 조건:** 수동 등록·중복 선택·오류 안내 Component Test 및 전체 `lint` / `typecheck` / `test` / `build` 통과

- [x] **P1-DEV-07** `[DEV]` Steam/Epic 다중 드라이브·레지스트리 보조 탐지 및 Settings 스캔 경로 연동
  - **선행:** `P1-DEV-06`, `P1-QA-01` (`VERIFY-01`, `VERIFY-02` 후속 보완)
  - **범위:**
    - `SteamPlatformAdapter`: 사용자 지정 Steam 루트(`steamRootPaths[]`)·추가 라이브러리 폴더(`steamLibraryPaths[]`) + Windows 레지스트리 보조 탐지(`HKCU\Software\Valve\Steam\SteamPath`, `HKLM\SOFTWARE\WOW6432Node\Valve\Steam\InstallPath`) + 기본 경로 병합 순회
    - `EpicPlatformAdapter`: 사용자 지정 Epic Manifest 폴더(`epicManifestPaths[]`) + Windows 레지스트리 보조 탐지(`HKLM\SOFTWARE\WOW6432Node\Epic Games\EpicGamesLauncher\AppDataPath`) + 기본 경로 병합 순회
    - **보안 및 격리 원칙:** `execFile('reg.exe', ..., { shell: false })` 및 정적 화이트리스트 키만 읽기 전용 조회(사용자 입력 조합 금지), discovery 중 바이너리 미실행, 일부 경로 누락 시 `warnings` 격리 및 기존/수동 등록 게임 보존
    - `app_settings` (`Game Discovery` 카테고리) 저장/조회, Typed IPC 노출, `DiscoverySessionService` → `discoveryWorker` 경로 전달
    - `SettingsPage` (`Platforms` / `Game Discovery` 섹션)에 다중 스캔 경로 추가(폴더 선택기)·삭제, 자동/레지스트리 탐지 상태 표시, 즉시 저장 및 재스캔 트리거 UI 구현 (`UI_UX_GUIDE.md` 8장)
  - **완료 조건:** 다중 경로/레지스트리 fallback/경고 격리/기존·수동 게임 보존 Unit Test 및 Settings 경로 설정 Component Test 통과, 전체 `lint` / `typecheck` / `test` / `build` 통과

---

## 4. 기술 검증 및 Phase 1 QA `[QA]`

- [x] **P1-QA-01** `[QA]` Steam/Epic 검색·실행 및 Utility Process 기술 검증 (`VERIFY-01`, `VERIFY-02`, `VERIFY-09`)
  - **선행:** `P1-DEV-01`, `P1-DEV-02`, `P1-DEV-04`
  - **범위:**
    - Windows 환경에서 Steam/Epic 로컬 Manifest 파싱, 설치 경로, 실행 방식 실측 검증 (`VERIFY-01`, `VERIFY-02`)
    - `Utility Process` 작업 격리 및 취소 동작 검증 (`VERIFY-09`)
    - `docs/development/VERIFICATION_REGISTER.md`에 환경·버전·관찰 결과 기록
  - **완료 조건:** `VERIFY-01`, `VERIFY-02`, `VERIFY-09` 검증 기록 완료 및 Blocking 결함 없음

- [x] **P1-QA-02** `[QA]` Phase 1 기능 안전성 및 실패·복구 경로 검증
  - **선행:** `P1-DEV-05`, `P1-DEV-06`
  - **범위:**
    - 검색 실패/중단 시 기존 및 수동 등록 게임 보존, 사라진 설치본의 상태만 갱신되는지 검증
    - 제목만 자동 병합 금지, 실행 실패 시 원인·복구 안내 및 설치 파일 미삭제 확인
  - **완료 조건:** 주요 실패/경계 케이스 검증 완료 및 결함 리포트 정리

- [x] **P1-QA-03** `[QA]` Playwright E2E 핵심 흐름 검증 및 Phase 1 Gate 확인
  - **선행:** `P1-DO-01`, `P1-QA-01`, `P1-QA-02`
  - **범위:**
    - Playwright로 앱 기동 → 수동 게임 등록 → 검색/필터/즐겨찾기/컬렉션 → 실행 시도/오류 안내 E2E 시나리오 검증
    - `docs/development/PHASE_GATES.md` Phase 1 DoD 충족 여부 보고 및 사용자 직접 확인
  - **완료 조건:** E2E 테스트 통과 및 사용자 Phase 1 완료 확인

- [ ] **P1-QA-04** `[QA]` 다중 드라이브·레지스트리 보조 탐지 검증 및 Phase 1 Gate 재확인
  - **선행:** `P1-DEV-07`
  - **범위:**
    - 비표준/다중 드라이브 Steam·Epic 환경 및 읽기 전용 레지스트리 보조 탐지/fallback 실측 검증 (`VERIFY-01`, `VERIFY-02` 갱신)
    - 일부 경로 누락·접근 오류 시 `warnings` 격리, 제목만 자동 병합 금지, 기존/수동 등록 게임 보존 회귀 검증
    - Playwright E2E (Settings 스캔 경로 추가 → 검색 실행 → 라이브러리 반영) 검증 및 사용자 직접 구동 확인
  - **완료 조건:** 회귀/E2E 테스트 통과, `VERIFICATION_REGISTER.md` 갱신 완료, 사용자 Phase 1 완료 확인
