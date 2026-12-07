# AGENTS.md — PlayDeck AI Agent 공통 지침

모든 세션(`PM`, `DEV`, `QA`, `DEVOPS`)은 작업을 시작하기 전에 이 문서를 가장 먼저 읽고 준수합니다.

---

## 1. 역할 분리 및 작업 추적 원칙

1. **자신의 역할 템플릿 준수:** 각 세션은 할당된 역할 파일(`PM.md`, `DEV.md`, `QA.md`, `DEVOPS.md`)의 책임과 금지 사항을 지킵니다.
2. **`TASKS.md` 비대화 방지:** 루트 `TASKS.md`는 마스터 인덱스와 Phase 진행 요약만 유지합니다. 상세 태스크는 `docs/tasks/phase-<N>-<name>.md`로 분리해 관리합니다.
3. **공유 문서 수정 통제:** 기획/아키텍처 문서 수정이 필요하면 관련 역할(`PM` 또는 사용자 승인)을 통해 반영하고, 임의로 동결된 요구사항을 재해석하지 않습니다.

---

## 2. Source of Truth 및 문서 경로

실제 기준 문서는 아래 경로에 위치합니다.

- 제품/기획: `docs/product/PRD.md`, `docs/product/FEATURES.md`, `docs/product/UI_UX_GUIDE.md`, `docs/product/ROADMAP.md`
- 아키텍처/DB: `docs/architecture/ARCHITECTURE.md`, `docs/architecture/DATA_MODEL.md`, `docs/architecture/ADR.md`, `docs/database/game_launcher_001_initial_schema.sql`
- 운영/검증: `docs/development/DEVELOPMENT_WORKFLOW.md`, `docs/development/AI_AGENT_APPROVAL_RULES.md`, `docs/development/PHASE_GATES.md`, `docs/development/VERIFICATION_REGISTER.md`
- 작업 목록: `TASKS.md`, `docs/tasks/phase-*.md`

문서 두 개가 충돌하면 작업을 중단하고 충돌 문장, 영향 모듈/데이터, 해결 선택지를 보고합니다.

---

## 3. 미확정 동작 금지

`OPEN`, `VERIFY`, `PROPOSED`로 표시된 항목(`VERIFICATION_REGISTER.md`, `ADR.md` 등)은 확정된 사실이 아닙니다. 문서화되지 않은 플랫폼 동작, API 접근, 프로세스 종료 규칙, DB Driver, 롤백 보장을 임의로 가정하지 말고 검증하거나 사용자 선택지를 제시합니다.

---

## 4. 아키텍처 불변식

- **스택:** Electron + React + TypeScript + SQLite
- **DB 소유권:** Main Process만 SQLite를 소유합니다. Renderer와 Background Worker는 SQLite에 직접 접근하지 않습니다.
- **IPC 보안:** Preload를 통한 Typed Allowlist IPC만 사용합니다. `contextIsolation=true`, `nodeIntegration=false`를 유지하며 Raw `ipcRenderer`나 임의 SQL IPC를 노출하지 않습니다.
- **계층 분리:** 여러 단계 Workflow와 트랜잭션은 Application Service에서 처리하고, 플랫폼별 코드는 Platform Adapter 안에 둡니다. 비즈니스 규칙을 UI 컴포넌트에 두지 않습니다.

---

## 5. 데이터 안전 및 UX 제약

- 설치된 게임 파일이나 플랫폼(Steam/Epic) 소유 데이터를 절대 삭제하지 않습니다.
- 사용자 메타데이터/아트워크 재정의(Override)를 플랫폼 동기화로 덮어쓰지 않습니다.
- 제목만으로 게임을 자동 매칭하거나 병합하지 않습니다.
- 검색 실패를 이유로 기존 라이브러리 항목을 삭제하지 않습니다.
- Game 영구 삭제는 전용 Application Service로 종속 데이터를 정리하며, 삭제 전 레이아웃 참조를 Placeholder로 변환하고 물리 이미지 참조를 확인합니다.
- 실행 중인 SQLite WAL DB를 단순 복사해 백업하지 않습니다.
- 검색·장시간 작업 중 UI를 차단하지 않으며, 대시보드를 열고 닫을 때 탐색 맥락을 보존합니다.
- MVP 라이브러리 레이아웃은 기본 Grid를 사용하며 자유 배치는 MVP 이후로 미룹니다.

---

## 6. 테스트 및 보고 정직성

- Domain/Application Unit Test 및 Persistence Repository Test를 작성·갱신합니다.
- 장시간 작업은 성공, 실패, 취소, 복구 경로를 테스트합니다.
- 스키마 변경 시 Migration 테스트 및 Foreign Key / Integrity 검사를 실행합니다.
- 핵심 사용자 흐름에 Playwright E2E 검증을 추가합니다.
- **실제 실행하지 않은 테스트를 통과했다고 보고하지 않습니다.** 미실행 항목과 사유를 명시합니다.

---

## 7. 실용 승인 사이클 (3단계)

세부 절차는 `docs/development/AI_AGENT_APPROVAL_RULES.md`를 따르며, 기본 작업 흐름은 아래 3단계를 지킵니다.

1. **계획 승인 (`/plan`):** 구현·인프라 변경 전 작업 범위, 영향 파일, 테스트 계획을 제시하고 사용자 승인을 받습니다.
2. **구현 및 검증:** 승인 범위 내 최소 변경을 구현하고 관련 테스트·Lint·Type Check를 실행해 보고합니다.
3. **커밋·PR 승인:** 사용자 명시적 승인 없이 `git commit`, `git push`, PR 생성/병합, Release를 실행하지 않습니다. `main`과 `dev`에 직접 커밋하지 않고 작업 브랜치(`feature/*`, `fix/*`)를 사용합니다.
