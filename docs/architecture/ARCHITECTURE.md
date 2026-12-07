# PlayDeck 아키텍처 명세

**상태:** 아키텍처 방향 승인. `VERIFY`/`PROPOSED`로 표시된 구현 선택은 미확정입니다.

## 1. 아키텍처 스타일

Layered Architecture를 적용한 Modular Monolith를 사용합니다. MVP에는 별도 Backend Server가 필요하지 않습니다.

## 2. 프로세스 경계

### Renderer
- React UI 및 사용자 상호작용
- 전역 UI 상태는 Zustand 사용
- 비동기 Main Process 데이터 및 캐시는 TanStack Query 사용
- 컴포넌트 로컬 상태는 React State 사용
- Node 또는 SQLite에 직접 접근하지 않음

### Main Process
- SQLite 연결 소유
- 허용 목록 기반 IPC 처리
- 요청 검증
- Application Service 및 트랜잭션 실행
- 백그라운드 작업 조정
- Renderer에 반환하는 오류 정제

### Background Worker
후보 책임:
- 게임 검색
- 프로세스 모니터링
- 이미지 처리
- 백업/복구 파일 작업

정확한 실행 방식(Utility Process 또는 Worker Thread)은 기술 검증 항목입니다.

## 3. 계층 구조

- **Presentation:** React 컴포넌트 및 화면
- **Application:** Use Case, 오케스트레이션, 트랜잭션 경계
- **Domain:** Entity, Invariant, 도메인 규칙
- **Infrastructure:** SQLite Repository, 파일시스템, 플랫폼 어댑터, OS 연동

UI 컴포넌트와 Infrastructure Adapter에 비즈니스 규칙을 두지 않습니다.

## 4. 데이터 접근

- Main Process만 DB를 소유합니다.
- SQL 중심 Persistence와 Repository Pattern을 사용합니다.
- 중앙 Data Service/Transaction Manager가 필요에 따라 쓰기를 직렬화합니다.
- 임의 SQL IPC를 제공하지 않습니다.
- Background 결과는 Main으로 반환되어 검증 및 저장됩니다.
- Renderer에는 Raw DB Handle이 아니라 Typed DTO를 전달합니다.

## 5. IPC 보안

- `contextIsolation=true`
- `nodeIntegration=false`
- 좁고 Typed된 Preload API를 노출합니다.
- IPC Channel을 Allowlist로 제한합니다.
- 요청 Payload를 검증합니다(Zod는 후보이며 필수 확정 사항은 아님).
- 필요한 경우 Request/Task/Correlation ID를 포함합니다.
- 정제된 Error Object를 반환합니다.
- 장시간 작업에는 Progress 및 Cancellation 메시지를 사용합니다.
- Raw `ipcRenderer`를 노출하지 않습니다.

## 6. 백그라운드 작업 생명주기

상태:
`QUEUED`, `RUNNING`, `CANCELLING`, `COMPLETED`, `FAILED`, `CANCELLED`

일시적인 작업 상태는 메모리에 유지합니다. 프로세스 종료 후 복구가 필요한 작업만 영속화합니다. Restore와 Storage Move 작업은 상호 배타적으로 실행합니다.

## 7. SQLite

- 모든 연결에서 Foreign Key Enforcement를 활성화합니다.
- WAL은 후보이며 검증이 필요합니다.
- 실행 중인 WAL DB 파일을 단순 복사해 백업하지 않습니다.
- 일관된 Snapshot/Backup 방식을 사용합니다.
- Migration은 버전 및 Checksum을 관리해야 합니다.
- Migration/Restore 후 스키마 및 데이터 무결성을 검증합니다.
- Driver와 Migration Library는 미확정입니다.

## 8. 플랫폼 어댑터

검색, 실행, 상태, 지원 메타데이터 기능에 대한 공통 인터페이스를 사용합니다. 각 Adapter는 지원하지 않는 기능을 명시해야 하며 기능이 동일한 것처럼 가장하지 않습니다.

문서화되지 않은 비공개 API를 필수 제품 기능으로 사용하지 않습니다. 플랫폼별 가정은 해당 Adapter 내부에 격리합니다.

## 9. 로그 및 진단

시각, 레벨, 카테고리, 모듈, 이벤트 코드, 메시지, 상세 정보, Correlation ID, 관련 Entity를 포함하는 구조화 로그를 사용합니다. 일별 파일을 사용하고 DB에는 파일 메타데이터를 저장합니다. 진단 내보내기에서 개인정보 및 인증 정보를 마스킹합니다.

## 10. 외부 연동

런처는 독립적으로 동작해야 합니다. 향후 외부 연동은 별도의 Integration Layer 뒤에 둡니다. Local REST API, Deep Link, Custom Protocol은 후속 선택지이며 MVP 요건이 아닙니다. 다른 앱의 DB에 직접 접근하지 않습니다.

## 11. 애플리케이션 생명주기

- 시작: 창 상태 복원, DB 초기화, 필수 복구 검사, 비동기 검색 시작
- Tray 모드: 사용자 설정에 따른 감시만 지속
- 완전 종료: 감시를 중단하고 백그라운드 작업을 안전하게 취소/종료
- 비정상 종료: 다음 시작 시 복구 가능한 Runtime State와 세션을 점검
