# PlayDeck 아키텍처 결정 기록 (ADR)

**상태:** 결정 등록부. 모든 제안이 승인된 것은 아닙니다.

## 승인된 결정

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

### ADR-007 — Local-first
**상태:** ACCEPTED  
MVP는 로컬에서 독립적으로 동작하며 외부 앱 연동에 의존하지 않습니다.

### ADR-008 — 런처 세션을 공식 통계로 사용
**상태:** ACCEPTED  
플랫폼 플레이 시간은 참고 데이터일 뿐 런처 세션 합계에 더하지 않습니다.

### ADR-009 — 플랫폼 데이터와 사용자 재정의 분리
**상태:** ACCEPTED  
플랫폼 동기화는 사용자가 작성한 메타데이터나 선택한 아트워크를 덮어쓰지 않습니다.

## 제안된 결정

### ADR-001 — Modular Monolith
**상태:** PROPOSED  
계층 경계를 가진 Modular Monolith 구조를 권장합니다. 구현 계획에서 모듈 경계를 확정합니다.

### ADR-006 — Platform Adapter
**상태:** PROPOSED  
플랫폼별 기능 차이를 보존하는 공통 Adapter Interface를 사용합니다.

### ADR-010 — SQLite Driver 및 Migration 도구
**상태:** PROPOSED  
better-sqlite3와 SQL Migration Runner를 후보로 검토합니다. Electron 호환성, 패키징, 성능, Migration 안전성을 검증합니다.

### ADR-011 — Background 실행 방식
**상태:** PROPOSED  
Utility Process와 Worker Thread를 후보로 검토합니다. 프로세스 격리, IPC 복잡도, 취소, 성능을 기준으로 선택합니다.

### ADR-012 — Logging Library
**상태:** PROPOSED  
electron-log 또는 Pino를 후보로 검토합니다. Rotation, 구조화 출력, Renderer/Main 동작, 진단 내보내기를 검증합니다.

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
