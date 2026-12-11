# PlayDeck 개발 및 GitHub 운영 절차

**문서 상태:** 활성 운영 기준  
**적용 범위:** 4역할 멀티 세션 협업, Git 브랜치, Issue/PR, CI  
**상위 기준:** `AGENTS.md`, `docs/product/PRD.md`, `docs/product/FEATURES.md`, `docs/architecture/ARCHITECTURE.md`, `docs/architecture/DATA_MODEL.md`, `docs/architecture/ADR.md`

## 1. 운영 원칙

- 제품 요구사항과 아키텍처 기준은 기존 명세를 따릅니다.
- 작업은 **PM → DEV → QA → DEVOPS** 역할 흐름과 **`TASKS.md` + `docs/tasks/phase-*.md`** 를 기준으로 진행합니다.
- 개발 승인 흐름은 실용적인 3단계 사이클(**계획(`/plan`) 승인 → 구현/테스트 → 커밋·PR 승인**)을 따릅니다.
- AI Agent는 사용자 승인 없이 Commit, Push, PR 생성/병합, Release를 실행하지 않습니다.
- `main`은 안정 기준선, `dev`는 통합 개발 기준선입니다.
- 테스트를 실행하지 않았거나 환경상 실행할 수 없으면 통과로 표현하지 않습니다.

## 2. 저장소 초기 구성

### 2.1 GitHub 저장소 생성 전
1. 저장소 이름은 `playdeck`을 권장합니다. 설명은 `A local-first personal game library and launcher for Windows.` 정도로 간결하게 작성합니다.
2. **저장소 공개 여부:** 초기 개발 단계에서는 `Private`으로 운영하고, MVP 안정화 이후 공개 전환을 검토합니다.
3. README, `.gitignore`, License를 GitHub UI에서 중복 생성하지 말고, 로컬 프로젝트 문서를 기준으로 일관되게 초기화합니다.
4. **라이선스:** `MIT` 라이선스(`LICENSE`)를 사용합니다.
5. Push 전 비밀정보, 개인 경로, 실제 게임 라이브러리 정보, 로그, 백업 파일, 빌드 산출물이 포함되지 않았는지 검사합니다.

### 2.2 로컬 저장소 초기화 예시
```bash
git init -b main
git add .
git status --short
# 파일 목록 확인 후 사용자 승인 시 첫 커밋
git commit -m "chore: initialize PlayDeck project"
git remote add origin https://github.com/<OWNER>/playdeck.git
git push -u origin main
```

### 2.3 기본 브랜치 구성

| 브랜치 | 목적 | 직접 커밋 |
|---|---|---|
| `main` | 안정화된 기준선 및 배포 후보 | 금지 |
| `dev` | 승인된 작업의 통합 브랜치 | 금지 |
| `feature/<task-or-issue>-<short-name>` | 기능/단계 구현 | 승인된 경우에만 작업 커밋 |
| `fix/<task-or-issue>-<short-name>` | 결함 수정 | 승인된 경우에만 작업 커밋 |
| `docs/<short-name>` | 문서 전용 변경 | 승인된 경우에만 작업 커밋 |

`dev`를 `main`에서 분기해 기본 통합 대상으로 사용합니다.

## 3. 역할별 반복 개발 사이클

