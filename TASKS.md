# PlayDeck 마스터 작업 보드 (TASKS)

> **운영 규칙:** 이 파일은 전체 Phase 진행 현황과 링크만 유지하는 **마스터 인덱스**입니다.  
> 실제 세부 태스크는 비대화 방지를 위해 `docs/tasks/phase-*.md`에 분리해 관리합니다. (`PM`이 Phase 시작 시 세부 태스크를 작성·갱신합니다.)

---

## 1. 현재 진행 상태

- **현재 활성 Phase:** `Phase 1 — 핵심 라이브러리`
- **MVP 목표 기준:** `docs/product/PRD.md`, `docs/product/ROADMAP.md`

| Phase | 이름 | 상태 | 담당 중심 | 세부 태스크 문서 |
|---|---|---|---|---|
| **Phase 0** | 기반 구축 (저장소, App Shell, IPC, DB, 로깅, CI) | `DONE` | PM / DEVOPS / DEV / QA | [phase-0-foundation.md](docs/tasks/phase-0-foundation.md) |
| **Phase 1** | 핵심 라이브러리 (Steam/Epic 검색, 수동 등록, Grid, 실행) | `IN_PROGRESS` | PM / DEVOPS / DEV / QA | [phase-1-core-library.md](docs/tasks/phase-1-core-library.md) (`P1-DEV-07`, `P1-QA-04` 보완) |
| **Phase 2** | 게임 경험 (상세 대시보드, 아트워크, 스크린샷, 태그) | `BACKLOG` | PM 세션에서 상세화 예정 | `PM` 세션에서 생성 |
| **Phase 3** | 세션 추적 (프로세스 감시, 절전 제외, 복구, 통계) | `BACKLOG` | PM 세션에서 상세화 예정 | `PM` 세션에서 생성 |
| **Phase 4** | 데이터 안전 및 배포 (백업/복구, 알림, 진단, 업데이트, 패키징) | `BACKLOG` | PM 세션에서 상세화 예정 | `PM` 세션에서 생성 |

---

## 2. 역할별 세션 시작 가이드

새 세션을 열면 아래처럼 역할 템플릿과 `TASKS.md`를 먼저 읽히세요.

- **PM 세션:** `PM.md`, `AGENTS.md`, `TASKS.md`를 읽고 현재 Phase 결정 사항 정리 또는 다음 Phase 태스크 문서를 작성합니다.
- **DEVOPS 세션:** `DEVOPS.md`, `AGENTS.md`, `TASKS.md`를 읽고 `[DEVOPS]` 태스크(`P0-DO-*`)를 `/plan` 후 진행합니다.
- **DEV 세션:** `DEV.md`, `AGENTS.md`, `TASKS.md`를 읽고 `[DEV]` 태스크(`P0-DEV-*`)를 `/plan` 승인 후 구현합니다.
- **QA 세션:** `QA.md`, `AGENTS.md`, `TASKS.md`를 읽고 `[QA]` 태스크(`P0-QA-*`) 및 `VERIFY-*` 검증을 수행합니다.

---

## 3. 태스크 상태 표기 규칙

- `[ ]` `TODO`: 착수 전
- `[/]` `IN_PROGRESS`: 계획 승인 후 진행 중
- `[x]` `DONE`: 구현 및 검증(DoD) 완료
- `[!]` `BLOCKED`: 선행 조건 또는 사용자 결정 대기
