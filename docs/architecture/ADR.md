# PlayDeck 아키텍처 결정 기록 (ADR)

**상태:** 결정 등록부. 모든 제안이 승인된 것은 아닙니다.

## 승인된 결정

### ADR-001 — Modular Monolith
**상태:** ACCEPTED  
Electron 프로세스 경계(`main/`, `preload/`, `renderer/`, `shared/`)를 최상위로 분리하고, `main/` 내부에 계층형(Application/Domain/Infrastructure) 및 도메인 모듈 경계를 적용한 Modular Monolith 구조를 사용합니다.

### ADR-002 — SQLite 로컬 영속성
**상태:** ACCEPTED  
런처가 소유하는 로컬 데이터 저장소로 SQLite를 사용합니다.

### ADR-003 — Main Process의 DB 소유
**상태:** ACCEPTED  
Renderer와 Background Worker는 SQLite에 직접 연결하지 않습니다. Main Process가 Persistence Access를 소유합니다.

### ADR-004 — Typed 및 제한된 IPC
**상태:** ACCEPTED  
좁은 Allowlist 기반 Preload API, Payload 검증, 정제된 응답을 사용합니다. 임의 SQL IPC는 허용하지 않습니다.

### ADR-005 — Repository 및 계층형 아키텍처
**상태:** ACCEPTED  
Persistence는 Repository 뒤에 두고 비즈니스 Workflow는 Application Service에서 처리합니다.

### ADR-006 — Platform Adapter
**상태:** ACCEPTED  
Steam, Epic Games, Manual(직접 등록) 어댑터는 공통 `PlatformAdapter` 인터페이스를 구현하되, 지원 기능 여부를 `capabilities` 플래그로 명시적으로 선언하여 플랫폼별 기능 차이를 보존합니다. 플랫폼별 구현과 오류 처리(`PlatformAdapterError`)는 각 어댑터 내부에 격리하며, 검색·연결 실패가 기존 라이브러리/사용자 데이터를 삭제하지 않도록 합니다.

### ADR-007 — Local-first
**상태:** ACCEPTED  
MVP는 로컬에서 독립적으로 동작하며 외부 앱 연동에 의존하지 않습니다.

### ADR-008 — 런처 세션을 공식 통계로 사용
**상태:** ACCEPTED  
플랫폼 플레이 시간은 참고 데이터일 뿐 런처 세션 합계에 더하지 않습니다.

### ADR-009 — 플랫폼 데이터와 사용자 재정의 분리
**상태:** ACCEPTED  
플랫폼 동기화는 사용자가 작성한 메타데이터나 선택한 아트워크를 덮어쓰지 않습니다.

### ADR-010 — SQLite Driver 및 Migration 도구
**상태:** ACCEPTED  
SQLite Driver로 `better-sqlite3`를 사용하고, `schema_migrations` 테이블 기반 버전 및 SHA-256 Checksum을 관리하는 자체 경량 SQL Migration Runner를 사용합니다. (`VERIFY-05`, `VERIFY-06`에서 Windows/Electron 호환성 및 패키징을 검증합니다.)

### ADR-011 — Background 실행 방식
**상태:** ACCEPTED  
작업 격리, 프로세스 안정성, 취소 처리를 위해 Electron `Utility Process` (`utilityProcess.fork`)를 기본 백그라운드 실행 방식으로 사용합니다. (`VERIFY-09`에서 세부 동작을 검증합니다.)

### ADR-012 — Logging Library
**상태:** ACCEPTED  
Main/Renderer/Utility Process 환경 호환성과 일별 파일 로테이션을 위해 `electron-log` (v5)를 사용하고, 구조화 로그 포맷(시각, 레벨, 카테고리, 모듈, 이벤트 코드, Correlation ID)을 적용합니다.

## 제안된 결정

### ADR-013 — 일관된 SQLite 백업
**상태:** PROPOSED  
지원되는 SQLite Snapshot/Backup 방식을 선정합니다. 실행 중인 WAL DB를 단순 복사하는 방식은 사용하지 않습니다.

## 결정 변경 절차

승인된 결정을 변경할 때 다음을 기록합니다.
- 배경 및 문제
- 검토한 선택지
- 결정
- 결과와 Trade-off
- Migration/호환성 영향
- 필요한 테스트