1. **기획 및 태스크 분배 (`PM`):** 사용자와 Phase 목표/범위를 합의하고 `docs/tasks/phase-X.md`와 `TASKS.md`를 생성·갱신합니다. 필요 시 Phase 단위 GitHub Milestone 구성을 제안합니다.
2. **계획 승인 (`/plan`) 및 이슈 연결:** `DEV`/`DEVOPS`는 구현할 태스크를 파악한 뒤 `/plan`으로 변경 범위, 영향 파일, 테스트 계획을 제시하고 **사용자 승인**을 받습니다. 작업 추적이 필요한 태스크는 착수 전(사용자 승인 후 또는 사용자 생성) GitHub Issue(`.github/ISSUE_TEMPLATE/task.yml` 참고, `phase-*.md`와 중복 작성 없이 핵심 범위·Task ID만 연결)를 생성해 `#이슈넘버`를 확보합니다.
3. **브랜치 및 구현 (`DEV`):** 승인된 범위만 구현하고 Unit/Repository 테스트, Lint, Type Check를 실행한 뒤 결과를 보고합니다.
4. **커밋 메시지 명시 및 승인 (`DEV` / `DEVOPS` / 사용자):** 커밋·Push 전 **실제 사용할 커밋 메시지를 사용자에게 먼저 명시**하고 승인을 받은 뒤 커밋·Push·PR(`feature/*` → `dev`)을 진행합니다.
5. **검증 (`QA`):** `docs/tasks/phase-X.md`의 `[QA]` 태스크와 `VERIFICATION_REGISTER.md` 항목, 통합/E2E 흐름, 경계/복구 케이스를 검증하고 결함을 리포트합니다.
6. **배포/인프라 (`DEVOPS`):** CI 파이프라인, Windows 패키징, 릴리스 준비를 수행하고, 사용자가 직접 MVP를 구동해 확인한 뒤 다음 Phase로 넘어갑니다.

## 4. Commit 및 PR 규칙

커밋 메시지는 Conventional Commits를 기본으로 하되, 이슈 번호와 Task ID가 한눈에 보이도록 아래 형식을 사용합니다.

```text
<type>(<scope>): [#이슈넘버] <한국어 한 줄 구현 요약> (<Task-ID>)
```

- **type:** `feat`, `fix`, `docs`, `refactor`, `test`, `chore`, `build`, `ci`
- **scope:**
  - `be`: Main Process, SQLite/DB, Application/Domain, Utility Process 등 백엔드 성격 작업
  - `fe`: Renderer React UI, 상태 관리, 스타일 등 프론트엔드 성격 작업
  - `ipc`: Preload / Typed IPC 브리지 등 Main–Renderer 경계 작업
  - `ci` / `infra` / `repo` / `docs`: GitHub Actions, 빌드·패키징, 저장소 설정, 문서 작업
- **이슈 번호(`#이슈넘버`):** 연결된 GitHub Issue가 있을 때 반드시 포함하며, 단순 문서/핫픽스 등 이슈가 없는 경우 생략할 수 있습니다.
- **요약 및 작업 번호:** 요약은 한국어 한 줄로 구현 내용을 명확히 적고, 괄호 안에 `(P0-DEV-02)`처럼 Task ID를 표기합니다.
- **사전 명시 필수:** 에이전트는 `git commit` 실행 전 반드시 **커밋 예정 메시지**를 사용자에게 먼저 제시해 승인을 받아야 합니다.

예시:
```text
feat(be): #12 SQLite 연결 및 체크섬 기반 마이그레이션 러너 구현 (P0-DEV-03)
feat(fe): #15 5개 내비게이션 기본 Shell 레이아웃 구현 (P0-DEV-04)
ci(infra): #10 GitHub Actions 기본 CI 워크플로 구축 (P0-DO-02)
```

- 한 커밋은 가능한 한 하나의 논리적 변경만 포함합니다.
- 테스트 실패를 숨기거나 테스트를 삭제해 CI를 통과시키지 않습니다.
- 사용자 데이터, DB, 백업, 로그, 인증정보를 커밋하지 않습니다.
- PR은 하나의 목적을 가지며, `.github/PULL_REQUEST_TEMPLATE.md` 양식을 채웁니다.
- **PR 병합 전략:** `Squash and merge`를 기본으로 사용합니다.

## 5. CI 파이프라인 구성 가이드 (`DEVOPS`)

애플리케이션 Scaffold(`package.json`)가 생성된 뒤 실제 스크립트와 일치하도록 GitHub Actions를 구성합니다.

권장 파이프라인 순서:
1. 의존성 설치 및 lockfile 일관성 검사
2. ESLint
3. TypeScript type-check
4. Vitest Unit/Repository tests
5. SQLite schema 및 migration 검증
6. Playwright 핵심 흐름 (Windows/Electron 실행 환경)
7. Windows 패키징 smoke test

## 6. 예외 및 중단

요구사항 충돌, 데이터 손실 위험, 보안 취약점, Migration 불확실성, 비공개 플랫폼 API 의존, 승인 범위를 크게 넘는 변경이 발견되면 작업을 중단하고 사용자에게 보고합니다.
