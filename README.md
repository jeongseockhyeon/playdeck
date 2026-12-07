# PlayDeck — 개인용 통합 게임 라이브러리 및 런처

**제품 정의:** 개인용 통합 게임 라이브러리 및 런처 (Local-first)  
**대상 플랫폼:** Windows 데스크톱  
**기술 스택:** Electron + React + TypeScript + SQLite  
**요구사항 상태:** MVP 범위 동결 (`docs/product/PRD.md` 기준)

---

## 1. AI Agent 멀티 세션 작업 방식

이 프로젝트는 **4개 역할 세션(`PM`, `DEV`, `QA`, `DEVOPS`)** 과 **Phase 분리형 작업 추적(`TASKS.md` + `docs/tasks/`)** 구조로 운영합니다.

1. **공통 규칙 숙지:** 모든 세션은 시작 시 `AGENTS.md`를 먼저 읽습니다.
2. **역할 세션 구성:** 루트의 역할 템플릿을 각 세션에 읽혀 역할을 부여합니다.
   - `PM.md`: 기획, 요구사항/미확정 항목 조율, `TASKS.md` 및 `docs/tasks/phase-*.md` 작성·관리
   - `DEV.md`: `/plan` 계획 수립 후 기능 구현, 단위/저장소 테스트, 브랜치 작업·커밋·PR 준비
   - `QA.md`: 기술 검증(`VERIFY-01`~`11`), 통합/E2E 테스트, 예외/복구 검증, 결함 리포트
   - `DEVOPS.md`: Git/브랜치 초기화, CI 파이프라인, Windows 패키징, 릴리스 준비
3. **진행 사이클:**
   - `PM`과 Phase 목표 및 작업 분해 확정 → `docs/tasks/phase-X.md` 생성
   - `DEV`가 `[DEV]` 태스크 확인 → `/plan` 승인 → 구현/테스트 → 커밋·PR 승인
   - `QA`가 `[QA]` 태스크 및 `VERIFY` 항목 검증 → 결함 시 `DEV` 수정 또는 `PM` 조율
   - `DEVOPS`가 CI/빌드/패키징 검증 → 사용자 직접 구동 확인 → 다음 Phase 반복

---

## 2. 프로젝트 문서 지도

| 영역 | 문서 경로 | 기준 권한 |
|---|---|---|
| 공통 규칙 | `AGENTS.md` | 모든 세션의 공통 작업·보안·데이터 안전 규칙 |
| 역할 템플릿 | `PM.md`, `DEV.md`, `QA.md`, `DEVOPS.md` | 각 세션의 역할 범위, 필독 목록, 산출물 규칙 |
| 작업 추적 | `TASKS.md`, `docs/tasks/phase-*.md` | 현재 Phase 진행 현황과 역할별 세부 태스크 |
| 제품 기획 | `docs/product/PRD.md`, `FEATURES.md`, `UI_UX_GUIDE.md`, `ROADMAP.md` | 제품 목표, MVP 범위, 기능 동작, UI/UX 가이드 |
| 아키텍처/DB | `docs/architecture/ARCHITECTURE.md`, `DATA_MODEL.md`, `ADR.md` | 프로세스 경계, 계층 구조, 데이터 모델, 기술 결정 |
| 초기 SQL 스키마 | `docs/database/game_launcher_001_initial_schema.sql` | SQLite 3.46.1 기준 검증된 초기 스키마(33 테이블) |
| 개발/검증 운영 | `docs/development/DEVELOPMENT_WORKFLOW.md`, `AI_AGENT_APPROVAL_RULES.md`, `PHASE_GATES.md`, `VERIFICATION_REGISTER.md` | Git/CI 절차, 실용 승인 규칙, Phase DoD, 기술 검증 목록 |

문서 간 충돌이 발생하면 임의로 한쪽을 선택하지 않습니다. 충돌 내용과 영향을 받는 기능을 식별한 뒤 사용자 또는 `PM` 세션에 보고합니다.

---

## 3. 포함된 초기 산출물 및 주의사항

- 초기 SQLite 스키마(`docs/database/game_launcher_001_initial_schema.sql`)는 SQLite 3.46.1에서 테이블/인덱스/트리거 생성 및 무결성 검사를 통과했으나, 애플리케이션 런타임 Migration Runner는 아직 미구현 상태입니다.
- `OPEN`, `VERIFY`, `PROPOSED`로 표시된 항목(예: `VERIFICATION_REGISTER.md`의 `VERIFY-01`~`11`, `ADR.md`의 `PROPOSED` 항목)은 구현 전 검증 또는 확정 절차를 거쳐야 합니다.
